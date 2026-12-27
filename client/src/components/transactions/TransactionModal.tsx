import { useEffect, useId, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { X } from "lucide-react";
import {
  CURRENCY_LIST,
  CURRENCY_META,
  createTransactionSchema,
  formatMinorToInputString,
  formatMoneyMinor,
  parseMajorToMinor,
  type CurrencyCode,
  type PaymentMethod,
  type TransactionItem,
  type TransactionType,
} from "@spendify/shared";
import { spendifyApi } from "../../lib/api";

interface TransactionModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultCurrency: CurrencyCode;
  initialType?: TransactionType;
  editingTransaction?: TransactionItem | null;
}

const PAYMENT_METHODS: Array<{ value: PaymentMethod; label: string }> = [
  { value: "upi", label: "UPI" },
  { value: "card", label: "Debit / Credit Card" },
  { value: "cash", label: "Cash" },
  { value: "bank_transfer", label: "Bank Transfer" },
  { value: "other", label: "Other" },
];

export function TransactionModal({
  isOpen,
  onClose,
  defaultCurrency,
  initialType = "expense",
  editingTransaction = null,
}: TransactionModalProps) {
  const queryClient = useQueryClient();

  const titleId = useId();
  const amountId = useId();
  const currencyId = useId();
  const categoryIdField = useId();
  const paymentId = useId();
  const dateId = useId();
  const noteId = useId();

  const todayIso = new Date().toISOString().slice(0, 10);
  const yesterdayIso = new Date(Date.now() - 86_400_000)
    .toISOString()
    .slice(0, 10);

  const [type, setType] = useState<TransactionType>(initialType);
  const [title, setTitle] = useState("");
  const [amountText, setAmountText] = useState("");
  const [currencyCode, setCurrencyCode] =
    useState<CurrencyCode>(defaultCurrency);
  const [categoryId, setCategoryId] = useState<string>("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("upi");
  const [occurredOn, setOccurredOn] = useState(todayIso);
  const [note, setNote] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  const { data: categoriesData } = useQuery({
    queryKey: ["categories"],
    queryFn: spendifyApi.getCategories,
    enabled: isOpen,
  });

  useEffect(() => {
    if (!isOpen) return;
    setFormError(null);

    if (editingTransaction) {
      setType(editingTransaction.type);
      setTitle(editingTransaction.title);
      setCurrencyCode(editingTransaction.currencyCode);
      setAmountText(
        formatMinorToInputString(
          editingTransaction.amountMinor,
          editingTransaction.currencyCode,
        ),
      );
      setCategoryId(editingTransaction.categoryId ?? "");
      setPaymentMethod(editingTransaction.paymentMethod);
      setOccurredOn(editingTransaction.occurredOn);
      setNote(editingTransaction.note ?? "");
    } else {
      setType(initialType);
      setTitle("");
      setAmountText("");
      setCurrencyCode(defaultCurrency);
      setCategoryId("");
      setPaymentMethod("upi");
      setOccurredOn(todayIso);
      setNote("");
    }
  }, [isOpen, editingTransaction, initialType, defaultCurrency, todayIso]);

  useEffect(() => {
    if (!isOpen) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  const filteredCategories = (categoriesData?.items ?? []).filter(
    (c) => c.type === type,
  );

  // Clear selected category if switching expense <-> income invalidates it
  useEffect(() => {
    if (!categoryId) return;
    const stillValid = filteredCategories.some((c) => c.id === categoryId);
    if (!stillValid) {
      setCategoryId("");
    }
  }, [type, categoryId, filteredCategories]);

  const saveMutation = useMutation({
    mutationFn: async () => {
      const amountMinor = parseMajorToMinor(amountText, currencyCode);
      const meta = CURRENCY_META[currencyCode];

      if (amountMinor === null || amountMinor <= 0) {
        throw new Error(
          meta.decimals === 0
            ? `Enter a positive whole amount for ${currencyCode}.`
            : `Enter a valid amount greater than 0 (up to ${meta.decimals} decimals).`,
        );
      }

      const payload = {
        title: title.trim(),
        type,
        currencyCode,
        amountMinor,
        categoryId: categoryId || null,
        paymentMethod,
        occurredOn,
        note: note.trim() || null,
      };

      const parsed = createTransactionSchema.safeParse(payload);
      if (!parsed.success) {
        throw new Error(
          parsed.error.issues[0]?.message ?? "Check the form fields.",
        );
      }

      if (editingTransaction) {
        return spendifyApi.updateTransaction(editingTransaction.id, parsed.data);
      }
      return spendifyApi.createTransaction(parsed.data);
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["transactions"] }),
        queryClient.invalidateQueries({ queryKey: ["dashboard-overview"] }),
        queryClient.invalidateQueries({ queryKey: ["budgets"] }),
        queryClient.invalidateQueries({ queryKey: ["notifications"] }),
      ]);
      onClose();
    },
    onError: (err) => {
      setFormError(
        err instanceof Error ? err.message : "Could not save transaction.",
      );
    },
  });

  if (!isOpen) return null;

  const currencyMeta = CURRENCY_META[currencyCode];
  const parsedAmountPreview = parseMajorToMinor(amountText, currencyCode);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={editingTransaction ? "Edit transaction" : "Add transaction"}
        className="lunar-card max-h-[92dvh] w-full overflow-y-auto rounded-t-2xl p-6 sm:max-w-lg sm:rounded-2xl"
        style={{ backgroundColor: "var(--surface-card-strong)" }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-5 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-[var(--text-primary)]">
            {editingTransaction ? "Edit Transaction" : "Add Transaction"}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="flex h-10 w-10 items-center justify-center rounded-xl text-[var(--text-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Expense / Income switcher */}
        <div
          className="mb-4 grid grid-cols-2 gap-1 rounded-xl border p-1"
          style={{
            borderColor: "var(--border-subtle)",
            backgroundColor: "var(--surface-elevated)",
          }}
        >
          <button
            type="button"
            onClick={() => setType("expense")}
            className={`min-h-10 rounded-lg text-sm font-medium transition-colors ${
              type === "expense"
                ? "spendify-btn-primary"
                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            Expense
          </button>
          <button
            type="button"
            onClick={() => setType("income")}
            className="min-h-10 rounded-lg text-sm font-medium transition-colors"
            style={
              type === "income"
                ? { backgroundColor: "var(--positive)", color: "#ffffff" }
                : { color: "var(--text-secondary)" }
            }
          >
            Income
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
              htmlFor={titleId}
              className="mb-1.5 block text-sm font-medium text-[var(--text-secondary)]"
            >
              Title
            </label>
            <input
              id={titleId}
              type="text"
              required
              maxLength={120}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={
                type === "income"
                  ? "Monthly allowance, internship stipend…"
                  : "Hostel mess bill, textbook, metro pass…"
              }
              className="spendify-input min-h-12 w-full rounded-xl px-3.5 text-base focus:outline-none"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor={amountId}
                className="mb-1.5 block text-sm font-medium text-[var(--text-secondary)]"
              >
                Amount ({currencyMeta.symbol})
              </label>
              <input
                id={amountId}
                type="number"
                required
                min={currencyMeta.decimals === 0 ? "1" : "0.01"}
                step={currencyMeta.decimals === 0 ? "1" : "0.01"}
                inputMode={currencyMeta.decimals === 0 ? "numeric" : "decimal"}
                value={amountText}
                onChange={(e) => setAmountText(e.target.value)}
                placeholder={currencyMeta.decimals === 0 ? "500" : "250.00"}
                className="spendify-input min-h-12 w-full rounded-xl px-3.5 font-mono-num text-base focus:outline-none"
              />
              {parsedAmountPreview !== null && parsedAmountPreview > 0 ? (
                <p className="mt-1 font-mono-num text-[11px] text-[var(--positive)]">
                  Formatted:{" "}
                  {formatMoneyMinor(parsedAmountPreview, currencyCode)}
                </p>
              ) : null}
            </div>

            <div>
              <label
                htmlFor={currencyId}
                className="mb-1.5 block text-sm font-medium text-[var(--text-secondary)]"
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
                className="spendify-input min-h-12 w-full rounded-xl px-3.5 text-base focus:outline-none"
              >
                {CURRENCY_LIST.map((item) => (
                  <option key={item.code} value={item.code}>
                    {item.code} ({item.symbol}) — {item.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor={categoryIdField}
                className="mb-1.5 block text-sm font-medium text-[var(--text-secondary)]"
              >
                Category
              </label>
              <select
                id={categoryIdField}
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="spendify-input min-h-12 w-full rounded-xl px-3.5 text-base focus:outline-none"
              >
                <option value="">Uncategorized</option>
                {filteredCategories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor={paymentId}
                className="mb-1.5 block text-sm font-medium text-[var(--text-secondary)]"
              >
                Payment Method
              </label>
              <select
                id={paymentId}
                value={paymentMethod}
                onChange={(e) =>
                  setPaymentMethod(e.target.value as PaymentMethod)
                }
                className="spendify-input min-h-12 w-full rounded-xl px-3.5 text-base focus:outline-none"
              >
                {PAYMENT_METHODS.map((pm) => (
                  <option key={pm.value} value={pm.value}>
                    {pm.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <label
                htmlFor={dateId}
                className="block text-sm font-medium text-[var(--text-secondary)]"
              >
                Date
              </label>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setOccurredOn(todayIso)}
                  className="rounded-lg px-2 py-0.5 text-[11px] font-medium transition-colors"
                  style={
                    occurredOn === todayIso
                      ? {
                          backgroundColor: "var(--accent-primary-soft)",
                          color: "var(--accent-primary)",
                        }
                      : {
                          backgroundColor: "var(--surface-elevated)",
                          color: "var(--text-secondary)",
                        }
                  }
                >
                  Today
                </button>
                <button
                  type="button"
                  onClick={() => setOccurredOn(yesterdayIso)}
                  className="rounded-lg px-2 py-0.5 text-[11px] font-medium transition-colors"
                  style={
                    occurredOn === yesterdayIso
                      ? {
                          backgroundColor: "var(--accent-primary-soft)",
                          color: "var(--accent-primary)",
                        }
                      : {
                          backgroundColor: "var(--surface-elevated)",
                          color: "var(--text-secondary)",
                        }
                  }
                >
                  Yesterday
                </button>
              </div>
            </div>
            <input
              id={dateId}
              type="date"
              required
              value={occurredOn}
              onChange={(e) => setOccurredOn(e.target.value)}
              className="spendify-input min-h-12 w-full rounded-xl px-3.5 text-base focus:outline-none"
            />
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label
                htmlFor={noteId}
                className="block text-sm font-medium text-[var(--text-secondary)]"
              >
                Note (optional)
              </label>
              <span className="font-mono-num text-[11px] text-[var(--text-muted)]">
                {note.length}/500
              </span>
            </div>
            <textarea
              id={noteId}
              rows={2}
              maxLength={500}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Semester notes, split info, receipt reference…"
              className="spendify-input w-full rounded-xl p-3 text-base focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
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
                : editingTransaction
                  ? "Save Changes"
                  : type === "income"
                    ? "Save Income"
                    : "Save Expense"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
