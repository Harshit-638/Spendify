import { useEffect, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CheckCircle2,
  Pencil,
  Plus,
  Sparkles,
  Target,
  Trash2,
  X,
} from "lucide-react";
import {
  CURRENCY_META,
  SUPPORTED_CURRENCY_CODES,
  formatMinorToInputString,
  formatMoneyMinor,
  parseMajorToMinor,
  type CurrencyCode,
  type SavingsGoalItem,
} from "@spendify/shared";
import { spendifyApi } from "../lib/api";
import { useSession } from "../lib/auth-client";
import { formatDisplayDate } from "../lib/format";

export function GoalsPage() {
  const { data: session } = useSession();
  const queryClient = useQueryClient();

  const { data: overview } = useQuery({
    queryKey: ["dashboard-overview"],
    queryFn: spendifyApi.getDashboardOverview,
    enabled: Boolean(session?.user),
  });

  const {
    data: goalsData,
    isPending,
    isError,
    error,
  } = useQuery({
    queryKey: ["goals"],
    queryFn: spendifyApi.getGoals,
    enabled: Boolean(session?.user),
  });

  const defaultCurrency = overview?.profile.currencyCode ?? "INR";

  const [createOpen, setCreateOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState<SavingsGoalItem | null>(null);
  const [title, setTitle] = useState("");
  const [currencyCode, setCurrencyCode] =
    useState<CurrencyCode>(defaultCurrency);
  const [targetAmount, setTargetAmount] = useState("");
  const [initialAmount, setInitialAmount] = useState("");
  const [targetDate, setTargetDate] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  const [contributingGoal, setContributingGoal] =
    useState<SavingsGoalItem | null>(null);
  const [contributionAmount, setContributionAmount] = useState("");
  const [contributionNote, setContributionNote] = useState("");
  const [contributionError, setContributionError] = useState<string | null>(
    null,
  );

  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  useEffect(() => {
    if (!createOpen && !contributingGoal) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setCreateOpen(false);
        setContributingGoal(null);
      }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [createOpen, contributingGoal]);

  const createMutation = useMutation({
    mutationFn: spendifyApi.createGoal,
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["goals"] }),
        queryClient.invalidateQueries({ queryKey: ["dashboard-overview"] }),
        queryClient.invalidateQueries({ queryKey: ["notifications"] }),
      ]);
      setCreateOpen(false);
      setEditingGoal(null);
      setTitle("");
      setTargetAmount("");
      setInitialAmount("");
      setTargetDate("");
      setFormError(null);
    },
    onError: (err) => {
      setFormError(err instanceof Error ? err.message : "Could not save goal.");
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({
      id,
      title: nextTitle,
      currencyCode: nextCurrency,
      targetMinor,
      targetDate: nextDate,
    }: {
      id: string;
      title: string;
      currencyCode: CurrencyCode;
      targetMinor: number;
      targetDate: string | null;
    }) =>
      spendifyApi.updateGoal(id, {
        title: nextTitle,
        currencyCode: nextCurrency,
        targetMinor,
        targetDate: nextDate,
      }),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["goals"] }),
        queryClient.invalidateQueries({ queryKey: ["dashboard-overview"] }),
      ]);
      setCreateOpen(false);
      setEditingGoal(null);
      setFormError(null);
    },
    onError: (err) => {
      setFormError(err instanceof Error ? err.message : "Could not update goal.");
    },
  });

  const contributeMutation = useMutation({
    mutationFn: ({
      id,
      amountMinor,
      note,
    }: {
      id: string;
      amountMinor: number;
      note?: string;
    }) => spendifyApi.contributeGoal(id, { amountMinor, note: note || null }),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["goals"] }),
        queryClient.invalidateQueries({ queryKey: ["dashboard-overview"] }),
        queryClient.invalidateQueries({ queryKey: ["notifications"] }),
      ]);
      setContributingGoal(null);
      setContributionAmount("");
      setContributionNote("");
      setContributionError(null);
    },
    onError: (err) => {
      setContributionError(
        err instanceof Error ? err.message : "Could not add contribution.",
      );
    },
  });

  const deleteMutation = useMutation({
    mutationFn: spendifyApi.deleteGoal,
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["goals"] }),
        queryClient.invalidateQueries({ queryKey: ["dashboard-overview"] }),
      ]);
      setConfirmDeleteId(null);
    },
  });

  function openCreateModal() {
    setEditingGoal(null);
    setTitle("");
    setCurrencyCode(defaultCurrency);
    setTargetAmount("");
    setInitialAmount("");
    setTargetDate("");
    setFormError(null);
    setCreateOpen(true);
  }

  function openEditModal(goal: SavingsGoalItem) {
    setEditingGoal(goal);
    setTitle(goal.title);
    setCurrencyCode(goal.currencyCode);
    setTargetAmount(
      formatMinorToInputString(goal.targetMinor, goal.currencyCode),
    );
    setInitialAmount("");
    setTargetDate(goal.targetDate ?? "");
    setFormError(null);
    setCreateOpen(true);
  }

  function handleCreateSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);

    if (!title.trim()) {
      setFormError("Enter a goal title.");
      return;
    }

    const targetMinor = parseMajorToMinor(targetAmount, currencyCode);
    if (targetMinor === null || targetMinor <= 0) {
      setFormError("Enter a valid target amount greater than zero.");
      return;
    }

    if (editingGoal) {
      updateMutation.mutate({
        id: editingGoal.id,
        title: title.trim(),
        currencyCode,
        targetMinor,
        targetDate: targetDate || null,
      });
      return;
    }

    let currentMinor = 0;
    if (initialAmount.trim()) {
      const parsedCurrent = parseMajorToMinor(initialAmount, currencyCode);
      if (parsedCurrent === null || parsedCurrent < 0) {
        setFormError("Enter a valid initial saved amount.");
        return;
      }
      currentMinor = parsedCurrent;
    }

    createMutation.mutate({
      title: title.trim(),
      currencyCode,
      targetMinor,
      currentMinor,
      targetDate: targetDate || null,
      accentColor: "#8B5CF6",
    });
  }

  function handleContributeSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!contributingGoal) return;
    setContributionError(null);

    const amountMinor = parseMajorToMinor(
      contributionAmount,
      contributingGoal.currencyCode,
    );
    if (amountMinor === null || amountMinor <= 0) {
      setContributionError("Enter a valid contribution greater than zero.");
      return;
    }

    contributeMutation.mutate({
      id: contributingGoal.id,
      amountMinor,
      note: contributionNote.trim() || undefined,
    });
  }

  const goals = goalsData?.items ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
            Savings Goals
          </h1>
          <p className="mt-0.5 text-sm text-[var(--text-muted)]">
            Track emergency funds, laptop upgrades, semester fees, or travel
            savings in each goal&apos;s own currency.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="spendify-btn-primary inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl px-4 text-xs font-semibold"
        >
          <Plus className="h-4 w-4" />
          <span>New Goal</span>
        </button>
      </div>

      {isPending ? (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="lunar-card h-48 animate-pulse rounded-2xl p-5"
            />
          ))}
        </div>
      ) : isError ? (
        <div className="lunar-card rounded-2xl p-6 text-sm text-[var(--negative)]">
          {error instanceof Error ? error.message : "Could not load goals."}
        </div>
      ) : !goals.length ? (
        <section className="lunar-card rounded-2xl p-8 text-center">
          <div
            className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl"
            style={{
              backgroundColor: "var(--accent-primary-soft)",
              color: "var(--accent-primary)",
            }}
          >
            <Target className="h-6 w-6" />
          </div>
          <h2 className="mt-4 text-base font-semibold text-[var(--text-primary)]">
            No savings goals yet
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-[var(--text-muted)]">
            Start with one concrete milestone, like an emergency cushion or next
            semester&apos;s books, and log deposits as you go.
          </p>
          <button
            type="button"
            onClick={openCreateModal}
            className="spendify-btn-primary mt-5 inline-flex min-h-10 items-center gap-1.5 rounded-xl px-4 text-xs font-semibold"
          >
            <Plus className="h-4 w-4" />
            <span>Create your first goal</span>
          </button>
        </section>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {goals.map((goal) => {
            const isCompleted = goal.status === "completed";
            return (
              <article
                key={goal.id}
                className="lunar-card lunar-card-interactive flex flex-col justify-between rounded-2xl p-5"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h2 className="truncate text-base font-semibold text-[var(--text-primary)]">
                        {goal.title}
                      </h2>
                      <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                        {goal.targetDate
                          ? `Target by ${formatDisplayDate(goal.targetDate)}`
                          : "Flexible timeline"}{" "}
                        • {goal.currencyCode}
                      </p>
                    </div>

                    <span
                      className="inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold"
                      style={
                        isCompleted
                          ? {
                              backgroundColor: "var(--positive-soft)",
                              color: "var(--positive)",
                            }
                          : {
                              backgroundColor: "var(--accent-primary-soft)",
                              color: "var(--accent-primary)",
                            }
                      }
                    >
                      {isCompleted ? (
                        <>
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>Completed</span>
                        </>
                      ) : (
                        <>
                          <Sparkles className="h-3.5 w-3.5" />
                          <span>Active</span>
                        </>
                      )}
                    </span>
                  </div>

                  <div className="mt-4">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="font-mono-num text-xl font-semibold text-[var(--text-primary)]">
                        {formatMoneyMinor(goal.currentMinor, goal.currencyCode)}
                      </span>
                      <span className="font-mono-num text-xs text-[var(--text-muted)]">
                        of {formatMoneyMinor(goal.targetMinor, goal.currencyCode)}
                      </span>
                    </div>

                    <div
                      role="progressbar"
                      aria-label={`${goal.title} progress`}
                      aria-valuenow={goal.percentage}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      className="mt-2.5 h-2.5 overflow-hidden rounded-full"
                      style={{ backgroundColor: "var(--surface-elevated)" }}
                    >
                      <div
                        className="h-full rounded-full transition-[width] duration-300"
                        style={{
                          width: `${goal.percentage}%`,
                          backgroundColor: isCompleted
                            ? "var(--positive)"
                            : "var(--accent-primary)",
                        }}
                      />
                    </div>

                    <div className="mt-2 flex items-center justify-between text-xs text-[var(--text-muted)]">
                      <span className="font-mono-num">{goal.percentage}% saved</span>
                      <span className="font-mono-num">
                        {goal.remainingMinor > 0
                          ? `${formatMoneyMinor(goal.remainingMinor, goal.currencyCode)} to go`
                          : "Goal reached"}
                      </span>
                    </div>
                  </div>
                </div>

                <div
                  className="mt-5 flex items-center justify-between gap-2 border-t pt-3.5"
                  style={{ borderColor: "var(--border-subtle)" }}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setContributingGoal(goal);
                      setContributionAmount("");
                      setContributionNote("");
                      setContributionError(null);
                    }}
                    className="spendify-btn-secondary inline-flex min-h-9 items-center gap-1.5 rounded-xl px-3 text-xs font-medium"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Add contribution</span>
                  </button>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openEditModal(goal)}
                      aria-label={`Edit ${goal.title}`}
                      className="rounded-lg p-2 text-[var(--text-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)]"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>

                    {confirmDeleteId === goal.id ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => deleteMutation.mutate(goal.id)}
                          disabled={deleteMutation.isPending}
                          className="rounded-lg px-2.5 py-1.5 text-xs font-semibold text-white"
                          style={{ backgroundColor: "var(--negative)" }}
                        >
                          Confirm
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="rounded-lg px-2 py-1.5 text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(goal.id)}
                        aria-label={`Delete ${goal.title}`}
                        className="rounded-lg p-2 text-[var(--text-muted)] hover:bg-[var(--negative-soft)] hover:text-[var(--negative)]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Create Goal Modal */}
      {createOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="create-goal-title"
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 p-0 backdrop-blur-sm sm:items-center sm:p-4"
          onClick={() => setCreateOpen(false)}
        >
          <div
            className="lunar-card max-h-[92dvh] w-full overflow-y-auto rounded-t-2xl p-6 sm:max-w-md sm:rounded-2xl"
            style={{ backgroundColor: "var(--surface-card-strong)" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2
                id="create-goal-title"
                className="text-base font-semibold text-[var(--text-primary)]"
              >
                {editingGoal ? "Edit Savings Goal" : "New Savings Goal"}
              </h2>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                aria-label="Close modal"
                className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleCreateSubmit} className="mt-4 space-y-4">
              {formError ? (
                <div
                  role="alert"
                  className="rounded-xl px-3.5 py-2.5 text-xs"
                  style={{
                    backgroundColor: "var(--negative-soft)",
                    color: "var(--negative)",
                  }}
                >
                  {formError}
                </div>
              ) : null}

              <div>
                <label
                  htmlFor="goal-title"
                  className="block text-xs font-medium text-[var(--text-secondary)]"
                >
                  Goal title
                </label>
                <input
                  id="goal-title"
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Emergency Fund or Laptop Upgrade"
                  className="spendify-input mt-1.5 h-11 w-full rounded-xl px-3 text-sm"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="goal-currency"
                    className="block text-xs font-medium text-[var(--text-secondary)]"
                  >
                    Currency
                  </label>
                  <select
                    id="goal-currency"
                    value={currencyCode}
                    onChange={(e) =>
                      setCurrencyCode(e.target.value as CurrencyCode)
                    }
                    className="spendify-input mt-1.5 h-11 w-full rounded-xl px-3 text-sm"
                  >
                    {SUPPORTED_CURRENCY_CODES.map((code) => (
                      <option key={code} value={code}>
                        {code} ({CURRENCY_META[code].symbol})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="goal-target"
                    className="block text-xs font-medium text-[var(--text-secondary)]"
                  >
                    Target amount ({currencyCode})
                  </label>
                  <input
                    id="goal-target"
                    type="text"
                    inputMode="decimal"
                    required
                    value={targetAmount}
                    onChange={(e) => setTargetAmount(e.target.value)}
                    placeholder="5000"
                    className="spendify-input mt-1.5 h-11 w-full rounded-xl px-3 font-mono-num text-sm"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                {!editingGoal ? (
                  <div>
                    <label
                      htmlFor="goal-initial"
                      className="block text-xs font-medium text-[var(--text-secondary)]"
                    >
                      Starting saved (optional)
                    </label>
                    <input
                      id="goal-initial"
                      type="text"
                      inputMode="decimal"
                      value={initialAmount}
                      onChange={(e) => setInitialAmount(e.target.value)}
                      placeholder="0"
                      className="spendify-input mt-1.5 h-11 w-full rounded-xl px-3 font-mono-num text-sm"
                    />
                  </div>
                ) : null}

                <div>
                  <label
                    htmlFor="goal-date"
                    className="block text-xs font-medium text-[var(--text-secondary)]"
                  >
                    Target date (optional)
                  </label>
                  <input
                    id="goal-date"
                    type="date"
                    value={targetDate}
                    onChange={(e) => setTargetDate(e.target.value)}
                    className="spendify-input mt-1.5 h-11 w-full rounded-xl px-3 text-sm"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="spendify-btn-secondary min-h-10 rounded-xl px-4 text-xs font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={createMutation.isPending || updateMutation.isPending}
                  className="spendify-btn-primary min-h-10 rounded-xl px-4 text-xs font-semibold disabled:opacity-60"
                >
                  {createMutation.isPending || updateMutation.isPending
                    ? "Saving…"
                    : editingGoal
                      ? "Save Changes"
                      : "Save Goal"}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {/* Contribute Modal */}
      {contributingGoal ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="contribute-goal-title"
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 p-0 backdrop-blur-sm sm:items-center sm:p-4"
          onClick={() => setContributingGoal(null)}
        >
          <div
            className="lunar-card max-h-[92dvh] w-full overflow-y-auto rounded-t-2xl p-6 sm:max-w-sm sm:rounded-2xl"
            style={{ backgroundColor: "var(--surface-card-strong)" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2
                id="contribute-goal-title"
                className="truncate text-base font-semibold text-[var(--text-primary)]"
              >
                Add to {contributingGoal.title}
              </h2>
              <button
                type="button"
                onClick={() => setContributingGoal(null)}
                aria-label="Close modal"
                className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleContributeSubmit} className="mt-4 space-y-4">
              {contributionError ? (
                <div
                  role="alert"
                  className="rounded-xl px-3.5 py-2.5 text-xs"
                  style={{
                    backgroundColor: "var(--negative-soft)",
                    color: "var(--negative)",
                  }}
                >
                  {contributionError}
                </div>
              ) : null}

              <div>
                <label
                  htmlFor="contribute-amount"
                  className="block text-xs font-medium text-[var(--text-secondary)]"
                >
                  Amount ({contributingGoal.currencyCode})
                </label>
                <input
                  id="contribute-amount"
                  type="text"
                  inputMode="decimal"
                  required
                  value={contributionAmount}
                  onChange={(e) => setContributionAmount(e.target.value)}
                  placeholder="500"
                  className="spendify-input mt-1.5 h-11 w-full rounded-xl px-3 font-mono-num text-sm"
                />
              </div>

              <div>
                <label
                  htmlFor="contribute-note"
                  className="block text-xs font-medium text-[var(--text-secondary)]"
                >
                  Note (optional)
                </label>
                <input
                  id="contribute-note"
                  type="text"
                  value={contributionNote}
                  onChange={(e) => setContributionNote(e.target.value)}
                  placeholder="e.g. Monthly pocket money transfer"
                  className="spendify-input mt-1.5 h-11 w-full rounded-xl px-3 text-sm"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setContributingGoal(null)}
                  className="spendify-btn-secondary min-h-10 rounded-xl px-4 text-xs font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={contributeMutation.isPending}
                  className="spendify-btn-primary min-h-10 rounded-xl px-4 text-xs font-semibold disabled:opacity-60"
                >
                  {contributeMutation.isPending
                    ? "Adding…"
                    : "Save Contribution"}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
