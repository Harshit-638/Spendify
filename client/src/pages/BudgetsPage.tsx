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
          <h1 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
            Monthly Budgets
          </h1>
          <p className="mt-0.5 text-sm text-[var(--text-muted)]">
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
              className="spendify-input min-h-11 rounded-xl px-3 text-sm focus:outline-none"
            />
          </div>

          <button
            type="button"
            onClick={() => copyMutation.mutate()}
            disabled={copyMutation.isPending}
            className="spendify-btn-secondary inline-flex min-h-11 items-center gap-1.5 rounded-xl px-3.5 text-xs font-medium disabled:opacity-60"
          >
            <Copy className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
            <span>
              {copyMutation.isPending
                ? "Copying…"
                : `Copy ${previousMonth}`}
            </span>
          </button>

          <button
            type="button"
            onClick={openCreateModal}
            className="spendify-btn-primary inline-flex min-h-11 items-center gap-1.5 rounded-xl px-4 text-xs font-semibold"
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
          className="rounded-2xl border px-4 py-3 text-xs"
          style={
            copyBanner.kind === "success"
              ? {
                  borderColor: "var(--positive)",
                  backgroundColor: "var(--positive-soft)",
                  color: "var(--positive)",
                }
              : {
                  borderColor: "var(--negative)",
                  backgroundColor: "var(--negative-soft)",
                  color: "var(--negative)",
                }
          }
        >
          {copyBanner.text}
        </div>
      ) : null}

      {/* Warning Banner */}
      {warningCount > 0 || exceededCount > 0 ? (
        <div
          role="status"
          className="lunar-card flex flex-wrap items-center gap-3 rounded-2xl p-4 text-sm"
          style={
            exceededCount > 0
              ? {
                  borderColor: "var(--negative)",
                  backgroundColor: "var(--negative-soft)",
                  color: "var(--negative)",
                }
              : {
                  borderColor: "var(--warning)",
                  backgroundColor: "var(--warning-soft)",
                  color: "var(--warning)",
                }
          }
        >
          <AlertTriangle className="h-4 w-4 shrink-0" />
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
        <div className="lunar-card rounded-2xl p-8 text-center text-sm text-[var(--negative)]">
          {error instanceof Error ? error.message : "Failed to load budgets."}
        </div>
      ) : !budgets.length ? (
        <div className="lunar-card rounded-2xl p-10 text-center">
          <Wallet className="mx-auto h-8 w-8 text-[var(--accent-primary)]" />
          <h2 className="mt-3 text-base font-semibold text-[var(--text-primary)]">
            No budgets set for {month}
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-[var(--text-muted)]">
            Create an overall monthly budget or per-category cap (like Food
            &amp; Mess or Hostel) to monitor spending automatically.
          </p>
          <button
            type="button"
            onClick={openCreateModal}
            className="spendify-btn-primary mt-5 inline-flex min-h-11 items-center gap-1.5 rounded-xl px-4 text-xs font-semibold"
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
            const statusColor = isOver
              ? "var(--negative)"
              : isWarning
                ? "var(--warning)"
                : "var(--positive)";
            const statusBg = isOver
              ? "var(--negative-soft)"
              : isWarning
                ? "var(--warning-soft)"
                : "var(--positive-soft)";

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
                        <h2 className="truncate text-base font-semibold text-[var(--text-primary)]">
                          {budget.categoryName}
                        </h2>
                      </div>
                      <p className="mt-1 text-xs text-[var(--text-muted)]">
                        {budget.currencyCode} • Alert at{" "}
                        {budget.alertThresholdPct}%
                      </p>
                    </div>

                    <span
                      className="inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold"
                      style={{ backgroundColor: statusBg, color: statusColor }}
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
                      <span className="font-mono-num font-semibold text-[var(--text-primary)]">
                        {formatMoneyMinor(
                          budget.spentMinor,
                          budget.currencyCode,
                        )}{" "}
                        <span className="text-xs font-normal text-[var(--text-muted)]">
                          spent of{" "}
                          {formatMoneyMinor(
                            budget.limitMinor,
                            budget.currencyCode,
                          )}
                        </span>
                      </span>
                      <span className="font-mono-num text-xs text-[var(--text-secondary)]">
                        {budget.percentage}%
                      </span>
                    </div>

                    <div
                      role="progressbar"
                      aria-label={`${budget.categoryName} budget progress`}
                      aria-valuenow={Math.min(100, budget.percentage)}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      className="h-2.5 overflow-hidden rounded-full"
                      style={{ backgroundColor: "var(--surface-elevated)" }}
                    >
                      <div
                        className="h-full rounded-full transition-[width] duration-300"
                        style={{
                          width: `${barWidth}%`,
                          backgroundColor: statusColor,
                        }}
                      />
                    </div>
                  </div>
                </div>

                <div
                  className="mt-4 flex items-center justify-between border-t pt-3"
                  style={{ borderColor: "var(--border-subtle)" }}
                >
                  <p
                    className="font-mono-num text-xs font-medium"
                    style={{
                      color:
                        budget.remainingMinor < 0
                          ? "var(--negative)"
                          : "var(--positive)",
                    }}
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
                      className="spendify-btn-secondary flex h-9 w-9 items-center justify-center rounded-xl"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>

                    {confirmDeleteId === budget.id ? (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => deleteMutation.mutate(budget.id)}
                          disabled={deleteMutation.isPending}
                          className="min-h-9 rounded-xl px-2.5 text-xs font-semibold text-white"
                          style={{ backgroundColor: "var(--negative)" }}
                        >
                          Confirm
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="spendify-btn-secondary min-h-9 rounded-xl px-2 text-xs"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(budget.id)}
                        aria-label={`Delete ${budget.categoryName} budget`}
                        className="spendify-btn-secondary flex h-9 w-9 items-center justify-center rounded-xl hover:text-[var(--negative)]"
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
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 p-0 backdrop-blur-sm sm:items-center sm:p-4"
          onClick={() => setModalOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={editingBudget ? "Edit budget" : "Set monthly budget"}
            className="lunar-card max-h-[92dvh] w-full overflow-y-auto rounded-t-2xl p-6 sm:max-w-md sm:rounded-2xl"
            style={{ backgroundColor: "var(--surface-card-strong)" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-5 flex items-center justify-between">
              <h2 className="text-lg font-semibold text-[var(--text-primary)]">
                {editingBudget ? "Edit Budget" : `Set Budget (${month})`}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close modal"
                className="flex h-10 w-10 items-center justify-center rounded-xl text-[var(--text-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {formError ? (
              <div
                role="status"
                aria-live="polite"
                className="mb-4 rounded-xl border px-3.5 py-2.5 text-sm"
                style={{
                  borderColor: "var(--negative)",
                  backgroundColor: "var(--negative-soft)",
                  color: "var(--negative)",
                }}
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
                  className="mb-1.5 block text-sm font-medium text-[var(--text-secondary)]"
                >
                  Budget Scope
                </label>
                <select
                  id={categorySelectId}
                  disabled={Boolean(editingBudget)}
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  className="spendify-input min-h-12 w-full rounded-xl px-3.5 text-base disabled:opacity-60 focus:outline-none"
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
                    className="mb-1.5 block text-sm font-medium text-[var(--text-secondary)]"
                  >
                    Currency
                  </label>
                  <select
                    id={currencySelectId}
                    value={currencyCode}
                    onChange={(e) => {
                      const nextCode = e.target.value as CurrencyCode;
                      setCurrencyCode(nextCode);
                      if (CURRENCY_META[nextCode].decimals === 0) {
                        setLimitText((prev) => prev.split(".")[0] || "");
                      }
                    }}
                    className="spendify-input min-h-12 w-full rounded-xl px-3.5 text-base focus:outline-none"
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
                    className="mb-1.5 block text-sm font-medium text-[var(--text-secondary)]"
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
                    className="spendify-input min-h-12 w-full rounded-xl px-3.5 font-mono-num text-base focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor={thresholdInputId}
                  className="mb-1.5 block text-sm font-medium text-[var(--text-secondary)]"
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
                  className="spendify-input min-h-12 w-full rounded-xl px-3.5 font-mono-num text-base focus:outline-none"
                />
                <p className="mt-1 text-xs text-[var(--text-muted)]">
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
                  className="spendify-btn-secondary min-h-11 rounded-xl px-4 text-sm font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saveMutation.isPending}
                  className="spendify-btn-primary min-h-11 rounded-xl px-5 text-sm font-semibold disabled:opacity-60"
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
