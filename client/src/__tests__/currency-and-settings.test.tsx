import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { describe, expect, it, vi, beforeEach } from "vitest";
import {
  CURRENCY_LIST,
  convertMoneyMinor,
  formatMinorToInputString,
  formatMoneyMinor,
  parseMajorToMinor,
} from "@spendify/shared";
import { SettingsPage } from "../pages/SettingsPage";
import { ThemeProvider } from "../lib/theme";

const mockGetMe = vi.fn();
const mockUpdateMe = vi.fn();

vi.mock("../lib/api", () => ({
  spendifyApi: {
    getMe: () => mockGetMe(),
    updateMe: (input: unknown) => mockUpdateMe(input),
  },
}));

function renderSettingsPage() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <ThemeProvider>
      <QueryClientProvider client={client}>
        <SettingsPage />
      </QueryClientProvider>
    </ThemeProvider>,
  );
}

describe("Shared multi-currency helpers", () => {
  it("parses major amounts to exact integer minor units without floating-point drift", () => {
    expect(parseMajorToMinor("19.99", "USD")).toBe(1999);
    expect(parseMajorToMinor("500.5", "INR")).toBe(50050);
    expect(parseMajorToMinor("1500", "JPY")).toBe(1500);
    expect(parseMajorToMinor("100.5", "JPY")).toBeNull();
    expect(parseMajorToMinor("10.999", "EUR")).toBeNull();
  });

  it("formats INR, USD, EUR, GBP, and 0-decimal JPY with Intl.NumberFormat", () => {
    expect(formatMoneyMinor(50050, "INR")).toContain("500.50");
    expect(formatMoneyMinor(2550, "USD")).toBe("$25.50");
    expect(formatMoneyMinor(10025, "EUR")).toContain("100.25");
    expect(formatMoneyMinor(1999, "GBP")).toBe("£19.99");
    expect(formatMoneyMinor(1500, "JPY")).toMatch(/1,500/);
    expect(formatMoneyMinor(1500, "JPY")).not.toContain(".");
    expect(formatMinorToInputString(1999, "CAD")).toBe("19.99");
    expect(formatMinorToInputString(1500, "JPY")).toBe("1500");
  });

  it("returns null when exchange rates are unavailable and converts accurately when provided", () => {
    expect(convertMoneyMinor(50000, "INR", "USD", null)).toBeNull();
    expect(convertMoneyMinor(50000, "INR", "USD", { INR: 85 })).toBeNull();
    expect(
      convertMoneyMinor(50000, "INR", "USD", { INR: 0, USD: 1 }),
    ).toBeNull();
    expect(
      convertMoneyMinor(50000, "INR", "USD", { INR: -85, USD: 1 }),
    ).toBeNull();
    expect(convertMoneyMinor(50000, "INR", "INR", null)).toBe(50000);
    expect(
      convertMoneyMinor(10000, "USD", "JPY", { USD: 1, JPY: 150 }),
    ).toBe(15000);
    expect(formatMoneyMinor(15050, "AED")).toContain("150.50");
    expect(formatMoneyMinor(4525, "CAD")).toContain("45.25");
  });
});

describe("SettingsPage multi-currency selector", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetMe.mockResolvedValue({
      id: "u1",
      name: "Test Student",
      email: "student@example.com",
      image: null,
      emailVerified: true,
      currencyCode: "INR",
      monthlyBudgetLimitMinor: 1200000,
      dailyLimitMinor: 50000,
      universityName: null,
      notifyBudgetAlerts: true,
      notifyDebtReminders: true,
      notifyGoalMilestones: true,
    });
    mockUpdateMe.mockResolvedValue({
      currencyCode: "JPY",
      monthlyBudgetLimitMinor: 80000,
      dailyLimitMinor: 1500,
    });
  });

  it("renders all supported ISO currencies with name, code, and symbol and saves JPY without decimal distortion", async () => {
    const user = userEvent.setup();
    renderSettingsPage();

    const select = await screen.findByLabelText("Preferred Currency");
    for (const currency of CURRENCY_LIST) {
      expect(
        screen.getByRole("option", {
          name: `${currency.name} (${currency.code} • ${currency.symbol})`,
        }),
      ).toBeInTheDocument();
    }

    await user.selectOptions(select, "JPY");
    const dailyInput = screen.getByLabelText(/Daily Spending Limit/);
    await user.clear(dailyInput);
    await user.type(dailyInput, "1500");

    const monthlyInput = screen.getByLabelText(/Monthly Budget Cap/);
    await user.clear(monthlyInput);
    await user.type(monthlyInput, "80000");

    await user.click(screen.getByRole("button", { name: /save preferences/i }));

    await waitFor(() => {
      expect(mockUpdateMe).toHaveBeenCalledWith(
        expect.objectContaining({
          currencyCode: "JPY",
          monthlyBudgetLimitMinor: 80000,
          dailyLimitMinor: 1500,
        }),
      );
      expect(
        screen.getByText("Currency and preferences saved to Neon PostgreSQL."),
      ).toBeInTheDocument();
    });
  });

  it("displays account overview and resets unsaved edits", async () => {
    const user = userEvent.setup();
    renderSettingsPage();

    expect(await screen.findByText("Test Student")).toBeInTheDocument();
    expect(screen.getByText("student@example.com")).toBeInTheDocument();
    expect(screen.getByText("Verified account")).toBeInTheDocument();

    const select = screen.getByLabelText("Preferred Currency") as HTMLSelectElement;
    await user.selectOptions(select, "EUR");
    expect(select.value).toBe("EUR");

    await user.click(screen.getByRole("button", { name: "Reset changes" }));
    expect(select.value).toBe("INR");
  });

  it("switches between Moonlight Galaxy, Sunrise & Sunset Nature, and System themes and persists selection", async () => {
    window.localStorage.removeItem("spendify-theme");
    const user = userEvent.setup();
    renderSettingsPage();

    const sunriseOption = await screen.findByRole("radio", {
      name: /Sunrise & Sunset Nature/i,
    });
    await user.click(sunriseOption);

    expect(sunriseOption).toHaveAttribute("aria-checked", "true");
    expect(document.documentElement.dataset.theme).toBe("light");
    expect(window.localStorage.getItem("spendify-theme")).toBe("light");

    const systemOption = screen.getByRole("radio", { name: /System/i });
    await user.click(systemOption);
    expect(systemOption).toHaveAttribute("aria-checked", "true");
    expect(window.localStorage.getItem("spendify-theme")).toBe("system");
  });

  it("rejects negative budget or daily limits and shows clear validation error", async () => {
    const user = userEvent.setup();
    renderSettingsPage();

    const monthlyInput = await screen.findByLabelText(/Monthly Budget Cap/);
    await user.clear(monthlyInput);
    await user.type(monthlyInput, "-500");

    await user.click(screen.getByRole("button", { name: /save preferences/i }));

    expect(
      await screen.findByText(/Enter a valid monthly budget cap/i),
    ).toBeInTheDocument();
    expect(mockUpdateMe).not.toHaveBeenCalled();
  });
});
