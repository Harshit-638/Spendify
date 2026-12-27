import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { describe, expect, it, vi, beforeEach } from "vitest";
import type { ReactNode } from "react";
import { DashboardPage } from "../pages/DashboardPage";

const mockGetDashboardOverview = vi.fn();

vi.mock("recharts", async () => {
  const actual = await vi.importActual<typeof import("recharts")>("recharts");
  return {
    ...actual,
    ResponsiveContainer: ({ children }: { children: ReactNode }) => (
      <div style={{ width: 640, height: 240 }}>{children}</div>
    ),
  };
});

vi.mock("../lib/auth-client", () => ({
  useSession: () => ({
    data: { user: { id: "u1", name: "Riya Nair", email: "riya@example.com" } },
    isPending: false,
  }),
}));

vi.mock("../lib/api", () => ({
  spendifyApi: {
    getDashboardOverview: () => mockGetDashboardOverview(),
    getCategories: vi.fn().mockResolvedValue({ items: [] }),
  },
}));

function renderDashboard() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <DashboardPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("DashboardPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders error state with retry button when overview fetch fails", async () => {
    const user = userEvent.setup();
    mockGetDashboardOverview.mockRejectedValueOnce(new Error("Neon timeout"));

    renderDashboard();

    expect(
      await screen.findByText("Unable to load your dashboard"),
    ).toBeInTheDocument();
    expect(screen.getByText("Neon timeout")).toBeInTheDocument();

    mockGetDashboardOverview.mockResolvedValueOnce({
      profile: {
        id: "u1",
        name: "Riya Nair",
        email: "riya@example.com",
        image: null,
        emailVerified: true,
        currencyCode: "INR",
        monthlyBudgetLimitMinor: 0,
        dailyLimitMinor: 0,
        universityName: null,
        notifyBudgetAlerts: true,
        notifyDebtReminders: true,
        notifyGoalMilestones: true,
      },
      currencySummaries: [
        {
          currencyCode: "INR",
          monthlyIncomeMinor: 0,
          monthlyExpenseMinor: 0,
          netBalanceMinor: 0,
          todaySpentMinor: 0,
          totalSavedMinor: 0,
          totalSavingsTargetMinor: 0,
          totalLentOpenMinor: 0,
          totalBorrowedOpenMinor: 0,
          activeSubscriptionsCount: 0,
          monthlySubscriptionsMinor: 0,
        },
      ],
      preferredSummary: {
        currencyCode: "INR",
        monthlyIncomeMinor: 0,
        monthlyExpenseMinor: 0,
        netBalanceMinor: 0,
        todaySpentMinor: 0,
        totalSavedMinor: 0,
        totalSavingsTargetMinor: 0,
        totalLentOpenMinor: 0,
        totalBorrowedOpenMinor: 0,
        activeSubscriptionsCount: 0,
        monthlySubscriptionsMinor: 0,
      },
      hasMixedCurrencies: false,
      exchangeRateConfigured: false,
      spendingTrend: [],
      categoryBreakdown: [],
      recentTransactions: [],
      primaryGoal: null,
      monthlyBudgets: [],
      unreadNotificationsCount: 0,
    });

    await user.click(screen.getByRole("button", { name: /retry/i }));
    expect(
      await screen.findByText(/Good (Morning|Afternoon|Evening), Riya!/i),
    ).toBeInTheDocument();
  });

  it("renders mixed-currency separation, budget warnings, and formatted recent transactions", async () => {
    mockGetDashboardOverview.mockResolvedValue({
      profile: {
        id: "u1",
        name: "Riya Nair",
        email: "riya@example.com",
        image: null,
        emailVerified: true,
        currencyCode: "INR",
        monthlyBudgetLimitMinor: 1000000,
        dailyLimitMinor: 50000,
        universityName: "NIT Trichy",
        notifyBudgetAlerts: true,
        notifyDebtReminders: true,
        notifyGoalMilestones: true,
      },
      currencySummaries: [
        {
          currencyCode: "INR",
          monthlyIncomeMinor: 1000000,
          monthlyExpenseMinor: 450000,
          netBalanceMinor: 550000,
          todaySpentMinor: 20000,
          totalSavedMinor: 0,
          totalSavingsTargetMinor: 0,
          totalLentOpenMinor: 0,
          totalBorrowedOpenMinor: 0,
          activeSubscriptionsCount: 0,
          monthlySubscriptionsMinor: 0,
        },
        {
          currencyCode: "USD",
          monthlyIncomeMinor: 0,
          monthlyExpenseMinor: 2000,
          netBalanceMinor: -2000,
          todaySpentMinor: 0,
          totalSavedMinor: 0,
          totalSavingsTargetMinor: 0,
          totalLentOpenMinor: 0,
          totalBorrowedOpenMinor: 0,
          activeSubscriptionsCount: 0,
          monthlySubscriptionsMinor: 0,
        },
      ],
      preferredSummary: {
        currencyCode: "INR",
        monthlyIncomeMinor: 1000000,
        monthlyExpenseMinor: 450000,
        netBalanceMinor: 550000,
        todaySpentMinor: 20000,
        totalSavedMinor: 0,
        totalSavingsTargetMinor: 0,
        totalLentOpenMinor: 0,
        totalBorrowedOpenMinor: 0,
        activeSubscriptionsCount: 0,
        monthlySubscriptionsMinor: 0,
      },
      hasMixedCurrencies: true,
      exchangeRateConfigured: false,
      spendingTrend: [
        {
          month: "2026-12",
          currencyCode: "INR",
          incomeMinor: 1000000,
          expenseMinor: 450000,
        },
      ],
      categoryBreakdown: [
        {
          categoryId: "c1",
          name: "Food & Mess",
          color: "#34D399",
          currencyCode: "INR",
          totalMinor: 450000,
          percentage: 100,
        },
      ],
      recentTransactions: [
        {
          id: "t1",
          title: "Cloud Credits",
          type: "expense",
          currencyCode: "USD",
          amountMinor: 2000,
          occurredOn: "2026-12-27",
          categoryName: null,
          categoryColor: null,
        },
      ],
      primaryGoal: null,
      monthlyBudgets: [
        {
          id: "b1",
          categoryId: "c1",
          categoryName: "Food & Mess",
          categoryColor: "#34D399",
          month: "2026-12",
          currencyCode: "INR",
          limitMinor: 500000,
          spentMinor: 450000,
          remainingMinor: 50000,
          percentage: 90,
          alertThresholdPct: 80,
          status: "warning",
        },
      ],
      unreadNotificationsCount: 1,
    });

    renderDashboard();

    expect(
      await screen.findByText(/live exchange rates are unavailable/i),
    ).toBeInTheDocument();
    expect(screen.getByText("INR: ₹5,500")).toBeInTheDocument();
    expect(screen.getByText("USD: -$20")).toBeInTheDocument();
    expect(screen.getAllByText("₹500 left").length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText("Today's limit")).toBeInTheDocument();
    expect(screen.getByText(/₹200.*₹500/)).toBeInTheDocument();
    expect(screen.getByText("Cloud Credits")).toBeInTheDocument();
    expect(screen.getByText(/-\$20/)).toBeInTheDocument();
    expect(screen.getByText(/27 Dec 2026/)).toBeInTheDocument();
  });
});
