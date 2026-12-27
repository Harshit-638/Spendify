import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { BudgetsPage } from "../pages/BudgetsPage";

const mockGetMe = vi.fn();
const mockGetCategories = vi.fn();
const mockGetBudgets = vi.fn();
const mockCreateBudget = vi.fn();

vi.mock("../lib/api", () => ({
  spendifyApi: {
    getMe: () => mockGetMe(),
    getCategories: () => mockGetCategories(),
    getBudgets: (month?: string) => mockGetBudgets(month),
    createBudget: (input: unknown) => mockCreateBudget(input),
    updateBudget: vi.fn(),
    deleteBudget: vi.fn(),
  },
}));

function renderBudgetsPage() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <BudgetsPage />
    </QueryClientProvider>,
  );
}

describe("BudgetsPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetMe.mockResolvedValue({
      id: "u1",
      name: "Student",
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
      ],
    });
    mockGetBudgets.mockResolvedValue({
      month: "2026-12",
      items: [
        {
          id: "b1",
          categoryId: "11111111-1111-4111-8111-111111111111",
          categoryName: "Food & Mess",
          categoryColor: "#34D399",
          month: "2026-12",
          currencyCode: "INR",
          limitMinor: 500000,
          spentMinor: 425000,
          remainingMinor: 75000,
          percentage: 85,
          alertThresholdPct: 80,
          status: "warning",
        },
      ],
    });
    mockCreateBudget.mockResolvedValue({ id: "b2" });
  });

  it("renders budget progress, remaining amount, and warning badge", async () => {
    renderBudgetsPage();

    expect(await screen.findByText("Food & Mess")).toBeInTheDocument();
    expect(screen.getByText("Near limit")).toBeInTheDocument();
    expect(screen.getByText("85%")).toBeInTheDocument();
    expect(screen.getByText(/750 remaining/)).toBeInTheDocument();
  });

  it("opens Set Budget modal and submits minor-unit limit", async () => {
    const user = userEvent.setup();
    renderBudgetsPage();

    await screen.findByText("Food & Mess");
    await user.click(screen.getByRole("button", { name: /set budget/i }));

    await screen.findByRole("dialog", { name: "Set monthly budget" });
    await user.type(screen.getByLabelText(/Limit/), "10000");
    await user.click(screen.getByRole("button", { name: "Create Budget" }));

    await waitFor(() => {
      expect(mockCreateBudget).toHaveBeenCalledWith(
        expect.objectContaining({
          categoryId: null,
          currencyCode: "INR",
          limitMinor: 1000000,
          alertThresholdPct: 80,
        }),
      );
    });
  });
});
