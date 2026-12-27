import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { AppShell } from "../components/layout/AppShell";
import { ThemeProvider } from "../lib/theme";

const mockSignOut = vi.fn().mockResolvedValue({});
const mockGetDashboardOverview = vi.fn();
const mockGetNotifications = vi.fn();
const mockMarkAllRead = vi.fn().mockResolvedValue({ ok: true });

vi.mock("../lib/auth-client", () => ({
  useSession: () => ({
    data: { user: { id: "u1", name: "Aarav Patel", email: "aarav@example.com" } },
    isPending: false,
  }),
  signOut: () => mockSignOut(),
}));

vi.mock("../lib/api", () => ({
  spendifyApi: {
    getDashboardOverview: () => mockGetDashboardOverview(),
    getNotifications: (limit?: number) => mockGetNotifications(limit),
    markNotificationRead: vi.fn().mockResolvedValue({ id: "n1", isRead: true }),
    markAllNotificationsRead: () => mockMarkAllRead(),
  },
}));

function renderAppShell() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <ThemeProvider>
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={["/dashboard"]}>
          <Routes>
            <Route path="/login" element={<div>Login View</div>} />
            <Route element={<AppShell />}>
              <Route path="/dashboard" element={<div>Overview Content</div>} />
            </Route>
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    </ThemeProvider>,
  );
}

describe("AppShell", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetDashboardOverview.mockResolvedValue({
      profile: { name: "Aarav Patel", currencyCode: "INR" },
      unreadNotificationsCount: 2,
    });
    mockGetNotifications.mockResolvedValue({
      items: [
        {
          id: "n1",
          type: "budget_warning",
          title: "Food & Mess budget near limit",
          message: "You reached 85% of your Food & Mess budget.",
          isRead: false,
          createdAt: new Date().toISOString(),
        },
      ],
    });
  });

  it("renders skip link, unread count badge, and handles notifications popover with Escape", async () => {
    const user = userEvent.setup();
    renderAppShell();

    expect(
      screen.getByRole("link", { name: "Skip to main content" }),
    ).toHaveAttribute("href", "#main-content");

    const bellButton = await screen.findByRole("button", {
      name: /Notifications \(2 unread\)/i,
    });
    expect(bellButton).toHaveTextContent("2");

    await user.click(bellButton);
    expect(
      await screen.findByText("Food & Mess budget near limit"),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Mark all read" }));
    await waitFor(() => {
      expect(mockMarkAllRead).toHaveBeenCalledTimes(1);
    });

    await user.keyboard("{Escape}");
    expect(
      screen.queryByRole("region", { name: "Notifications" }),
    ).not.toBeInTheDocument();
  });

  it("signs out and navigates to /login", async () => {
    const user = userEvent.setup();
    renderAppShell();

    await user.click(screen.getByRole("button", { name: "Sign out" }));

    await waitFor(() => {
      expect(mockSignOut).toHaveBeenCalledTimes(1);
      expect(screen.getByText("Login View")).toBeInTheDocument();
    });
  });

  it("toggles between Moonlight Galaxy and Sunrise Glow themes", async () => {
    window.localStorage.removeItem("spendify-theme");
    const user = userEvent.setup();
    renderAppShell();

    const toggleButton = screen.getByRole("button", {
      name: /Switch to Sunrise Glow light theme/i,
    });
    await user.click(toggleButton);

    expect(document.documentElement.dataset.theme).toBe("light");
    expect(window.localStorage.getItem("spendify-theme")).toBe("light");
    expect(
      screen.getByRole("button", {
        name: /Switch to Moonlight Galaxy dark theme/i,
      }),
    ).toBeInTheDocument();
  });
});
