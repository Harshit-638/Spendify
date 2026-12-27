import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart as RechartsPieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  PieChart,
  TrendingUp,
} from "lucide-react";
import {
  CURRENCY_META,
  formatMoneyMinor,
  type CurrencyCode,
} from "@spendify/shared";
import { spendifyApi } from "../lib/api";
import { useSession } from "../lib/auth-client";
import { formatShortMonth } from "../lib/format";

export function AnalyticsPage() {
  const { data: session } = useSession();
  const { data, isPending, isError, error } = useQuery({
    queryKey: ["dashboard-overview"],
    queryFn: spendifyApi.getDashboardOverview,
    enabled: Boolean(session?.user),
    staleTime: 30_000,
  });

  const [selectedCurrency, setSelectedCurrency] =
    useState<CurrencyCode | null>(null);

  useEffect(() => {
    if (data?.profile.currencyCode) {
      setSelectedCurrency(data.profile.currencyCode);
    }
  }, [data?.profile.currencyCode]);

  if (isPending) {
    return (
      <div className="space-y-6">
        <div className="h-9 w-56 animate-pulse rounded-xl bg-[var(--surface-elevated)]" />
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="lunar-card h-80 animate-pulse rounded-2xl lg:col-span-7" />
          <div className="lunar-card h-80 animate-pulse rounded-2xl lg:col-span-5" />
        </div>
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="lunar-card rounded-2xl p-6 text-sm text-[var(--negative)]">
        {error instanceof Error ? error.message : "Could not load analytics."}
      </div>
    );
  }

  const activeCurrency = selectedCurrency ?? data.profile.currencyCode;
  const activeMeta = CURRENCY_META[activeCurrency] ?? CURRENCY_META.INR;

  const activeSummary =
    data.currencySummaries.find((s) => s.currencyCode === activeCurrency) ??
    data.preferredSummary;

  const trendPoints = data.spendingTrend
    .filter((p) => p.currencyCode === activeCurrency)
    .map((p) => ({
      month: formatShortMonth(p.month),
      income: p.incomeMinor / activeMeta.minorFactor,
      expense: p.expenseMinor / activeMeta.minorFactor,
    }));

  const categories = data.categoryBreakdown.filter(
    (c) => c.currencyCode === activeCurrency,
  );
  const categoryTotalMinor = categories.reduce(
    (sum, item) => sum + item.totalMinor,
    0,
  );

  const budgets = data.monthlyBudgets.filter(
    (b) => b.currencyCode === activeCurrency,
  );

  const savingsRatePct =
    activeSummary.monthlyIncomeMinor > 0
      ? Math.round(
          ((activeSummary.monthlyIncomeMinor -
            activeSummary.monthlyExpenseMinor) /
            activeSummary.monthlyIncomeMinor) *
            100,
        )
      : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
            Financial Analytics
          </h1>
          <p className="mt-0.5 text-sm text-[var(--text-muted)]">
            Real income vs. expense comparisons, category shares, and budget
            health for {activeCurrency}.
          </p>
        </div>

        {data.currencySummaries.length > 1 ? (
          <div className="flex flex-wrap gap-2">
            {data.currencySummaries.map((bucket) => (
              <button
                key={bucket.currencyCode}
                type="button"
                aria-pressed={activeCurrency === bucket.currencyCode}
                onClick={() => setSelectedCurrency(bucket.currencyCode)}
                className="rounded-xl border px-3 py-1.5 font-mono-num text-xs font-medium transition-colors"
                style={
                  activeCurrency === bucket.currencyCode
                    ? {
                        backgroundColor: "var(--accent-primary-soft)",
                        borderColor: "var(--border-strong)",
                        color: "var(--text-primary)",
                      }
                    : {
                        backgroundColor: "var(--surface-card)",
                        borderColor: "var(--border-subtle)",
                        color: "var(--text-muted)",
                      }
                }
              >
                {bucket.currencyCode}
              </button>
            ))}
          </div>
        ) : null}
      </div>

      {/* Key Metrics */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="lunar-card rounded-2xl p-5">
          <p className="text-xs font-medium text-[var(--text-muted)]">
            Total Income ({activeCurrency})
          </p>
          <p className="mt-2 font-mono-num text-2xl font-semibold text-[var(--positive)]">
            {formatMoneyMinor(activeSummary.monthlyIncomeMinor, activeCurrency)}
          </p>
        </div>
        <div className="lunar-card rounded-2xl p-5">
          <p className="text-xs font-medium text-[var(--text-muted)]">
            Total Expenses ({activeCurrency})
          </p>
          <p className="mt-2 font-mono-num text-2xl font-semibold text-[var(--negative)]">
            {formatMoneyMinor(activeSummary.monthlyExpenseMinor, activeCurrency)}
          </p>
        </div>
        <div className="lunar-card rounded-2xl p-5">
          <p className="text-xs font-medium text-[var(--text-muted)]">
            Net Amount ({activeCurrency})
          </p>
          <p
            className="mt-2 font-mono-num text-2xl font-semibold"
            style={{
              color:
                activeSummary.netBalanceMinor >= 0
                  ? "var(--text-primary)"
                  : "var(--negative)",
            }}
          >
            {formatMoneyMinor(activeSummary.netBalanceMinor, activeCurrency)}
          </p>
        </div>
        <div className="lunar-card rounded-2xl p-5">
          <p className="text-xs font-medium text-[var(--text-muted)]">
            Monthly Net Savings Rate
          </p>
          <p
            className="mt-2 font-mono-num text-2xl font-semibold"
            style={{
              color:
                savingsRatePct !== null && savingsRatePct < 0
                  ? "var(--negative)"
                  : "var(--accent-primary)",
            }}
          >
            {savingsRatePct !== null ? `${savingsRatePct}%` : "No income logged"}
          </p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Income vs Expenses Monthly Bar Chart */}
        <section className="lunar-card rounded-2xl p-5 sm:p-6 lg:col-span-7">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-[var(--accent-primary)]" />
              <h2 className="text-base font-semibold text-[var(--text-primary)]">
                Income vs. Expenses ({activeCurrency})
              </h2>
            </div>
            <div className="flex items-center gap-3 text-xs text-[var(--text-secondary)]">
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ backgroundColor: "var(--positive)" }}
                />
                Income
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ backgroundColor: "var(--accent-secondary)" }}
                />
                Expenses
              </span>
            </div>
          </div>

          {!trendPoints.some((p) => p.income > 0 || p.expense > 0) ? (
            <div
              className="flex h-64 flex-col items-center justify-center rounded-xl border border-dashed px-4 text-center"
              style={{ borderColor: "var(--border-subtle)" }}
            >
              <TrendingUp className="h-6 w-6 text-[var(--text-muted)]" />
              <p className="mt-2 text-sm font-medium text-[var(--text-primary)]">
                No {activeCurrency} trend history yet
              </p>
              <p className="mt-1 text-xs text-[var(--text-muted)]">
                Log transactions in {activeCurrency} to compare income and
                spending month over month.
              </p>
            </div>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={trendPoints}
                  margin={{ top: 8, right: 8, left: -12, bottom: 0 }}
                >
                  <CartesianGrid
                    stroke="var(--chart-grid)"
                    strokeDasharray="3 3"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="month"
                    stroke="var(--chart-axis)"
                    fontSize={12}
                    tickLine={false}
                    axisLine={false}
                  />
                  <YAxis
                    stroke="var(--chart-axis)"
                    fontSize={12}
                    tickLine={false}
                    axisLine={false}
                  />
                  <Tooltip
                    formatter={(value) =>
                      formatMoneyMinor(
                        Math.round(Number(value ?? 0) * activeMeta.minorFactor),
                        activeCurrency,
                      )
                    }
                    contentStyle={{
                      backgroundColor: "var(--chart-tooltip-bg)",
                      border: "1px solid var(--chart-tooltip-border)",
                      borderRadius: "12px",
                      color: "var(--text-primary)",
                      fontSize: "12px",
                    }}
                  />
                  <Bar
                    dataKey="income"
                    name="Income"
                    fill="var(--positive)"
                    radius={[6, 6, 0, 0]}
                  />
                  <Bar
                    dataKey="expense"
                    name="Expenses"
                    fill="var(--accent-secondary)"
                    radius={[6, 6, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        {/* Category Donut */}
        <section className="lunar-card rounded-2xl p-5 sm:p-6 lg:col-span-5">
          <div className="mb-4 flex items-center gap-2">
            <PieChart className="h-4 w-4 text-[var(--accent-secondary)]" />
            <h2 className="text-base font-semibold text-[var(--text-primary)]">
              Category Distribution ({activeCurrency})
            </h2>
          </div>

          {!categories.length ? (
            <div
              className="flex h-64 flex-col items-center justify-center rounded-xl border border-dashed px-4 text-center"
              style={{ borderColor: "var(--border-subtle)" }}
            >
              <p className="text-sm font-medium text-[var(--text-primary)]">
                No {activeCurrency} expenses this month
              </p>
              <p className="mt-1 text-xs text-[var(--text-muted)]">
                Expenses grouped by category will populate your donut breakdown.
              </p>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-4 sm:flex-row lg:flex-col">
              <div className="relative h-48 w-48 shrink-0">
                <ResponsiveContainer width="100%" height="100%">
                  <RechartsPieChart>
                    <Pie
                      data={categories}
                      dataKey="totalMinor"
                      nameKey="name"
                      innerRadius={56}
                      outerRadius={80}
                      paddingAngle={3}
                      stroke="none"
                      isAnimationActive={false}
                    >
                      {categories.map((entry) => (
                        <Cell
                          key={`${entry.categoryId ?? entry.name}`}
                          fill={entry.color}
                        />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(value) =>
                        formatMoneyMinor(Number(value ?? 0), activeCurrency)
                      }
                      contentStyle={{
                        backgroundColor: "var(--chart-tooltip-bg)",
                        border: "1px solid var(--chart-tooltip-border)",
                        borderRadius: "12px",
                        color: "var(--text-primary)",
                        fontSize: "12px",
                      }}
                    />
                  </RechartsPieChart>
                </ResponsiveContainer>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                  <span className="text-[11px] text-[var(--text-muted)]">
                    Total spent
                  </span>
                  <span className="font-mono-num text-sm font-semibold text-[var(--text-primary)]">
                    {formatMoneyMinor(categoryTotalMinor, activeCurrency)}
                  </span>
                </div>
              </div>

              <ul className="w-full space-y-2">
                {categories.map((cat) => (
                  <li
                    key={`${cat.categoryId ?? cat.name}`}
                    className="flex items-center justify-between text-xs"
                  >
                    <span className="flex items-center gap-2 font-medium text-[var(--text-secondary)]">
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: cat.color }}
                      />
                      {cat.name}
                    </span>
                    <span className="font-mono-num text-[var(--text-primary)]">
                      {formatMoneyMinor(cat.totalMinor, cat.currencyCode)} (
                      {cat.percentage}%)
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      </div>

      {/* Budget Performance */}
      <section className="lunar-card rounded-2xl p-5 sm:p-6">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-base font-semibold text-[var(--text-primary)]">
            Budget Performance ({activeCurrency})
          </h2>
          <Link
            to="/budgets"
            className="text-xs font-medium text-[var(--accent-primary)] hover:underline"
          >
            Manage budgets
          </Link>
        </div>

        {!budgets.length ? (
          <p className="text-xs text-[var(--text-muted)]">
            No {activeCurrency} monthly budgets configured for this month.
          </p>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {budgets.map((budget) => (
              <div
                key={budget.id}
                className="spendify-surface-subtle rounded-xl p-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-sm font-medium text-[var(--text-primary)]">
                    {budget.categoryName}
                  </span>
                  <span
                    className="inline-flex items-center gap-1 text-xs font-semibold"
                    style={{
                      color:
                        budget.status === "exceeded"
                          ? "var(--negative)"
                          : budget.status === "warning"
                            ? "var(--warning)"
                            : "var(--positive)",
                    }}
                  >
                    {budget.status === "ok" ? (
                      <CheckCircle2 className="h-3.5 w-3.5" />
                    ) : (
                      <AlertTriangle className="h-3.5 w-3.5" />
                    )}
                    {budget.percentage}%
                  </span>
                </div>
                <div
                  className="mt-2.5 h-2 overflow-hidden rounded-full"
                  style={{ backgroundColor: "var(--bg-subtle)" }}
                >
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${Math.min(100, budget.percentage)}%`,
                      backgroundColor:
                        budget.status === "exceeded"
                          ? "var(--negative)"
                          : budget.status === "warning"
                            ? "var(--warning)"
                            : "var(--positive)",
                    }}
                  />
                </div>
                <p className="mt-2 font-mono-num text-xs text-[var(--text-muted)]">
                  {formatMoneyMinor(budget.spentMinor, budget.currencyCode)} of{" "}
                  {formatMoneyMinor(budget.limitMinor, budget.currencyCode)}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Savings Progress Summary */}
      <section className="lunar-card rounded-2xl p-5 sm:p-6">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-base font-semibold text-[var(--text-primary)]">
            Savings Progress ({activeCurrency})
          </h2>
          <Link
            to="/goals"
            className="text-xs font-medium text-[var(--accent-primary)] hover:underline"
          >
            Manage goals
          </Link>
        </div>

        {activeSummary.totalSavingsTargetMinor <= 0 ? (
          <p className="text-xs text-[var(--text-muted)]">
            No {activeCurrency} savings goals set yet. Create a savings goal to
            track deposits toward your targets.
          </p>
        ) : (
          <div className="space-y-2">
            <div className="flex items-baseline justify-between gap-2 text-sm">
              <span className="font-mono-num font-semibold text-[var(--text-primary)]">
                {formatMoneyMinor(activeSummary.totalSavedMinor, activeCurrency)}
                <span className="ml-1.5 text-xs font-normal text-[var(--text-muted)]">
                  of{" "}
                  {formatMoneyMinor(
                    activeSummary.totalSavingsTargetMinor,
                    activeCurrency,
                  )}
                </span>
              </span>
              <span className="font-mono-num text-xs font-semibold text-[var(--positive)]">
                {Math.min(
                  100,
                  Math.round(
                    (activeSummary.totalSavedMinor /
                      activeSummary.totalSavingsTargetMinor) *
                      100,
                  ),
                )}
                %
              </span>
            </div>
            <div
              className="h-2.5 overflow-hidden rounded-full"
              style={{ backgroundColor: "var(--surface-elevated)" }}
            >
              <div
                className="h-full rounded-full"
                style={{
                  width: `${Math.min(
                    100,
                    Math.round(
                      (activeSummary.totalSavedMinor /
                        activeSummary.totalSavingsTargetMinor) *
                        100,
                    ),
                  )}%`,
                  backgroundColor: "var(--positive)",
                }}
              />
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
