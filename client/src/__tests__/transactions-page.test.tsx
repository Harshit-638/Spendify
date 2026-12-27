import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { TransactionsPage } from "../pages/TransactionsPage";

const mockGetMe = vi.fn();
const mockGetCategories = vi.fn();
const mockGetTransactions = vi.fn();
const mockCreateTransaction = vi.fn();
const mockDeleteTransaction = vi.fn();
const mockCreateCategory = vi.fn();

vi.mock("../lib/api", () => ({
  spendifyApi: {
    getMe: () => mockGetMe(),
    getCategories: () => mockGetCategories(),
    getTransactions: (q: unknown) => mockGetTransactions(q),
    createTransaction: (input: unknown) => mockCreateTransaction(input),
    updateTransaction: vi.fn(),
    deleteTransaction: (id: string) => mockDeleteTransaction(id),
    createCategory: (input: unknown) => mockCreateCategory(input),
    updateCategory: vi.fn(),
    deleteCategory: vi.fn(),
  },
}));

function renderTransactionsPage() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <TransactionsPage />
    </QueryClientProvider>,
  );
}

describe("TransactionsPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetMe.mockResolvedValue({
      id: "u1",
      name: "Test Student",
      email: "student@example.com",
      currencyCode: "INR",
    });
    mockGetCategories.mockResolvedValue({
      items: [
        {
          id: "11111111-1111-4111-8111-111111111111",
          name: "Food & Mess",
          type: "expense",
          icon: "utensils",
          color: "#34D399",
          isDefault: true,
        },
        {
          id: "22222222-2222-4222-8222-222222222222",
          name: "Family Allowance",
          type: "income",
          icon: "wallet",
          color: "#34D399",
          isDefault: true,
        },
      ],
    });
    mockGetTransactions.mockResolvedValue({
      items: [
        {
          id: "tx-1",
          title: "Mess Lunch",
          type: "expense",
          currencyCode: "INR",
          amountMinor: 12000,
          categoryId: "11111111-1111-4111-8111-111111111111",
          categoryName: "Food & Mess",
          categoryColor: "#34D399",
          paymentMethod: "upi",
          occurredOn: "2026-12-27",
          note: null,
          createdAt: "2026-12-27T09:00:00Z",
        },
        {
          id: "tx-2",
          title: "GitHub Student Stipend",
          type: "income",
          currencyCode: "USD",
          amountMinor: 5000,
          categoryId: null,
          categoryName: null,
          categoryColor: null,
          paymentMethod: "bank_transfer",
          occurredOn: "2026-12-26",
          note: null,
          createdAt: "2026-12-26T09:00:00Z",
        },
      ],
      total: 2,
      page: 1,
      limit: 15,
      totalPages: 1,
      summaryByCurrency: [
        {
          currencyCode: "INR",
          totalIncomeMinor: 0,
          totalExpenseMinor: 12000,
          netMinor: -12000,
          count: 1,
        },
        {
          currencyCode: "USD",
          totalIncomeMinor: 5000,
          totalExpenseMinor: 0,
          netMinor: 5000,
          count: 1,
        },
      ],
    });
    mockCreateTransaction.mockResolvedValue({ id: "tx-3" });
    mockDeleteTransaction.mockResolvedValue({ ok: true, id: "tx-1" });
    mockCreateCategory.mockResolvedValue({
      id: "33333333-3333-4333-8333-333333333333",
      name: "Lab Kit",
      type: "expense",
      icon: "tag",
      color: "#8B5CF6",
      isDefault: false,
    });
  });

  it("renders multi-currency transactions and triggers search filter", async () => {
    const user = userEvent.setup();
    renderTransactionsPage();

    expect(await screen.findByText("Mess Lunch")).toBeInTheDocument();
    expect(screen.getByText("GitHub Student Stipend")).toBeInTheDocument();
    expect(screen.getAllByText("-₹120").length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText("+$50").length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/Showing 1–2 of 2/)).toBeInTheDocument();

    const searchInput = screen.getByPlaceholderText("Search title or note…");
    await user.type(searchInput, "Mess");

    await waitFor(() => {
      expect(mockGetTransactions).toHaveBeenLastCalledWith(
        expect.objectContaining({ search: "Mess", page: 1 }),
      );
    });
  });

  it("opens Add Expense modal and submits currency-aware minor units", async () => {
    const user = userEvent.setup();
    renderTransactionsPage();

    await screen.findByText("Mess Lunch");
    await user.click(screen.getByRole("button", { name: /add expense/i }));

    const dialog = await screen.findByRole("dialog", {
      name: "Add transaction",
    });
    expect(dialog).toBeInTheDocument();

    await user.type(screen.getByLabelText("Title"), "Notebook");
    await user.type(screen.getByLabelText(/Amount/), "45.50");
    await user.click(screen.getByRole("button", { name: "Save Expense" }));

    await waitFor(() => {
      expect(mockCreateTransaction).toHaveBeenCalledWith(
        expect.objectContaining({
          title: "Notebook",
          type: "expense",
          currencyCode: "INR",
          amountMinor: 4550,
        }),
      );
    });
  });

  it("validates invalid date ranges, confirms inline delete, and adds a custom category", async () => {
    const user = userEvent.setup();
    renderTransactionsPage();

    await screen.findByText("Mess Lunch");

    await user.type(screen.getByLabelText("From date"), "2026-12-30");
    await user.type(screen.getByLabelText("To date"), "2026-12-01");

    expect(
      await screen.findByText("From date must be on or before To date."),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Reset (2)" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Reset (2)" }));
    expect(
      screen.queryByText("From date must be on or before To date."),
    ).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Delete Mess Lunch" }));
    await user.click(screen.getByRole("button", { name: "Confirm" }));

    await waitFor(() => {
      expect(mockDeleteTransaction).toHaveBeenCalledWith("tx-1");
    });

    await user.click(screen.getByRole("button", { name: "Categories" }));
    await user.type(screen.getByLabelText("New Category Name"), "Lab Kit");
    await user.click(screen.getByRole("button", { name: "Add Category" }));

    await waitFor(() => {
      expect(mockCreateCategory).toHaveBeenCalledWith(
        expect.objectContaining({ name: "Lab Kit", type: "expense" }),
      );
    });
  });
});
