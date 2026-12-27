import { Router } from "express";
import { and, desc, eq } from "drizzle-orm";
import {
  contributeGoalSchema,
  createSavingsGoalSchema,
  formatMoneyMinor,
  updateSavingsGoalSchema,
  type ContributeGoalInput,
  type CreateSavingsGoalInput,
  type CurrencyCode,
  type SavingsGoalItem,
  type SavingsGoalStatus,
  type UpdateSavingsGoalInput,
} from "@spendify/shared";
import { db } from "../../config/db.js";
import {
  goalContributions,
  notifications,
  savingsGoals,
  userPreferences,
} from "../../db/schema/index.js";
import { requireAuth } from "../../middleware/auth.js";
import { validateBody, validateUuidParam } from "../../middleware/validate.js";

function toGoalItem(row: typeof savingsGoals.$inferSelect): SavingsGoalItem {
  const currentMinor = Number(row.currentMinor);
  const targetMinor = Number(row.targetMinor);
  const remainingMinor = Math.max(0, targetMinor - currentMinor);
  const percentage =
    targetMinor > 0
      ? Math.min(100, Math.round((currentMinor / targetMinor) * 100))
      : 0;

  return {
    id: row.id,
    title: row.title,
    currencyCode: row.currencyCode as CurrencyCode,
    currentMinor,
    targetMinor,
    targetDate: row.targetDate,
    accentColor: row.accentColor,
    status: row.status as SavingsGoalStatus,
    remainingMinor,
    percentage,
    createdAt: row.createdAt.toISOString(),
  };
}

export const goalsRouter = Router();

goalsRouter.use(requireAuth);

goalsRouter.get("/", async (req, res, next) => {
  try {
    const rows = await db
      .select()
      .from(savingsGoals)
      .where(eq(savingsGoals.userId, req.authUser!.id))
      .orderBy(desc(savingsGoals.createdAt));

    const items = rows.map(toGoalItem);
    res.json({ items });
  } catch (error) {
    next(error);
  }
});

goalsRouter.post(
  "/",
  validateBody(createSavingsGoalSchema),
  async (req, res, next) => {
    try {
      const userId = req.authUser!.id;
      const input = req.body as CreateSavingsGoalInput;
      const status: SavingsGoalStatus =
        input.currentMinor >= input.targetMinor ? "completed" : "active";

      const [created] = await db
        .insert(savingsGoals)
        .values({
          userId,
          title: input.title,
          currencyCode: input.currencyCode,
          targetMinor: input.targetMinor,
          currentMinor: input.currentMinor,
          targetDate: input.targetDate ?? null,
          accentColor: input.accentColor,
          status,
        })
        .returning();

      res.status(201).json(toGoalItem(created!));
    } catch (error) {
      next(error);
    }
  },
);

goalsRouter.patch(
  "/:id",
  validateUuidParam("id"),
  validateBody(updateSavingsGoalSchema),
  async (req, res, next) => {
    try {
      const userId = req.authUser!.id;
      const goalId = String(req.params.id);
      const input = req.body as UpdateSavingsGoalInput;

      const [existing] = await db
        .select()
        .from(savingsGoals)
        .where(and(eq(savingsGoals.id, goalId), eq(savingsGoals.userId, userId)))
        .limit(1);

      if (!existing) {
        res.status(404).json({
          error: { code: "NOT_FOUND", message: "Savings goal not found." },
        });
        return;
      }

      const nextTargetMinor = input.targetMinor ?? Number(existing.targetMinor);
      const currentMinor = Number(existing.currentMinor);
      const nextStatus: SavingsGoalStatus =
        currentMinor >= nextTargetMinor ? "completed" : "active";

      const [updated] = await db
        .update(savingsGoals)
        .set({
          ...(input.title !== undefined ? { title: input.title.trim() } : {}),
          ...(input.currencyCode !== undefined
            ? { currencyCode: input.currencyCode }
            : {}),
          ...(input.targetMinor !== undefined
            ? { targetMinor: input.targetMinor }
            : {}),
          ...(input.targetDate !== undefined
            ? { targetDate: input.targetDate }
            : {}),
          ...(input.accentColor !== undefined
            ? { accentColor: input.accentColor }
            : {}),
          status: nextStatus,
          updatedAt: new Date(),
        })
        .where(and(eq(savingsGoals.id, goalId), eq(savingsGoals.userId, userId)))
        .returning();

      res.json(toGoalItem(updated!));
    } catch (error) {
      next(error);
    }
  },
);

goalsRouter.post(
  "/:id/contribute",
  validateUuidParam("id"),
  validateBody(contributeGoalSchema),
  async (req, res, next) => {
    try {
      const userId = req.authUser!.id;
      const goalId = String(req.params.id);
      const input = req.body as ContributeGoalInput;
      const contributedOn =
        input.contributedOn ?? new Date().toISOString().slice(0, 10);

      const updatedGoal = await db.transaction(async (tx) => {
        const [existing] = await tx
          .select()
          .from(savingsGoals)
          .where(
            and(eq(savingsGoals.id, goalId), eq(savingsGoals.userId, userId)),
          )
          .limit(1);

        if (!existing) {
          return null;
        }

        const previousCurrent = Number(existing.currentMinor);
        const targetMinor = Number(existing.targetMinor);
        const nextCurrent = previousCurrent + input.amountMinor;
        const nextStatus: SavingsGoalStatus =
          nextCurrent >= targetMinor ? "completed" : "active";

        await tx.insert(goalContributions).values({
          goalId,
          userId,
          currencyCode: existing.currencyCode,
          amountMinor: input.amountMinor,
          note: input.note ?? null,
          contributedOn,
        });

        const [updated] = await tx
          .update(savingsGoals)
          .set({
            currentMinor: nextCurrent,
            status: nextStatus,
            updatedAt: new Date(),
          })
          .where(
            and(eq(savingsGoals.id, goalId), eq(savingsGoals.userId, userId)),
          )
          .returning();

        const crossedGoal =
          previousCurrent < targetMinor && nextCurrent >= targetMinor;
        if (crossedGoal) {
          const [prefs] = await tx
            .select({
              notifyGoalMilestones: userPreferences.notifyGoalMilestones,
            })
            .from(userPreferences)
            .where(eq(userPreferences.userId, userId))
            .limit(1);

          if (prefs?.notifyGoalMilestones ?? true) {
            await tx
              .insert(notifications)
              .values({
                userId,
                type: "goal_milestone",
                title: `Savings goal reached: ${existing.title}`,
                message: `You reached your ${formatMoneyMinor(targetMinor, existing.currencyCode as CurrencyCode)} goal for ${existing.title}.`,
                entityType: "savings_goal",
                entityId: existing.id,
                dedupeKey: `goal-${existing.id}-completed`,
              })
              .onConflictDoNothing();
          }
        }

        return updated!;
      });

      if (!updatedGoal) {
        res.status(404).json({
          error: {
            code: "NOT_FOUND",
            message: "Savings goal not found.",
          },
        });
        return;
      }

      res.json(toGoalItem(updatedGoal));
    } catch (error) {
      next(error);
    }
  },
);

goalsRouter.delete(
  "/:id",
  validateUuidParam("id"),
  async (req, res, next) => {
    try {
      const userId = req.authUser!.id;
      const goalId = String(req.params.id);

      const deleted = await db
        .delete(savingsGoals)
        .where(
          and(eq(savingsGoals.id, goalId), eq(savingsGoals.userId, userId)),
        )
        .returning({ id: savingsGoals.id });

      if (!deleted.length) {
        res.status(404).json({
          error: {
            code: "NOT_FOUND",
            message: "Savings goal not found.",
          },
        });
        return;
      }

      res.json({ ok: true, id: goalId });
    } catch (error) {
      next(error);
    }
  },
);
