import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Check, Pencil, Trash2, X } from "lucide-react";
import type { CategoryItem, TransactionType } from "@spendify/shared";
import { spendifyApi } from "../../lib/api";

const CATEGORY_COLOR_SWATCHES = [
  "#8B5CF6",
  "#34D399",
  "#60A5FA",
  "#FBBF24",
  "#F472B6",
  "#FB7185",
] as const;

interface CategoryManagerProps {
  categories: CategoryItem[];
}

export function CategoryManager({ categories }: CategoryManagerProps) {
  const queryClient = useQueryClient();

  const [newCatName, setNewCatName] = useState("");
  const [newCatType, setNewCatType] = useState<TransactionType>("expense");
  const [newCatColor, setNewCatColor] = useState<string>("#8B5CF6");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const createMutation = useMutation({
    mutationFn: spendifyApi.createCategory,
    onSuccess: async () => {
      setNewCatName("");
      setErrorMsg(null);
      await queryClient.invalidateQueries({ queryKey: ["categories"] });
    },
    onError: (err) => {
      setErrorMsg(
        err instanceof Error ? err.message : "Could not add category.",
      );
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, name }: { id: string; name: string }) =>
      spendifyApi.updateCategory(id, { name }),
    onSuccess: async () => {
      setEditingId(null);
      setEditingName("");
      setErrorMsg(null);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["categories"] }),
        queryClient.invalidateQueries({ queryKey: ["transactions"] }),
        queryClient.invalidateQueries({ queryKey: ["budgets"] }),
        queryClient.invalidateQueries({ queryKey: ["dashboard-overview"] }),
      ]);
    },
    onError: (err) => {
      setErrorMsg(
        err instanceof Error ? err.message : "Could not rename category.",
      );
    },
  });

  const deleteMutation = useMutation({
    mutationFn: spendifyApi.deleteCategory,
    onSuccess: async () => {
      setConfirmDeleteId(null);
      setErrorMsg(null);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["categories"] }),
        queryClient.invalidateQueries({ queryKey: ["transactions"] }),
        queryClient.invalidateQueries({ queryKey: ["budgets"] }),
        queryClient.invalidateQueries({ queryKey: ["dashboard-overview"] }),
      ]);
    },
    onError: (err) => {
      setConfirmDeleteId(null);
      setErrorMsg(
        err instanceof Error ? err.message : "Could not delete category.",
      );
    },
  });

  const expenseCategories = categories.filter((c) => c.type === "expense");
  const incomeCategories = categories.filter((c) => c.type === "income");

  function renderPill(cat: CategoryItem) {
    const isEditing = editingId === cat.id;

    if (isEditing) {
      return (
        <form
          key={cat.id}
          onSubmit={(e) => {
            e.preventDefault();
            if (!editingName.trim()) return;
            updateMutation.mutate({ id: cat.id, name: editingName.trim() });
          }}
          className="inline-flex items-center gap-1.5 rounded-xl border px-2 py-1"
          style={{
            borderColor: "var(--border-strong)",
            backgroundColor: "var(--surface-input)",
          }}
        >
          <input
            type="text"
            value={editingName}
            maxLength={50}
            onChange={(e) => setEditingName(e.target.value)}
            aria-label={`Rename ${cat.name}`}
            className="w-32 bg-transparent text-xs text-[var(--text-primary)] focus:outline-none"
            autoFocus
          />
          <button
            type="submit"
            disabled={updateMutation.isPending}
            aria-label="Save category name"
            className="rounded p-0.5 text-[var(--positive)] hover:bg-[var(--positive-soft)]"
          >
            <Check className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setEditingId(null)}
            aria-label="Cancel rename"
            className="rounded p-0.5 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </form>
      );
    }

    return (
      <span
        key={cat.id}
        className="inline-flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs text-[var(--text-primary)]"
        style={{
          borderColor: "var(--border-subtle)",
          backgroundColor: "var(--surface-elevated)",
        }}
      >
        <span
          className="h-2 w-2 rounded-full"
          style={{ backgroundColor: cat.color }}
        />
        <span>{cat.name}</span>
        {!cat.isDefault ? (
          <span className="inline-flex items-center gap-1">
            {confirmDeleteId === cat.id ? (
              <>
                <button
                  type="button"
                  onClick={() => deleteMutation.mutate(cat.id)}
                  disabled={deleteMutation.isPending}
                  className="rounded px-1.5 py-0.5 text-[11px] font-semibold text-white"
                  style={{ backgroundColor: "var(--negative)" }}
                >
                  Confirm
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDeleteId(null)}
                  className="rounded px-1 py-0.5 text-[11px] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                >
                  Cancel
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setConfirmDeleteId(null);
                    setEditingId(cat.id);
                    setEditingName(cat.name);
                    setErrorMsg(null);
                  }}
                  aria-label={`Rename category ${cat.name}`}
                  className="rounded p-0.5 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                >
                  <Pencil className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEditingId(null);
                    setConfirmDeleteId(cat.id);
                    setErrorMsg(null);
                  }}
                  aria-label={`Delete category ${cat.name}`}
                  className="rounded p-0.5 text-[var(--text-muted)] hover:text-[var(--negative)]"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </>
            )}
          </span>
        ) : null}
      </span>
    );
  }

  return (
    <section
      aria-label="Manage categories"
      className="lunar-card space-y-4 rounded-2xl p-5"
    >
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold text-[var(--text-primary)]">
          Student &amp; Custom Categories
        </h2>
        <span className="text-xs text-[var(--text-muted)]">
          {categories.length} total
        </span>
      </div>

      {errorMsg ? (
        <p
          role="status"
          aria-live="polite"
          className="rounded-xl border px-3 py-2 text-xs"
          style={{
            borderColor: "var(--negative)",
            backgroundColor: "var(--negative-soft)",
            color: "var(--negative)",
          }}
        >
          {errorMsg}
        </p>
      ) : null}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          setErrorMsg(null);
          if (!newCatName.trim()) {
            setErrorMsg("Enter a category name.");
            return;
          }
          createMutation.mutate({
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
            className="mb-1 block text-xs text-[var(--text-secondary)]"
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
            className="spendify-input min-h-11 w-full rounded-xl px-3 text-sm focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="new-cat-type"
            className="mb-1 block text-xs text-[var(--text-secondary)]"
          >
            Type
          </label>
          <select
            id="new-cat-type"
            value={newCatType}
            onChange={(e) => setNewCatType(e.target.value as TransactionType)}
            className="spendify-input min-h-11 rounded-xl px-3 text-sm focus:outline-none"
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
                  ? "border-[var(--text-primary)]"
                  : "border-transparent"
              }`}
              style={{ backgroundColor: swatch }}
            />
          ))}
        </div>

        <button
          type="submit"
          disabled={createMutation.isPending}
          className="spendify-btn-primary min-h-11 rounded-xl px-4 text-xs font-semibold disabled:opacity-60"
        >
          {createMutation.isPending ? "Adding…" : "Add Category"}
        </button>
      </form>

      <div className="space-y-3">
        <div>
          <p className="mb-2 text-[11px] font-medium text-[var(--text-muted)]">
            Expense categories ({expenseCategories.length})
          </p>
          <div className="flex flex-wrap gap-2">
            {expenseCategories.map(renderPill)}
          </div>
        </div>
        <div>
          <p className="mb-2 text-[11px] font-medium text-[var(--text-muted)]">
            Income categories ({incomeCategories.length})
          </p>
          <div className="flex flex-wrap gap-2">
            {incomeCategories.map(renderPill)}
          </div>
        </div>
      </div>
    </section>
  );
}
