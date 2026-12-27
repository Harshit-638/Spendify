import { Router } from "express";
import { eq } from "drizzle-orm";
import { updateUserProfileSchema, type CurrencyCode } from "@spendify/shared";
import { db } from "../../config/db.js";
import { userPreferences } from "../../db/schema/index.js";
import { requireAuth } from "../../middleware/auth.js";
import { validateBody } from "../../middleware/validate.js";

export const usersRouter = Router();

usersRouter.use(requireAuth);

async function ensureUserPreferences(userId: string) {
  const existing = await db
    .select({
      currencyCode: userPreferences.currencyCode,
      monthlyBudgetLimitMinor: userPreferences.monthlyBudgetLimitMinor,
      dailyLimitMinor: userPreferences.dailyLimitMinor,
      universityName: userPreferences.universityName,
      notifyBudgetAlerts: userPreferences.notifyBudgetAlerts,
      notifyDebtReminders: userPreferences.notifyDebtReminders,
      notifyGoalMilestones: userPreferences.notifyGoalMilestones,
    })
    .from(userPreferences)
    .where(eq(userPreferences.userId, userId))
    .limit(1);

  if (existing[0]) {
    return existing[0];
  }

  const inserted = await db
    .insert(userPreferences)
    .values({ userId })
    .onConflictDoNothing()
    .returning({
      currencyCode: userPreferences.currencyCode,
      monthlyBudgetLimitMinor: userPreferences.monthlyBudgetLimitMinor,
      dailyLimitMinor: userPreferences.dailyLimitMinor,
      universityName: userPreferences.universityName,
      notifyBudgetAlerts: userPreferences.notifyBudgetAlerts,
      notifyDebtReminders: userPreferences.notifyDebtReminders,
      notifyGoalMilestones: userPreferences.notifyGoalMilestones,
    });

  if (inserted[0]) {
    return inserted[0];
  }

  const fallback = await db
    .select({
      currencyCode: userPreferences.currencyCode,
      monthlyBudgetLimitMinor: userPreferences.monthlyBudgetLimitMinor,
      dailyLimitMinor: userPreferences.dailyLimitMinor,
      universityName: userPreferences.universityName,
      notifyBudgetAlerts: userPreferences.notifyBudgetAlerts,
      notifyDebtReminders: userPreferences.notifyDebtReminders,
      notifyGoalMilestones: userPreferences.notifyGoalMilestones,
    })
    .from(userPreferences)
    .where(eq(userPreferences.userId, userId))
    .limit(1);

  return (
    fallback[0] ?? {
      currencyCode: "INR",
      monthlyBudgetLimitMinor: 0,
      dailyLimitMinor: 0,
      universityName: null,
      notifyBudgetAlerts: true,
      notifyDebtReminders: true,
      notifyGoalMilestones: true,
    }
  );
}

usersRouter.get("/me", async (req, res, next) => {
  try {
    const authUser = req.authUser!;
    const prefs = await ensureUserPreferences(authUser.id);

    res.json({
      id: authUser.id,
      name: authUser.name,
      email: authUser.email,
      image: authUser.image,
      emailVerified: authUser.emailVerified,
      currencyCode: prefs.currencyCode as CurrencyCode,
      monthlyBudgetLimitMinor: Number(prefs.monthlyBudgetLimitMinor),
      dailyLimitMinor: Number(prefs.dailyLimitMinor),
      universityName: prefs.universityName,
      notifyBudgetAlerts: prefs.notifyBudgetAlerts,
      notifyDebtReminders: prefs.notifyDebtReminders,
      notifyGoalMilestones: prefs.notifyGoalMilestones,
    });
  } catch (error) {
    next(error);
  }
});

usersRouter.patch(
  "/me",
  validateBody(updateUserProfileSchema),
  async (req, res, next) => {
    try {
      const authUser = req.authUser!;
      await ensureUserPreferences(authUser.id);

      const updates = req.body as {
        currencyCode?: CurrencyCode;
        monthlyBudgetLimitMinor?: number;
        dailyLimitMinor?: number;
        universityName?: string | null;
        notifyBudgetAlerts?: boolean;
        notifyDebtReminders?: boolean;
        notifyGoalMilestones?: boolean;
      };

      const [updated] = await db
        .update(userPreferences)
        .set({
          ...updates,
          updatedAt: new Date(),
        })
        .where(eq(userPreferences.userId, authUser.id))
        .returning({
          currencyCode: userPreferences.currencyCode,
          monthlyBudgetLimitMinor: userPreferences.monthlyBudgetLimitMinor,
          dailyLimitMinor: userPreferences.dailyLimitMinor,
          universityName: userPreferences.universityName,
          notifyBudgetAlerts: userPreferences.notifyBudgetAlerts,
          notifyDebtReminders: userPreferences.notifyDebtReminders,
          notifyGoalMilestones: userPreferences.notifyGoalMilestones,
        });

      res.json({
        id: authUser.id,
        name: authUser.name,
        email: authUser.email,
        image: authUser.image,
        emailVerified: authUser.emailVerified,
        currencyCode: (updated?.currencyCode ?? "INR") as CurrencyCode,
        monthlyBudgetLimitMinor: Number(updated?.monthlyBudgetLimitMinor ?? 0),
        dailyLimitMinor: Number(updated?.dailyLimitMinor ?? 0),
        universityName: updated?.universityName ?? null,
        notifyBudgetAlerts: updated?.notifyBudgetAlerts ?? true,
        notifyDebtReminders: updated?.notifyDebtReminders ?? true,
        notifyGoalMilestones: updated?.notifyGoalMilestones ?? true,
      });
    } catch (error) {
      next(error);
    }
  },
);
