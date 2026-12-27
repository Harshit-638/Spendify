import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { signUp } from "../lib/auth-client";
import { AuthPage } from "../pages/AuthPage";

vi.mock("../lib/auth-client", () => ({
  signIn: {
    email: vi.fn(),
    social: vi.fn(),
  },
  signUp: {
    email: vi.fn(),
  },
  signOut: vi.fn(),
  useSession: () => ({ data: null, isPending: false }),
}));

vi.mock("../lib/api", () => ({
  spendifyApi: {
    getAuthCapabilities: vi.fn().mockResolvedValue({
      googleEnabled: false,
      emailPasswordEnabled: true,
    }),
  },
}));

function renderAuthPage(mode: "login" | "register") {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[mode === "login" ? "/login" : "/register"]}>
        <AuthPage mode={mode} />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("AuthPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders accessible login fields with autofill hints and password visibility toggle", async () => {
    const user = userEvent.setup();
    renderAuthPage("login");

    const emailInput = screen.getByLabelText("Email address");
    const passwordInput = screen.getByLabelText("Password");
    const toggleBtn = screen.getByRole("button", { name: "Show password" });

    expect(emailInput).toHaveAttribute("autocomplete", "username");
    expect(passwordInput).toHaveAttribute("autocomplete", "current-password");
    expect(passwordInput).toHaveAttribute("type", "password");

    await user.click(toggleBtn);
    expect(passwordInput).toHaveAttribute("type", "text");
    expect(
      screen.getByRole("button", { name: "Hide password" }),
    ).toHaveAttribute("aria-pressed", "true");
  });

  it("validates registration inputs before calling signUp", async () => {
    const user = userEvent.setup();
    renderAuthPage("register");

    const passwordInput = screen.getByLabelText("Password");
    expect(passwordInput).toHaveAttribute("autocomplete", "new-password");

    await user.click(screen.getByRole("button", { name: /create account/i }));

    await waitFor(() => {
      expect(screen.getByText("Enter your full name")).toBeInTheDocument();
      expect(
        screen.getByText("Enter a valid email address"),
      ).toBeInTheDocument();
      expect(
        screen.getByText("Password must be at least 8 characters"),
      ).toBeInTheDocument();
    });
  });

  it("keeps Google button disabled with clear guidance when Google OAuth is unconfigured", async () => {
    renderAuthPage("login");

    const googleBtn = await screen.findByRole("button", {
      name: /continue with google/i,
    });
    expect(googleBtn).toBeDisabled();
    expect(screen.getByText(/GOOGLE_CLIENT_ID/)).toBeInTheDocument();
  });

  it("shows live password strength hints and focuses first invalid field on submit", async () => {
    const user = userEvent.setup();
    renderAuthPage("register");

    const nameInput = screen.getByLabelText("Full name");
    const passwordInput = screen.getByLabelText("Password");

    await user.type(passwordInput, "abc");
    expect(
      screen.getByText("Use 8+ chars with letters and numbers"),
    ).toBeInTheDocument();

    await user.type(passwordInput, "def123");
    expect(screen.getByText("Good password")).toBeInTheDocument();

    await user.type(passwordInput, "!@#");
    expect(screen.getByText("Strong password")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /create account/i }));
    await waitFor(() => {
      expect(document.activeElement).toBe(nameInput);
    });
  });

  it("maps 'Failed to fetch' network errors and duplicate emails to helpful messages", async () => {
    const user = userEvent.setup();
    vi.mocked(signUp.email)
      .mockResolvedValueOnce({
        data: null,
        error: { status: 500, statusText: "Failed to fetch", message: "Failed to fetch" },
      } as never)
      .mockResolvedValueOnce({
        data: null,
        error: {
          status: 422,
          code: "USER_ALREADY_EXISTS",
          message: "User already exists",
        },
      } as never);

    renderAuthPage("register");

    await user.type(screen.getByLabelText("Full name"), "Aarav Sharma");
    await user.type(screen.getByLabelText("Email address"), "aarav@university.edu");
    await user.type(screen.getByLabelText("Password"), "Password123!");

    await user.click(screen.getByRole("button", { name: /create account/i }));
    expect(
      await screen.findByText("Unable to connect. Please try again."),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /create account/i }));
    expect(
      await screen.findByText("An account with this email already exists."),
    ).toBeInTheDocument();
  });
});
