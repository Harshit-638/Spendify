import { Router } from "express";
import { eq } from "drizzle-orm";
import { updateUserProfileSchema, type CurrencyCode } from "@spendify/shared";
import { db } from "../../config/db.js";
import { userPreferences } from "../../db/schema/index.js";
import { requireAuth, type AuthenticatedUser } from "../../middleware/auth.js";
import { validateBody } from "../../middleware/validate.js";

export const usersRouter = Router();

usersRouter.use(requireAuth);

const PREFERENCE_COLUMNS = {
  currencyCode: userPreferences.currencyCode,
  monthlyBudgetLimitMinor: userPreferences.monthlyBudgetLimitMinor,
  dailyLimitMinor: userPreferences.dailyLimitMinor,
  universityName: userPreferences.universityName,
  notifyBudgetAlerts: userPreferences.notifyBudgetAlerts,
  notifyDebtReminders: userPreferences.notifyDebtReminders,
  notifyGoalMilestones: userPreferences.notifyGoalMilestones,
};

interface PreferenceRow {
  currencyCode: string;
  monthlyBudgetLimitMinor: number | bigint;
  dailyLimitMinor: number | bigint;
  universityName: string | null;
  notifyBudgetAlerts: boolean;
  notifyDebtReminders: boolean;
  notifyGoalMilestones: boolean;
}

function buildUserProfileResponse(
  authUser: AuthenticatedUser,
  prefs?: PreferenceRow,
) {
  return {
    id: authUser.id,
    name: authUser.name,
    email: authUser.email,
    image: authUser.image,
    emailVerified: authUser.emailVerified,
    role: authUser.role,
    currencyCode: (prefs?.currencyCode ?? "INR") as CurrencyCode,
    monthlyBudgetLimitMinor: Number(prefs?.monthlyBudgetLimitMinor ?? 0),
    dailyLimitMinor: Number(prefs?.dailyLimitMinor ?? 0),
    universityName: prefs?.universityName ?? null,
    notifyBudgetAlerts: prefs?.notifyBudgetAlerts ?? true,
    notifyDebtReminders: prefs?.notifyDebtReminders ?? true,
    notifyGoalMilestones: prefs?.notifyGoalMilestones ?? true,
  };
}

async function ensureUserPreferences(userId: string): Promise<PreferenceRow | undefined> {
  await db.insert(userPreferences).values({ userId }).onConflictDoNothing();

  const [prefs] = await db
    .select(PREFERENCE_COLUMNS)
    .from(userPreferences)
    .where(eq(userPreferences.userId, userId))
    .limit(1);

  return prefs;
}

usersRouter.get("/me", async (req, res, next) => {
  try {
    const authUser = req.authUser!;
    const prefs = await ensureUserPreferences(authUser.id);
    res.json(buildUserProfileResponse(authUser, prefs));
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
        .returning(PREFERENCE_COLUMNS);

      res.json(buildUserProfileResponse(authUser, updated));
    } catch (error) {
      next(error);
    }
  },
);
