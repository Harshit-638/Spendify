import { useId, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Tag,
  Trash2,
} from "lucide-react";
import {
  CURRENCY_LIST,
  formatMoneyMinor,
  type CurrencyCode,
  type TransactionItem,
  type TransactionType,
} from "@spendify/shared";
import { CategoryManager } from "../components/transactions/CategoryManager";
import { TransactionModal } from "../components/transactions/TransactionModal";
import { spendifyApi } from "../lib/api";
import { downloadCsvFile, transactionsToCsv } from "../lib/csv";
import { formatDisplayDate } from "../lib/format";

export function TransactionsPage() {
  const queryClient = useQueryClient();

  const searchId = useId();
  const typeFilterId = useId();
  const categoryFilterId = useId();
  const currencyFilterId = useId();
  const fromDateId = useId();
  const toDateId = useId();

  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<"" | TransactionType>("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [currencyFilter, setCurrencyFilter] = useState<"" | CurrencyCode>("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [page, setPage] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [modalType, setModalType] = useState<TransactionType>("expense");
  const [editingTx, setEditingTx] = useState<TransactionItem | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Custom category manager drawer
  const [categoriesOpen, setCategoriesOpen] = useState(false);

  const { data: me } = useQuery({
    queryKey: ["user-profile"],
    queryFn: spendifyApi.getMe,
  });

  const { data: categoriesData } = useQuery({
    queryKey: ["categories"],
    queryFn: spendifyApi.getCategories,
  });

  const dateRangeInvalid = Boolean(fromDate && toDate && fromDate > toDate);
  const activeFilterCount = [
    search.trim(),
    typeFilter,
    categoryFilter,
    currencyFilter,
    fromDate,
    toDate,
  ].filter(Boolean).length;

  const { data: txData, isPending, isError, error } = useQuery({
    queryKey: [
      "transactions",
      {
        search: search.trim(),
        type: typeFilter,
        categoryId: categoryFilter,
        currencyCode: currencyFilter,
        from: fromDate,
        to: toDate,
        page,
      },
    ],
    enabled: !dateRangeInvalid,
    queryFn: () =>
      spendifyApi.getTransactions({
        search: search.trim() || undefined,
        type: typeFilter || undefined,
        categoryId: categoryFilter || undefined,
        currencyCode: currencyFilter || undefined,
        from: fromDate || undefined,
        to: toDate || undefined,
        page,
        limit: 15,
      }),
  });

  const deleteTxMutation = useMutation({
    mutationFn: spendifyApi.deleteTransaction,
    onSuccess: async () => {
      setConfirmDeleteId(null);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["transactions"] }),
        queryClient.invalidateQueries({ queryKey: ["dashboard-overview"] }),
        queryClient.invalidateQueries({ queryKey: ["budgets"] }),
        queryClient.invalidateQueries({ queryKey: ["notifications"] }),
      ]);
    },
  });

  const preferredCurrency = me?.currencyCode ?? "INR";
  const categories = categoriesData?.items ?? [];
  const transactions = txData?.items ?? [];
  const summaryByCurrency = txData?.summaryByCurrency ?? [];

  const rangeStart = txData ? (txData.page - 1) * txData.limit + 1 : 0;
  const rangeEnd = txData
    ? Math.min(txData.total, txData.page * txData.limit)
    : 0;

  function openNewModal(txType: TransactionType) {
    setEditingTx(null);
    setModalType(txType);
    setModalOpen(true);
  }

  function openEditModal(tx: TransactionItem) {
    setEditingTx(tx);
    setModalType(tx.type);
    setModalOpen(true);
  }

  function resetFilters() {
    setSearch("");
    setTypeFilter("");
    setCategoryFilter("");
    setCurrencyFilter("");
    setFromDate("");
    setToDate("");
    setPage(1);
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
            Transactions
          </h1>
          <p className="mt-0.5 text-sm text-[var(--text-muted)]">
            Track campus income, expenses, and categories across currencies.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={!transactions.length}
            onClick={() => {
              const csv = transactionsToCsv(transactions);
              const dateTag = new Date().toISOString().slice(0, 10);
              downloadCsvFile(`spendify-transactions-${dateTag}.csv`, csv);
            }}
            className="spendify-btn-secondary inline-flex min-h-11 items-center gap-2 rounded-xl px-3.5 text-xs font-medium disabled:opacity-40"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export CSV</span>
          </button>

          <button
            type="button"
            onClick={() => setCategoriesOpen((prev) => !prev)}
            aria-expanded={categoriesOpen}
            className="spendify-btn-secondary inline-flex min-h-11 items-center gap-2 rounded-xl px-3.5 text-xs font-medium"
          >
            <Tag className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
            <span>Categories</span>
          </button>

          <button
            type="button"
            onClick={() => openNewModal("income")}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border px-3.5 text-xs font-semibold transition-colors"
            style={{
              borderColor: "var(--positive)",
              backgroundColor: "var(--positive-soft)",
              color: "var(--positive)",
            }}
          >
            <Plus className="h-4 w-4" />
            <span>Add Income</span>
          </button>

          <button
            type="button"
            onClick={() => openNewModal("expense")}
            className="spendify-btn-primary inline-flex min-h-11 items-center gap-1.5 rounded-xl px-4 text-xs font-semibold"
          >
            <Plus className="h-4 w-4" />
            <span>Add Expense</span>
          </button>
        </div>
      </div>

      {/* Custom Categories Drawer */}
      {categoriesOpen ? <CategoryManager categories={categories} /> : null}

      {/* Search & Filters */}
      <section
        role="search"
        aria-label="Filter transactions"
        className="lunar-card rounded-2xl p-4"
      >
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <div className="lg:col-span-2">
            <label htmlFor={searchId} className="sr-only">
              Search transactions
            </label>
            <div className="relative">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
              />
              <input
                id={searchId}
                type="search"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search title or note…"
                className="spendify-input min-h-11 w-full rounded-xl pl-9 pr-3 text-sm focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label htmlFor={typeFilterId} className="sr-only">
              Filter by type
            </label>
            <select
              id={typeFilterId}
              value={typeFilter}
              onChange={(e) => {
                setTypeFilter(e.target.value as "" | TransactionType);
                setPage(1);
              }}
              className="spendify-input min-h-11 w-full rounded-xl px-3 text-sm focus:outline-none"
            >
              <option value="">All types</option>
              <option value="expense">Expenses</option>
              <option value="income">Income</option>
            </select>
          </div>

          <div>
            <label htmlFor={categoryFilterId} className="sr-only">
              Filter by category
            </label>
            <select
              id={categoryFilterId}
              value={categoryFilter}
              onChange={(e) => {
                setCategoryFilter(e.target.value);
                setPage(1);
              }}
              className="spendify-input min-h-11 w-full rounded-xl px-3 text-sm focus:outline-none"
            >
              <option value="">All categories</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor={currencyFilterId} className="sr-only">
              Filter by currency
            </label>
            <select
              id={currencyFilterId}
              value={currencyFilter}
              onChange={(e) => {
                setCurrencyFilter(e.target.value as "" | CurrencyCode);
                setPage(1);
              }}
              className="spendify-input min-h-11 w-full rounded-xl px-3 text-sm focus:outline-none"
            >
              <option value="">All currencies</option>
              {CURRENCY_LIST.map((cur) => (
                <option key={cur.code} value={cur.code}>
                  {cur.code} ({cur.symbol})
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={resetFilters}
              className="spendify-btn-secondary inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-medium"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>
                {activeFilterCount > 0
                  ? `Reset (${activeFilterCount})`
                  : "Reset"}
              </span>
            </button>
          </div>
        </div>

        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:max-w-md">
          <div>
            <label
              htmlFor={fromDateId}
              className="mb-1 block text-[11px] text-[var(--text-muted)]"
            >
              From date
            </label>
            <input
              id={fromDateId}
              type="date"
              value={fromDate}
              onChange={(e) => {
                setFromDate(e.target.value);
                setPage(1);
              }}
              className="spendify-input min-h-10 w-full rounded-xl px-3 text-xs focus:outline-none"
            />
          </div>
          <div>
            <label
              htmlFor={toDateId}
              className="mb-1 block text-[11px] text-[var(--text-muted)]"
            >
              To date
            </label>
            <input
              id={toDateId}
              type="date"
              value={toDate}
              onChange={(e) => {
                setToDate(e.target.value);
                setPage(1);
              }}
              className="spendify-input min-h-10 w-full rounded-xl px-3 text-xs focus:outline-none"
            />
          </div>
        </div>

        {dateRangeInvalid ? (
          <p
            role="status"
            aria-live="polite"
            className="mt-3 rounded-xl border px-3 py-2 text-xs"
            style={{
              borderColor: "var(--negative)",
              backgroundColor: "var(--negative-soft)",
              color: "var(--negative)",
            }}
          >
            From date must be on or before To date.
          </p>
        ) : null}
      </section>

      {/* Per-currency filtered totals (across all matching pages, never mixed) */}
      {summaryByCurrency.length > 0 ? (
        <div
          aria-label="Filtered totals per currency"
          className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3"
        >
          {summaryByCurrency.map((bucket) => (
            <div
              key={bucket.currencyCode}
              className="lunar-card flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3 text-xs"
            >
              <div>
                <p className="font-semibold text-[var(--accent-primary)]">
                  {bucket.currencyCode} • {bucket.count}{" "}
                  {bucket.count === 1 ? "transaction" : "transactions"}
                </p>
                <p
                  className="mt-0.5 font-mono-num text-base font-bold"
                  style={{
                    color:
                      bucket.netMinor >= 0
                        ? "var(--text-primary)"
                        : "var(--negative)",
                  }}
                >
                  Net: {formatMoneyMinor(bucket.netMinor, bucket.currencyCode)}
                </p>
              </div>
              <div className="space-y-0.5 text-right font-mono-num">
                <p className="text-[var(--positive)]">
                  Earned: +
                  {formatMoneyMinor(
                    bucket.totalIncomeMinor,
                    bucket.currencyCode,
                  )}
                </p>
                <p className="text-[var(--negative)]">
                  Spent: -
                  {formatMoneyMinor(
                    bucket.totalExpenseMinor,
                    bucket.currencyCode,
                  )}
                </p>
              </div>
            </div>
          ))}
        </div>
      ) : null}

      {/* Transaction History */}
      <section className="lunar-card overflow-hidden rounded-2xl">
        {isPending ? (
          <div className="space-y-3 p-6">
            {[0, 1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-14 animate-pulse rounded-xl bg-[var(--surface-elevated)]"
              />
            ))}
          </div>
        ) : isError ? (
          <div className="p-8 text-center text-sm text-[var(--negative)]">
            {error instanceof Error
              ? error.message
              : "Failed to load transactions."}
          </div>
        ) : !transactions.length ? (
          <div className="p-10 text-center">
            <p className="text-base font-medium text-[var(--text-primary)]">
              No transactions match your view
            </p>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              Add your first expense or income entry, or clear active filters.
            </p>
          </div>
        ) : (
          <ul
            className="divide-y"
            style={{ borderColor: "var(--border-subtle)" }}
          >
            {transactions.map((tx) => (
              <li
                key={tx.id}
                className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6"
                style={{ borderColor: "var(--border-subtle)" }}
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{
                        backgroundColor: tx.categoryColor || "#8B5CF6",
                      }}
                    />
                    <p className="truncate text-sm font-medium text-[var(--text-primary)]">
                      {tx.title}
                    </p>
                    <span
                      className="rounded-md border px-2 py-0.5 text-[11px] text-[var(--text-secondary)]"
                      style={{
                        borderColor: "var(--border-subtle)",
                        backgroundColor: "var(--surface-elevated)",
                      }}
                    >
                      {tx.categoryName || "Uncategorized"}
                    </span>
                  </div>

                  <p className="text-xs text-[var(--text-muted)]">
                    {formatDisplayDate(tx.occurredOn)} •{" "}
                    {tx.paymentMethod.replace("_", " ")} • {tx.currencyCode}
                    {tx.note ? ` — ${tx.note}` : ""}
                  </p>
                </div>

                <div className="flex items-center justify-between gap-3 sm:justify-end">
                  <span
                    className="font-mono-num text-base font-semibold"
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

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openEditModal(tx)}
                      aria-label={`Edit ${tx.title}`}
                      className="spendify-btn-secondary flex h-10 w-10 items-center justify-center rounded-xl"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>

                    {confirmDeleteId === tx.id ? (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => deleteTxMutation.mutate(tx.id)}
                          disabled={deleteTxMutation.isPending}
                          className="min-h-10 rounded-xl px-3 text-xs font-semibold text-white"
                          style={{ backgroundColor: "var(--negative)" }}
                        >
                          Confirm
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="spendify-btn-secondary min-h-10 rounded-xl px-2.5 text-xs"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(tx.id)}
                        aria-label={`Delete ${tx.title}`}
                        className="spendify-btn-secondary flex h-10 w-10 items-center justify-center rounded-xl hover:text-[var(--negative)]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}

        {/* Pagination */}
        {txData && txData.total > 0 ? (
          <div
            className="flex items-center justify-between border-t px-4 py-3 text-xs text-[var(--text-muted)] sm:px-6"
            style={{ borderColor: "var(--border-subtle)" }}
          >
            <span>
              Showing {rangeStart}–{rangeEnd} of {txData.total} • Page{" "}
              {txData.page} of {txData.totalPages}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={txData.page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="spendify-btn-secondary inline-flex min-h-9 items-center gap-1 rounded-lg px-2.5 disabled:opacity-40"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                <span>Prev</span>
              </button>
              <button
                type="button"
                disabled={txData.page >= txData.totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="spendify-btn-secondary inline-flex min-h-9 items-center gap-1 rounded-lg px-2.5 disabled:opacity-40"
              >
                <span>Next</span>
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        ) : null}
      </section>

      <TransactionModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        defaultCurrency={preferredCurrency}
        initialType={modalType}
        editingTransaction={editingTx}
      />
    </div>
  );
}
