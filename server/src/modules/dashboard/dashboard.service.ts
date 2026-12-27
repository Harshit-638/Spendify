import { and, desc, eq, gte, ne, sql } from "drizzle-orm";
import type {
  CurrencyCode,
  CurrencySummary,
  DailyTrendPoint,
  DashboardOverview,
  SpendingTrendPoint,
} from "@spendify/shared";
import { db } from "../../config/db.js";
import {
  borrowLend,
  categories,
  notifications,
  savingsGoals,
  subscriptions,
  transactions,
  userPreferences,
} from "../../db/schema/index.js";
import type { AuthenticatedUser } from "../../middleware/auth.js";
import {
  getCurrentMonthYYYYMM,
  listBudgetsForMonth,
} from "../budgets/budgets.service.js";
import { evaluateDueDateNotifications } from "../borrowLend/borrowLend.routes.js";

function toIsoDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function createEmptySummary(currencyCode: CurrencyCode): CurrencySummary {
  return {
    currencyCode,
    monthlyIncomeMinor: 0,
    monthlyExpenseMinor: 0,
    netBalanceMinor: 0,
    todaySpentMinor: 0,
    totalSavedMinor: 0,
    totalSavingsTargetMinor: 0,
    totalLentOpenMinor: 0,
    totalBorrowedOpenMinor: 0,
    activeSubscriptionsCount: 0,
    monthlySubscriptionsMinor: 0,
  };
}

export async function getDashboardOverview(
  authUser: AuthenticatedUser,
): Promise<DashboardOverview> {
  await evaluateDueDateNotifications(authUser.id);
  const now = new Date();
  const todayIso = toIsoDate(now);
  const monthStartIso = toIsoDate(
    new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)),
  );
  const sixMonthsStartIso = toIsoDate(
    new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 5, 1)),
  );

  const [prefsRow] = await db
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
    .where(eq(userPreferences.userId, authUser.id))
    .limit(1);

  const prefs = prefsRow ?? {
    currencyCode: "INR",
    monthlyBudgetLimitMinor: 0,
    dailyLimitMinor: 0,
    universityName: null,
    notifyBudgetAlerts: true,
    notifyDebtReminders: true,
    notifyGoalMilestones: true,
  };
  const preferredCurrency = prefs.currencyCode as CurrencyCode;

  const [
    monthlyTotals,
    todaySpendRows,
    trendRows,
    dailyRows,
    categoryRows,
    recentTxRows,
    goalRows,
    debtRows,
    subRows,
    unreadNotifRow,
    monthlyBudgets,
  ] = await Promise.all([
    db
      .select({
        type: transactions.type,
        currencyCode: transactions.currencyCode,
        total: sql<string>`COALESCE(SUM(${transactions.amountMinor}), 0)`,
      })
      .from(transactions)
      .where(
        and(
          eq(transactions.userId, authUser.id),
          gte(transactions.occurredOn, monthStartIso),
        ),
      )
      .groupBy(transactions.type, transactions.currencyCode),

    db
      .select({
        currencyCode: transactions.currencyCode,
        total: sql<string>`COALESCE(SUM(${transactions.amountMinor}), 0)`,
      })
      .from(transactions)
      .where(
        and(
          eq(transactions.userId, authUser.id),
          eq(transactions.type, "expense"),
          eq(transactions.occurredOn, todayIso),
        ),
      )
      .groupBy(transactions.currencyCode),

    db
      .select({
        month: sql<string>`TO_CHAR(DATE_TRUNC('month', ${transactions.occurredOn}::date), 'YYYY-MM')`,
        type: transactions.type,
        currencyCode: transactions.currencyCode,
        total: sql<string>`COALESCE(SUM(${transactions.amountMinor}), 0)`,
      })
      .from(transactions)
      .where(
        and(
          eq(transactions.userId, authUser.id),
          gte(transactions.occurredOn, sixMonthsStartIso),
        ),
      )
      .groupBy(
        sql`DATE_TRUNC('month', ${transactions.occurredOn}::date)`,
        transactions.type,
        transactions.currencyCode,
      )
      .orderBy(sql`DATE_TRUNC('month', ${transactions.occurredOn}::date)`),

    db
      .select({
        day: transactions.occurredOn,
        type: transactions.type,
        currencyCode: transactions.currencyCode,
        total: sql<string>`COALESCE(SUM(${transactions.amountMinor}), 0)`,
      })
      .from(transactions)
      .where(
        and(
          eq(transactions.userId, authUser.id),
          gte(transactions.occurredOn, monthStartIso),
        ),
      )
      .groupBy(
        transactions.occurredOn,
        transactions.type,
        transactions.currencyCode,
      )
      .orderBy(transactions.occurredOn),

    db
      .select({
        categoryId: transactions.categoryId,
        currencyCode: transactions.currencyCode,
        name: sql<string>`COALESCE(${categories.name}, 'Uncategorized')`,
        color: sql<string>`COALESCE(${categories.color}, '#8B5CF6')`,
        total: sql<string>`COALESCE(SUM(${transactions.amountMinor}), 0)`,
      })
      .from(transactions)
      .leftJoin(categories, eq(transactions.categoryId, categories.id))
      .where(
        and(
          eq(transactions.userId, authUser.id),
          eq(transactions.type, "expense"),
          gte(transactions.occurredOn, monthStartIso),
        ),
      )
      .groupBy(
        transactions.categoryId,
        transactions.currencyCode,
        categories.name,
        categories.color,
      )
      .orderBy(desc(sql`SUM(${transactions.amountMinor})`))
      .limit(12),

    db
      .select({
        id: transactions.id,
        title: transactions.title,
        type: transactions.type,
        currencyCode: transactions.currencyCode,
        amountMinor: transactions.amountMinor,
        occurredOn: transactions.occurredOn,
        categoryName: categories.name,
        categoryColor: categories.color,
      })
      .from(transactions)
      .leftJoin(categories, eq(transactions.categoryId, categories.id))
      .where(eq(transactions.userId, authUser.id))
      .orderBy(desc(transactions.occurredOn), desc(transactions.createdAt))
      .limit(6),

    db
      .select({
        id: savingsGoals.id,
        title: savingsGoals.title,
        currencyCode: savingsGoals.currencyCode,
        currentMinor: savingsGoals.currentMinor,
        targetMinor: savingsGoals.targetMinor,
        targetDate: savingsGoals.targetDate,
        accentColor: savingsGoals.accentColor,
        status: savingsGoals.status,
      })
      .from(savingsGoals)
      .where(
        and(
          eq(savingsGoals.userId, authUser.id),
          ne(savingsGoals.status, "archived"),
        ),
      )
      .orderBy(desc(savingsGoals.createdAt)),

    db
      .select({
        direction: borrowLend.direction,
        currencyCode: borrowLend.currencyCode,
        total: sql<string>`COALESCE(SUM(${borrowLend.remainingMinor}), 0)`,
      })
      .from(borrowLend)
      .where(
        and(
          eq(borrowLend.userId, authUser.id),
          ne(borrowLend.status, "settled"),
        ),
      )
      .groupBy(borrowLend.direction, borrowLend.currencyCode),

    db
      .select({
        currencyCode: subscriptions.currencyCode,
        amountMinor: subscriptions.amountMinor,
        frequency: subscriptions.frequency,
      })
      .from(subscriptions)
      .where(
        and(
          eq(subscriptions.userId, authUser.id),
          eq(subscriptions.isActive, true),
        ),
      ),

    db
      .select({
        count: sql<string>`COUNT(*)`,
      })
      .from(notifications)
      .where(
        and(
          eq(notifications.userId, authUser.id),
          eq(notifications.isRead, false),
        ),
      ),

    listBudgetsForMonth(authUser.id, getCurrentMonthYYYYMM()),
  ]);

  // Keep separate totals per currency — never mix currencies without live FX rates
  const summaryMap = new Map<CurrencyCode, CurrencySummary>();
  const getBucket = (code: CurrencyCode): CurrencySummary => {
    let bucket = summaryMap.get(code);
    if (!bucket) {
      bucket = createEmptySummary(code);
      summaryMap.set(code, bucket);
    }
    return bucket;
  };

  getBucket(preferredCurrency);

  for (const row of monthlyTotals) {
    const bucket = getBucket(row.currencyCode as CurrencyCode);
    const total = Number(row.total);
    if (row.type === "income") bucket.monthlyIncomeMinor += total;
    if (row.type === "expense") bucket.monthlyExpenseMinor += total;
  }

  for (const row of todaySpendRows) {
    const bucket = getBucket(row.currencyCode as CurrencyCode);
    bucket.todaySpentMinor += Number(row.total);
  }

  for (const goal of goalRows) {
    const bucket = getBucket(goal.currencyCode as CurrencyCode);
    bucket.totalSavedMinor += Number(goal.currentMinor);
    bucket.totalSavingsTargetMinor += Number(goal.targetMinor);
  }

  for (const row of debtRows) {
    const bucket = getBucket(row.currencyCode as CurrencyCode);
    const total = Number(row.total);
    if (row.direction === "lent") bucket.totalLentOpenMinor += total;
    if (row.direction === "borrowed") bucket.totalBorrowedOpenMinor += total;
  }

  for (const sub of subRows) {
    const bucket = getBucket(sub.currencyCode as CurrencyCode);
    const amt = Number(sub.amountMinor);
    bucket.activeSubscriptionsCount += 1;
    if (sub.frequency === "weekly") {
      bucket.monthlySubscriptionsMinor += Math.round((amt * 52) / 12);
    } else if (sub.frequency === "yearly") {
      bucket.monthlySubscriptionsMinor += Math.round(amt / 12);
    } else {
      bucket.monthlySubscriptionsMinor += amt;
    }
  }

  for (const bucket of summaryMap.values()) {
    bucket.netBalanceMinor =
      bucket.monthlyIncomeMinor - bucket.monthlyExpenseMinor;
  }

  const currencySummaries = Array.from(summaryMap.values());
  const preferredSummary =
    summaryMap.get(preferredCurrency) ?? createEmptySummary(preferredCurrency);

  // Also include any currency present in historical 6-month trend or recent transactions
  const activeCurrencies = new Set<CurrencyCode>(
    currencySummaries.map((s) => s.currencyCode),
  );
  for (const row of trendRows) {
    activeCurrencies.add(row.currencyCode as CurrencyCode);
  }
  for (const tx of recentTxRows) {
    activeCurrencies.add(tx.currencyCode as CurrencyCode);
  }

  // Build continuous 6-month trend per active currency
  const monthKeys: string[] = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1),
    );
    monthKeys.push(
      `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`,
    );
  }

  const trendLookup = new Map<string, SpendingTrendPoint>();
  for (const code of activeCurrencies) {
    for (const month of monthKeys) {
      trendLookup.set(`${code}:${month}`, {
        month,
        currencyCode: code,
        incomeMinor: 0,
        expenseMinor: 0,
      });
    }
  }
  for (const row of trendRows) {
    const entry = trendLookup.get(`${row.currencyCode}:${row.month}`);
    if (!entry) continue;
    if (row.type === "income") entry.incomeMinor = Number(row.total);
    if (row.type === "expense") entry.expenseMinor = Number(row.total);
  }
  const spendingTrend = Array.from(trendLookup.values());

  // Build daily points across the current month so the 1M chart shows a real trend line
  const daysInWindow: string[] = [];
  const cursor = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1),
  );
  const todayUtc = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
  );
  while (cursor <= todayUtc) {
    daysInWindow.push(toIsoDate(cursor));
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  if (daysInWindow.length < 2) {
    const prevDay = new Date(todayUtc.getTime() - 86_400_000);
    daysInWindow.unshift(toIsoDate(prevDay));
  }

  const dailyLookup = new Map<string, DailyTrendPoint>();
  for (const code of activeCurrencies) {
    for (const day of daysInWindow) {
      dailyLookup.set(`${code}:${day}`, {
        day,
        currencyCode: code,
        incomeMinor: 0,
        expenseMinor: 0,
      });
    }
  }
  for (const row of dailyRows) {
    const entry = dailyLookup.get(`${row.currencyCode}:${row.day}`);
    if (!entry) continue;
    if (row.type === "income") entry.incomeMinor = Number(row.total);
    if (row.type === "expense") entry.expenseMinor = Number(row.total);
  }
  const dailyTrend = Array.from(dailyLookup.values());

  const categoryBreakdown = categoryRows.map((row) => {
    const code = row.currencyCode as CurrencyCode;
    const totalMinor = Number(row.total);
    const currencyExpenseTotal = summaryMap.get(code)?.monthlyExpenseMinor ?? 0;
    const percentage =
      currencyExpenseTotal > 0
        ? Math.round((totalMinor / currencyExpenseTotal) * 100)
        : 0;
    return {
      categoryId: row.categoryId,
      name: row.name,
      color: row.color,
      currencyCode: code,
      totalMinor,
      percentage,
    };
  });

  const activeGoal =
    goalRows.find((g) => g.status === "active") ?? goalRows[0] ?? null;

  return {
    profile: {
      id: authUser.id,
      name: authUser.name,
      email: authUser.email,
      image: authUser.image,
      emailVerified: authUser.emailVerified,
      role: authUser.role,
      currencyCode: preferredCurrency,
      monthlyBudgetLimitMinor: Number(prefs.monthlyBudgetLimitMinor),
      dailyLimitMinor: Number(prefs.dailyLimitMinor),
      universityName: prefs.universityName,
      notifyBudgetAlerts: prefs.notifyBudgetAlerts,
      notifyDebtReminders: prefs.notifyDebtReminders,
      notifyGoalMilestones: prefs.notifyGoalMilestones,
    },
    currencySummaries,
    preferredSummary,
    hasMixedCurrencies: activeCurrencies.size > 1,
    exchangeRateConfigured: false,
    spendingTrend,
    dailyTrend,
    categoryBreakdown,
    recentTransactions: recentTxRows.map((tx) => ({
      id: tx.id,
      title: tx.title,
      type: tx.type as "income" | "expense",
      currencyCode: tx.currencyCode as CurrencyCode,
      amountMinor: Number(tx.amountMinor),
      occurredOn: tx.occurredOn,
      categoryName: tx.categoryName,
      categoryColor: tx.categoryColor,
    })),
    primaryGoal: activeGoal
      ? {
          id: activeGoal.id,
          title: activeGoal.title,
          currencyCode: activeGoal.currencyCode as CurrencyCode,
          currentMinor: Number(activeGoal.currentMinor),
          targetMinor: Number(activeGoal.targetMinor),
          targetDate: activeGoal.targetDate,
          accentColor: activeGoal.accentColor,
        }
      : null,
    monthlyBudgets,
    unreadNotificationsCount: Number(unreadNotifRow[0]?.count ?? 0),
  };
}
