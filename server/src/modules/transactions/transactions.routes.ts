import { Router } from "express";
import { and, desc, eq, gte, ilike, isNull, lte, or, sql } from "drizzle-orm";
import {
  createTransactionSchema,
  transactionListQuerySchema,
  updateTransactionSchema,
  type CreateTransactionInput,
  type CurrencyCode,
  type PaymentMethod,
  type TransactionListQuery,
  type TransactionType,
  type UpdateTransactionInput,
} from "@spendify/shared";
import { db } from "../../config/db.js";
import { categories, transactions } from "../../db/schema/index.js";
import { requireAuth } from "../../middleware/auth.js";
import {
  validateBody,
  validateQuery,
  validateUuidParam,
} from "../../middleware/validate.js";
import { evaluateBudgetAlerts } from "../budgets/budgets.service.js";

export const transactionsRouter = Router();

transactionsRouter.use(requireAuth);

async function verifyAccessibleCategory(
  categoryId: string,
  userId: string,
  expectedType: TransactionType,
) {
  const [cat] = await db
    .select({
      id: categories.id,
      type: categories.type,
      name: categories.name,
      color: categories.color,
    })
    .from(categories)
    .where(
      and(
        eq(categories.id, categoryId),
        or(isNull(categories.userId), eq(categories.userId, userId)),
      ),
    )
    .limit(1);

  if (!cat) {
    return { ok: false as const, message: "Selected category was not found." };
  }

  if (cat.type !== expectedType) {
    return {
      ok: false as const,
      message: `Category "${cat.name}" is for ${cat.type}, not ${expectedType}.`,
    };
  }

  return { ok: true as const, category: cat };
}

async function fetchTransactionById(id: string, userId: string) {
  const [row] = await db
    .select({
      id: transactions.id,
      title: transactions.title,
      type: transactions.type,
      currencyCode: transactions.currencyCode,
      amountMinor: transactions.amountMinor,
      categoryId: transactions.categoryId,
      categoryName: categories.name,
      categoryColor: categories.color,
      paymentMethod: transactions.paymentMethod,
      occurredOn: transactions.occurredOn,
      note: transactions.note,
      createdAt: transactions.createdAt,
    })
    .from(transactions)
    .leftJoin(categories, eq(transactions.categoryId, categories.id))
    .where(and(eq(transactions.id, id), eq(transactions.userId, userId)))
    .limit(1);

  if (!row) return null;

  return {
    id: row.id,
    title: row.title,
    type: row.type as TransactionType,
    currencyCode: row.currencyCode as CurrencyCode,
    amountMinor: Number(row.amountMinor),
    categoryId: row.categoryId,
    categoryName: row.categoryName,
    categoryColor: row.categoryColor,
    paymentMethod: row.paymentMethod as PaymentMethod,
    occurredOn: row.occurredOn,
    note: row.note,
    createdAt: row.createdAt.toISOString(),
  };
}

transactionsRouter.get(
  "/",
  validateQuery(transactionListQuerySchema),
  async (req, res, next) => {
    try {
      const userId = req.authUser!.id;
      const query = req.query as unknown as TransactionListQuery;

      const conditions = [eq(transactions.userId, userId)];

      if (query.type) {
        conditions.push(eq(transactions.type, query.type));
      }
      if (query.categoryId) {
        conditions.push(eq(transactions.categoryId, query.categoryId));
      }
      if (query.currencyCode) {
        conditions.push(eq(transactions.currencyCode, query.currencyCode));
      }
      if (query.from) {
        conditions.push(gte(transactions.occurredOn, query.from));
      }
      if (query.to) {
        conditions.push(lte(transactions.occurredOn, query.to));
      }
      if (query.search) {
        const pattern = `%${query.search}%`;
        const searchMatch = or(
          ilike(transactions.title, pattern),
          ilike(transactions.note, pattern),
        );
        if (searchMatch) {
          conditions.push(searchMatch);
        }
      }

      const whereClause = and(...conditions);
      const offset = (query.page - 1) * query.limit;

      const [countRow, rows, summaryRows] = await Promise.all([
        db
          .select({ count: sql<string>`COUNT(*)` })
          .from(transactions)
          .where(whereClause),
        db
          .select({
            id: transactions.id,
            title: transactions.title,
            type: transactions.type,
            currencyCode: transactions.currencyCode,
            amountMinor: transactions.amountMinor,
            categoryId: transactions.categoryId,
            categoryName: categories.name,
            categoryColor: categories.color,
            paymentMethod: transactions.paymentMethod,
            occurredOn: transactions.occurredOn,
            note: transactions.note,
            createdAt: transactions.createdAt,
          })
          .from(transactions)
          .leftJoin(categories, eq(transactions.categoryId, categories.id))
          .where(whereClause)
          .orderBy(desc(transactions.occurredOn), desc(transactions.createdAt))
          .limit(query.limit)
          .offset(offset),
        db
          .select({
            currencyCode: transactions.currencyCode,
            type: transactions.type,
            total: sql<string>`COALESCE(SUM(${transactions.amountMinor}), 0)`,
            count: sql<string>`COUNT(*)`,
          })
          .from(transactions)
          .where(whereClause)
          .groupBy(transactions.currencyCode, transactions.type),
      ]);

      const totalsMap = new Map<
        CurrencyCode,
        {
          currencyCode: CurrencyCode;
          totalIncomeMinor: number;
          totalExpenseMinor: number;
          netMinor: number;
          count: number;
        }
      >();

      for (const row of summaryRows) {
        const code = row.currencyCode as CurrencyCode;
        const bucket = totalsMap.get(code) ?? {
          currencyCode: code,
          totalIncomeMinor: 0,
          totalExpenseMinor: 0,
          netMinor: 0,
          count: 0,
        };
        const amt = Number(row.total);
        const rowCount = Number(row.count);
        if (row.type === "income") bucket.totalIncomeMinor += amt;
        if (row.type === "expense") bucket.totalExpenseMinor += amt;
        bucket.netMinor = bucket.totalIncomeMinor - bucket.totalExpenseMinor;
        bucket.count += rowCount;
        totalsMap.set(code, bucket);
      }

      const total = Number(countRow[0]?.count ?? 0);
      const totalPages = Math.max(1, Math.ceil(total / query.limit));

      res.json({
        items: rows.map((row) => ({
          id: row.id,
          title: row.title,
          type: row.type as TransactionType,
          currencyCode: row.currencyCode as CurrencyCode,
          amountMinor: Number(row.amountMinor),
          categoryId: row.categoryId,
          categoryName: row.categoryName,
          categoryColor: row.categoryColor,
          paymentMethod: row.paymentMethod as PaymentMethod,
          occurredOn: row.occurredOn,
          note: row.note,
          createdAt: row.createdAt.toISOString(),
        })),
        total,
        page: query.page,
        limit: query.limit,
        totalPages,
        summaryByCurrency: Array.from(totalsMap.values()),
      });
    } catch (error) {
      next(error);
    }
  },
);

transactionsRouter.post(
  "/",
  validateBody(createTransactionSchema),
  async (req, res, next) => {
    try {
      const userId = req.authUser!.id;
      const input = req.body as CreateTransactionInput;

      if (input.categoryId) {
        const check = await verifyAccessibleCategory(
          input.categoryId,
          userId,
          input.type,
        );
        if (!check.ok) {
          res.status(400).json({
            error: { code: "VALIDATION_ERROR", message: check.message },
          });
          return;
        }
      }

      const [inserted] = await db
        .insert(transactions)
        .values({
          userId,
          title: input.title.trim(),
          type: input.type,
          currencyCode: input.currencyCode,
          amountMinor: input.amountMinor,
          categoryId: input.categoryId ?? null,
          paymentMethod: input.paymentMethod,
          occurredOn: input.occurredOn,
          note: input.note?.trim() || null,
        })
        .returning({ id: transactions.id });

      const item = await fetchTransactionById(inserted!.id, userId);
      if (item && item.type === "expense") {
        await evaluateBudgetAlerts(userId, item.occurredOn.slice(0, 7));
      }
      res.status(201).json(item);
    } catch (error) {
      next(error);
    }
  },
);

transactionsRouter.patch(
  "/:id",
  validateUuidParam("id", "transaction"),
  validateBody(updateTransactionSchema),
  async (req, res, next) => {
    try {
      const userId = req.authUser!.id;
      const txId = req.params.id!;
      const existing = await fetchTransactionById(txId, userId);

      if (!existing) {
        res.status(404).json({
          error: { code: "NOT_FOUND", message: "Transaction not found." },
        });
        return;
      }

      const input = req.body as UpdateTransactionInput;
      const effectiveType = input.type ?? existing.type;
      const nextCategoryId =
        input.categoryId !== undefined ? input.categoryId : existing.categoryId;

      if (nextCategoryId) {
        const check = await verifyAccessibleCategory(
          nextCategoryId,
          userId,
          effectiveType,
        );
        if (!check.ok) {
          res.status(400).json({
            error: { code: "VALIDATION_ERROR", message: check.message },
          });
          return;
        }
      }

      await db
        .update(transactions)
        .set({
          ...(input.title !== undefined ? { title: input.title.trim() } : {}),
          ...(input.type !== undefined ? { type: input.type } : {}),
          ...(input.currencyCode !== undefined
            ? { currencyCode: input.currencyCode }
            : {}),
          ...(input.amountMinor !== undefined
            ? { amountMinor: input.amountMinor }
            : {}),
          ...(input.categoryId !== undefined
            ? { categoryId: input.categoryId }
            : {}),
          ...(input.paymentMethod !== undefined
            ? { paymentMethod: input.paymentMethod }
            : {}),
          ...(input.occurredOn !== undefined
            ? { occurredOn: input.occurredOn }
            : {}),
          ...(input.note !== undefined
            ? { note: input.note?.trim() || null }
            : {}),
          updatedAt: new Date(),
        })
        .where(and(eq(transactions.id, txId), eq(transactions.userId, userId)));

      const updated = await fetchTransactionById(txId, userId);
      if (updated && updated.type === "expense") {
        await evaluateBudgetAlerts(userId, updated.occurredOn.slice(0, 7));
      }
      res.json(updated);
    } catch (error) {
      next(error);
    }
  },
);

transactionsRouter.delete(
  "/:id",
  validateUuidParam("id", "transaction"),
  async (req, res, next) => {
    try {
      const [deleted] = await db
        .delete(transactions)
        .where(
          and(
            eq(transactions.id, req.params.id!),
            eq(transactions.userId, req.authUser!.id),
          ),
        )
        .returning({
          id: transactions.id,
          type: transactions.type,
          occurredOn: transactions.occurredOn,
        });

      if (!deleted) {
        res.status(404).json({
          error: { code: "NOT_FOUND", message: "Transaction not found." },
        });
        return;
      }

      if (deleted.type === "expense") {
        await evaluateBudgetAlerts(
          req.authUser!.id,
          deleted.occurredOn.slice(0, 7),
        );
      }

      res.json({ ok: true, id: deleted.id });
    } catch (error) {
      next(error);
    }
  },
);
