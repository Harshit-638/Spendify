import { Router } from "express";
import { and, desc, eq, inArray } from "drizzle-orm";
import {
  borrowLendListQuerySchema,
  createBorrowLendSchema,
  formatMoneyMinor,
  repayBorrowLendSchema,
  updateBorrowLendSchema,
  type BorrowLendCurrencyTotal,
  type BorrowLendDirection,
  type BorrowLendItem,
  type BorrowLendListQuery,
  type BorrowLendStatus,
  type CreateBorrowLendInput,
  type CurrencyCode,
  type RepayBorrowLendInput,
  type RepaymentItem,
  type UpdateBorrowLendInput,
} from "@spendify/shared";
import { db } from "../../config/db.js";
import {
  borrowLend,
  notifications,
  repayments,
  userPreferences,
} from "../../db/schema/index.js";
import { requireAuth } from "../../middleware/auth.js";
import {
  validateBody,
  validateQuery,
  validateUuidParam,
} from "../../middleware/validate.js";

function toRepaymentItem(row: typeof repayments.$inferSelect): RepaymentItem {
  return {
    id: row.id,
    borrowLendId: row.borrowLendId,
    currencyCode: row.currencyCode as CurrencyCode,
    amountMinor: Number(row.amountMinor),
    note: row.note,
    paidOn: row.paidOn,
    createdAt: row.createdAt.toISOString(),
  };
}

function toBorrowLendItem(
  row: typeof borrowLend.$inferSelect,
  rowRepayments: RepaymentItem[],
): BorrowLendItem {
  const principalMinor = Number(row.principalMinor);
  const remainingMinor = Number(row.remainingMinor);
  return {
    id: row.id,
    direction: row.direction as BorrowLendDirection,
    personName: row.personName,
    personContact: row.personContact,
    currencyCode: row.currencyCode as CurrencyCode,
    principalMinor,
    remainingMinor,
    repaidMinor: Math.max(0, principalMinor - remainingMinor),
    reason: row.reason,
    issuedOn: row.issuedOn,
    dueOn: row.dueOn,
    status: row.status as BorrowLendStatus,
    settledAt: row.settledAt ? row.settledAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
    repayments: rowRepayments,
  };
}

export async function evaluateDueDateNotifications(
  userId: string,
): Promise<void> {
  const [prefs] = await db
    .select({ notifyDebtReminders: userPreferences.notifyDebtReminders })
    .from(userPreferences)
    .where(eq(userPreferences.userId, userId))
    .limit(1);

  if (prefs && !prefs.notifyDebtReminders) return;

  const openRows = await db
    .select()
    .from(borrowLend)
    .where(and(eq(borrowLend.userId, userId)));

  const today = new Date();
  const todayIso = today.toISOString().slice(0, 10);
  const soonDate = new Date(today.getTime() + 3 * 86_400_000)
    .toISOString()
    .slice(0, 10);

  for (const row of openRows) {
    if (row.status === "settled" || !row.dueOn) continue;

    const remainingFormatted = formatMoneyMinor(
      Number(row.remainingMinor),
      row.currencyCode as CurrencyCode,
    );
    const directionText =
      row.direction === "lent"
        ? `Collect ${remainingFormatted} from ${row.personName}`
        : `Pay ${remainingFormatted} to ${row.personName}`;

    if (row.dueOn < todayIso) {
      await db
        .insert(notifications)
        .values({
          userId,
          type: "debt_overdue",
          title: `Overdue ${row.direction === "lent" ? "receivable" : "repayment"}: ${row.personName}`,
          message: `${directionText} (was due on ${row.dueOn}).`,
          entityType: "borrow_lend",
          entityId: row.id,
          dedupeKey: `debt:${row.id}:overdue:${row.dueOn}`,
        })
        .onConflictDoNothing();
    } else if (row.dueOn <= soonDate) {
      await db
        .insert(notifications)
        .values({
          userId,
          type: "debt_due_soon",
          title: `Due soon: ${row.personName}`,
          message: `${directionText} by ${row.dueOn}.`,
          entityType: "borrow_lend",
          entityId: row.id,
          dedupeKey: `debt:${row.id}:due_soon:${row.dueOn}`,
        })
        .onConflictDoNothing();
    }
  }
}

export const borrowLendRouter = Router();

borrowLendRouter.use(requireAuth);

borrowLendRouter.get(
  "/",
  validateQuery(borrowLendListQuerySchema),
  async (req, res, next) => {
    try {
      const userId = req.authUser!.id;
      const query = req.query as unknown as BorrowLendListQuery;

      await evaluateDueDateNotifications(userId);

      const conditions = [eq(borrowLend.userId, userId)];
      if (query.direction) {
        conditions.push(eq(borrowLend.direction, query.direction));
      }
      if (query.status) {
        conditions.push(eq(borrowLend.status, query.status));
      }

      const [filteredRows, allOpenRows] = await Promise.all([
        db
          .select()
          .from(borrowLend)
          .where(and(...conditions))
          .orderBy(desc(borrowLend.issuedOn), desc(borrowLend.createdAt)),
        db
          .select({
            direction: borrowLend.direction,
            currencyCode: borrowLend.currencyCode,
            remainingMinor: borrowLend.remainingMinor,
            status: borrowLend.status,
          })
          .from(borrowLend)
          .where(eq(borrowLend.userId, userId)),
      ]);

      const recordIds = filteredRows.map((r) => r.id);
      const repaymentRows =
        recordIds.length > 0
          ? await db
              .select()
              .from(repayments)
              .where(
                and(
                  eq(repayments.userId, userId),
                  inArray(repayments.borrowLendId, recordIds),
                ),
              )
              .orderBy(desc(repayments.paidOn), desc(repayments.createdAt))
          : [];

      const repaymentsByRecord = new Map<string, RepaymentItem[]>();
      for (const rep of repaymentRows) {
        const list = repaymentsByRecord.get(rep.borrowLendId) ?? [];
        list.push(toRepaymentItem(rep));
        repaymentsByRecord.set(rep.borrowLendId, list);
      }

      const summaryMap = new Map<CurrencyCode, BorrowLendCurrencyTotal>();
      for (const row of allOpenRows) {
        if (row.status === "settled") continue;
        const code = row.currencyCode as CurrencyCode;
        const bucket = summaryMap.get(code) ?? {
          currencyCode: code,
          totalLentOpenMinor: 0,
          totalBorrowedOpenMinor: 0,
          openCount: 0,
        };
        const remaining = Number(row.remainingMinor);
        if (row.direction === "lent") bucket.totalLentOpenMinor += remaining;
        if (row.direction === "borrowed") bucket.totalBorrowedOpenMinor += remaining;
        bucket.openCount += 1;
        summaryMap.set(code, bucket);
      }

      res.json({
        items: filteredRows.map((row) =>
          toBorrowLendItem(row, repaymentsByRecord.get(row.id) ?? []),
        ),
        summaryByCurrency: Array.from(summaryMap.values()),
      });
    } catch (error) {
      next(error);
    }
  },
);

borrowLendRouter.post(
  "/",
  validateBody(createBorrowLendSchema),
  async (req, res, next) => {
    try {
      const userId = req.authUser!.id;
      const input = req.body as CreateBorrowLendInput;

      const [created] = await db
        .insert(borrowLend)
        .values({
          userId,
          direction: input.direction,
          personName: input.personName.trim(),
          personContact: input.personContact?.trim() || null,
          currencyCode: input.currencyCode,
          principalMinor: input.principalMinor,
          remainingMinor: input.principalMinor,
          reason: input.reason?.trim() || null,
          issuedOn: input.issuedOn,
          dueOn: input.dueOn ?? null,
          status: "open",
        })
        .returning();

      await evaluateDueDateNotifications(userId);
      res.status(201).json(toBorrowLendItem(created!, []));
    } catch (error) {
      next(error);
    }
  },
);

borrowLendRouter.patch(
  "/:id",
  validateUuidParam("id", "borrow/lend record"),
  validateBody(updateBorrowLendSchema),
  async (req, res, next) => {
    try {
      const userId = req.authUser!.id;
      const recordId = String(req.params.id);
      const input = req.body as UpdateBorrowLendInput;

      const [updated] = await db
        .update(borrowLend)
        .set({
          ...(input.personName !== undefined
            ? { personName: input.personName.trim() }
            : {}),
          ...(input.personContact !== undefined
            ? { personContact: input.personContact?.trim() || null }
            : {}),
          ...(input.reason !== undefined
            ? { reason: input.reason?.trim() || null }
            : {}),
          ...(input.issuedOn !== undefined ? { issuedOn: input.issuedOn } : {}),
          ...(input.dueOn !== undefined ? { dueOn: input.dueOn } : {}),
          updatedAt: new Date(),
        })
        .where(
          and(eq(borrowLend.id, recordId), eq(borrowLend.userId, userId)),
        )
        .returning();

      if (!updated) {
        res.status(404).json({
          error: {
            code: "NOT_FOUND",
            message: "Borrow & Lend record not found.",
          },
        });
        return;
      }

      const repRows = await db
        .select()
        .from(repayments)
        .where(
          and(
            eq(repayments.borrowLendId, recordId),
            eq(repayments.userId, userId),
          ),
        )
        .orderBy(desc(repayments.paidOn), desc(repayments.createdAt));

      await evaluateDueDateNotifications(userId);
      res.json(toBorrowLendItem(updated, repRows.map(toRepaymentItem)));
    } catch (error) {
      next(error);
    }
  },
);

borrowLendRouter.post(
  "/:id/repay",
  validateUuidParam("id", "borrow/lend record"),
  validateBody(repayBorrowLendSchema),
  async (req, res, next) => {
    try {
      const userId = req.authUser!.id;
      const recordId = String(req.params.id);
      const input = req.body as RepayBorrowLendInput;
      const paidOn = input.paidOn ?? new Date().toISOString().slice(0, 10);

      const outcome = await db.transaction(async (tx) => {
        const [existing] = await tx
          .select()
          .from(borrowLend)
          .where(
            and(eq(borrowLend.id, recordId), eq(borrowLend.userId, userId)),
          )
          .limit(1);

        if (!existing) {
          return { kind: "not_found" as const };
        }

        const currentRemaining = Number(existing.remainingMinor);
        if (currentRemaining <= 0 || existing.status === "settled") {
          return {
            kind: "validation" as const,
            message: "This record is already settled.",
          };
        }

        if (input.amountMinor > currentRemaining) {
          return {
            kind: "validation" as const,
            message: `Repayment cannot exceed the remaining balance (${formatMoneyMinor(currentRemaining, existing.currencyCode as CurrencyCode)}).`,
          };
        }

        const nextRemaining = currentRemaining - input.amountMinor;
        const nextStatus: BorrowLendStatus =
          nextRemaining === 0 ? "settled" : "partial";

        await tx.insert(repayments).values({
          borrowLendId: recordId,
          userId,
          currencyCode: existing.currencyCode,
          amountMinor: input.amountMinor,
          note: input.note?.trim() || null,
          paidOn,
        });

        const [updated] = await tx
          .update(borrowLend)
          .set({
            remainingMinor: nextRemaining,
            status: nextStatus,
            settledAt: nextStatus === "settled" ? new Date() : null,
            updatedAt: new Date(),
          })
          .where(
            and(eq(borrowLend.id, recordId), eq(borrowLend.userId, userId)),
          )
          .returning();

        const repRows = await tx
          .select()
          .from(repayments)
          .where(
            and(
              eq(repayments.borrowLendId, recordId),
              eq(repayments.userId, userId),
            ),
          )
          .orderBy(desc(repayments.paidOn), desc(repayments.createdAt));

        return {
          kind: "ok" as const,
          item: toBorrowLendItem(updated!, repRows.map(toRepaymentItem)),
        };
      });

      if (outcome.kind === "not_found") {
        res.status(404).json({
          error: {
            code: "NOT_FOUND",
            message: "Borrow & Lend record not found.",
          },
        });
        return;
      }

      if (outcome.kind === "validation") {
        res.status(400).json({
          error: { code: "VALIDATION_ERROR", message: outcome.message },
        });
        return;
      }

      res.json(outcome.item);
    } catch (error) {
      next(error);
    }
  },
);

borrowLendRouter.delete(
  "/:id",
  validateUuidParam("id", "borrow/lend record"),
  async (req, res, next) => {
    try {
      const [deleted] = await db
        .delete(borrowLend)
        .where(
          and(
            eq(borrowLend.id, String(req.params.id)),
            eq(borrowLend.userId, req.authUser!.id),
          ),
        )
        .returning({ id: borrowLend.id });

      if (!deleted) {
        res.status(404).json({
          error: {
            code: "NOT_FOUND",
            message: "Borrow & Lend record not found.",
          },
        });
        return;
      }

      res.json({ ok: true, id: deleted.id });
    } catch (error) {
      next(error);
    }
  },
);
