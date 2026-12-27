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
import { TransactionModal } from "../components/transactions/TransactionModal";
import { spendifyApi } from "../lib/api";
import { downloadCsvFile, transactionsToCsv } from "../lib/csv";
import { formatDisplayDate } from "../lib/format";

const CATEGORY_COLOR_SWATCHES = [
  "#8B5CF6",
  "#34D399",
  "#60A5FA",
  "#FBBF24",
  "#F472B6",
  "#FB7185",
] as const;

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
  const [newCatName, setNewCatName] = useState("");
  const [newCatType, setNewCatType] = useState<TransactionType>("expense");
  const [newCatColor, setNewCatColor] = useState<string>("#8B5CF6");
  const [catError, setCatError] = useState<string | null>(null);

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
      ]);
    },
  });

  const createCategoryMutation = useMutation({
    mutationFn: spendifyApi.createCategory,
    onSuccess: async () => {
      setNewCatName("");
      setCatError(null);
      await queryClient.invalidateQueries({ queryKey: ["categories"] });
    },
    onError: (err) => {
      setCatError(
        err instanceof Error ? err.message : "Could not add category.",
      );
    },
  });

  const deleteCategoryMutation = useMutation({
    mutationFn: spendifyApi.deleteCategory,
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["categories"] }),
        queryClient.invalidateQueries({ queryKey: ["transactions"] }),
        queryClient.invalidateQueries({ queryKey: ["dashboard-overview"] }),
      ]);
    },
  });

  const preferredCurrency = me?.currencyCode ?? "INR";
  const categories = categoriesData?.items ?? [];
  const transactions = txData?.items ?? [];

  const pageCurrencyTotals = transactions.reduce<
    Record<string, { incomeMinor: number; expenseMinor: number }>
  >((acc, tx) => {
    const bucket = (acc[tx.currencyCode] ??= {
      incomeMinor: 0,
      expenseMinor: 0,
    });
    if (tx.type === "income") bucket.incomeMinor += tx.amountMinor;
    else bucket.expenseMinor += tx.amountMinor;
    return acc;
  }, {});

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
          <h1 className="text-2xl font-semibold tracking-tight text-white">
            Transactions
          </h1>
          <p className="mt-0.5 text-sm text-slate-400">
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
            className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-700/80 bg-slate-900/70 px-3.5 text-xs font-medium text-slate-200 hover:border-slate-600 hover:text-white disabled:opacity-40"
          >
            <Download className="h-3.5 w-3.5 text-slate-300" />
            <span>Export CSV</span>
          </button>

          <button
            type="button"
            onClick={() => setCategoriesOpen((prev) => !prev)}
            aria-expanded={categoriesOpen}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-700/80 bg-slate-900/70 px-3.5 text-xs font-medium text-slate-200 hover:border-slate-600 hover:text-white"
          >
            <Tag className="h-3.5 w-3.5 text-violet-300" />
            <span>Categories</span>
          </button>

          <button
            type="button"
            onClick={() => openNewModal("income")}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-600/20 px-3.5 text-xs font-semibold text-emerald-200 transition-colors hover:bg-emerald-600/30"
          >
            <Plus className="h-4 w-4" />
            <span>Add Income</span>
          </button>

          <button
            type="button"
            onClick={() => openNewModal("expense")}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-violet-600 px-4 text-xs font-semibold text-white transition-colors hover:bg-violet-500"
          >
            <Plus className="h-4 w-4" />
            <span>Add Expense</span>
          </button>
        </div>
      </div>

      {/* Custom Categories Drawer */}
      {categoriesOpen ? (
        <section
          aria-label="Manage categories"
          className="lunar-card space-y-4 rounded-2xl p-5"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-white">
              Student &amp; Custom Categories
            </h2>
            <span className="text-xs text-slate-400">
              {categories.length} total
            </span>
          </div>

          {catError ? (
            <p className="rounded-xl border border-rose-500/35 bg-rose-950/40 px-3 py-2 text-xs text-rose-200">
              {catError}
            </p>
          ) : null}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              setCatError(null);
              if (!newCatName.trim()) {
                setCatError("Enter a category name.");
                return;
              }
              createCategoryMutation.mutate({
                name: newCatName.trim(),
                type: newCatType,
                color: newCatColor,
                icon: "tag",
              });
            }}
            className="flex flex-col gap-3 sm:flex-row sm:items-end"
          >
            <div className="flex-1">
              <label
                htmlFor="new-cat-name"
                className="mb-1 block text-xs text-slate-300"
              >
                New Category Name
              </label>
              <input
                id="new-cat-name"
                type="text"
                maxLength={50}
                value={newCatName}
                onChange={(e) => setNewCatName(e.target.value)}
                placeholder="Lab Supplies, Club Dues, Tutoring…"
                className="min-h-11 w-full rounded-xl border border-slate-700/70 bg-slate-950/75 px-3 text-sm text-white placeholder:text-slate-500 focus:border-violet-400 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="new-cat-type"
                className="mb-1 block text-xs text-slate-300"
              >
                Type
              </label>
              <select
                id="new-cat-type"
                value={newCatType}
                onChange={(e) =>
                  setNewCatType(e.target.value as TransactionType)
                }
                className="min-h-11 rounded-xl border border-slate-700/70 bg-slate-950/75 px-3 text-sm text-white focus:border-violet-400 focus:outline-none"
              >
                <option value="expense">Expense</option>
                <option value="income">Income</option>
              </select>
            </div>

            <div className="flex items-center gap-1.5 pb-1">
              {CATEGORY_COLOR_SWATCHES.map((swatch) => (
                <button
                  key={swatch}
                  type="button"
                  onClick={() => setNewCatColor(swatch)}
                  aria-label={`Select color ${swatch}`}
                  className={`h-7 w-7 rounded-full border-2 ${
                    newCatColor === swatch
                      ? "border-white"
                      : "border-transparent"
                  }`}
                  style={{ backgroundColor: swatch }}
                />
              ))}
            </div>

            <button
              type="submit"
              disabled={createCategoryMutation.isPending}
              className="min-h-11 rounded-xl bg-violet-600 px-4 text-xs font-semibold text-white hover:bg-violet-500 disabled:opacity-60"
            >
              {createCategoryMutation.isPending ? "Adding…" : "Add Category"}
            </button>
          </form>

          <div className="flex flex-wrap gap-2">
            {categories.map((cat) => (
              <span
                key={cat.id}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-950/60 px-3 py-1.5 text-xs text-slate-200"
              >
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: cat.color }}
                />
                <span>{cat.name}</span>
                <span className="text-[10px] uppercase text-slate-400">
                  {cat.type}
                </span>
                {!cat.isDefault ? (
                  <button
                    type="button"
                    onClick={() => deleteCategoryMutation.mutate(cat.id)}
                    aria-label={`Delete category ${cat.name}`}
                    className="rounded p-0.5 text-slate-400 hover:text-rose-300"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                ) : null}
              </span>
            ))}
          </div>
        </section>
      ) : null}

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
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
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
                className="min-h-11 w-full rounded-xl border border-slate-700/70 bg-slate-950/75 pl-9 pr-3 text-sm text-white placeholder:text-slate-500 focus:border-violet-400 focus:outline-none"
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
              className="min-h-11 w-full rounded-xl border border-slate-700/70 bg-slate-950/75 px-3 text-sm text-white focus:border-violet-400 focus:outline-none"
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
              className="min-h-11 w-full rounded-xl border border-slate-700/70 bg-slate-950/75 px-3 text-sm text-white focus:border-violet-400 focus:outline-none"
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
              className="min-h-11 w-full rounded-xl border border-slate-700/70 bg-slate-950/75 px-3 text-sm text-white focus:border-violet-400 focus:outline-none"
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
              className="inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xl border border-slate-700/80 bg-slate-900/70 px-3 text-xs font-medium text-slate-200 hover:text-white"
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
              className="mb-1 block text-[11px] text-slate-400"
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
              className="min-h-10 w-full rounded-xl border border-slate-700/70 bg-slate-950/75 px-3 text-xs text-white focus:border-violet-400 focus:outline-none"
            />
          </div>
          <div>
            <label
              htmlFor={toDateId}
              className="mb-1 block text-[11px] text-slate-400"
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
              className="min-h-10 w-full rounded-xl border border-slate-700/70 bg-slate-950/75 px-3 text-xs text-white focus:border-violet-400 focus:outline-none"
            />
          </div>
        </div>

        {dateRangeInvalid ? (
          <p
            role="status"
            aria-live="polite"
            className="mt-3 rounded-xl border border-rose-500/35 bg-rose-950/40 px-3 py-2 text-xs text-rose-200"
          >
            From date must be on or before To date.
          </p>
        ) : null}
      </section>

      {/* Per-currency visible totals (never combined across currencies) */}
      {Object.keys(pageCurrencyTotals).length > 0 ? (
        <div
          aria-label="Visible totals per currency"
          className="flex flex-wrap items-center gap-2"
        >
          {Object.entries(pageCurrencyTotals).map(([code, totals]) => {
            const cur = code as CurrencyCode;
            const net = totals.incomeMinor - totals.expenseMinor;
            return (
              <div
                key={code}
                className="lunar-card flex flex-wrap items-center gap-3 rounded-xl px-3.5 py-2 text-xs"
              >
                <span className="font-semibold text-violet-200">{code}</span>
                <span className="font-mono-num text-emerald-300">
                  +{formatMoneyMinor(totals.incomeMinor, cur)}
                </span>
                <span className="font-mono-num text-slate-300">
                  -{formatMoneyMinor(totals.expenseMinor, cur)}
                </span>
                <span
                  className={`font-mono-num font-semibold ${
                    net >= 0 ? "text-white" : "text-rose-300"
                  }`}
                >
                  Net {formatMoneyMinor(net, cur)}
                </span>
              </div>
            );
          })}
        </div>
      ) : null}

      {/* Transaction History */}
      <section className="lunar-card overflow-hidden rounded-2xl">
        {isPending ? (
          <div className="space-y-3 p-6">
            {[0, 1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-14 animate-pulse rounded-xl bg-slate-800/50"
              />
            ))}
          </div>
        ) : isError ? (
          <div className="p-8 text-center text-sm text-rose-200">
            {error instanceof Error
              ? error.message
              : "Failed to load transactions."}
          </div>
        ) : !transactions.length ? (
          <div className="p-10 text-center">
            <p className="text-base font-medium text-white">
              No transactions match your view
            </p>
            <p className="mt-1 text-xs text-slate-400">
              Add your first expense or income entry, or clear active filters.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-slate-800/80">
            {transactions.map((tx) => (
              <li
                key={tx.id}
                className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{
                        backgroundColor: tx.categoryColor || "#8B5CF6",
                      }}
                    />
                    <p className="truncate text-sm font-medium text-white">
                      {tx.title}
                    </p>
                    <span className="rounded-md border border-slate-700/80 bg-slate-900/80 px-2 py-0.5 text-[11px] text-slate-300">
                      {tx.categoryName || "Uncategorized"}
                    </span>
                  </div>

                  <p className="text-xs text-slate-400">
                    {formatDisplayDate(tx.occurredOn)} •{" "}
                    {tx.paymentMethod.replace("_", " ")} • {tx.currencyCode}
                    {tx.note ? ` — ${tx.note}` : ""}
                  </p>
                </div>

                <div className="flex items-center justify-between gap-3 sm:justify-end">
                  <span
                    className={`font-mono-num text-base font-semibold ${
                      tx.type === "income"
                        ? "text-emerald-300"
                        : "text-slate-100"
                    }`}
                  >
                    {tx.type === "income" ? "+" : "-"}
                    {formatMoneyMinor(tx.amountMinor, tx.currencyCode)}
                  </span>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openEditModal(tx)}
                      aria-label={`Edit ${tx.title}`}
                      className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-800 bg-slate-900/70 text-slate-300 hover:border-slate-700 hover:text-white"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>

                    {confirmDeleteId === tx.id ? (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => deleteTxMutation.mutate(tx.id)}
                          disabled={deleteTxMutation.isPending}
                          className="min-h-10 rounded-xl bg-rose-600 px-3 text-xs font-semibold text-white hover:bg-rose-500"
                        >
                          Confirm
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="min-h-10 rounded-xl border border-slate-700 px-2.5 text-xs text-slate-300 hover:text-white"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(tx.id)}
                        aria-label={`Delete ${tx.title}`}
                        className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-800 bg-slate-900/70 text-slate-300 hover:border-rose-500/40 hover:text-rose-300"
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
          <div className="flex items-center justify-between border-t border-slate-800/80 px-4 py-3 text-xs text-slate-400 sm:px-6">
            <span>
              Showing {rangeStart}–{rangeEnd} of {txData.total} • Page{" "}
              {txData.page} of {txData.totalPages}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={txData.page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-slate-800 px-2.5 text-slate-200 disabled:opacity-40"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                <span>Prev</span>
              </button>
              <button
                type="button"
                disabled={txData.page >= txData.totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-slate-800 px-2.5 text-slate-200 disabled:opacity-40"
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
