import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { AdminRoute } from "../components/auth/AdminRoute";
import { BorrowLendPage } from "../pages/BorrowLendPage";

const mockGetMe = vi.fn();
const mockGetBorrowLend = vi.fn();
const mockCreateBorrowLend = vi.fn();
const mockRepayBorrowLend = vi.fn();

vi.mock("../lib/auth-client", () => ({
  useSession: () => ({
    data: { user: { id: "u1", name: "Riya", email: "riya@example.com" } },
    isPending: false,
  }),
}));

vi.mock("../lib/api", () => ({
  spendifyApi: {
    getMe: () => mockGetMe(),
    getBorrowLend: (q: unknown) => mockGetBorrowLend(q),
    createBorrowLend: (input: unknown) => mockCreateBorrowLend(input),
    updateBorrowLend: vi.fn(),
    repayBorrowLend: (id: string, input: unknown) =>
      mockRepayBorrowLend(id, input),
    deleteBorrowLend: vi.fn(),
  },
}));

describe("AdminRoute security guard", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("blocks student users from accessing /admin", async () => {
    mockGetMe.mockResolvedValue({
      id: "u1",
      name: "Student",
      email: "student@example.com",
      role: "student",
      currencyCode: "INR",
    });

    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    render(
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={["/admin"]}>
          <Routes>
            <Route path="/dashboard" element={<div>Dashboard</div>} />
            <Route element={<AdminRoute />}>
              <Route path="/admin" element={<div>Secret Admin Console</div>} />
            </Route>
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(
      await screen.findByText("Admin Access Restricted"),
    ).toBeInTheDocument();
    expect(screen.queryByText("Secret Admin Console")).not.toBeInTheDocument();
  });

  it("allows verified admin users into /admin", async () => {
    mockGetMe.mockResolvedValue({
      id: "a1",
      name: "Admin",
      email: "admin@example.com",
      role: "admin",
      currencyCode: "INR",
    });

    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    render(
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={["/admin"]}>
          <Routes>
            <Route element={<AdminRoute />}>
              <Route path="/admin" element={<div>Secret Admin Console</div>} />
            </Route>
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(await screen.findByText("Secret Admin Console")).toBeInTheDocument();
  });
});

describe("BorrowLendPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetMe.mockResolvedValue({
      id: "u1",
      name: "Riya",
      email: "riya@example.com",
      role: "student",
      currencyCode: "INR",
    });
    mockGetBorrowLend.mockResolvedValue({
      items: [
        {
          id: "bl-1",
          direction: "lent",
          personName: "Ananya",
          personContact: null,
          currencyCode: "INR",
          principalMinor: 50000,
          remainingMinor: 30000,
          repaidMinor: 20000,
          reason: "Mess split",
          issuedOn: "2026-12-20",
          dueOn: "2026-12-30",
          status: "partial",
          settledAt: null,
          createdAt: "2026-12-20T10:00:00Z",
          repayments: [],
        },
      ],
      summaryByCurrency: [
        {
          currencyCode: "INR",
          totalLentOpenMinor: 30000,
          totalBorrowedOpenMinor: 0,
          openCount: 1,
        },
      ],
    });
    mockRepayBorrowLend.mockResolvedValue({});
  });

  it("renders open balances and submits repayment in minor units", async () => {
    const user = userEvent.setup();
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    render(
      <QueryClientProvider client={client}>
        <MemoryRouter>
          <BorrowLendPage />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(await screen.findByText("Ananya")).toBeInTheDocument();
    expect(screen.getAllByText(/₹300/).length).toBeGreaterThanOrEqual(1);

    await user.click(screen.getByRole("button", { name: "Record Repayment" }));
    await user.click(screen.getByRole("button", { name: "Confirm Repayment" }));

    await waitFor(() => {
      expect(mockRepayBorrowLend).toHaveBeenCalledWith(
        "bl-1",
        expect.objectContaining({ amountMinor: 30000 }),
      );
    });
  });
});
