import { useEffect, useId, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  Pencil,
  Plus,
  Trash2,
  Wallet,
  X,
} from "lucide-react";
import {
  CURRENCY_LIST,
  CURRENCY_META,
  createBudgetSchema,
  formatMinorToInputString,
  formatMoneyMinor,
  parseMajorToMinor,
  type BudgetItem,
  type CurrencyCode,
} from "@spendify/shared";
import { spendifyApi } from "../lib/api";
import { getPreviousMonthYYYYMM } from "../lib/format";

export function BudgetsPage() {
  const queryClient = useQueryClient();
  const currentMonth = new Date().toISOString().slice(0, 7);

  const monthPickerId = useId();
  const categorySelectId = useId();
  const currencySelectId = useId();
  const limitInputId = useId();
  const thresholdInputId = useId();

  const [month, setMonth] = useState(currentMonth);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingBudget, setEditingBudget] = useState<BudgetItem | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const [categoryId, setCategoryId] = useState<string>("");
  const [currencyCode, setCurrencyCode] = useState<CurrencyCode>("INR");
  const [limitText, setLimitText] = useState("");
  const [alertThresholdPct, setAlertThresholdPct] = useState("80");
  const [formError, setFormError] = useState<string | null>(null);
  const [copyBanner, setCopyBanner] = useState<{
    kind: "success" | "error";
    text: string;
  } | null>(null);

  const { data: me } = useQuery({
    queryKey: ["user-profile"],
    queryFn: spendifyApi.getMe,
  });

  const { data: categoriesData } = useQuery({
    queryKey: ["categories"],
    queryFn: spendifyApi.getCategories,
  });

  const {
    data: budgetsData,
    isPending,
    isError,
    error,
  } = useQuery({
    queryKey: ["budgets", month],
    queryFn: () => spendifyApi.getBudgets(month),
  });

  const preferredCurrency = me?.currencyCode ?? "INR";
  const expenseCategories = (categoriesData?.items ?? []).filter(
    (c) => c.type === "expense",
  );
  const budgets = budgetsData?.items ?? [];

  useEffect(() => {
    if (!modalOpen) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setModalOpen(false);
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [modalOpen]);

  function openCreateModal() {
    setEditingBudget(null);
    setCategoryId("");
    setCurrencyCode(preferredCurrency);
    setLimitText("");
    setAlertThresholdPct("80");
    setFormError(null);
    setModalOpen(true);
  }

  function openEditModal(budget: BudgetItem) {
    setEditingBudget(budget);
    setCategoryId(budget.categoryId ?? "");
    setCurrencyCode(budget.currencyCode);
    setLimitText(
      formatMinorToInputString(budget.limitMinor, budget.currencyCode),
    );
    setAlertThresholdPct(String(budget.alertThresholdPct));
    setFormError(null);
    setModalOpen(true);
  }

  const saveMutation = useMutation({
    mutationFn: async () => {
      const limitMinor = parseMajorToMinor(limitText, currencyCode);
      const meta = CURRENCY_META[currencyCode];

      if (limitMinor === null || limitMinor <= 0) {
        throw new Error(
          meta.decimals === 0
            ? `Enter a positive whole limit for ${currencyCode}.`
            : `Enter a valid limit greater than 0 (up to ${meta.decimals} decimals).`,
        );
      }

      const thresholdNum = Number(alertThresholdPct);
      if (
        !Number.isInteger(thresholdNum) ||
        thresholdNum < 10 ||
        thresholdNum > 100
      ) {
        throw new Error("Warning threshold must be between 10% and 100%.");
      }

      if (editingBudget) {
        return spendifyApi.updateBudget(editingBudget.id, {
          currencyCode,
          limitMinor,
          alertThresholdPct: thresholdNum,
        });
      }

      const parsed = createBudgetSchema.safeParse({
        categoryId: categoryId || null,
        month,
        currencyCode,
        limitMinor,
        alertThresholdPct: thresholdNum,
      });

      if (!parsed.success) {
        throw new Error(
          parsed.error.issues[0]?.message ?? "Check the budget fields.",
        );
      }

      return spendifyApi.createBudget(parsed.data);
    },
    onSuccess: async (savedItem) => {
      if (savedItem) {
        queryClient.setQueryData<{ month: string; items: BudgetItem[] }>(
          ["budgets", month],
          (prev) => {
            const existing = prev?.items ?? [];
            const exists = existing.some((b) => b.id === savedItem.id);
            const nextItems = exists
              ? existing.map((b) => (b.id === savedItem.id ? savedItem : b))
              : [...existing, savedItem];
            return { month, items: nextItems };
          },
        );
      }
      setModalOpen(false);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["budgets"] }),
        queryClient.invalidateQueries({ queryKey: ["dashboard-overview"] }),
        queryClient.invalidateQueries({ queryKey: ["notifications"] }),
      ]);
    },
    onError: (err) => {
      setFormError(
        err instanceof Error ? err.message : "Could not save budget.",
      );
    },
  });

  const deleteMutation = useMutation({
    mutationFn: spendifyApi.deleteBudget,
    onSuccess: async () => {
      setConfirmDeleteId(null);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["budgets"] }),
        queryClient.invalidateQueries({ queryKey: ["dashboard-overview"] }),
      ]);
    },
  });

  const previousMonth = getPreviousMonthYYYYMM(month);
  const copyMutation = useMutation({
    mutationFn: () =>
      spendifyApi.copyBudgets({
        sourceMonth: previousMonth,
        targetMonth: month,
      }),
    onSuccess: async (result) => {
      setCopyBanner({
        kind: "success",
        text:
          result.copiedCount > 0
            ? `Copied ${result.copiedCount} budget${result.copiedCount > 1 ? "s" : ""} from ${previousMonth}.`
            : `All budgets from ${previousMonth} already exist in ${month}.`,
      });
      queryClient.setQueryData(["budgets", month], {
        month,
        items: result.items,
      });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["dashboard-overview"] }),
        queryClient.invalidateQueries({ queryKey: ["notifications"] }),
      ]);
    },
    onError: (err) => {
      setCopyBanner({
        kind: "error",
        text:
          err instanceof Error
            ? err.message
            : `Could not copy budgets from ${previousMonth}.`,
      });
    },
  });

  const previewLimitMinor = parseMajorToMinor(limitText, currencyCode);
  const previewThresholdNum = Number(alertThresholdPct);
  const thresholdPreviewAmount =
    previewLimitMinor !== null &&
    previewLimitMinor > 0 &&
    Number.isFinite(previewThresholdNum) &&
    previewThresholdNum >= 10 &&
    previewThresholdNum <= 100
      ? Math.round((previewLimitMinor * previewThresholdNum) / 100)
      : null;

  const warningCount = budgets.filter((b) => b.status === "warning").length;
  const exceededCount = budgets.filter((b) => b.status === "exceeded").length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-white">
            Monthly Budgets
          </h1>
          <p className="mt-0.5 text-sm text-slate-400">
            Track spending limits, remaining balances, and early threshold
            warnings.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-2">
            <label htmlFor={monthPickerId} className="sr-only">
              Select budget month
            </label>
            <input
              id={monthPickerId}
              type="month"
              value={month}
              onChange={(e) => {
                setMonth(e.target.value || currentMonth);
                setConfirmDeleteId(null);
                setCopyBanner(null);
              }}
              className="min-h-11 rounded-xl border border-slate-700/80 bg-slate-950/75 px-3 text-sm text-white focus:border-violet-400 focus:outline-none"
            />
          </div>

          <button
            type="button"
            onClick={() => copyMutation.mutate()}
            disabled={copyMutation.isPending}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-slate-700/80 bg-slate-900/70 px-3.5 text-xs font-medium text-slate-200 hover:border-slate-600 hover:text-white disabled:opacity-60"
          >
            <Copy className="h-3.5 w-3.5 text-violet-300" />
            <span>
              {copyMutation.isPending
                ? "Copying…"
                : `Copy ${previousMonth}`}
            </span>
          </button>

          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-violet-600 px-4 text-xs font-semibold text-white transition-colors hover:bg-violet-500"
          >
            <Plus className="h-4 w-4" />
            <span>Set Budget</span>
          </button>
        </div>
      </div>

      {copyBanner ? (
        <div
          role="status"
          aria-live="polite"
          className={`rounded-2xl border px-4 py-3 text-xs ${
            copyBanner.kind === "success"
              ? "border-emerald-500/35 bg-emerald-950/35 text-emerald-200"
              : "border-rose-500/35 bg-rose-950/40 text-rose-200"
          }`}
        >
          {copyBanner.text}
        </div>
      ) : null}

      {/* Warning Banner */}
      {warningCount > 0 || exceededCount > 0 ? (
        <div
          role="status"
          className={`lunar-card flex flex-wrap items-center gap-3 rounded-2xl p-4 text-sm ${
            exceededCount > 0
              ? "border-rose-500/40 bg-rose-950/25 text-rose-100"
              : "border-amber-500/40 bg-amber-950/25 text-amber-100"
          }`}
        >
          <AlertTriangle
            className={`h-4 w-4 shrink-0 ${
              exceededCount > 0 ? "text-rose-400" : "text-amber-400"
            }`}
          />
          <span>
            {exceededCount > 0
              ? `${exceededCount} budget${exceededCount > 1 ? "s" : ""} exceeded`
              : ""}
            {exceededCount > 0 && warningCount > 0 ? " and " : ""}
            {warningCount > 0
              ? `${warningCount} budget${warningCount > 1 ? "s" : ""} approaching limit`
              : ""}{" "}
            for {month}.
          </span>
        </div>
      ) : null}

      {/* Budget Cards Grid */}
      {isPending ? (
        <div className="grid gap-4 md:grid-cols-2">
          {[0, 1].map((i) => (
            <div
              key={i}
              className="lunar-card h-44 animate-pulse rounded-2xl p-5"
            />
          ))}
        </div>
      ) : isError ? (
        <div className="lunar-card rounded-2xl p-8 text-center text-sm text-rose-200">
          {error instanceof Error ? error.message : "Failed to load budgets."}
        </div>
      ) : !budgets.length ? (
        <div className="lunar-card rounded-3xl p-10 text-center">
          <Wallet className="mx-auto h-8 w-8 text-violet-300" />
          <h2 className="mt-3 text-base font-semibold text-white">
            No budgets set for {month}
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-slate-400">
            Create an overall monthly budget or per-category cap (like Food
            &amp; Mess or Hostel) to monitor spending automatically.
          </p>
          <button
            type="button"
            onClick={openCreateModal}
            className="mt-5 inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-violet-600 px-4 text-xs font-semibold text-white hover:bg-violet-500"
          >
            <Plus className="h-4 w-4" />
            <span>Set your first budget</span>
          </button>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {budgets.map((budget) => {
            const barWidth = Math.min(100, Math.max(0, budget.percentage));
            const isOver = budget.status === "exceeded";
            const isWarning = budget.status === "warning";

            return (
              <article
                key={budget.id}
                className="lunar-card lunar-card-interactive flex flex-col justify-between rounded-2xl p-5"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: budget.categoryColor }}
                        />
                        <h2 className="truncate text-base font-semibold text-white">
                          {budget.categoryName}
                        </h2>
                      </div>
                      <p className="mt-1 text-xs text-slate-400">
                        {budget.currencyCode} • Alert at{" "}
                        {budget.alertThresholdPct}%
                      </p>
                    </div>

                    <span
                      className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium ${
                        isOver
                          ? "bg-rose-500/20 text-rose-200 ring-1 ring-rose-400/30"
                          : isWarning
                            ? "bg-amber-500/20 text-amber-200 ring-1 ring-amber-400/30"
                            : "bg-emerald-500/15 text-emerald-200 ring-1 ring-emerald-400/30"
                      }`}
                    >
                      {isOver || isWarning ? (
                        <AlertTriangle className="h-3 w-3" />
                      ) : (
                        <CheckCircle2 className="h-3 w-3" />
                      )}
                      <span>
                        {isOver
                          ? "Over budget"
                          : isWarning
                            ? "Near limit"
                            : "On track"}
                      </span>
                    </span>
                  </div>

                  <div className="mt-4 space-y-2">
                    <div className="flex items-baseline justify-between gap-2 text-sm">
                      <span className="font-mono-num font-semibold text-white">
                        {formatMoneyMinor(
                          budget.spentMinor,
                          budget.currencyCode,
                        )}{" "}
                        <span className="text-xs font-normal text-slate-400">
                          spent of{" "}
                          {formatMoneyMinor(
                            budget.limitMinor,
                            budget.currencyCode,
                          )}
                        </span>
                      </span>
                      <span className="font-mono-num text-xs text-slate-300">
                        {budget.percentage}%
                      </span>
                    </div>

                    <div className="h-2.5 overflow-hidden rounded-full bg-slate-800/80">
                      <div
                        className={`h-full rounded-full transition-[width] duration-300 ${
                          isOver
                            ? "bg-rose-400"
                            : isWarning
                              ? "bg-amber-400"
                              : "bg-emerald-400"
                        }`}
                        style={{ width: `${barWidth}%` }}
                      />
                    </div>
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-slate-800/70 pt-3">
                  <p
                    className={`font-mono-num text-xs font-medium ${
                      budget.remainingMinor < 0
                        ? "text-rose-300"
                        : "text-emerald-300"
                    }`}
                  >
                    {budget.remainingMinor >= 0
                      ? `${formatMoneyMinor(budget.remainingMinor, budget.currencyCode)} remaining`
                      : `${formatMoneyMinor(Math.abs(budget.remainingMinor), budget.currencyCode)} over limit`}
                  </p>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openEditModal(budget)}
                      aria-label={`Edit ${budget.categoryName} budget`}
                      className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-800 bg-slate-900/70 text-slate-300 hover:border-slate-700 hover:text-white"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>

                    {confirmDeleteId === budget.id ? (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => deleteMutation.mutate(budget.id)}
                          disabled={deleteMutation.isPending}
                          className="min-h-9 rounded-xl bg-rose-600 px-2.5 text-xs font-semibold text-white hover:bg-rose-500"
                        >
                          Confirm
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="min-h-9 rounded-xl border border-slate-700 px-2 text-xs text-slate-300"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(budget.id)}
                        aria-label={`Delete ${budget.categoryName} budget`}
                        className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-800 bg-slate-900/70 text-slate-300 hover:border-rose-500/40 hover:text-rose-300"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Create / Edit Budget Modal */}
      {modalOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-0 backdrop-blur-sm sm:items-center sm:p-4"
          onClick={() => setModalOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={editingBudget ? "Edit budget" : "Set monthly budget"}
            className="lunar-card max-h-[92dvh] w-full overflow-y-auto rounded-t-3xl p-6 shadow-2xl sm:max-w-md sm:rounded-3xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-5 flex items-center justify-between">
              <h2 className="text-lg font-semibold text-white">
                {editingBudget ? "Edit Budget" : `Set Budget (${month})`}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close modal"
                className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {formError ? (
              <div
                role="status"
                aria-live="polite"
                className="mb-4 rounded-xl border border-rose-500/40 bg-rose-950/40 px-3.5 py-2.5 text-sm text-rose-200"
              >
                {formError}
              </div>
            ) : null}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                setFormError(null);
                saveMutation.mutate();
              }}
              className="space-y-4"
            >
              <div>
                <label
                  htmlFor={categorySelectId}
                  className="mb-1.5 block text-sm font-medium text-slate-200"
                >
                  Budget Scope
                </label>
                <select
                  id={categorySelectId}
                  disabled={Boolean(editingBudget)}
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  className="min-h-12 w-full rounded-xl border border-slate-700/70 bg-slate-950/75 px-3.5 text-base text-white disabled:opacity-60 focus:border-violet-400 focus:outline-none"
                >
                  <option value="">Overall Monthly Budget</option>
                  {expenseCategories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor={currencySelectId}
                    className="mb-1.5 block text-sm font-medium text-slate-200"
                  >
                    Currency
                  </label>
                  <select
                    id={currencySelectId}
                    value={currencyCode}
                    onChange={(e) =>
                      setCurrencyCode(e.target.value as CurrencyCode)
                    }
                    className="min-h-12 w-full rounded-xl border border-slate-700/70 bg-slate-950/75 px-3.5 text-base text-white focus:border-violet-400 focus:outline-none"
                  >
                    {CURRENCY_LIST.map((cur) => (
                      <option key={cur.code} value={cur.code}>
                        {cur.code} ({cur.symbol})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor={limitInputId}
                    className="mb-1.5 block text-sm font-medium text-slate-200"
                  >
                    Limit ({CURRENCY_META[currencyCode].symbol})
                  </label>
                  <input
                    id={limitInputId}
                    type="number"
                    required
                    min={CURRENCY_META[currencyCode].decimals === 0 ? "1" : "0.01"}
                    step={
                      CURRENCY_META[currencyCode].decimals === 0 ? "1" : "0.01"
                    }
                    inputMode={
                      CURRENCY_META[currencyCode].decimals === 0
                        ? "numeric"
                        : "decimal"
                    }
                    value={limitText}
                    onChange={(e) => setLimitText(e.target.value)}
                    placeholder="5000"
                    className="min-h-12 w-full rounded-xl border border-slate-700/70 bg-slate-950/75 px-3.5 text-base text-white placeholder:text-slate-500 focus:border-violet-400 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor={thresholdInputId}
                  className="mb-1.5 block text-sm font-medium text-slate-200"
                >
                  Warning Threshold (%)
                </label>
                <input
                  id={thresholdInputId}
                  type="number"
                  min={10}
                  max={100}
                  required
                  value={alertThresholdPct}
                  onChange={(e) => setAlertThresholdPct(e.target.value)}
                  className="min-h-12 w-full rounded-xl border border-slate-700/70 bg-slate-950/75 px-3.5 text-base text-white focus:border-violet-400 focus:outline-none"
                />
                <p className="mt-1 text-xs text-slate-400">
                  Shows a warning and logs an alert once spending hits this
                  percentage
                  {thresholdPreviewAmount !== null
                    ? ` (${formatMoneyMinor(thresholdPreviewAmount, currencyCode)}).`
                    : "."}
                </p>
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="min-h-11 rounded-xl border border-slate-700 px-4 text-sm font-medium text-slate-300 hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saveMutation.isPending}
                  className="min-h-11 rounded-xl bg-violet-600 px-5 text-sm font-semibold text-white transition-colors hover:bg-violet-500 disabled:opacity-60"
                >
                  {saveMutation.isPending
                    ? "Saving…"
                    : editingBudget
                      ? "Save Budget"
                      : "Create Budget"}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
