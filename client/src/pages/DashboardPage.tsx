import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  ArrowDownLeft,
  ArrowUpRight,
  CalendarClock,
  Globe2,
  PieChart,
  Plus,
  RefreshCw,
  SlidersHorizontal,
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

function formatShortMonth(yyyyMm: string): string {
  const [yearStr, monthStr] = yyyyMm.split("-");
  const date = new Date(
    Date.UTC(Number(yearStr), Math.max(0, Number(monthStr) - 1), 1),
  );
  return date.toLocaleDateString("en-US", { month: "short", timeZone: "UTC" });
}

export function DashboardPage() {
  const { data: session } = useSession();
  const { data, isPending, isError, error, refetch, isFetching } = useQuery({
    queryKey: ["dashboard-overview"],
    queryFn: spendifyApi.getDashboardOverview,
    enabled: Boolean(session?.user),
    staleTime: 30_000,
  });

  const [selectedChartCurrency, setSelectedChartCurrency] =
    useState<CurrencyCode | null>(null);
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
        <div className="h-10 w-64 animate-pulse rounded-xl bg-slate-800/60" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className="lunar-card h-28 animate-pulse rounded-2xl p-5"
            />
          ))}
        </div>
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="lunar-card h-80 animate-pulse rounded-2xl lg:col-span-8" />
          <div className="lunar-card h-80 animate-pulse rounded-2xl lg:col-span-4" />
        </div>
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="lunar-card rounded-3xl p-8 text-center">
        <h1 className="text-lg font-semibold text-white">
          Unable to load your dashboard
        </h1>
        <p className="mt-2 text-sm text-slate-300">
          {error instanceof Error
            ? error.message
            : "Could not retrieve your financial overview."}
        </p>
        <button
          type="button"
          onClick={() => refetch()}
          className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-xl bg-violet-600 px-4 text-sm font-medium text-white hover:bg-violet-500"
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
    monthlyBudgets,
  } = data;
  const preferredCurrency = profile.currencyCode;
  const activeCurrency =
    selectedChartCurrency ?? preferredCurrency;

  const activeCurrencyMeta =
    CURRENCY_META[activeCurrency] ?? CURRENCY_META.INR;

  const activeTrendPoints = spendingTrend.filter(
    (p) => p.currencyCode === activeCurrency,
  );
  const hasTrendActivity = activeTrendPoints.some(
    (p) => p.incomeMinor > 0 || p.expenseMinor > 0,
  );

  const activeCategories = categoryBreakdown.filter(
    (c) => c.currencyCode === activeCurrency,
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

  const chartData = activeTrendPoints.map((point) => ({
    label: formatShortMonth(point.month),
    income: point.incomeMinor / activeCurrencyMeta.minorFactor,
    expense: point.expenseMinor / activeCurrencyMeta.minorFactor,
  }));

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-white">
            {profile.name.split(" ")[0]}&apos;s Moonlight Overview
          </h1>
          <p className="mt-0.5 text-sm text-slate-400">
            {profile.universityName ? `${profile.universityName} • ` : ""}
            Preferred currency: {CURRENCY_META[preferredCurrency]?.name} (
            {preferredCurrency})
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => refetch()}
            disabled={isFetching}
            className="inline-flex min-h-10 items-center gap-2 whitespace-nowrap rounded-xl border border-slate-700/80 bg-slate-900/70 px-3.5 text-xs font-medium text-slate-200 transition-colors hover:border-slate-600 hover:text-white disabled:opacity-60"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${isFetching ? "animate-spin" : ""}`}
            />
            <span>Refresh</span>
          </button>
          <Link
            to="/settings"
            className="inline-flex min-h-10 items-center gap-2 whitespace-nowrap rounded-xl border border-slate-700/80 bg-slate-900/70 px-3.5 text-xs font-medium text-slate-200 transition-colors hover:border-slate-600 hover:text-white"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span>Limits &amp; Currency</span>
          </Link>
          <button
            type="button"
            onClick={() => setQuickAddOpen(true)}
            className="inline-flex min-h-10 items-center gap-1.5 whitespace-nowrap rounded-xl bg-violet-600 px-3.5 text-xs font-semibold text-white transition-colors hover:bg-violet-500"
          >
            <Plus className="h-4 w-4" />
            <span>Add Transaction</span>
          </button>
        </div>
      </div>

      {/* Multi-currency guard banner when records exist in more than one currency */}
      {hasMixedCurrencies ? (
        <section
          aria-label="Per-currency totals"
          className="lunar-card rounded-2xl border-violet-500/30 p-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-medium text-violet-200">
              <Globe2 className="h-4 w-4 text-violet-300" />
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
                  className={`rounded-lg border px-2.5 py-1 font-mono-num text-xs transition-colors ${
                    activeCurrency === bucket.currencyCode
                      ? "border-violet-400/50 bg-violet-500/20 text-white"
                      : "border-slate-700/80 bg-slate-900/60 text-slate-300 hover:text-white"
                  }`}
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

      {/* Top Financial Summary Grid (shows preferred currency totals without mixing others) */}
      <section
        aria-label="Financial summary"
        className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
      >
        <div className="lunar-card lunar-card-interactive rounded-2xl p-5">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-xs font-medium">
              Monthly Net Balance ({preferredCurrency})
            </span>
            <Wallet className="h-4 w-4 text-violet-300" strokeWidth={1.75} />
          </div>
          <p
            className={`mt-3 font-mono-num text-2xl font-semibold ${
              preferredSummary.netBalanceMinor >= 0
                ? "text-white"
                : "text-rose-300"
            }`}
          >
            {formatMoneyMinor(
              preferredSummary.netBalanceMinor,
              preferredCurrency,
            )}
          </p>
          <p className="mt-1 text-xs text-slate-400">
            Income minus expenses this month
          </p>
        </div>

        <div className="lunar-card lunar-card-interactive rounded-2xl p-5">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-xs font-medium">
              Monthly Income ({preferredCurrency})
            </span>
            <ArrowDownLeft
              className="h-4 w-4 text-emerald-400"
              strokeWidth={1.75}
            />
          </div>
          <p className="mt-3 font-mono-num text-2xl font-semibold text-emerald-300">
            {formatMoneyMinor(
              preferredSummary.monthlyIncomeMinor,
              preferredCurrency,
            )}
          </p>
          <p className="mt-1 text-xs text-slate-400">
            Allowance, stipends &amp; grants
          </p>
        </div>

        <div className="lunar-card lunar-card-interactive rounded-2xl p-5">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-xs font-medium">
              Monthly Spending ({preferredCurrency})
            </span>
            <ArrowUpRight className="h-4 w-4 text-blue-400" strokeWidth={1.75} />
          </div>
          <p className="mt-3 font-mono-num text-2xl font-semibold text-white">
            {formatMoneyMinor(
              preferredSummary.monthlyExpenseMinor,
              preferredCurrency,
            )}
          </p>
          <p className="mt-1 text-xs text-slate-400">
            {profile.monthlyBudgetLimitMinor > 0
              ? `Cap: ${formatMoneyMinor(profile.monthlyBudgetLimitMinor, preferredCurrency)}`
              : "No monthly budget cap set"}
          </p>
        </div>

        <div className="lunar-card lunar-card-interactive rounded-2xl p-5">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-xs font-medium">
              Active Budgets ({preferredCurrency})
            </span>
            <Wallet className="h-4 w-4 text-violet-300" strokeWidth={1.75} />
          </div>
          <p className="mt-3 font-mono-num text-2xl font-semibold text-white">
            {monthlyBudgets.length}
          </p>
          <p className="mt-1 text-xs text-slate-400">
            {monthlyBudgets.some((b) => b.status === "exceeded")
              ? "At least one budget exceeded"
              : monthlyBudgets.some((b) => b.status === "warning")
                ? "Approaching monthly budget limit"
                : monthlyBudgets.length > 0
                  ? "All budgets on track"
                  : "Set monthly caps in Budgets"}
          </p>
        </div>
      </section>

      {/* Main Analytics & Breakdown Row */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Spending Trend Chart */}
        <section className="lunar-card rounded-2xl p-5 sm:p-6 lg:col-span-8">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-violet-300" />
              <h2 className="text-base font-semibold text-white">
                6-Month Cashflow Trend ({activeCurrency})
              </h2>
            </div>
            <div className="flex items-center gap-4 text-xs text-slate-300">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-emerald-400" />
                Income
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-violet-400" />
                Spending
              </span>
            </div>
          </div>

          <div className="relative h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={chartData}
                margin={{ top: 8, right: 8, left: -16, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="incomeGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#34D399" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#34D399" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="expenseGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#8B5CF6" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#8B5CF6" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  stroke="rgba(148,163,184,0.12)"
                  strokeDasharray="3 3"
                  vertical={false}
                />
                <XAxis
                  dataKey="label"
                  stroke="#94A3B8"
                  fontSize={12}
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis
                  stroke="#94A3B8"
                  fontSize={12}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip
                  formatter={(value) =>
                    formatMoneyMinor(
                      Math.round(Number(value ?? 0) * activeCurrencyMeta.minorFactor),
                      activeCurrency,
                    )
                  }
                  contentStyle={{
                    backgroundColor: "#0b1120",
                    border: "1px solid rgba(148,163,184,0.2)",
                    borderRadius: "12px",
                    color: "#f8fafc",
                    fontSize: "12px",
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="income"
                  name={`Income (${activeCurrency})`}
                  stroke="#34D399"
                  strokeWidth={2}
                  fill="url(#incomeGrad)"
                />
                <Area
                  type="monotone"
                  dataKey="expense"
                  name={`Spending (${activeCurrency})`}
                  stroke="#8B5CF6"
                  strokeWidth={2}
                  fill="url(#expenseGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>

            {!hasTrendActivity ? (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                <div className="rounded-2xl border border-slate-700/70 bg-[#060914]/85 px-4 py-2.5 text-center text-xs text-slate-300 backdrop-blur">
                  No recorded {activeCurrency} cashflow yet. Add an income or
                  expense transaction to plot your cashflow here.
                </div>
              </div>
            ) : null}
          </div>
        </section>

        {/* Category Breakdown */}
        <section className="lunar-card rounded-2xl p-5 sm:p-6 lg:col-span-4">
          <div className="mb-4 flex items-center gap-2">
            <PieChart className="h-4 w-4 text-blue-400" />
            <h2 className="text-base font-semibold text-white">
              Category Breakdown ({activeCurrency})
            </h2>
          </div>

          {!activeCategories.length ? (
            <div className="flex h-56 flex-col items-center justify-center rounded-xl border border-dashed border-slate-800 px-4 text-center">
              <p className="text-sm font-medium text-slate-200">
                No {activeCurrency} expenses this month
              </p>
              <p className="mt-1 text-xs leading-relaxed text-slate-400">
                Default student categories (Food &amp; Mess, Hostel &amp; Rent,
                Books, Transit) are seeded and ready in Neon.
              </p>
            </div>
          ) : (
            <ul className="space-y-3.5">
              {activeCategories.map((cat) => (
                <li
                  key={`${cat.categoryId ?? cat.name}-${cat.currencyCode}`}
                  className="space-y-1.5"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="flex items-center gap-2 font-medium text-slate-200">
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: cat.color }}
                      />
                      {cat.name}
                    </span>
                    <span className="font-mono-num text-slate-300">
                      {formatMoneyMinor(cat.totalMinor, cat.currencyCode)} (
                      {cat.percentage}%)
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-slate-800/80">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${Math.max(4, cat.percentage)}%`,
                        backgroundColor: cat.color,
                      }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Bottom Row: Daily Limit, Savings Goal, Recent Transactions */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Daily Spending Limit */}
        <section className="lunar-card rounded-2xl p-5 sm:p-6 lg:col-span-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CalendarClock className="h-4 w-4 text-violet-300" />
              <h2 className="text-base font-semibold text-white">
                Daily Spending Limit
              </h2>
            </div>
            <Link
              to="/settings"
              className="text-xs font-medium text-violet-300 hover:text-violet-200"
            >
              Configure
            </Link>
          </div>

          <div className="mt-4 space-y-3">
            <div className="flex items-baseline justify-between">
              <span className="font-mono-num text-2xl font-semibold text-white">
                {formatMoneyMinor(
                  preferredSummary.todaySpentMinor,
                  preferredCurrency,
                )}
              </span>
              <span className="font-mono-num text-xs text-slate-400">
                {profile.dailyLimitMinor > 0
                  ? `of ${formatMoneyMinor(profile.dailyLimitMinor, preferredCurrency)} today`
                  : "Limit not configured"}
              </span>
            </div>

            <div className="h-2.5 overflow-hidden rounded-full bg-slate-800/80">
              <div
                className={`h-full rounded-full transition-[width] duration-300 ${
                  dailyPct >= 100
                    ? "bg-rose-400"
                    : dailyPct >= 80
                      ? "bg-amber-400"
                      : "bg-emerald-400"
                }`}
                style={{ width: `${dailyPct}%` }}
              />
            </div>

            <p className="text-xs text-slate-400">
              {profile.dailyLimitMinor > 0
                ? `${dailyPct}% of your daily ${preferredCurrency} allowance used today.`
                : "Set a daily spending guardrail in Settings to track campus pocket money."}
            </p>
          </div>
        </section>

        {/* Monthly Budgets & Warnings */}
        <section className="lunar-card rounded-2xl p-5 sm:p-6 lg:col-span-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Wallet className="h-4 w-4 text-violet-300" />
              <h2 className="text-base font-semibold text-white">
                Monthly Budgets
              </h2>
            </div>
            <Link
              to="/budgets"
              className="text-xs font-medium text-violet-300 hover:text-violet-200"
            >
              Manage
            </Link>
          </div>

          {!monthlyBudgets.length ? (
            <div className="mt-4 rounded-xl border border-dashed border-slate-800 p-4">
              <p className="text-sm font-medium text-slate-200">
                No monthly budgets yet
              </p>
              <p className="mt-1 text-xs leading-relaxed text-slate-400">
                Set an overall or category budget to track spending progress and
                early warnings.
              </p>
              <Link
                to="/budgets"
                className="mt-3 inline-flex min-h-9 items-center rounded-lg bg-violet-600/20 px-3 text-xs font-medium text-violet-200 ring-1 ring-violet-400/30 hover:bg-violet-600/30"
              >
                Set budget
              </Link>
            </div>
          ) : (
            <ul className="mt-4 space-y-3.5">
              {monthlyBudgets.slice(0, 3).map((b) => (
                <li key={b.id} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="truncate font-medium text-slate-200">
                      {b.categoryName}
                    </span>
                    <span
                      className={`font-mono-num shrink-0 ${
                        b.status === "exceeded"
                          ? "text-rose-300"
                          : b.status === "warning"
                            ? "text-amber-300"
                            : "text-emerald-300"
                      }`}
                    >
                      {b.percentage}% ({b.currencyCode})
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-slate-800/80">
                    <div
                      className={`h-full rounded-full ${
                        b.status === "exceeded"
                          ? "bg-rose-400"
                          : b.status === "warning"
                            ? "bg-amber-400"
                            : "bg-emerald-400"
                      }`}
                      style={{ width: `${Math.min(100, b.percentage)}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between gap-2 font-mono-num text-[11px] text-slate-400">
                    <span>
                      {formatMoneyMinor(b.spentMinor, b.currencyCode)} of{" "}
                      {formatMoneyMinor(b.limitMinor, b.currencyCode)}
                    </span>
                    <span
                      className={
                        b.remainingMinor < 0
                          ? "text-rose-300"
                          : "text-slate-300"
                      }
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
        </section>

        {/* Recent Transactions */}
        <section className="lunar-card rounded-2xl p-5 sm:p-6 lg:col-span-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-white">
              Recent Transactions
            </h2>
            <Link
              to="/transactions"
              className="text-xs font-medium text-violet-300 hover:text-violet-200"
            >
              View all
            </Link>
          </div>

          {!recentTransactions.length ? (
            <div className="mt-4 rounded-xl border border-dashed border-slate-800 p-4">
              <p className="text-sm font-medium text-slate-200">
                No transactions recorded
              </p>
              <p className="mt-1 text-xs leading-relaxed text-slate-400">
                Your latest expenses and income entries will appear here as soon
                as you start logging.
              </p>
              <button
                type="button"
                onClick={() => setQuickAddOpen(true)}
                className="mt-3 inline-flex min-h-9 items-center rounded-lg bg-violet-600/20 px-3 text-xs font-medium text-violet-200 ring-1 ring-violet-400/30 hover:bg-violet-600/30"
              >
                Add transaction
              </button>
            </div>
          ) : (
            <ul className="mt-4 divide-y divide-slate-800/70">
              {recentTransactions.map((tx) => (
                <li
                  key={tx.id}
                  className="flex items-center justify-between gap-3 py-2.5 text-xs"
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium text-slate-100">
                      {tx.title}
                    </p>
                    <p className="text-slate-400">
                      {tx.categoryName || "General"} •{" "}
                      {formatDisplayDate(tx.occurredOn)} • {tx.currencyCode}
                    </p>
                  </div>
                  <span
                    className={`font-mono-num shrink-0 font-semibold ${
                      tx.type === "income"
                        ? "text-emerald-300"
                        : "text-slate-200"
                    }`}
                  >
                    {tx.type === "income" ? "+" : "-"}
                    {formatMoneyMinor(tx.amountMinor, tx.currencyCode)}
                  </span>
                </li>
              ))}
            </ul>
          )}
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
