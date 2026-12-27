import { and, asc, eq, gte, lt, sql } from "drizzle-orm";
import {
  formatMoneyMinor,
  type BudgetItem,
  type BudgetStatus,
  type CurrencyCode,
} from "@spendify/shared";
import { db } from "../../config/db.js";
import {
  budgets,
  categories,
  notifications,
  transactions,
  userPreferences,
} from "../../db/schema/index.js";

export function getMonthDateBounds(monthYYYYMM: string) {
  const [yearStr, monthStr] = monthYYYYMM.split("-");
  const year = Number(yearStr);
  const monthIndex = Number(monthStr) - 1;
  const startDate = `${monthYYYYMM}-01`;
  const nextMonth = new Date(Date.UTC(year, monthIndex + 1, 1));
  const nextMonthStart = nextMonth.toISOString().slice(0, 10);
  return { startDate, nextMonthStart };
}

export function getCurrentMonthYYYYMM(): string {
  return new Date().toISOString().slice(0, 7);
}

export async function listBudgetsForMonth(
  userId: string,
  monthYYYYMM: string,
): Promise<BudgetItem[]> {
  const { startDate, nextMonthStart } = getMonthDateBounds(monthYYYYMM);

  const [budgetRows, spendRows] = await Promise.all([
    db
      .select({
        id: budgets.id,
        categoryId: budgets.categoryId,
        categoryName: categories.name,
        categoryColor: categories.color,
        currencyCode: budgets.currencyCode,
        limitMinor: budgets.limitMinor,
        alertThresholdPct: budgets.alertThresholdPct,
      })
      .from(budgets)
      .leftJoin(categories, eq(budgets.categoryId, categories.id))
      .where(and(eq(budgets.userId, userId), eq(budgets.month, startDate)))
      .orderBy(asc(categories.name)),

    db
      .select({
        categoryId: transactions.categoryId,
        currencyCode: transactions.currencyCode,
        total: sql<string>`COALESCE(SUM(${transactions.amountMinor}), 0)`,
      })
      .from(transactions)
      .where(
        and(
          eq(transactions.userId, userId),
          eq(transactions.type, "expense"),
          gte(transactions.occurredOn, startDate),
          lt(transactions.occurredOn, nextMonthStart),
        ),
      )
      .groupBy(transactions.categoryId, transactions.currencyCode),
  ]);

  const totalByCurrency = new Map<string, number>();
  const spendByCategoryAndCurrency = new Map<string, number>();

  for (const row of spendRows) {
    const amt = Number(row.total);
    totalByCurrency.set(
      row.currencyCode,
      (totalByCurrency.get(row.currencyCode) ?? 0) + amt,
    );
    if (row.categoryId) {
      const key = `${row.categoryId}:${row.currencyCode}`;
      spendByCategoryAndCurrency.set(
        key,
        (spendByCategoryAndCurrency.get(key) ?? 0) + amt,
      );
    }
  }

  return budgetRows.map((row) => {
    const code = row.currencyCode as CurrencyCode;
    const limitMinor = Number(row.limitMinor);
    const spentMinor = row.categoryId
      ? (spendByCategoryAndCurrency.get(`${row.categoryId}:${code}`) ?? 0)
      : (totalByCurrency.get(code) ?? 0);
    const remainingMinor = limitMinor - spentMinor;
    const percentage =
      limitMinor > 0 ? Math.round((spentMinor / limitMinor) * 100) : 0;

    let status: BudgetStatus = "ok";
    if (percentage >= 100) {
      status = "exceeded";
    } else if (percentage >= row.alertThresholdPct) {
      status = "warning";
    }

    return {
      id: row.id,
      categoryId: row.categoryId,
      categoryName: row.categoryName ?? "Overall Monthly Budget",
      categoryColor: row.categoryColor ?? "#8B5CF6",
      month: monthYYYYMM,
      currencyCode: code,
      limitMinor,
      spentMinor,
      remainingMinor,
      percentage,
      alertThresholdPct: row.alertThresholdPct,
      status,
    };
  });
}

export async function evaluateBudgetAlerts(
  userId: string,
  monthYYYYMM: string,
): Promise<void> {
  const [prefs] = await db
    .select({ notifyBudgetAlerts: userPreferences.notifyBudgetAlerts })
    .from(userPreferences)
    .where(eq(userPreferences.userId, userId))
    .limit(1);

  if (prefs && !prefs.notifyBudgetAlerts) {
    return;
  }

  const items = await listBudgetsForMonth(userId, monthYYYYMM);
  for (const item of items) {
    if (item.status === "ok") continue;

    const isExceeded = item.status === "exceeded";
    const type = isExceeded ? "budget_exceeded" : "budget_warning";
    const dedupeKey = `budget:${item.id}:${monthYYYYMM}:${item.status}`;
    const title = isExceeded
      ? `${item.categoryName} budget exceeded`
      : `${item.categoryName} budget near limit`;
    const message = isExceeded
      ? `You spent ${formatMoneyMinor(item.spentMinor, item.currencyCode)} of your ${formatMoneyMinor(item.limitMinor, item.currencyCode)} limit for ${monthYYYYMM}.`
      : `You have reached ${item.percentage}% of your ${formatMoneyMinor(item.limitMinor, item.currencyCode)} ${item.categoryName} budget for ${monthYYYYMM}.`;

    await db
      .insert(notifications)
      .values({
        userId,
        type,
        title,
        message,
        entityType: "budget",
        entityId: item.id,
        dedupeKey,
      })
      .onConflictDoNothing();
  }
}
