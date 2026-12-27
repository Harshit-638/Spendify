import { useEffect, useId, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowDownLeft,
  ArrowUpRight,
  CalendarClock,
  CheckCircle2,
  HandCoins,
  Pencil,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import {
  CURRENCY_LIST,
  CURRENCY_META,
  formatMinorToInputString,
  formatMoneyMinor,
  parseMajorToMinor,
  type BorrowLendDirection,
  type BorrowLendItem,
  type BorrowLendStatus,
  type CurrencyCode,
} from "@spendify/shared";
import { spendifyApi } from "../lib/api";
import { useSession } from "../lib/auth-client";
import { formatDisplayDate } from "../lib/format";

type FilterTab = "all" | "lent" | "borrowed" | "settled";

export function BorrowLendPage() {
  const { data: session } = useSession();
  const queryClient = useQueryClient();
  const todayIso = new Date().toISOString().slice(0, 10);

  const personId = useId();
  const contactId = useId();
  const currencyId = useId();
  const amountId = useId();
  const issuedId = useId();
  const dueId = useId();
  const reasonId = useId();
  const repayAmountId = useId();
  const repayDateId = useId();
  const repayNoteId = useId();

  const [tab, setTab] = useState<FilterTab>("all");
  const [modalOpen, setModalOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<BorrowLendItem | null>(
    null,
  );
  const [direction, setDirection] = useState<BorrowLendDirection>("lent");
  const [personName, setPersonName] = useState("");
  const [personContact, setPersonContact] = useState("");
  const [currencyCode, setCurrencyCode] = useState<CurrencyCode>("INR");
  const [amountText, setAmountText] = useState("");
  const [issuedOn, setIssuedOn] = useState(todayIso);
  const [dueOn, setDueOn] = useState("");
  const [reason, setReason] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  const [repayingRecord, setRepayingRecord] = useState<BorrowLendItem | null>(
    null,
  );
  const [repayAmount, setRepayAmount] = useState("");
  const [repayPaidOn, setRepayPaidOn] = useState(todayIso);
  const [repayNote, setRepayNote] = useState("");
  const [repayError, setRepayError] = useState<string | null>(null);

  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const { data: profile } = useQuery({
    queryKey: ["user-profile"],
    queryFn: spendifyApi.getMe,
    enabled: Boolean(session?.user),
  });

  const queryParams: {
    direction?: BorrowLendDirection;
    status?: BorrowLendStatus;
  } =
    tab === "lent"
      ? { direction: "lent" }
      : tab === "borrowed"
        ? { direction: "borrowed" }
        : tab === "settled"
          ? { status: "settled" }
          : {};

  const { data, isPending, isError, error } = useQuery({
    queryKey: ["borrow-lend", tab],
    queryFn: () => spendifyApi.getBorrowLend(queryParams),
    enabled: Boolean(session?.user),
  });

  const preferredCurrency = profile?.currencyCode ?? "INR";

  useEffect(() => {
    if (!modalOpen && !repayingRecord) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setModalOpen(false);
        setRepayingRecord(null);
      }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [modalOpen, repayingRecord]);

  const invalidateAll = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ["borrow-lend"] }),
      queryClient.invalidateQueries({ queryKey: ["dashboard-overview"] }),
      queryClient.invalidateQueries({ queryKey: ["notifications"] }),
    ]);

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (editingRecord) {
        return spendifyApi.updateBorrowLend(editingRecord.id, {
          personName: personName.trim(),
          personContact: personContact.trim() || null,
          reason: reason.trim() || null,
          issuedOn,
          dueOn: dueOn || null,
        });
      }
      const minor = parseMajorToMinor(amountText, currencyCode);
      if (minor === null || minor <= 0) {
        throw new Error("Enter a valid amount greater than zero.");
      }
      return spendifyApi.createBorrowLend({
        direction,
        personName: personName.trim(),
        personContact: personContact.trim() || null,
        currencyCode,
        principalMinor: minor,
        reason: reason.trim() || null,
        issuedOn,
        dueOn: dueOn || null,
      });
    },
    onSuccess: async () => {
      setModalOpen(false);
      setEditingRecord(null);
      await invalidateAll();
    },
    onError: (err) => {
      setFormError(
        err instanceof Error ? err.message : "Could not save record.",
      );
    },
  });

  const repayMutation = useMutation({
    mutationFn: ({
      id,
      amountMinor,
      paidOn,
      note,
    }: {
      id: string;
      amountMinor: number;
      paidOn: string;
      note?: string;
    }) =>
      spendifyApi.repayBorrowLend(id, {
        amountMinor,
        paidOn,
        note: note || null,
      }),
    onSuccess: async () => {
      setRepayingRecord(null);
      await invalidateAll();
    },
    onError: (err) => {
      setRepayError(
        err instanceof Error ? err.message : "Could not record repayment.",
      );
    },
  });

  const deleteMutation = useMutation({
    mutationFn: spendifyApi.deleteBorrowLend,
    onSuccess: async () => {
      setConfirmDeleteId(null);
      await invalidateAll();
    },
  });

  function openCreateModal(initialDirection: BorrowLendDirection = "lent") {
    setEditingRecord(null);
    setDirection(initialDirection);
    setPersonName("");
    setPersonContact("");
    setCurrencyCode(preferredCurrency);
    setAmountText("");
    setIssuedOn(todayIso);
    setDueOn("");
    setReason("");
    setFormError(null);
    setModalOpen(true);
  }

  function openEditModal(record: BorrowLendItem) {
    setEditingRecord(record);
    setDirection(record.direction);
    setPersonName(record.personName);
    setPersonContact(record.personContact ?? "");
    setCurrencyCode(record.currencyCode);
    setAmountText(
      formatMinorToInputString(record.principalMinor, record.currencyCode),
    );
    setIssuedOn(record.issuedOn);
    setDueOn(record.dueOn ?? "");
    setReason(record.reason ?? "");
    setFormError(null);
    setModalOpen(true);
  }

  function openRepayModal(record: BorrowLendItem) {
    setRepayingRecord(record);
    setRepayAmount(
      formatMinorToInputString(record.remainingMinor, record.currencyCode),
    );
    setRepayPaidOn(todayIso);
    setRepayNote("");
    setRepayError(null);
  }

  function handleSaveSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    if (!personName.trim()) {
      setFormError("Enter the person's name.");
      return;
    }
    if (!editingRecord) {
      const minor = parseMajorToMinor(amountText, currencyCode);
      if (minor === null || minor <= 0) {
        setFormError("Enter a valid amount greater than zero.");
        return;
      }
    }
    if (dueOn && dueOn < issuedOn) {
      setFormError("Due date must be on or after the date given/borrowed.");
      return;
    }
    saveMutation.mutate();
  }

  function handleRepaySubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!repayingRecord) return;
    setRepayError(null);

    const amountMinor = parseMajorToMinor(
      repayAmount,
      repayingRecord.currencyCode,
    );
    if (amountMinor === null || amountMinor <= 0) {
      setRepayError("Enter a repayment amount greater than zero.");
      return;
    }
    if (amountMinor > repayingRecord.remainingMinor) {
      setRepayError(
        `Repayment cannot exceed remaining ${formatMoneyMinor(repayingRecord.remainingMinor, repayingRecord.currencyCode)}.`,
      );
      return;
    }

    repayMutation.mutate({
      id: repayingRecord.id,
      amountMinor,
      paidOn: repayPaidOn,
      note: repayNote.trim() || undefined,
    });
  }

  const items = data?.items ?? [];
  const summaryByCurrency = data?.summaryByCurrency ?? [];
  const preferredBucket = summaryByCurrency.find(
    (s) => s.currencyCode === preferredCurrency,
  ) ?? {
    currencyCode: preferredCurrency,
    totalLentOpenMinor: 0,
    totalBorrowedOpenMinor: 0,
    openCount: 0,
  };

  const selectedMeta = CURRENCY_META[currencyCode] ?? CURRENCY_META.INR;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
            Borrow &amp; Lend
          </h1>
          <p className="mt-0.5 text-sm text-[var(--text-muted)]">
            Track money shared with friends or roommates separately from your
            monthly income and expenses.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => openCreateModal("borrowed")}
            className="spendify-btn-secondary inline-flex min-h-10 items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold"
          >
            <ArrowDownLeft className="h-4 w-4 text-[var(--negative)]" />
            <span>I Borrowed</span>
          </button>
          <button
            type="button"
            onClick={() => openCreateModal("lent")}
            className="spendify-btn-primary inline-flex min-h-10 items-center gap-1.5 rounded-xl px-4 text-xs font-semibold"
          >
            <Plus className="h-4 w-4" />
            <span>I Lent Money</span>
          </button>
        </div>
      </div>

      {/* Summary Cards (kept separate from income/expenses) */}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="lunar-card rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-[var(--text-muted)]">
            <span>To Collect (Money You Lent • {preferredCurrency})</span>
            <ArrowUpRight className="h-4 w-4 text-[var(--positive)]" />
          </div>
          <p className="mt-2 font-mono-num text-2xl font-bold text-[var(--positive)]">
            {formatMoneyMinor(
              preferredBucket.totalLentOpenMinor,
              preferredCurrency,
            )}
          </p>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            Pending repayments owed to you (excluded from Monthly Income)
          </p>
        </div>

        <div className="lunar-card rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-[var(--text-muted)]">
            <span>To Pay Back (Money You Borrowed • {preferredCurrency})</span>
            <ArrowDownLeft className="h-4 w-4 text-[var(--negative)]" />
          </div>
          <p className="mt-2 font-mono-num text-2xl font-bold text-[var(--negative)]">
            {formatMoneyMinor(
              preferredBucket.totalBorrowedOpenMinor,
              preferredCurrency,
            )}
          </p>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            Pending amounts you owe (excluded from Monthly Expenses)
          </p>
        </div>
      </div>

      {summaryByCurrency.length > 1 ? (
        <div className="lunar-card flex flex-wrap items-center gap-3 rounded-2xl px-4 py-3 text-xs">
          <span className="font-semibold text-[var(--accent-primary)]">
            Open balances by currency:
          </span>
          {summaryByCurrency.map((bucket) => (
            <span
              key={bucket.currencyCode}
              className="font-mono-num text-[var(--text-secondary)]"
            >
              {bucket.currencyCode}: Lent{" "}
              {formatMoneyMinor(bucket.totalLentOpenMinor, bucket.currencyCode)}
              {" • "}Borrowed{" "}
              {formatMoneyMinor(
                bucket.totalBorrowedOpenMinor,
                bucket.currencyCode,
              )}
            </span>
          ))}
        </div>
      ) : null}

      {/* Filter Tabs */}
      <div
        role="tablist"
        aria-label="Filter borrow and lend records"
        className="flex flex-wrap gap-2"
      >
        {(
          [
            { id: "all", label: "All Records" },
            { id: "lent", label: "Money Lent" },
            { id: "borrowed", label: "Money Borrowed" },
            { id: "settled", label: "Settled" },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={tab === item.id}
            onClick={() => setTab(item.id)}
            className={`min-h-9 rounded-xl border px-3.5 text-xs font-semibold transition-colors ${
              tab === item.id
                ? "spendify-btn-primary border-transparent"
                : "spendify-btn-secondary"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Records List */}
      {isPending ? (
        <div className="space-y-3">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="lunar-card h-28 animate-pulse rounded-2xl p-5"
            />
          ))}
        </div>
      ) : isError ? (
        <div className="lunar-card rounded-2xl p-6 text-sm text-[var(--negative)]">
          {error instanceof Error
            ? error.message
            : "Could not load borrow and lend records."}
        </div>
      ) : !items.length ? (
        <section className="lunar-card rounded-2xl p-8 text-center">
          <div
            className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl"
            style={{
              backgroundColor: "var(--accent-primary-soft)",
              color: "var(--accent-primary)",
            }}
          >
            <HandCoins className="h-6 w-6" />
          </div>
          <h2 className="mt-4 text-base font-semibold text-[var(--text-primary)]">
            No borrow or lend records here
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-xs text-[var(--text-muted)]">
            Keep track of hostel IOUs, split trips, or borrowed cash with due
            dates and partial repayments.
          </p>
        </section>
      ) : (
        <div className="space-y-4">
          {items.map((record) => {
            const isSettled = record.status === "settled";
            const isOverdue =
              !isSettled && Boolean(record.dueOn && record.dueOn < todayIso);
            const pct =
              record.principalMinor > 0
                ? Math.round(
                    (record.repaidMinor / record.principalMinor) * 100,
                  )
                : 100;

            return (
              <article
                key={record.id}
                className="lunar-card rounded-2xl p-5"
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className="rounded-lg px-2 py-0.5 text-[11px] font-semibold"
                        style={
                          record.direction === "lent"
                            ? {
                                backgroundColor: "var(--positive-soft)",
                                color: "var(--positive)",
                              }
                            : {
                                backgroundColor: "var(--negative-soft)",
                                color: "var(--negative)",
                              }
                        }
                      >
                        {record.direction === "lent" ? "Lent to" : "Borrowed from"}
                      </span>
                      <h2 className="truncate text-base font-semibold text-[var(--text-primary)]">
                        {record.personName}
                      </h2>
                      <span
                        className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold"
                        style={
                          isSettled
                            ? {
                                backgroundColor: "var(--positive-soft)",
                                color: "var(--positive)",
                              }
                            : isOverdue
                              ? {
                                  backgroundColor: "var(--negative-soft)",
                                  color: "var(--negative)",
                                }
                              : {
                                  backgroundColor: "var(--warning-soft)",
                                  color: "var(--warning)",
                                }
                        }
                      >
                        {isSettled ? (
                          <>
                            <CheckCircle2 className="h-3 w-3" />
                            <span>Paid</span>
                          </>
                        ) : isOverdue ? (
                          <span>Overdue</span>
                        ) : record.status === "partial" ? (
                          <span>Partial</span>
                        ) : (
                          <span>Unpaid</span>
                        )}
                      </span>
                    </div>

                    <p className="text-xs text-[var(--text-muted)]">
                      Date: {formatDisplayDate(record.issuedOn)}
                      {record.dueOn ? (
                        <>
                          {" • "}
                          <span className="inline-flex items-center gap-1">
                            <CalendarClock className="h-3 w-3" />
                            Due {formatDisplayDate(record.dueOn)}
                          </span>
                        </>
                      ) : null}
                      {record.personContact
                        ? ` • ${record.personContact}`
                        : ""}
                    </p>

                    {record.reason ? (
                      <p className="text-xs text-[var(--text-secondary)]">
                        {record.reason}
                      </p>
                    ) : null}
                  </div>

                  <div className="text-left sm:text-right">
                    <p className="font-mono-num text-xl font-bold text-[var(--text-primary)]">
                      {formatMoneyMinor(
                        record.remainingMinor,
                        record.currencyCode,
                      )}
                      <span className="ml-1.5 text-xs font-normal text-[var(--text-muted)]">
                        remaining
                      </span>
                    </p>
                    <p className="font-mono-num text-xs text-[var(--text-muted)]">
                      Total:{" "}
                      {formatMoneyMinor(
                        record.principalMinor,
                        record.currencyCode,
                      )}
                    </p>
                  </div>
                </div>

                {/* Progress Bar */}
                <div className="mt-3 flex items-center gap-3">
                  <div
                    className="h-2 flex-1 overflow-hidden rounded-full"
                    style={{ backgroundColor: "var(--surface-elevated)" }}
                  >
                    <div
                      className="h-full rounded-full transition-[width] duration-300"
                      style={{
                        width: `${pct}%`,
                        backgroundColor: isSettled
                          ? "var(--positive)"
                          : "var(--accent-primary)",
                      }}
                    />
                  </div>
                  <span className="font-mono-num text-xs text-[var(--text-muted)]">
                    {pct}% repaid
                  </span>
                </div>

                {/* Repayment History */}
                {record.repayments.length > 0 ? (
                  <div
                    className="mt-3 rounded-xl border p-3"
                    style={{
                      borderColor: "var(--border-subtle)",
                      backgroundColor: "var(--surface-elevated)",
                    }}
                  >
                    <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                      Repayments ({record.repayments.length})
                    </p>
                    <ul className="space-y-1 text-xs">
                      {record.repayments.map((rep) => (
                        <li
                          key={rep.id}
                          className="flex items-center justify-between gap-2 text-[var(--text-secondary)]"
                        >
                          <span>
                            {formatDisplayDate(rep.paidOn)}
                            {rep.note ? ` — ${rep.note}` : ""}
                          </span>
                          <span className="font-mono-num font-semibold text-[var(--positive)]">
                            {formatMoneyMinor(rep.amountMinor, rep.currencyCode)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}

                {/* Actions */}
                <div
                  className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t pt-3"
                  style={{ borderColor: "var(--border-subtle)" }}
                >
                  <div className="flex flex-wrap items-center gap-2">
                    {!isSettled ? (
                      <button
                        type="button"
                        onClick={() => openRepayModal(record)}
                        className="spendify-btn-primary inline-flex min-h-9 items-center gap-1.5 rounded-xl px-3 text-xs font-semibold"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>Record Repayment</span>
                      </button>
                    ) : null}

                    <button
                      type="button"
                      onClick={() => openEditModal(record)}
                      className="spendify-btn-secondary inline-flex min-h-9 items-center gap-1.5 rounded-xl px-3 text-xs font-medium"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      <span>Edit</span>
                    </button>
                  </div>

                  {confirmDeleteId === record.id ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => deleteMutation.mutate(record.id)}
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
                      onClick={() => setConfirmDeleteId(record.id)}
                      aria-label={`Delete ${record.personName}`}
                      className="rounded-lg p-2 text-[var(--text-muted)] hover:bg-[var(--negative-soft)] hover:text-[var(--negative)]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Create / Edit Modal */}
      {modalOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="borrow-lend-modal-title"
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 p-0 backdrop-blur-sm sm:items-center sm:p-4"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="lunar-card max-h-[92dvh] w-full overflow-y-auto rounded-t-2xl p-6 sm:max-w-md sm:rounded-2xl"
            style={{ backgroundColor: "var(--surface-card-strong)" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between">
              <h2
                id="borrow-lend-modal-title"
                className="text-lg font-semibold text-[var(--text-primary)]"
              >
                {editingRecord ? "Edit Borrow & Lend" : "New Borrow & Lend"}
              </h2>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--surface-hover)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {formError ? (
              <p
                role="alert"
                className="mb-4 rounded-xl border px-3 py-2 text-xs"
                style={{
                  borderColor: "var(--negative)",
                  backgroundColor: "var(--negative-soft)",
                  color: "var(--negative)",
                }}
              >
                {formError}
              </p>
            ) : null}

            <form onSubmit={handleSaveSubmit} className="space-y-4">
              {!editingRecord ? (
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      { value: "lent", label: "I Lent Money" },
                      { value: "borrowed", label: "I Borrowed" },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setDirection(opt.value)}
                      className={`min-h-10 rounded-xl border text-xs font-semibold ${
                        direction === opt.value
                          ? "spendify-btn-primary border-transparent"
                          : "spendify-btn-secondary"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              ) : null}

              <div>
                <label
                  htmlFor={personId}
                  className="mb-1 block text-xs font-medium text-[var(--text-secondary)]"
                >
                  Person&apos;s Name
                </label>
                <input
                  id={personId}
                  type="text"
                  required
                  maxLength={80}
                  placeholder="e.g., Rohan Verma"
                  value={personName}
                  onChange={(e) => setPersonName(e.target.value)}
                  className="spendify-input min-h-11 w-full rounded-xl px-3.5 text-sm focus:outline-none"
                />
              </div>

              {!editingRecord ? (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor={amountId}
                      className="mb-1 block text-xs font-medium text-[var(--text-secondary)]"
                    >
                      Amount ({selectedMeta.symbol})
                    </label>
                    <input
                      id={amountId}
                      type="number"
                      required
                      min="0"
                      step={selectedMeta.decimals === 0 ? "1" : "0.01"}
                      placeholder="500"
                      value={amountText}
                      onChange={(e) => setAmountText(e.target.value)}
                      className="spendify-input min-h-11 w-full rounded-xl px-3.5 font-mono-num text-sm focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor={currencyId}
                      className="mb-1 block text-xs font-medium text-[var(--text-secondary)]"
                    >
                      Currency
                    </label>
                    <select
                      id={currencyId}
                      value={currencyCode}
                      onChange={(e) => {
                        const nextCode = e.target.value as CurrencyCode;
                        setCurrencyCode(nextCode);
                        if (CURRENCY_META[nextCode].decimals === 0) {
                          setAmountText((prev) => prev.split(".")[0] || "");
                        }
                      }}
                      className="spendify-input min-h-11 w-full rounded-xl px-3 text-sm focus:outline-none"
                    >
                      {CURRENCY_LIST.map((cur) => (
                        <option key={cur.code} value={cur.code}>
                          {cur.code} ({cur.symbol})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              ) : null}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor={issuedId}
                    className="mb-1 block text-xs font-medium text-[var(--text-secondary)]"
                  >
                    Transaction Date
                  </label>
                  <input
                    id={issuedId}
                    type="date"
                    required
                    value={issuedOn}
                    onChange={(e) => setIssuedOn(e.target.value)}
                    className="spendify-input min-h-11 w-full rounded-xl px-3 text-sm focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor={dueId}
                    className="mb-1 block text-xs font-medium text-[var(--text-secondary)]"
                  >
                    Due Date (Optional)
                  </label>
                  <input
                    id={dueId}
                    type="date"
                    value={dueOn}
                    onChange={(e) => setDueOn(e.target.value)}
                    className="spendify-input min-h-11 w-full rounded-xl px-3 text-sm focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor={contactId}
                  className="mb-1 block text-xs font-medium text-[var(--text-secondary)]"
                >
                  Contact / Room (Optional)
                </label>
                <input
                  id={contactId}
                  type="text"
                  maxLength={80}
                  placeholder="Optional note or phone"
                  value={personContact}
                  onChange={(e) => setPersonContact(e.target.value)}
                  className="spendify-input min-h-11 w-full rounded-xl px-3.5 text-sm focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor={reasonId}
                  className="mb-1 block text-xs font-medium text-[var(--text-secondary)]"
                >
                  Reason (Optional)
                </label>
                <input
                  id={reasonId}
                  type="text"
                  maxLength={240}
                  placeholder="e.g., Mess bill split, train ticket"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  className="spendify-input min-h-11 w-full rounded-xl px-3.5 text-sm focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="spendify-btn-secondary min-h-10 rounded-xl px-4 text-xs font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saveMutation.isPending}
                  className="spendify-btn-primary min-h-10 rounded-xl px-5 text-xs font-semibold disabled:opacity-60"
                >
                  {saveMutation.isPending ? "Saving…" : "Save Record"}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {/* Record Repayment Modal */}
      {repayingRecord ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="repay-modal-title"
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 p-0 backdrop-blur-sm sm:items-center sm:p-4"
          onClick={() => setRepayingRecord(null)}
        >
          <div
            className="lunar-card max-h-[92dvh] w-full overflow-y-auto rounded-t-2xl p-6 sm:max-w-sm sm:rounded-2xl"
            style={{ backgroundColor: "var(--surface-card-strong)" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2
                  id="repay-modal-title"
                  className="text-lg font-semibold text-[var(--text-primary)]"
                >
                  Record Repayment
                </h2>
                <p className="text-xs text-[var(--text-muted)]">
                  {repayingRecord.personName} • Remaining{" "}
                  {formatMoneyMinor(
                    repayingRecord.remainingMinor,
                    repayingRecord.currencyCode,
                  )}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close repayment modal"
                onClick={() => setRepayingRecord(null)}
                className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--surface-hover)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {repayError ? (
              <p
                role="alert"
                className="mb-4 rounded-xl border px-3 py-2 text-xs"
                style={{
                  borderColor: "var(--negative)",
                  backgroundColor: "var(--negative-soft)",
                  color: "var(--negative)",
                }}
              >
                {repayError}
              </p>
            ) : null}

            <form onSubmit={handleRepaySubmit} className="space-y-4">
              <div>
                <label
                  htmlFor={repayAmountId}
                  className="mb-1 block text-xs font-medium text-[var(--text-secondary)]"
                >
                  Repayment Amount ({repayingRecord.currencyCode})
                </label>
                <input
                  id={repayAmountId}
                  type="number"
                  required
                  min="0"
                  step={
                    CURRENCY_META[repayingRecord.currencyCode]?.decimals === 0
                      ? "1"
                      : "0.01"
                  }
                  value={repayAmount}
                  onChange={(e) => setRepayAmount(e.target.value)}
                  className="spendify-input min-h-11 w-full rounded-xl px-3.5 font-mono-num text-sm focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor={repayDateId}
                  className="mb-1 block text-xs font-medium text-[var(--text-secondary)]"
                >
                  Repayment Date
                </label>
                <input
                  id={repayDateId}
                  type="date"
                  required
                  value={repayPaidOn}
                  onChange={(e) => setRepayPaidOn(e.target.value)}
                  className="spendify-input min-h-11 w-full rounded-xl px-3 text-sm focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor={repayNoteId}
                  className="mb-1 block text-xs font-medium text-[var(--text-secondary)]"
                >
                  Note (Optional)
                </label>
                <input
                  id={repayNoteId}
                  type="text"
                  maxLength={240}
                  placeholder="e.g., Paid via UPI"
                  value={repayNote}
                  onChange={(e) => setRepayNote(e.target.value)}
                  className="spendify-input min-h-11 w-full rounded-xl px-3.5 text-sm focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setRepayingRecord(null)}
                  className="spendify-btn-secondary min-h-10 rounded-xl px-4 text-xs font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={repayMutation.isPending}
                  className="spendify-btn-primary min-h-10 rounded-xl px-5 text-xs font-semibold disabled:opacity-60"
                >
                  {repayMutation.isPending ? "Recording…" : "Confirm Repayment"}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
