import { Router } from "express";
import { and, eq, isNull, or } from "drizzle-orm";
import {
  budgetListQuerySchema,
  copyBudgetsSchema,
  createBudgetSchema,
  updateBudgetSchema,
  type BudgetListQuery,
  type CopyBudgetsInput,
  type CreateBudgetInput,
  type UpdateBudgetInput,
} from "@spendify/shared";
import { db } from "../../config/db.js";
import { budgets, categories } from "../../db/schema/index.js";
import { requireAuth } from "../../middleware/auth.js";
import {
  validateBody,
  validateQuery,
  validateUuidParam,
} from "../../middleware/validate.js";
import {
  evaluateBudgetAlerts,
  getCurrentMonthYYYYMM,
  listBudgetsForMonth,
} from "./budgets.service.js";

export const budgetsRouter = Router();

budgetsRouter.use(requireAuth);

budgetsRouter.get(
  "/",
  validateQuery(budgetListQuerySchema),
  async (req, res, next) => {
    try {
      const query = req.query as unknown as BudgetListQuery;
      const month = query.month ?? getCurrentMonthYYYYMM();
      const items = await listBudgetsForMonth(req.authUser!.id, month);
      res.json({ month, items });
    } catch (error) {
      next(error);
    }
  },
);

budgetsRouter.post(
  "/",
  validateBody(createBudgetSchema),
  async (req, res, next) => {
    try {
      const userId = req.authUser!.id;
      const input = req.body as CreateBudgetInput;
      const monthDate = `${input.month}-01`;

      if (input.categoryId) {
        const [cat] = await db
          .select({ id: categories.id, type: categories.type, name: categories.name })
          .from(categories)
          .where(
            and(
              eq(categories.id, input.categoryId),
              or(isNull(categories.userId), eq(categories.userId, userId)),
            ),
          )
          .limit(1);

        if (!cat) {
          res.status(400).json({
            error: {
              code: "VALIDATION_ERROR",
              message: "Selected category was not found.",
            },
          });
          return;
        }
        if (cat.type !== "expense") {
          res.status(400).json({
            error: {
              code: "VALIDATION_ERROR",
              message: `Budgets can only track expense categories (not "${cat.name}").`,
            },
          });
          return;
        }
      }

      const [existing] = await db
        .select({ id: budgets.id })
        .from(budgets)
        .where(
          and(
            eq(budgets.userId, userId),
            eq(budgets.month, monthDate),
            input.categoryId
              ? eq(budgets.categoryId, input.categoryId)
              : isNull(budgets.categoryId),
          ),
        )
        .limit(1);

      if (existing) {
        res.status(409).json({
          error: {
            code: "CONFLICT",
            message:
              "A budget for this category and month already exists. Edit the existing budget instead.",
          },
        });
        return;
      }

      const [inserted] = await db
        .insert(budgets)
        .values({
          userId,
          categoryId: input.categoryId ?? null,
          month: monthDate,
          currencyCode: input.currencyCode,
          limitMinor: input.limitMinor,
          alertThresholdPct: input.alertThresholdPct,
        })
        .returning({ id: budgets.id });

      await evaluateBudgetAlerts(userId, input.month);
      const items = await listBudgetsForMonth(userId, input.month);
      const created = items.find((b) => b.id === inserted!.id);

      res.status(201).json(created);
    } catch (error) {
      const pgCode =
        (error as { code?: string; cause?: { code?: string } })?.code ??
        (error as { cause?: { code?: string } })?.cause?.code;
      if (pgCode === "23505") {
        res.status(409).json({
          error: {
            code: "CONFLICT",
            message:
              "A budget for this category and month already exists. Edit the existing budget instead.",
          },
        });
        return;
      }
      next(error);
    }
  },
);

budgetsRouter.post(
  "/copy",
  validateBody(copyBudgetsSchema),
  async (req, res, next) => {
    try {
      const userId = req.authUser!.id;
      const { sourceMonth, targetMonth } = req.body as CopyBudgetsInput;

      const sourceRows = await db
        .select({
          categoryId: budgets.categoryId,
          currencyCode: budgets.currencyCode,
          limitMinor: budgets.limitMinor,
          alertThresholdPct: budgets.alertThresholdPct,
        })
        .from(budgets)
        .where(
          and(eq(budgets.userId, userId), eq(budgets.month, `${sourceMonth}-01`)),
        );

      if (sourceRows.length === 0) {
        res.status(404).json({
          error: {
            code: "NOT_FOUND",
            message: `No budgets found in ${sourceMonth} to copy.`,
          },
        });
        return;
      }

      let copiedCount = 0;
      const targetDate = `${targetMonth}-01`;

      for (const row of sourceRows) {
        const [inserted] = await db
          .insert(budgets)
          .values({
            userId,
            categoryId: row.categoryId,
            month: targetDate,
            currencyCode: row.currencyCode,
            limitMinor: row.limitMinor,
            alertThresholdPct: row.alertThresholdPct,
          })
          .onConflictDoNothing()
          .returning({ id: budgets.id });

        if (inserted) copiedCount += 1;
      }

      await evaluateBudgetAlerts(userId, targetMonth);
      const items = await listBudgetsForMonth(userId, targetMonth);
      res.status(201).json({ copiedCount, items });
    } catch (error) {
      next(error);
    }
  },
);

budgetsRouter.patch(
  "/:id",
  validateUuidParam("id", "budget"),
  validateBody(updateBudgetSchema),
  async (req, res, next) => {
    try {
      const userId = req.authUser!.id;
      const budgetId = req.params.id!;
      const input = req.body as UpdateBudgetInput;

      const [updatedRow] = await db
        .update(budgets)
        .set({
          ...(input.currencyCode !== undefined
            ? { currencyCode: input.currencyCode }
            : {}),
          ...(input.limitMinor !== undefined
            ? { limitMinor: input.limitMinor }
            : {}),
          ...(input.alertThresholdPct !== undefined
            ? { alertThresholdPct: input.alertThresholdPct }
            : {}),
          updatedAt: new Date(),
        })
        .where(and(eq(budgets.id, budgetId), eq(budgets.userId, userId)))
        .returning({ id: budgets.id, month: budgets.month });

      if (!updatedRow) {
        res.status(404).json({
          error: { code: "NOT_FOUND", message: "Budget not found." },
        });
        return;
      }

      const monthYYYYMM = updatedRow.month.slice(0, 7);
      await evaluateBudgetAlerts(userId, monthYYYYMM);
      const items = await listBudgetsForMonth(userId, monthYYYYMM);
      const item = items.find((b) => b.id === updatedRow.id);

      res.json(item);
    } catch (error) {
      next(error);
    }
  },
);

budgetsRouter.delete(
  "/:id",
  validateUuidParam("id", "budget"),
  async (req, res, next) => {
    try {
      const [deleted] = await db
        .delete(budgets)
        .where(
          and(
            eq(budgets.id, req.params.id!),
            eq(budgets.userId, req.authUser!.id),
          ),
        )
        .returning({ id: budgets.id });

      if (!deleted) {
        res.status(404).json({
          error: { code: "NOT_FOUND", message: "Budget not found." },
        });
        return;
      }

      res.json({ ok: true, id: deleted.id });
    } catch (error) {
      next(error);
    }
  },
);
