import { useEffect, useId, useState } from "react";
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
  ArrowDown,
  ArrowLeftRight,
  ArrowUpRight,
  BarChart2,
  BarChart3,
  Calendar,
  CheckCircle2,
  Gift,
  Globe2,
  PieChart,
  Plus,
  RefreshCw,
  ShoppingBag,
  Star,
  Target,
  Trophy,
  Utensils,
  Wallet,
  Zap,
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

function getTimeGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good Morning";
  if (hour < 17) return "Good Afternoon";
  return "Good Evening";
}

function computePercentDelta(current: number, previous: number): number | null {
  if (previous <= 0) return null;
  return Math.round(((current - previous) / previous) * 100);
}

function MiniSparkline({
  values,
  stroke,
  fill,
}: {
  values: number[];
  stroke: string;
  fill: string;
}) {
  const gradientId = useId();
  const safeValues =
    values.length >= 2
      ? values
      : values.length === 1
        ? [values[0]!, values[0]!]
        : [0, 0];

  const min = Math.min(...safeValues);
  const max = Math.max(...safeValues);
  const span = max - min;
  const width = 88;
  const height = 34;

  const points = safeValues.map((val, idx) => {
    const x = (idx / Math.max(1, safeValues.length - 1)) * width;
    const normalized = span === 0 ? 0.5 : (val - min) / span;
    const y = height - 4 - normalized * (height - 10);
    return { x, y };
  });

  const linePath = points
    .map((pt, i) => `${i === 0 ? "M" : "L"} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
    .join(" ");
  const areaPath = `${linePath} L ${width} ${height} L 0 ${height} Z`;

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      aria-hidden="true"
      className="h-9 w-16 shrink-0 overflow-visible xl:w-20"
    >
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={fill} stopOpacity={0.35} />
          <stop offset="100%" stopColor={fill} stopOpacity={0} />
        </linearGradient>
      </defs>
      <path d={areaPath} fill={`url(#${gradientId})`} />
      <path
        d={linePath}
        fill="none"
        stroke={stroke}
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function TransactionRowIcon({
  type,
  categoryName,
}: {
  type: "income" | "expense";
  categoryName: string | null;
}) {
  if (type === "income") {
    return (
      <span
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
        style={{ backgroundColor: "rgba(251, 191, 36, 0.18)", color: "#FBBF24" }}
      >
        <Zap className="h-4 w-4" />
      </span>
    );
  }
  const lower = (categoryName ?? "").toLowerCase();
  if (lower.includes("food") || lower.includes("mess")) {
    return (
      <span
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
        style={{ backgroundColor: "rgba(56, 189, 248, 0.18)", color: "#38BDF8" }}
      >
        <Utensils className="h-4 w-4" />
      </span>
    );
  }
  return (
    <span
      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
      style={{ backgroundColor: "rgba(244, 63, 94, 0.18)", color: "#FB7185" }}
    >
      <ShoppingBag className="h-4 w-4" />
    </span>
  );
}

export function DashboardPage() {
  const { data: session } = useSession();
  const resolvedTheme = useResolvedTheme();
  const isDark = resolvedTheme === "dark";

  const { data, isPending, isError, error, refetch } = useQuery({
    queryKey: ["dashboard-overview"],
    queryFn: spendifyApi.getDashboardOverview,
    enabled: Boolean(session?.user),
    staleTime: 30_000,
  });

  const [selectedChartCurrency, setSelectedChartCurrency] =
    useState<CurrencyCode | null>(null);
  const [trendRange, setTrendRange] = useState<"1M" | "3M" | "6M">("6M");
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
        className="space-y-5"
      >
        <div className="h-24 animate-pulse rounded-2xl bg-[var(--surface-card)]" />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className="lunar-card h-28 animate-pulse rounded-2xl p-5"
            />
          ))}
        </div>
        <div className="grid gap-4 lg:grid-cols-3">
          <div className="lunar-card h-72 animate-pulse rounded-2xl" />
          <div className="lunar-card h-72 animate-pulse rounded-2xl" />
          <div className="lunar-card h-72 animate-pulse rounded-2xl" />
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
    trendRange === "1M"
      ? activeTrendPoints.slice(-1)
      : trendRange === "3M"
        ? activeTrendPoints.slice(-3)
        : activeTrendPoints;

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

  const chartData = slicedTrendPoints.map((point) => ({
    label: formatShortMonth(point.month),
    income: point.incomeMinor / activeCurrencyMeta.minorFactor,
    expense: point.expenseMinor / activeCurrencyMeta.minorFactor,
  }));

  // Real month-over-month trends for summary sparklines & deltas (no fake metrics)
  const preferredTrend = spendingTrend.filter(
    (p) => p.currencyCode === preferredCurrency,
  );
  const currTrendPt = preferredTrend.at(-1);
  const prevTrendPt = preferredTrend.at(-2);
  const incomeDeltaPct =
    currTrendPt && prevTrendPt
      ? computePercentDelta(currTrendPt.incomeMinor, prevTrendPt.incomeMinor)
      : null;
  const expenseDeltaPct =
    currTrendPt && prevTrendPt
      ? computePercentDelta(currTrendPt.expenseMinor, prevTrendPt.expenseMinor)
      : null;
  const prevNet = prevTrendPt
    ? prevTrendPt.incomeMinor - prevTrendPt.expenseMinor
    : 0;
  const currNet = currTrendPt
    ? currTrendPt.incomeMinor - currTrendPt.expenseMinor
    : preferredSummary.netBalanceMinor;
  const balanceDeltaPct =
    prevNet > 0 ? computePercentDelta(currNet, prevNet) : null;

  const savingsTargetPct =
    preferredSummary.totalSavingsTargetMinor > 0
      ? Math.min(
          100,
          Math.round(
            (preferredSummary.totalSavedMinor /
              preferredSummary.totalSavingsTargetMinor) *
              100,
          ),
        )
      : null;

  const currentDateLabel = new Date().toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  });

  // Monthly budget progress: prefer active currency overall budget, or first active budget, or Settings overall cap
  const currencyBudgets = monthlyBudgets.filter(
    (b) => b.currencyCode === activeCurrency,
  );
  const overallBudget =
    currencyBudgets.find((b) => b.categoryId === null) ??
    currencyBudgets[0] ??
    monthlyBudgets[0] ??
    null;

  const fallbackBudgetSummary =
    !overallBudget && profile.monthlyBudgetLimitMinor > 0
      ? {
          currencyCode: preferredCurrency,
          spentMinor: preferredSummary.monthlyExpenseMinor,
          limitMinor: profile.monthlyBudgetLimitMinor,
          remainingMinor:
            profile.monthlyBudgetLimitMinor -
            preferredSummary.monthlyExpenseMinor,
          percentage: Math.round(
            (preferredSummary.monthlyExpenseMinor /
              profile.monthlyBudgetLimitMinor) *
              100,
          ),
          status:
            preferredSummary.monthlyExpenseMinor >
            profile.monthlyBudgetLimitMinor
              ? ("exceeded" as const)
              : preferredSummary.monthlyExpenseMinor >=
                  profile.monthlyBudgetLimitMinor * 0.8
                ? ("warning" as const)
                : ("ok" as const),
        }
      : null;

  const budgetDisplay = overallBudget ?? fallbackBudgetSummary;

  const primaryGoalPct =
    primaryGoal && primaryGoal.targetMinor > 0
      ? Math.min(
          100,
          Math.round((primaryGoal.currentMinor / primaryGoal.targetMinor) * 100),
        )
      : 0;

  const incomeStroke = isDark ? "#22E59B" : "#10B981";
  const expenseStroke = isDark ? "#38BDF8" : "#2563EB";
  const savingsSpark = isDark ? "#22E59B" : "#F59E0B";
  const firstName = profile.name.split(" ")[0] || "Student";

  return (
    <div className="space-y-5">
      {/* Greeting Header directly over the aurora sky / beach sunset backdrop */}
      <section
        aria-label="Welcome greeting"
        className="flex flex-col justify-between gap-4 pt-1 sm:flex-row sm:items-end"
      >
        <div
          className={`space-y-2 ${
            !isDark
              ? "[text-shadow:0_1px_12px_rgba(255,253,248,0.85)]"
              : ""
          }`}
        >
          <h1 className="text-2xl font-bold tracking-tight text-[var(--text-primary)] sm:text-3xl">
            {getTimeGreeting()}, {firstName}! ✨
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Track your expenses, reach your goals and build a better tomorrow.
          </p>
          <div className="flex flex-wrap items-center gap-2 pt-0.5">
            <span
              className="inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-medium text-[var(--text-secondary)] backdrop-blur-md"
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
                className="inline-flex items-center rounded-full border px-3 py-1 text-xs text-[var(--text-secondary)] backdrop-blur-md"
                style={{
                  borderColor: "var(--border-subtle)",
                  backgroundColor: "var(--surface-card)",
                }}
              >
                {profile.universityName}
              </span>
            ) : null}
          </div>
        </div>

        <div className="flex items-center">
          <button
            type="button"
            onClick={() => setQuickAddOpen(true)}
            className="spendify-btn-primary inline-flex min-h-10 items-center gap-1.5 whitespace-nowrap rounded-xl px-4 text-sm font-semibold shadow-sm"
          >
            <Plus className="h-4 w-4" strokeWidth={2.4} />
            <span>Add Transaction</span>
          </button>
        </div>
      </section>

      {/* Mixed-currency notice (only shown when transactions span multiple ISO currencies) */}
      {hasMixedCurrencies ? (
        <section
          aria-label="Per-currency totals"
          className="lunar-card rounded-2xl px-4 py-3"
          style={{ borderColor: "var(--border-strong)" }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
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

      {/* Four Summary Cards matching reference screenshot */}
      <section
        aria-label="Financial summary"
        className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        {/* 1. Total Balance */}
        <div className="lunar-card lunar-card-interactive flex h-full items-center justify-between gap-2.5 rounded-2xl p-4">
          <div className="flex min-w-0 items-center gap-3">
            <span
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full"
              style={{
                backgroundColor: "rgba(56, 189, 248, 0.16)",
                color: "#38BDF8",
              }}
            >
              <Wallet className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <p className="whitespace-nowrap text-xs font-medium text-[var(--text-secondary)]">
                Total Balance
              </p>
              <p
                className="mt-0.5 truncate font-mono-num text-xl font-bold sm:text-2xl"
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
              <p className="mt-0.5 truncate text-[11px] text-[var(--text-muted)]">
                {balanceDeltaPct !== null ? (
                  <span
                    style={{
                      color:
                        balanceDeltaPct >= 0
                          ? "var(--positive)"
                          : "var(--negative)",
                    }}
                  >
                    {balanceDeltaPct >= 0 ? "↑ +" : "↓ "}
                    {balanceDeltaPct}% vs last month
                  </span>
                ) : (
                  `Net ${preferredCurrency} this month`
                )}
              </p>
            </div>
          </div>
          <MiniSparkline
            values={preferredTrend.map((p) => p.incomeMinor - p.expenseMinor)}
            stroke="#38BDF8"
            fill="#38BDF8"
          />
        </div>

        {/* 2. Monthly Income */}
        <div className="lunar-card lunar-card-interactive flex h-full items-center justify-between gap-2.5 rounded-2xl p-4">
          <div className="flex min-w-0 items-center gap-3">
            <span
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full"
              style={{
                backgroundColor: "var(--positive-soft)",
                color: "var(--positive)",
              }}
            >
              <ArrowUpRight className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <p className="whitespace-nowrap text-xs font-medium text-[var(--text-secondary)]">
                Monthly Income
              </p>
              <p className="mt-0.5 truncate font-mono-num text-xl font-bold text-[var(--text-primary)] sm:text-2xl">
                {formatMoneyMinor(
                  preferredSummary.monthlyIncomeMinor,
                  preferredCurrency,
                )}
              </p>
              <p className="mt-0.5 truncate text-[11px] text-[var(--text-muted)]">
                {incomeDeltaPct !== null ? (
                  <span
                    style={{
                      color:
                        incomeDeltaPct >= 0
                          ? "var(--positive)"
                          : "var(--negative)",
                    }}
                  >
                    {incomeDeltaPct >= 0 ? "↑ +" : "↓ "}
                    {incomeDeltaPct}% vs last month
                  </span>
                ) : (
                  "Allowance & stipends"
                )}
              </p>
            </div>
          </div>
          <MiniSparkline
            values={preferredTrend.map((p) => p.incomeMinor)}
            stroke={incomeStroke}
            fill={incomeStroke}
          />
        </div>

        {/* 3. Monthly Expenses */}
        <div className="lunar-card lunar-card-interactive flex h-full items-center justify-between gap-2.5 rounded-2xl p-4">
          <div className="flex min-w-0 items-center gap-3">
            <span
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full"
              style={{
                backgroundColor: "var(--negative-soft)",
                color: "var(--negative)",
              }}
            >
              <ArrowDown className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <p className="whitespace-nowrap text-xs font-medium text-[var(--text-secondary)]">
                Monthly Expenses
              </p>
              <p className="mt-0.5 truncate font-mono-num text-xl font-bold text-[var(--text-primary)] sm:text-2xl">
                {formatMoneyMinor(
                  preferredSummary.monthlyExpenseMinor,
                  preferredCurrency,
                )}
              </p>
              <p className="mt-0.5 truncate text-[11px] text-[var(--text-muted)]">
                {expenseDeltaPct !== null ? (
                  <span
                    style={{
                      color:
                        expenseDeltaPct <= 0
                          ? "var(--positive)"
                          : "var(--negative)",
                    }}
                  >
                    {expenseDeltaPct >= 0 ? "↑ +" : "↓ "}
                    {expenseDeltaPct}% vs last month
                  </span>
                ) : (
                  "Tracked spending"
                )}
              </p>
            </div>
          </div>
          <MiniSparkline
            values={preferredTrend.map((p) => p.expenseMinor)}
            stroke="#FB7185"
            fill="#FB7185"
          />
        </div>

        {/* 4. Savings */}
        <div className="lunar-card lunar-card-interactive flex h-full items-center justify-between gap-2.5 rounded-2xl p-4">
          <div className="flex min-w-0 items-center gap-3">
            <span
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full"
              style={{
                backgroundColor: "rgba(251, 191, 36, 0.16)",
                color: "#FBBF24",
              }}
            >
              <Star className="h-5 w-5 fill-current" />
            </span>
            <div className="min-w-0">
              <p className="whitespace-nowrap text-xs font-medium text-[var(--text-secondary)]">
                Savings
              </p>
              <p className="mt-0.5 truncate font-mono-num text-xl font-bold text-[var(--text-primary)] sm:text-2xl">
                {formatMoneyMinor(
                  preferredSummary.totalSavedMinor,
                  preferredCurrency,
                )}
              </p>
              <p className="mt-0.5 truncate text-[11px] text-[var(--text-muted)]">
                {savingsTargetPct !== null ? (
                  <span className="text-[var(--positive)]">
                    {savingsTargetPct}% of target saved
                  </span>
                ) : (
                  "Goal progress"
                )}
              </p>
            </div>
          </div>
          <MiniSparkline
            values={
              preferredSummary.totalSavedMinor > 0
                ? [
                    Math.round(preferredSummary.totalSavedMinor * 0.4),
                    Math.round(preferredSummary.totalSavedMinor * 0.65),
                    Math.round(preferredSummary.totalSavedMinor * 0.85),
                    preferredSummary.totalSavedMinor,
                  ]
                : [0, 0]
            }
            stroke={savingsSpark}
            fill={savingsSpark}
          />
        </div>
      </section>

      {/* Middle Section: Spending Overview | Category Breakdown | Monthly Budget */}
      <div className="grid gap-4 lg:grid-cols-[1.35fr_1fr_1fr]">
        {/* 1. Spending Overview Line/Area Chart */}
        <section className="lunar-card flex h-full flex-col rounded-2xl p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <BarChart2 className="h-4 w-4 text-[var(--accent-secondary)]" />
              <h2 className="text-base font-semibold text-[var(--text-primary)]">
                Spending Overview
              </h2>
            </div>

            <div
              role="group"
              aria-label="Chart timeframe"
              className="inline-flex items-center gap-1 rounded-xl border p-0.5"
              style={{
                borderColor: "var(--border-subtle)",
                backgroundColor: "var(--surface-elevated)",
              }}
            >
              {(["1M", "3M", "6M"] as const).map((range) => (
                <button
                  key={range}
                  type="button"
                  aria-pressed={trendRange === range}
                  onClick={() => setTrendRange(range)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                    trendRange === range
                      ? "spendify-btn-primary"
                      : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  {range}
                </button>
              ))}
            </div>
          </div>

          <div className="mb-2 flex items-center justify-center gap-5 text-xs text-[var(--text-secondary)]">
            <span className="inline-flex items-center gap-1.5">
              <span
                className="h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: incomeStroke }}
              />
              Income
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span
                className="h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: expenseStroke }}
              />
              Expenses
            </span>
          </div>

          <div className="relative h-56 min-h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={chartData}
                margin={{ top: 8, right: 10, left: -16, bottom: 0 }}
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
                      stopOpacity={0.28}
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
                  tickFormatter={(value: number) =>
                    value >= 1000 ? `${Math.round(value / 1000)}k` : String(value)
                  }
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
                  strokeWidth={2.4}
                  dot={{ r: 3.5, fill: incomeStroke, strokeWidth: 0 }}
                  activeDot={{ r: 5 }}
                  fill="url(#incomeGrad)"
                />
                <Area
                  type="monotone"
                  dataKey="expense"
                  name={`Expenses (${activeCurrency})`}
                  stroke={expenseStroke}
                  strokeWidth={2.4}
                  dot={{ r: 3.5, fill: expenseStroke, strokeWidth: 0 }}
                  activeDot={{ r: 5 }}
                  fill="url(#expenseGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>

            {!hasTrendActivity ? (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-4">
                <div
                  className="lunar-card rounded-xl px-4 py-2 text-center text-xs text-[var(--text-secondary)]"
                  style={{ backgroundColor: "var(--surface-card-strong)" }}
                >
                  Add an income or expense in {activeCurrency} to plot your
                  trend.
                </div>
              </div>
            ) : null}
          </div>
        </section>

        {/* 2. Category Breakdown Donut */}
        <section className="lunar-card flex h-full flex-col rounded-2xl p-5">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <PieChart className="h-4 w-4 text-purple-400" />
              <h2 className="text-base font-semibold text-[var(--text-primary)]">
                Category Breakdown
              </h2>
            </div>
            <Link
              to="/analytics"
              className="text-xs font-medium text-[var(--link-accent)] hover:underline"
            >
              Details
            </Link>
          </div>

          {!activeCategories.length ? (
            <div
              className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed px-4 py-8 text-center"
              style={{ borderColor: "var(--border-subtle)" }}
            >
              <p className="text-sm font-medium text-[var(--text-primary)]">
                No {activeCurrency} expenses yet
              </p>
              <p className="mt-1 text-xs text-[var(--text-muted)]">
                Your category split appears here automatically once you log
                spending.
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
                      innerRadius={45}
                      outerRadius={67}
                      paddingAngle={2}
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
                  <span className="font-mono-num text-sm font-bold text-[var(--text-primary)]">
                    {formatMoneyMinor(activeCategoryTotalMinor, activeCurrency)}
                  </span>
                  <span className="text-[11px] text-[var(--text-muted)]">
                    Total
                  </span>
                </div>
              </div>

              <ul className="w-full space-y-2">
                {activeCategories.slice(0, 4).map((cat) => (
                  <li
                    key={`${cat.categoryId ?? cat.name}-${cat.currencyCode}`}
                    className="flex items-center justify-between gap-2 text-xs"
                  >
                    <span className="flex min-w-0 items-center gap-2 text-[var(--text-secondary)]">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: cat.color }}
                      />
                      <span className="truncate">{cat.name}</span>
                    </span>
                    <span className="font-mono-num shrink-0 font-semibold text-[var(--text-primary)]">
                      {cat.percentage}%
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>

        {/* 3. Monthly Budget Progress Card */}
        <section className="lunar-card flex h-full flex-col justify-between rounded-2xl p-5">
          <div>
            <div className="mb-4 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Target className="h-4 w-4 text-[var(--negative)]" />
                <h2 className="text-base font-semibold text-[var(--text-primary)]">
                  Monthly Budget
                </h2>
              </div>
              <Link
                to="/budgets"
                className="text-xs font-medium text-[var(--link-accent)] hover:underline"
              >
                View Details →
              </Link>
            </div>

            {!budgetDisplay ? (
              <div
                className="rounded-xl border border-dashed p-4 text-center"
                style={{ borderColor: "var(--border-subtle)" }}
              >
                <p className="text-sm font-medium text-[var(--text-primary)]">
                  No monthly budget set
                </p>
                <p className="mt-1 text-xs text-[var(--text-muted)]">
                  Set an overall or category limit to track your pace this
                  month.
                </p>
                <Link
                  to="/budgets"
                  className="spendify-btn-secondary mt-3 inline-flex min-h-9 items-center rounded-xl px-3.5 text-xs font-medium"
                >
                  Set Budget
                </Link>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  <div
                    role="progressbar"
                    aria-label="Monthly budget progress"
                    aria-valuenow={Math.min(100, budgetDisplay.percentage)}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    className="h-3 flex-1 overflow-hidden rounded-full"
                    style={{ backgroundColor: "var(--surface-elevated)" }}
                  >
                    <div
                      className="h-full rounded-full transition-[width] duration-300"
                      style={{
                        width: `${Math.min(100, budgetDisplay.percentage)}%`,
                        backgroundColor:
                          budgetDisplay.status === "exceeded"
                            ? "var(--negative)"
                            : budgetDisplay.status === "warning"
                              ? "var(--warning)"
                              : isDark
                                ? "var(--positive)"
                                : "#F59528",
                      }}
                    />
                  </div>
                  <span className="font-mono-num text-sm font-bold text-[var(--text-primary)]">
                    {budgetDisplay.percentage}%
                  </span>
                </div>

                <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
                  <span className="font-mono-num font-semibold text-[var(--text-primary)]">
                    {formatMoneyMinor(
                      budgetDisplay.spentMinor,
                      budgetDisplay.currencyCode,
                    )}{" "}
                    <span className="text-xs font-normal text-[var(--text-muted)]">
                      /{" "}
                      {formatMoneyMinor(
                        budgetDisplay.limitMinor,
                        budgetDisplay.currencyCode,
                      )}
                    </span>
                  </span>
                  <span
                    className="font-mono-num text-xs font-medium"
                    style={{
                      color:
                        budgetDisplay.remainingMinor < 0
                          ? "var(--negative)"
                          : "var(--positive)",
                    }}
                  >
                    {budgetDisplay.remainingMinor >= 0
                      ? `${formatMoneyMinor(budgetDisplay.remainingMinor, budgetDisplay.currencyCode)} left`
                      : `${formatMoneyMinor(Math.abs(budgetDisplay.remainingMinor), budgetDisplay.currencyCode)} over`}
                  </span>
                </div>
              </div>
            )}
          </div>

          {budgetDisplay ? (
            <div
              className="relative mt-4 overflow-hidden rounded-xl border p-3.5"
              style={{
                borderColor: "var(--border-subtle)",
              }}
            >
              <img
                src={
                  isDark
                    ? "/landscapes/aurora-emerald.webp"
                    : "/landscapes/netherlands-windmill.webp"
                }
                alt=""
                width={400}
                height={140}
                loading="lazy"
                decoding="async"
                className="absolute inset-0 h-full w-full object-cover object-bottom opacity-60"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0"
                style={{
                  background: isDark
                    ? "linear-gradient(125deg, rgba(6, 20, 34, 0.84) 0%, rgba(7, 26, 40, 0.56) 100%)"
                    : "linear-gradient(95deg, rgba(255, 250, 238, 0.94) 0%, rgba(255, 245, 224, 0.72) 55%, rgba(255, 236, 205, 0.32) 100%)",
                }}
              />
              <div className="relative z-10 flex items-center gap-3">
                <span
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
                  style={{
                    backgroundColor:
                      budgetDisplay.status === "exceeded"
                        ? "var(--negative-soft)"
                        : budgetDisplay.status === "warning"
                          ? "var(--warning-soft)"
                          : "var(--positive-soft)",
                    color:
                      budgetDisplay.status === "exceeded"
                        ? "var(--negative)"
                        : budgetDisplay.status === "warning"
                          ? "var(--warning)"
                          : "var(--positive)",
                  }}
                >
                  {budgetDisplay.status === "ok" ? (
                    <CheckCircle2 className="h-4 w-4" />
                  ) : (
                    <AlertTriangle className="h-4 w-4" />
                  )}
                </span>
                <div>
                  <p className="text-xs font-semibold text-[var(--text-primary)]">
                    {budgetDisplay.status === "exceeded"
                      ? "Over monthly budget"
                      : budgetDisplay.status === "warning"
                        ? "Approaching budget limit"
                        : "You're on track! 🎉"}
                  </p>
                  <p className="text-[11px] text-[var(--text-muted)]">
                    {budgetDisplay.status === "exceeded"
                      ? "Review recent expenses in Budgets."
                      : budgetDisplay.status === "warning"
                        ? "Pace remaining spending for this month."
                        : "Keep going!"}
                  </p>
                </div>
              </div>
            </div>
          ) : null}
        </section>
      </div>

      {/* Bottom Section: Recent Transactions | Savings Goals | Quick Actions */}
      <div className="grid gap-4 lg:grid-cols-3">
        {/* 1. Recent Transactions */}
        <section className="lunar-card flex h-full flex-col justify-between rounded-2xl p-5">
          <div>
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ArrowLeftRight className="h-4 w-4 text-[var(--accent-secondary)]" />
                <h2 className="text-base font-semibold text-[var(--text-primary)]">
                  Recent Transactions
                </h2>
              </div>
              <Link
                to="/transactions"
                className="text-xs font-medium text-[var(--link-accent)] hover:underline"
              >
                View All →
              </Link>
            </div>

            {!recentTransactions.length ? (
              <div
                className="rounded-xl border border-dashed p-5 text-center"
                style={{ borderColor: "var(--border-subtle)" }}
              >
                <p className="text-sm font-medium text-[var(--text-primary)]">
                  No transactions yet
                </p>
                <p className="mt-1 text-xs text-[var(--text-muted)]">
                  Tap Add Transaction to log your first income or expense.
                </p>
              </div>
            ) : (
              <ul className="space-y-3">
                {recentTransactions.slice(0, 3).map((tx) => (
                  <li
                    key={tx.id}
                    className="flex items-center justify-between gap-3 rounded-xl px-1 py-1"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <TransactionRowIcon
                        type={tx.type}
                        categoryName={tx.categoryName}
                      />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-[var(--text-primary)]">
                          {tx.title}
                        </p>
                        <p className="truncate text-xs text-[var(--text-muted)]">
                          {formatDisplayDate(tx.occurredOn)} •{" "}
                          {tx.categoryName || "General"}
                        </p>
                      </div>
                    </div>
                    <span
                      className="font-mono-num shrink-0 text-sm font-semibold"
                      style={{
                        color:
                          tx.type === "income"
                            ? "var(--positive)"
                            : "var(--negative)",
                      }}
                    >
                      {tx.type === "income" ? "+ " : "- "}
                      {formatMoneyMinor(tx.amountMinor, tx.currencyCode)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        {/* 2. Savings Goals */}
        <section className="lunar-card flex h-full flex-col justify-between rounded-2xl p-5">
          <div>
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Trophy className="h-4 w-4 text-amber-400" />
                <h2 className="text-base font-semibold text-[var(--text-primary)]">
                  Savings Goals
                </h2>
              </div>
              <Link
                to="/goals"
                className="text-xs font-medium text-[var(--link-accent)] hover:underline"
              >
                View All →
              </Link>
            </div>

            {!primaryGoal ? (
              <div
                className="rounded-xl border border-dashed p-5 text-center"
                style={{ borderColor: "var(--border-subtle)" }}
              >
                <p className="text-sm font-medium text-[var(--text-primary)]">
                  No active savings goal
                </p>
                <p className="mt-1 text-xs text-[var(--text-muted)]">
                  Create a goal for textbooks, travel, or an emergency fund.
                </p>
                <Link
                  to="/goals"
                  className="spendify-btn-secondary mt-3 inline-flex min-h-9 items-center rounded-xl px-3.5 text-xs font-medium"
                >
                  Create Goal
                </Link>
              </div>
            ) : (
              <div className="flex flex-col gap-3.5 sm:flex-row sm:items-center">
                <img
                  src="/landscapes/dolomites-sunrise.webp"
                  alt=""
                  width={240}
                  height={160}
                  loading="lazy"
                  decoding="async"
                  className="h-24 w-full shrink-0 rounded-xl object-cover sm:w-28"
                />
                <div className="min-w-0 flex-1 space-y-2">
                  <div>
                    <p className="truncate text-sm font-semibold text-[var(--text-primary)]">
                      {primaryGoal.title}
                    </p>
                    <p className="font-mono-num text-xs text-[var(--text-secondary)]">
                      <span className="font-semibold text-[var(--text-primary)]">
                        {formatMoneyMinor(
                          primaryGoal.currentMinor,
                          primaryGoal.currencyCode,
                        )}
                      </span>{" "}
                      /{" "}
                      {formatMoneyMinor(
                        primaryGoal.targetMinor,
                        primaryGoal.currencyCode,
                      )}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <div
                      className="h-2.5 flex-1 overflow-hidden rounded-full"
                      style={{ backgroundColor: "var(--surface-elevated)" }}
                    >
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${primaryGoalPct}%`,
                          backgroundColor: "var(--positive)",
                        }}
                      />
                    </div>
                    <span className="font-mono-num text-xs font-semibold text-[var(--text-primary)]">
                      {primaryGoalPct}%
                    </span>
                  </div>

                  <Link
                    to="/goals"
                    className={`inline-flex min-h-8 items-center gap-1.5 rounded-xl px-3 text-xs font-semibold transition-colors ${
                      !isDark ? "spendify-btn-primary" : "border"
                    }`}
                    style={
                      isDark
                        ? {
                            borderColor: "var(--border-strong)",
                            backgroundColor: "var(--positive-soft)",
                            color: "var(--positive)",
                          }
                        : undefined
                    }
                  >
                    <Gift className="h-3.5 w-3.5" />
                    <span>Add Contribution</span>
                  </Link>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* 3. Quick Actions */}
        <section className="lunar-card flex h-full flex-col justify-between rounded-2xl p-5">
          <div>
            <div className="mb-3 flex items-center gap-2">
              <Zap className="h-4 w-4 text-amber-400" />
              <h2 className="text-base font-semibold text-[var(--text-primary)]">
                Quick Actions
              </h2>
            </div>

            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-2 xl:grid-cols-4">
              <button
                type="button"
                onClick={() => setQuickAddOpen(true)}
                className="spendify-surface-subtle lunar-card-interactive flex flex-col items-center justify-center gap-2 rounded-xl p-3 text-center"
              >
                <span
                  className="flex h-9 w-9 items-center justify-center rounded-full"
                  style={
                    isDark
                      ? {
                          backgroundColor: "var(--positive-soft)",
                          color: "var(--positive)",
                        }
                      : { backgroundColor: "#F59528", color: "#FFFFFF" }
                  }
                >
                  <Plus className="h-4 w-4" strokeWidth={2.5} />
                </span>
                <span className="text-xs font-medium leading-tight text-[var(--text-primary)]">
                  Add Transaction
                </span>
              </button>

              <Link
                to="/budgets"
                className="spendify-surface-subtle lunar-card-interactive flex flex-col items-center justify-center gap-2 rounded-xl p-3 text-center"
              >
                <span
                  className="flex h-9 w-9 items-center justify-center rounded-full"
                  style={
                    isDark
                      ? {
                          backgroundColor: "var(--accent-primary-soft)",
                          color: "var(--accent-primary)",
                        }
                      : { backgroundColor: "#2563EB", color: "#FFFFFF" }
                  }
                >
                  <PieChart className="h-4 w-4" />
                </span>
                <span className="text-xs font-medium leading-tight text-[var(--text-primary)]">
                  Set Budget
                </span>
              </Link>

              <Link
                to="/goals"
                className="spendify-surface-subtle lunar-card-interactive flex flex-col items-center justify-center gap-2 rounded-xl p-3 text-center"
              >
                <span
                  className="flex h-9 w-9 items-center justify-center rounded-full"
                  style={
                    isDark
                      ? {
                          backgroundColor: "var(--accent-secondary-soft)",
                          color: "var(--accent-secondary)",
                        }
                      : { backgroundColor: "#10B981", color: "#FFFFFF" }
                  }
                >
                  <Target className="h-4 w-4" />
                </span>
                <span className="text-xs font-medium leading-tight text-[var(--text-primary)]">
                  Create Goal
                </span>
              </Link>

              <Link
                to="/analytics"
                className="spendify-surface-subtle lunar-card-interactive flex flex-col items-center justify-center gap-2 rounded-xl p-3 text-center"
              >
                <span
                  className="flex h-9 w-9 items-center justify-center rounded-full"
                  style={
                    isDark
                      ? {
                          backgroundColor: "var(--positive-soft)",
                          color: "var(--positive)",
                        }
                      : {
                          backgroundColor: "rgba(124, 58, 237, 0.14)",
                          color: "#6D28D9",
                        }
                  }
                >
                  <BarChart3 className="h-4 w-4" />
                </span>
                <span className="text-xs font-medium leading-tight text-[var(--text-primary)]">
                  View Analytics
                </span>
              </Link>
            </div>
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
