import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  Area,
  AreaChart,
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
  ArrowDownLeft,
  ArrowUpRight,
  Calendar,
  CalendarClock,
  CheckCircle2,
  Globe2,
  PieChart,
  PiggyBank,
  Plus,
  RefreshCw,
  SlidersHorizontal,
  Target,
  TrendingUp,
  Wallet,
} from "lucide-react";
import {
  CURRENCY_META,
  formatMoneyMinor,
  type CurrencyCode,
} from "@spendify/shared";
import { TransactionModal } from "../components/transactions/TransactionModal";
import { spendifyApi } from "../lib/api";
import { useSession } from "../lib/auth-client";
import { formatDisplayDate } from "../lib/format";
import { useResolvedTheme } from "../lib/theme-context";

function formatShortMonth(yyyyMm: string): string {
  const [yearStr, monthStr] = yyyyMm.split("-");
  const date = new Date(
    Date.UTC(Number(yearStr), Math.max(0, Number(monthStr) - 1), 1),
  );
  return date.toLocaleDateString("en-US", { month: "short", timeZone: "UTC" });
}

export function DashboardPage() {
  const { data: session } = useSession();
  const resolvedTheme = useResolvedTheme();
  const isDark = resolvedTheme === "dark";

  const { data, isPending, isError, error, refetch, isFetching } = useQuery({
    queryKey: ["dashboard-overview"],
    queryFn: spendifyApi.getDashboardOverview,
    enabled: Boolean(session?.user),
    staleTime: 30_000,
  });

  const [selectedChartCurrency, setSelectedChartCurrency] =
    useState<CurrencyCode | null>(null);
  const [trendRange, setTrendRange] = useState<"6M" | "3M">("6M");
  const [quickAddOpen, setQuickAddOpen] = useState(false);

  useEffect(() => {
    if (data?.profile.currencyCode) {
      setSelectedChartCurrency(data.profile.currencyCode);
    }
  }, [data?.profile.currencyCode]);

  if (isPending) {
    return (
      <div
        role="status"
        aria-busy="true"
        aria-label="Loading dashboard overview"
        className="space-y-6"
      >
        <div className="lunar-card h-44 animate-pulse rounded-2xl p-6" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className="lunar-card h-32 animate-pulse rounded-2xl p-5"
            />
          ))}
        </div>
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="lunar-card h-80 animate-pulse rounded-2xl lg:col-span-7" />
          <div className="lunar-card h-80 animate-pulse rounded-2xl lg:col-span-5" />
        </div>
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="lunar-card rounded-2xl p-8 text-center">
        <h1 className="text-lg font-semibold text-[var(--text-primary)]">
          Unable to load your dashboard
        </h1>
        <p className="mt-2 text-sm text-[var(--text-secondary)]">
          {error instanceof Error
            ? error.message
            : "Could not retrieve your financial overview."}
        </p>
        <button
          type="button"
          onClick={() => refetch()}
          className="spendify-btn-primary mt-5 inline-flex min-h-11 items-center gap-2 rounded-xl px-4 text-sm font-medium"
        >
          <RefreshCw className="h-4 w-4" />
          <span>Retry</span>
        </button>
      </div>
    );
  }

  const {
    profile,
    currencySummaries,
    preferredSummary,
    hasMixedCurrencies,
    spendingTrend,
    categoryBreakdown,
    recentTransactions,
    primaryGoal,
    monthlyBudgets,
  } = data;

  const preferredCurrency = profile.currencyCode;
  const activeCurrency = selectedChartCurrency ?? preferredCurrency;
  const activeCurrencyMeta =
    CURRENCY_META[activeCurrency] ?? CURRENCY_META.INR;

  const activeTrendPoints = spendingTrend.filter(
    (p) => p.currencyCode === activeCurrency,
  );
  const slicedTrendPoints =
    trendRange === "3M" ? activeTrendPoints.slice(-3) : activeTrendPoints;

  const hasTrendActivity = slicedTrendPoints.some(
    (p) => p.incomeMinor > 0 || p.expenseMinor > 0,
  );

  const activeCategories = categoryBreakdown.filter(
    (c) => c.currencyCode === activeCurrency,
  );
  const activeCategoryTotalMinor = activeCategories.reduce(
    (sum, cat) => sum + cat.totalMinor,
    0,
  );

  const dailyPct =
    profile.dailyLimitMinor > 0
      ? Math.min(
          100,
          Math.round(
            (preferredSummary.todaySpentMinor / profile.dailyLimitMinor) * 100,
          ),
        )
      : 0;

  const chartData = slicedTrendPoints.map((point) => ({
    label: formatShortMonth(point.month),
    income: point.incomeMinor / activeCurrencyMeta.minorFactor,
    expense: point.expenseMinor / activeCurrencyMeta.minorFactor,
  }));

  const currentDateLabel = new Date().toLocaleDateString("en-US", {
    weekday: "short",
    month: "long",
    day: "numeric",
    year: "numeric",
  });

  const primaryGoalPct =
    primaryGoal && primaryGoal.targetMinor > 0
      ? Math.min(
          100,
          Math.round((primaryGoal.currentMinor / primaryGoal.targetMinor) * 100),
        )
      : 0;

  const incomeStroke = isDark ? "#34D399" : "#15803D";
  const expenseStroke = isDark ? "#8B5CF6" : "#6D4AFF";

  return (
    <div className="space-y-6">
      {/* Layered Nature Landscape Hero Header */}
      <section
        aria-label="Welcome overview"
        className="lunar-card relative overflow-hidden rounded-2xl"
      >
        {/* Layer 1: Authentic Landscape Photography */}
        <img
          src={
            isDark
              ? "/landscapes/night-mountains.webp"
              : "/landscapes/dolomites-sunrise.webp"
          }
          alt={
            isDark
              ? "Snowy alpine mountains beneath northern lights and starry sky"
              : "Dolomites alpine peaks bathed in golden morning sunrise"
          }
          width={1440}
          height={900}
          fetchPriority="high"
          decoding="async"
          className="absolute inset-0 h-full w-full object-cover object-[50%_42%]"
        />

        {/* Layer 2: Readability Scrim Overlay */}
        <div
          aria-hidden="true"
          className="absolute inset-0"
          style={{
            background: isDark
              ? "linear-gradient(96deg, rgba(6, 9, 20, 0.90) 0%, rgba(10, 16, 36, 0.72) 55%, rgba(6, 9, 20, 0.42) 100%)"
              : "linear-gradient(96deg, rgba(255, 252, 247, 0.92) 0%, rgba(255, 248, 240, 0.74) 55%, rgba(255, 247, 238, 0.34) 100%)",
          }}
        />

        {/* Foreground Content */}
        <div className="relative z-10 flex flex-col justify-between gap-5 p-5 sm:p-7 lg:flex-row lg:items-center">
          <div className="max-w-xl space-y-2">
            <div className="inline-flex flex-wrap items-center gap-2 text-xs font-medium text-[var(--text-secondary)]">
              <span
                className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1"
                style={{
                  borderColor: "var(--border-subtle)",
                  backgroundColor: "var(--surface-card)",
                }}
              >
                <Calendar className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                <span>{currentDateLabel}</span>
              </span>
              {profile.universityName ? (
                <span
                  className="rounded-full border px-2.5 py-1"
                  style={{
                    borderColor: "var(--border-subtle)",
                    backgroundColor: "var(--surface-card)",
                  }}
                >
                  {profile.universityName}
                </span>
              ) : null}
            </div>

            <h1 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-3xl">
              {profile.name.split(" ")[0]}&apos;s{" "}
              {isDark ? "Moonlight" : "Sunrise"} Overview
            </h1>

            <p className="text-sm text-[var(--text-secondary)]">
              Everything you spent, budgeted, and saved in{" "}
              <span className="font-medium text-[var(--text-primary)]">
                {CURRENCY_META[preferredCurrency]?.name} ({preferredCurrency})
              </span>
              .
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => refetch()}
              disabled={isFetching}
              className="spendify-btn-secondary inline-flex min-h-10 items-center gap-2 whitespace-nowrap rounded-xl px-3.5 text-xs font-medium disabled:opacity-60"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${isFetching ? "animate-spin" : ""}`}
              />
              <span>Refresh</span>
            </button>
            <Link
              to="/settings"
              className="spendify-btn-secondary inline-flex min-h-10 items-center gap-2 whitespace-nowrap rounded-xl px-3.5 text-xs font-medium"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span>Limits &amp; Currency</span>
            </Link>
            <button
              type="button"
              onClick={() => setQuickAddOpen(true)}
              className="spendify-btn-primary inline-flex min-h-10 items-center gap-1.5 whitespace-nowrap rounded-xl px-4 text-xs font-semibold shadow-sm"
            >
              <Plus className="h-4 w-4" />
              <span>Add Transaction</span>
            </button>
          </div>
        </div>
      </section>

      {/* Multi-currency separation notice */}
      {hasMixedCurrencies ? (
        <section
          aria-label="Per-currency totals"
          className="lunar-card rounded-2xl p-4"
          style={{ borderColor: "var(--border-strong)" }}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs font-medium text-[var(--accent-primary)]">
              <Globe2 className="h-4 w-4 shrink-0" />
              <span>
                Multiple currencies detected — live exchange rates are
                unavailable, so totals are displayed separately per currency
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              {currencySummaries.map((bucket) => (
                <button
                  key={bucket.currencyCode}
                  type="button"
                  aria-pressed={activeCurrency === bucket.currencyCode}
                  onClick={() => setSelectedChartCurrency(bucket.currencyCode)}
                  className="rounded-lg border px-2.5 py-1 font-mono-num text-xs transition-colors"
                  style={
                    activeCurrency === bucket.currencyCode
                      ? {
                          borderColor: "var(--border-strong)",
                          backgroundColor: "var(--accent-primary-soft)",
                          color: "var(--text-primary)",
                        }
                      : {
                          borderColor: "var(--border-subtle)",
                          backgroundColor: "var(--surface-elevated)",
                          color: "var(--text-secondary)",
                        }
                  }
                >
                  {bucket.currencyCode}:{" "}
                  {formatMoneyMinor(
                    bucket.netBalanceMinor,
                    bucket.currencyCode,
                  )}
                </button>
              ))}
            </div>
          </div>
        </section>
      ) : null}

      {/* Top 4 Financial Overview Cards (Equal Height & Alignment) */}
      <section
        aria-label="Financial summary"
        className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
      >
        <div className="lunar-card lunar-card-interactive flex h-full flex-col justify-between rounded-2xl p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[var(--text-muted)]">
              Total Balance ({preferredCurrency})
            </span>
            <span
              className="flex h-8 w-8 items-center justify-center rounded-xl"
              style={{
                backgroundColor: "var(--accent-primary-soft)",
                color: "var(--accent-primary)",
              }}
            >
              <Wallet className="h-4 w-4" strokeWidth={1.8} />
            </span>
          </div>
          <div className="mt-3">
            <p
              className="font-mono-num text-2xl font-semibold"
              style={{
                color:
                  preferredSummary.netBalanceMinor >= 0
                    ? "var(--text-primary)"
                    : "var(--negative)",
              }}
            >
              {formatMoneyMinor(
                preferredSummary.netBalanceMinor,
                preferredCurrency,
              )}
            </p>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              Left over after spending this month
            </p>
          </div>
        </div>

        <div className="lunar-card lunar-card-interactive flex h-full flex-col justify-between rounded-2xl p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[var(--text-muted)]">
              Monthly Income ({preferredCurrency})
            </span>
            <span
              className="flex h-8 w-8 items-center justify-center rounded-xl"
              style={{
                backgroundColor: "var(--positive-soft)",
                color: "var(--positive)",
              }}
            >
              <ArrowDownLeft className="h-4 w-4" strokeWidth={1.8} />
            </span>
          </div>
          <div className="mt-3">
            <p className="font-mono-num text-2xl font-semibold text-[var(--positive)]">
              {formatMoneyMinor(
                preferredSummary.monthlyIncomeMinor,
                preferredCurrency,
              )}
            </p>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              Allowance, stipends &amp; part-time pay
            </p>
          </div>
        </div>

        <div className="lunar-card lunar-card-interactive flex h-full flex-col justify-between rounded-2xl p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[var(--text-muted)]">
              Monthly Expenses ({preferredCurrency})
            </span>
            <span
              className="flex h-8 w-8 items-center justify-center rounded-xl"
              style={{
                backgroundColor: "var(--accent-secondary-soft)",
                color: "var(--accent-secondary)",
              }}
            >
              <ArrowUpRight className="h-4 w-4" strokeWidth={1.8} />
            </span>
          </div>
          <div className="mt-3">
            <p className="font-mono-num text-2xl font-semibold text-[var(--text-primary)]">
              {formatMoneyMinor(
                preferredSummary.monthlyExpenseMinor,
                preferredCurrency,
              )}
            </p>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              {profile.monthlyBudgetLimitMinor > 0
                ? `Monthly cap: ${formatMoneyMinor(profile.monthlyBudgetLimitMinor, preferredCurrency)}`
                : "Set an overall cap in Settings"}
            </p>
          </div>
        </div>

        <div className="lunar-card lunar-card-interactive flex h-full flex-col justify-between rounded-2xl p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[var(--text-muted)]">
              Savings ({preferredCurrency})
            </span>
            <span
              className="flex h-8 w-8 items-center justify-center rounded-xl"
              style={{
                backgroundColor: "var(--accent-primary-soft)",
                color: "var(--accent-primary)",
              }}
            >
              <PiggyBank className="h-4 w-4" strokeWidth={1.8} />
            </span>
          </div>
          <div className="mt-3">
            <p className="font-mono-num text-2xl font-semibold text-[var(--text-primary)]">
              {formatMoneyMinor(
                preferredSummary.totalSavedMinor,
                preferredCurrency,
              )}
            </p>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              {preferredSummary.totalSavingsTargetMinor > 0
                ? `Goal target: ${formatMoneyMinor(preferredSummary.totalSavingsTargetMinor, preferredCurrency)}`
                : "Start your first goal anytime"}
            </p>
          </div>
        </div>
      </section>

      {/* Main Analytics & Breakdown Row */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Spending Overview Area Chart */}
        <section className="lunar-card flex h-full flex-col rounded-2xl p-5 sm:p-6 lg:col-span-7">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-[var(--accent-primary)]" />
              <h2 className="text-base font-semibold text-[var(--text-primary)]">
                Spending Overview ({activeCurrency})
              </h2>
            </div>

            <div className="flex items-center gap-4">
              <div className="hidden items-center gap-3 text-xs text-[var(--text-secondary)] sm:flex">
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: incomeStroke }}
                  />
                  Income
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: expenseStroke }}
                  />
                  Spending
                </span>
              </div>

              <div
                role="group"
                aria-label="Chart range"
                className="inline-flex rounded-xl border p-0.5"
                style={{
                  borderColor: "var(--border-subtle)",
                  backgroundColor: "var(--surface-elevated)",
                }}
              >
                {(["3M", "6M"] as const).map((range) => (
                  <button
                    key={range}
                    type="button"
                    aria-pressed={trendRange === range}
                    onClick={() => setTrendRange(range)}
                    className="rounded-lg px-2.5 py-1 text-xs font-medium transition-colors"
                    style={
                      trendRange === range
                        ? {
                            backgroundColor: "var(--surface-card-strong)",
                            color: "var(--text-primary)",
                          }
                        : { color: "var(--text-muted)" }
                    }
                  >
                    {range}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="relative h-64 w-full flex-1">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={chartData}
                margin={{ top: 8, right: 8, left: -16, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="incomeGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={incomeStroke} stopOpacity={0.3} />
                    <stop offset="95%" stopColor={incomeStroke} stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="expenseGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop
                      offset="5%"
                      stopColor={expenseStroke}
                      stopOpacity={0.32}
                    />
                    <stop offset="95%" stopColor={expenseStroke} stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  stroke="var(--chart-grid)"
                  strokeDasharray="3 3"
                  vertical={false}
                />
                <XAxis
                  dataKey="label"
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
                      Math.round(
                        Number(value ?? 0) * activeCurrencyMeta.minorFactor,
                      ),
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
                <Area
                  type="monotone"
                  dataKey="income"
                  name={`Income (${activeCurrency})`}
                  stroke={incomeStroke}
                  strokeWidth={2}
                  fill="url(#incomeGrad)"
                />
                <Area
                  type="monotone"
                  dataKey="expense"
                  name={`Spending (${activeCurrency})`}
                  stroke={expenseStroke}
                  strokeWidth={2}
                  fill="url(#expenseGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>

            {!hasTrendActivity ? (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-4">
                <div
                  className="lunar-card rounded-xl px-4 py-2.5 text-center text-xs text-[var(--text-secondary)]"
                  style={{ backgroundColor: "var(--surface-card-strong)" }}
                >
                  No {activeCurrency} money movement yet. Add your first income
                  or expense to see your monthly trend.
                </div>
              </div>
            ) : null}
          </div>
        </section>

        {/* Category Breakdown Donut */}
        <section className="lunar-card flex h-full flex-col rounded-2xl p-5 sm:p-6 lg:col-span-5">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <PieChart className="h-4 w-4 text-[var(--accent-secondary)]" />
              <h2 className="text-base font-semibold text-[var(--text-primary)]">
                Where Your Money Goes ({activeCurrency})
              </h2>
            </div>
            <Link
              to="/analytics"
              className="text-xs font-medium text-[var(--accent-primary)] hover:underline"
            >
              Full analytics
            </Link>
          </div>

          {!activeCategories.length ? (
            <div
              className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed px-4 py-8 text-center"
              style={{ borderColor: "var(--border-subtle)" }}
            >
              <p className="text-sm font-medium text-[var(--text-primary)]">
                No {activeCurrency} spending this month
              </p>
              <p className="mt-1 max-w-xs text-xs leading-relaxed text-[var(--text-muted)]">
                Student categories like Food &amp; Mess, Hostel &amp; Rent, and
                Transit will appear here once you log an expense.
              </p>
            </div>
          ) : (
            <div className="flex flex-1 flex-col items-center justify-center gap-4 sm:flex-row lg:flex-col xl:flex-row">
              <div className="relative h-40 w-40 shrink-0">
                <ResponsiveContainer width="100%" height="100%">
                  <RechartsPieChart>
                    <Pie
                      data={activeCategories}
                      dataKey="totalMinor"
                      nameKey="name"
                      innerRadius={48}
                      outerRadius={68}
                      paddingAngle={3}
                      stroke="none"
                      isAnimationActive={false}
                    >
                      {activeCategories.map((cat) => (
                        <Cell
                          key={`${cat.categoryId ?? cat.name}-${cat.currencyCode}`}
                          fill={cat.color}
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
                  <span className="text-[10px] font-medium text-[var(--text-muted)]">
                    Total spent
                  </span>
                  <span className="font-mono-num text-xs font-semibold text-[var(--text-primary)]">
                    {formatMoneyMinor(activeCategoryTotalMinor, activeCurrency)}
                  </span>
                </div>
              </div>

              <ul className="w-full space-y-2.5">
                {activeCategories.slice(0, 5).map((cat) => (
                  <li
                    key={`${cat.categoryId ?? cat.name}-${cat.currencyCode}`}
                    className="flex items-center justify-between gap-2 text-xs"
                  >
                    <span className="flex min-w-0 items-center gap-2 font-medium text-[var(--text-secondary)]">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: cat.color }}
                      />
                      <span className="truncate">{cat.name}</span>
                    </span>
                    <span className="font-mono-num shrink-0 text-[var(--text-primary)]">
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

      {/* Bottom Row: Equal-Height Student Finance Sections */}
      <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-4">
        {/* Daily Spending Limit */}
        <section className="lunar-card flex h-full flex-col justify-between rounded-2xl p-5">
          <div>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CalendarClock className="h-4 w-4 text-[var(--accent-primary)]" />
                <h2 className="text-base font-semibold text-[var(--text-primary)]">
                  Daily Pocket Limit
                </h2>
              </div>
              <Link
                to="/settings"
                className="text-xs font-medium text-[var(--accent-primary)] hover:underline"
              >
                Edit
              </Link>
            </div>

            <div className="mt-4 space-y-3">
              <div className="flex items-baseline justify-between gap-2">
                <span className="font-mono-num text-2xl font-semibold text-[var(--text-primary)]">
                  {formatMoneyMinor(
                    preferredSummary.todaySpentMinor,
                    preferredCurrency,
                  )}
                </span>
                <span className="font-mono-num text-xs text-[var(--text-muted)]">
                  {profile.dailyLimitMinor > 0
                    ? `of ${formatMoneyMinor(profile.dailyLimitMinor, preferredCurrency)}`
                    : "No daily limit"}
                </span>
              </div>

              <div
                role="progressbar"
                aria-label="Daily spending progress"
                aria-valuenow={dailyPct}
                aria-valuemin={0}
                aria-valuemax={100}
                className="h-2.5 overflow-hidden rounded-full"
                style={{ backgroundColor: "var(--surface-elevated)" }}
              >
                <div
                  className="h-full rounded-full transition-[width] duration-300"
                  style={{
                    width: `${dailyPct}%`,
                    backgroundColor:
                      dailyPct >= 100
                        ? "var(--negative)"
                        : dailyPct >= 80
                          ? "var(--warning)"
                          : "var(--positive)",
                  }}
                />
              </div>
            </div>
          </div>

          <p className="mt-4 text-xs leading-relaxed text-[var(--text-muted)]">
            {profile.dailyLimitMinor > 0
              ? `${dailyPct}% of today's allowance spent so far.`
              : "Add a daily spending limit in Settings to pace everyday campus expenses."}
          </p>
        </section>

        {/* Budget Progress */}
        <section className="lunar-card flex h-full flex-col justify-between rounded-2xl p-5">
          <div>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Wallet className="h-4 w-4 text-[var(--accent-primary)]" />
                <h2 className="text-base font-semibold text-[var(--text-primary)]">
                  Budget Progress
                </h2>
              </div>
              <Link
                to="/budgets"
                className="text-xs font-medium text-[var(--accent-primary)] hover:underline"
              >
                Manage
              </Link>
            </div>

            {!monthlyBudgets.length ? (
              <div
                className="mt-4 rounded-xl border border-dashed p-4"
                style={{ borderColor: "var(--border-subtle)" }}
              >
                <p className="text-sm font-medium text-[var(--text-primary)]">
                  No monthly budgets yet
                </p>
                <p className="mt-1 text-xs leading-relaxed text-[var(--text-muted)]">
                  Set a spending cap for Food &amp; Mess or overall monthly
                  expenses so you get early alerts before overspending.
                </p>
                <Link
                  to="/budgets"
                  className="spendify-btn-secondary mt-3 inline-flex min-h-9 items-center rounded-lg px-3 text-xs font-medium"
                >
                  Set budget
                </Link>
              </div>
            ) : (
              <ul className="mt-4 space-y-3.5">
                {monthlyBudgets.slice(0, 3).map((b) => (
                  <li key={b.id} className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="truncate font-medium text-[var(--text-primary)]">
                        {b.categoryName}
                      </span>
                      <span
                        className="font-mono-num inline-flex shrink-0 items-center gap-1 font-medium"
                        style={{
                          color:
                            b.status === "exceeded"
                              ? "var(--negative)"
                              : b.status === "warning"
                                ? "var(--warning)"
                                : "var(--positive)",
                        }}
                      >
                        {b.status === "ok" ? (
                          <CheckCircle2 className="h-3 w-3" />
                        ) : (
                          <AlertTriangle className="h-3 w-3" />
                        )}
                        {b.percentage}% ({b.currencyCode})
                      </span>
                    </div>
                    <div
                      className="h-2 overflow-hidden rounded-full"
                      style={{ backgroundColor: "var(--surface-elevated)" }}
                    >
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${Math.min(100, b.percentage)}%`,
                          backgroundColor:
                            b.status === "exceeded"
                              ? "var(--negative)"
                              : b.status === "warning"
                                ? "var(--warning)"
                                : "var(--positive)",
                        }}
                      />
                    </div>
                    <div className="flex items-center justify-between gap-2 font-mono-num text-[11px] text-[var(--text-muted)]">
                      <span>
                        {formatMoneyMinor(b.spentMinor, b.currencyCode)} of{" "}
                        {formatMoneyMinor(b.limitMinor, b.currencyCode)}
                      </span>
                      <span
                        style={{
                          color:
                            b.remainingMinor < 0
                              ? "var(--negative)"
                              : "var(--text-secondary)",
                        }}
                      >
                        {b.remainingMinor >= 0
                          ? `${formatMoneyMinor(b.remainingMinor, b.currencyCode)} left`
                          : `${formatMoneyMinor(Math.abs(b.remainingMinor), b.currencyCode)} over`}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        {/* Savings Goals */}
        <section className="lunar-card flex h-full flex-col justify-between rounded-2xl p-5">
          <div>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Target className="h-4 w-4 text-[var(--accent-primary)]" />
                <h2 className="text-base font-semibold text-[var(--text-primary)]">
                  Savings Goals
                </h2>
              </div>
              <Link
                to="/goals"
                className="text-xs font-medium text-[var(--accent-primary)] hover:underline"
              >
                View all
              </Link>
            </div>

            {!primaryGoal ? (
              <div
                className="mt-4 rounded-xl border border-dashed p-4"
                style={{ borderColor: "var(--border-subtle)" }}
              >
                <p className="text-sm font-medium text-[var(--text-primary)]">
                  No active savings goal
                </p>
                <p className="mt-1 text-xs leading-relaxed text-[var(--text-muted)]">
                  Save step-by-step toward a laptop, semester books, or an
                  emergency cushion.
                </p>
                <Link
                  to="/goals"
                  className="spendify-btn-secondary mt-3 inline-flex min-h-9 items-center rounded-lg px-3 text-xs font-medium"
                >
                  Create goal
                </Link>
              </div>
            ) : (
              <div className="mt-4 space-y-3">
                <div className="flex items-baseline justify-between gap-2">
                  <p className="truncate text-sm font-semibold text-[var(--text-primary)]">
                    {primaryGoal.title}
                  </p>
                  <span className="font-mono-num shrink-0 text-xs font-semibold text-[var(--accent-primary)]">
                    {primaryGoalPct}%
                  </span>
                </div>

                <div
                  className="h-2.5 overflow-hidden rounded-full"
                  style={{ backgroundColor: "var(--surface-elevated)" }}
                >
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${primaryGoalPct}%`,
                      backgroundColor: "var(--accent-primary)",
                    }}
                  />
                </div>

                <div className="flex items-center justify-between font-mono-num text-xs text-[var(--text-muted)]">
                  <span>
                    Saved:{" "}
                    {formatMoneyMinor(
                      primaryGoal.currentMinor,
                      primaryGoal.currencyCode,
                    )}
                  </span>
                  <span>
                    Goal:{" "}
                    {formatMoneyMinor(
                      primaryGoal.targetMinor,
                      primaryGoal.currencyCode,
                    )}
                  </span>
                </div>
              </div>
            )}
          </div>

          {primaryGoal ? (
            <Link
              to="/goals"
              className="spendify-btn-secondary mt-4 inline-flex min-h-9 w-full items-center justify-center rounded-xl text-xs font-medium"
            >
              Add deposit
            </Link>
          ) : null}
        </section>

        {/* Recent Transactions */}
        <section className="lunar-card flex h-full flex-col justify-between rounded-2xl p-5">
          <div>
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-[var(--text-primary)]">
                Recent Transactions
              </h2>
              <Link
                to="/transactions"
                className="text-xs font-medium text-[var(--accent-primary)] hover:underline"
              >
                See all
              </Link>
            </div>

            {!recentTransactions.length ? (
              <div
                className="mt-4 rounded-xl border border-dashed p-4"
                style={{ borderColor: "var(--border-subtle)" }}
              >
                <p className="text-sm font-medium text-[var(--text-primary)]">
                  Nothing logged yet
                </p>
                <p className="mt-1 text-xs leading-relaxed text-[var(--text-muted)]">
                  Tap Add Transaction to record your first allowance, meal, or
                  bus pass.
                </p>
                <button
                  type="button"
                  onClick={() => setQuickAddOpen(true)}
                  className="spendify-btn-secondary mt-3 inline-flex min-h-9 items-center rounded-lg px-3 text-xs font-medium"
                >
                  Add transaction
                </button>
              </div>
            ) : (
              <ul
                className="mt-3 divide-y"
                style={{ borderColor: "var(--border-subtle)" }}
              >
                {recentTransactions.map((tx) => (
                  <li
                    key={tx.id}
                    className="flex items-center justify-between gap-3 py-2.5 text-xs"
                    style={{ borderColor: "var(--border-subtle)" }}
                  >
                    <div className="min-w-0">
                      <p className="truncate font-medium text-[var(--text-primary)]">
                        {tx.title}
                      </p>
                      <p className="truncate text-[var(--text-muted)]">
                        {tx.categoryName || "General"} •{" "}
                        {formatDisplayDate(tx.occurredOn)} • {tx.currencyCode}
                      </p>
                    </div>
                    <span
                      className="font-mono-num shrink-0 font-semibold"
                      style={{
                        color:
                          tx.type === "income"
                            ? "var(--positive)"
                            : "var(--text-primary)",
                      }}
                    >
                      {tx.type === "income" ? "+" : "-"}
                      {formatMoneyMinor(tx.amountMinor, tx.currencyCode)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>

      <TransactionModal
        isOpen={quickAddOpen}
        onClose={() => setQuickAddOpen(false)}
        defaultCurrency={preferredCurrency}
      />
    </div>
  );
}
