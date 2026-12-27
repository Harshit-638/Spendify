import { useId, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  ArrowRight,
  Eye,
  EyeOff,
  Lock,
  Mail,
  Moon,
  ShieldCheck,
  Sparkles,
  Sun,
  User,
} from "lucide-react";
import { loginSchema, registerSchema } from "@spendify/shared";
import { BrandMark } from "../components/BrandMark";
import { spendifyApi } from "../lib/api";
import { signIn, signUp } from "../lib/auth-client";
import { useOptionalTheme } from "../lib/theme-context";

interface AuthPageProps {
  mode: "login" | "register";
}

function getFriendlyAuthError(
  error: unknown,
  mode: "login" | "register",
): string {
  const errObj =
    typeof error === "object" && error !== null
      ? (error as { code?: unknown; message?: unknown; status?: unknown })
      : null;

  const code = typeof errObj?.code === "string" ? errObj.code.toUpperCase() : "";
  const rawMessage =
    error instanceof Error
      ? error.message
      : typeof errObj?.message === "string"
        ? errObj.message
        : "";
  const msg = rawMessage.toLowerCase();
  const status = typeof errObj?.status === "number" ? errObj.status : undefined;

  if (
    msg.includes("failed to fetch") ||
    msg.includes("networkerror") ||
    msg.includes("load failed") ||
    msg.includes("econnrefused") ||
    status === 0
  ) {
    return "Unable to connect. Please try again.";
  }

  if (
    code.includes("USER_ALREADY_EXISTS") ||
    msg.includes("already exists")
  ) {
    return "An account with this email already exists.";
  }

  if (code.includes("INVALID_EMAIL") || msg.includes("valid email")) {
    return "Enter a valid email address.";
  }

  if (
    code.includes("PASSWORD_TOO_SHORT") ||
    msg.includes("at least 8 characters")
  ) {
    return "Password must contain at least 8 characters.";
  }

  if (
    code.includes("INVALID_EMAIL_OR_PASSWORD") ||
    code.includes("INVALID_PASSWORD") ||
    msg.includes("invalid email or password")
  ) {
    return "Invalid email or password.";
  }

  if (status && status >= 500) {
    return mode === "register"
      ? "Unable to complete registration right now. Please try again."
      : "Unable to sign in right now. Please try again.";
  }

  return rawMessage
    ? rawMessage
    : mode === "register"
      ? "Unable to create your account."
      : "Invalid email or password.";
}

export function AuthPage({ mode }: AuthPageProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const { resolvedTheme, toggleTheme } = useOptionalTheme();
  const isDark = resolvedTheme === "dark";

  const nameId = useId();
  const emailId = useId();
  const passwordId = useId();
  const passwordHintId = useId();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<{
    name?: string;
    email?: string;
    password?: string;
  }>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);

  const redirectTo =
    (location.state as { from?: string } | null)?.from || "/dashboard";

  const { data: capabilities } = useQuery({
    queryKey: ["auth-capabilities"],
    queryFn: spendifyApi.getAuthCapabilities,
    staleTime: 60_000,
  });

  const googleEnabled = capabilities?.googleEnabled ?? false;

  function getPasswordStrength(value: string) {
    if (!value) return null;
    const hasLength = value.length >= 8;
    const hasLettersAndNumbers = /[A-Za-z]/.test(value) && /\d/.test(value);
    const hasSymbolOrLong = value.length >= 12 || /[^A-Za-z0-9]/.test(value);
    if (hasLength && hasLettersAndNumbers && hasSymbolOrLong) {
      return { label: "Strong password", color: "text-[var(--positive)]" };
    }
    if (hasLength && hasLettersAndNumbers) {
      return { label: "Good password", color: "text-[var(--accent-primary)]" };
    }
    return {
      label: "Use 8+ chars with letters and numbers",
      color: "text-[var(--warning)]",
    };
  }

  function focusFirstInvalid(errors: {
    name?: string;
    email?: string;
    password?: string;
  }) {
    const firstKey = errors.name
      ? nameId
      : errors.email
        ? emailId
        : errors.password
          ? passwordId
          : null;
    if (firstKey) {
      document.getElementById(firstKey)?.focus();
    }
  }

  function validateField(field: "name" | "email" | "password") {
    if (mode === "register") {
      const parsed = registerSchema.safeParse({ name, email, password });
      if (!parsed.success) {
        const issue = parsed.error.issues.find((i) => i.path[0] === field);
        setFieldErrors((prev) => ({
          ...prev,
          [field]: issue?.message,
        }));
      } else {
        setFieldErrors((prev) => ({ ...prev, [field]: undefined }));
      }
      return;
    }

    if (field === "name") return;
    const parsed = loginSchema.safeParse({ email, password });
    if (!parsed.success) {
      const issue = parsed.error.issues.find((i) => i.path[0] === field);
      setFieldErrors((prev) => ({
        ...prev,
        [field]: issue?.message,
      }));
    } else {
      setFieldErrors((prev) => ({ ...prev, [field]: undefined }));
    }
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmitting) return;
    setFormError(null);

    if (mode === "register") {
      const parsed = registerSchema.safeParse({ name, email, password });
      if (!parsed.success) {
        const nextErrors: { name?: string; email?: string; password?: string } =
          {};
        for (const issue of parsed.error.issues) {
          const key = issue.path[0] as keyof typeof nextErrors;
          if (!nextErrors[key]) nextErrors[key] = issue.message;
        }
        setFieldErrors(nextErrors);
        focusFirstInvalid(nextErrors);
        return;
      }

      setFieldErrors({});
      setIsSubmitting(true);
      try {
        const result = await signUp.email({
          name: parsed.data.name,
          email: parsed.data.email,
          password: parsed.data.password,
        });
        if (result.error) {
          setFormError(getFriendlyAuthError(result.error, "register"));
          return;
        }
        await queryClient.invalidateQueries();
        navigate(redirectTo, { replace: true });
      } catch (err) {
        setFormError(getFriendlyAuthError(err, "register"));
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    const parsed = loginSchema.safeParse({ email, password });
    if (!parsed.success) {
      const nextErrors: { name?: string; email?: string; password?: string } =
        {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0] as keyof typeof nextErrors;
        if (!nextErrors[key]) nextErrors[key] = issue.message;
      }
      setFieldErrors(nextErrors);
      focusFirstInvalid(nextErrors);
      return;
    }

    setFieldErrors({});
    setIsSubmitting(true);
    try {
      const result = await signIn.email({
        email: parsed.data.email,
        password: parsed.data.password,
      });

      if (result.error) {
        setFormError(getFriendlyAuthError(result.error, "login"));
        return;
      }

      await queryClient.invalidateQueries();
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setFormError(getFriendlyAuthError(err, "login"));
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleGoogleSignIn() {
    if (!googleEnabled) return;
    setFormError(null);
    setIsGoogleLoading(true);
    try {
      const result = await signIn.social({
        provider: "google",
        callbackURL: `${window.location.origin}/dashboard`,
      });
      if (result.error) {
        setFormError(result.error.message || "Google sign-in failed.");
      }
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "Google sign-in failed.",
      );
    } finally {
      setIsGoogleLoading(false);
    }
  }

  return (
    <div className="relative flex min-h-dvh flex-col justify-center px-4 py-8 sm:px-6 lg:px-8">
      <div className="fixed right-4 top-4 z-30">
        <button
          type="button"
          onClick={toggleTheme}
          aria-label={
            isDark
              ? "Switch to Sunrise Glow light theme"
              : "Switch to Moonlight Galaxy dark theme"
          }
          className="spendify-btn-secondary flex h-10 w-10 items-center justify-center rounded-xl"
        >
          {isDark ? (
            <Sun className="h-4 w-4 text-amber-300" />
          ) : (
            <Moon className="h-4 w-4 text-[var(--accent-primary)]" />
          )}
        </button>
      </div>

      <div className="mx-auto grid w-full max-w-5xl items-center gap-8 lg:grid-cols-12 lg:gap-12">
        {/* Brand & Atmosphere context panel */}
        <section className="space-y-6 lg:col-span-6">
          <div className="flex items-center gap-3">
            <BrandMark className="h-11 w-11 shrink-0" />
            <div>
              <p className="text-lg font-semibold tracking-tight text-[var(--text-primary)]">
                Spendify
              </p>
              <p className="text-xs font-medium text-[var(--accent-primary)]">
                Track Smart. Spend Better.
              </p>
            </div>
          </div>

          <div className="space-y-3">
            <h1 className="text-3xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-4xl">
              Calm money clarity for student life.
            </h1>
            <p className="max-w-lg text-sm leading-relaxed text-[var(--text-secondary)] sm:text-base">
              Keep allowances, hostel expenses, monthly budgets, and semester
              savings goals organized in one peaceful workspace.
            </p>
          </div>

          <div className="lunar-card relative h-36 overflow-hidden rounded-2xl">
            <img
              src={
                isDark
                  ? "/landscapes/aurora-emerald.webp"
                  : "/landscapes/beach-sunset.webp"
              }
              alt={
                isDark
                  ? "Emerald northern lights over dark forest silhouette"
                  : "Warm golden beach sunset horizon"
              }
              width={1440}
              height={900}
              fetchPriority="high"
              decoding="async"
              className="h-full w-full object-cover object-center"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0"
              style={{
                background: isDark
                  ? "linear-gradient(180deg, rgba(6,9,20,0.12) 0%, rgba(6,9,20,0.82) 100%)"
                  : "linear-gradient(180deg, rgba(250,246,240,0.08) 0%, rgba(23,29,54,0.72) 100%)",
              }}
            />
            <p className="absolute bottom-3 left-4 text-xs font-medium text-white">
              {isDark
                ? "Moonlight Galaxy · Northern Lights"
                : "Sunrise & Sunset Nature · Coastal Horizon"}
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="lunar-card rounded-2xl p-4">
              <div className="mb-2 flex items-center gap-2 text-[var(--positive)]">
                <ShieldCheck className="h-4 w-4" strokeWidth={1.75} />
                <span className="text-xs font-medium">
                  Private &amp; isolated
                </span>
              </div>
              <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                Every ledger entry, budget, and goal is scoped strictly to your
                authenticated account in Neon PostgreSQL.
              </p>
            </div>
            <div className="lunar-card rounded-2xl p-4">
              <div className="mb-2 flex items-center gap-2 text-[var(--accent-primary)]">
                <Sparkles className="h-4 w-4" strokeWidth={1.75} />
                <span className="text-xs font-medium">
                  Built for campus cashflow
                </span>
              </div>
              <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                Track daily spend limits, subscriptions, and monthly category
                budgets without spreadsheet friction.
              </p>
            </div>
          </div>
        </section>

        {/* Auth Form Card */}
        <section className="lg:col-span-6">
          <div className="lunar-card mx-auto w-full max-w-md rounded-2xl p-6 sm:p-8">
            {/* Mode switch */}
            <div
              className="mb-6 grid grid-cols-2 gap-1 rounded-xl border p-1"
              style={{
                borderColor: "var(--border-subtle)",
                backgroundColor: "var(--surface-elevated)",
              }}
            >
              <Link
                to="/login"
                className={`flex min-h-10 items-center justify-center rounded-lg text-sm font-medium transition-colors ${
                  mode === "login"
                    ? "spendify-btn-primary"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                Sign in
              </Link>
              <Link
                to="/register"
                className={`flex min-h-10 items-center justify-center rounded-lg text-sm font-medium transition-colors ${
                  mode === "register"
                    ? "spendify-btn-primary"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                Create account
              </Link>
            </div>

            <div className="mb-5 space-y-1">
              <h2 className="text-xl font-semibold text-[var(--text-primary)]">
                {mode === "login"
                  ? "Sign in to Spendify"
                  : "Create your student account"}
              </h2>
              <p className="text-sm text-[var(--text-muted)]">
                {mode === "login"
                  ? "Access your budgets, limits, and balances."
                  : "Start tracking expenses and goals in under a minute."}
              </p>
            </div>

            {formError ? (
              <div
                role="status"
                aria-live="polite"
                className="mb-4 flex items-start gap-2.5 rounded-xl border px-3.5 py-3 text-sm"
                style={{
                  borderColor: "var(--negative)",
                  backgroundColor: "var(--negative-soft)",
                  color: "var(--negative)",
                }}
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{formError}</span>
              </div>
            ) : null}

            <form onSubmit={handleSubmit} noValidate className="space-y-4">
              {mode === "register" ? (
                <div>
                  <label
                    htmlFor={nameId}
                    className="mb-1.5 block text-sm font-medium text-[var(--text-secondary)]"
                  >
                    Full name
                  </label>
                  <div className="relative">
                    <User
                      aria-hidden="true"
                      className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
                    />
                    <input
                      id={nameId}
                      name="name"
                      type="text"
                      autoComplete="name"
                      enterKeyHint="next"
                      required
                      value={name}
                      onChange={(e) => {
                        setName(e.target.value);
                        if (fieldErrors.name) {
                          setFieldErrors((p) => ({ ...p, name: undefined }));
                        }
                      }}
                      onBlur={() => validateField("name")}
                      aria-invalid={Boolean(fieldErrors.name)}
                      placeholder="Aarav Sharma"
                      className="spendify-input min-h-12 w-full rounded-xl pl-10 pr-3.5 text-base focus:outline-none"
                    />
                  </div>
                  {fieldErrors.name ? (
                    <p className="mt-1.5 text-xs text-[var(--negative)]">
                      {fieldErrors.name}
                    </p>
                  ) : null}
                </div>
              ) : null}

              <div>
                <label
                  htmlFor={emailId}
                  className="mb-1.5 block text-sm font-medium text-[var(--text-secondary)]"
                >
                  Email address
                </label>
                <div className="relative">
                  <Mail
                    aria-hidden="true"
                    className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
                  />
                  <input
                    id={emailId}
                    name="email"
                    type="email"
                    autoComplete="username"
                    spellCheck={false}
                    autoCapitalize="none"
                    enterKeyHint="next"
                    required
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (fieldErrors.email) {
                        setFieldErrors((p) => ({ ...p, email: undefined }));
                      }
                    }}
                    onBlur={() => validateField("email")}
                    aria-invalid={Boolean(fieldErrors.email)}
                    placeholder="you@university.edu"
                    className="spendify-input min-h-12 w-full rounded-xl pl-10 pr-3.5 text-base focus:outline-none"
                  />
                </div>
                {fieldErrors.email ? (
                  <p className="mt-1.5 text-xs text-[var(--negative)]">
                    {fieldErrors.email}
                  </p>
                ) : null}
              </div>

              <div>
                <label
                  htmlFor={passwordId}
                  className="mb-1.5 block text-sm font-medium text-[var(--text-secondary)]"
                >
                  Password
                </label>
                <div className="relative">
                  <Lock
                    aria-hidden="true"
                    className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
                  />
                  <input
                    id={passwordId}
                    name="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete={
                      mode === "login" ? "current-password" : "new-password"
                    }
                    minLength={8}
                    enterKeyHint="done"
                    required
                    aria-describedby={
                      mode === "register" ? passwordHintId : undefined
                    }
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (fieldErrors.password) {
                        setFieldErrors((p) => ({ ...p, password: undefined }));
                      }
                    }}
                    onBlur={() => validateField("password")}
                    aria-invalid={Boolean(fieldErrors.password)}
                    placeholder="At least 8 characters"
                    className="spendify-input min-h-12 w-full rounded-xl pl-10 pr-12 text-base focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-pressed={showPassword}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute right-2 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-[var(--text-muted)] transition-colors hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)]"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
                {mode === "register" ? (
                  <p
                    id={passwordHintId}
                    className="mt-1.5 text-xs text-[var(--text-muted)]"
                  >
                    {password ? (
                      <span className={getPasswordStrength(password)?.color}>
                        {getPasswordStrength(password)?.label}
                      </span>
                    ) : (
                      "Use 8 or more characters. Password managers are supported."
                    )}
                  </p>
                ) : null}
                {fieldErrors.password ? (
                  <p className="mt-1.5 text-xs text-[var(--negative)]">
                    {fieldErrors.password}
                  </p>
                ) : null}
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="spendify-btn-primary flex min-h-12 w-full items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-60"
              >
                <span>
                  {isSubmitting
                    ? mode === "login"
                      ? "Signing in…"
                      : "Creating account…"
                    : mode === "login"
                      ? "Sign in"
                      : "Create account"}
                </span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>

            <div className="my-5 flex items-center gap-3">
              <div
                className="h-px flex-1"
                style={{ backgroundColor: "var(--border-subtle)" }}
              />
              <span className="text-xs text-[var(--text-muted)]">or</span>
              <div
                className="h-px flex-1"
                style={{ backgroundColor: "var(--border-subtle)" }}
              />
            </div>

            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={!googleEnabled || isGoogleLoading}
              className="spendify-btn-secondary flex min-h-12 w-full items-center justify-center gap-2.5 rounded-xl px-4 text-sm font-medium disabled:cursor-not-allowed disabled:opacity-55"
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                className="h-4 w-4 shrink-0"
              >
                <path
                  fill="#EA4335"
                  d="M12 10.2v3.9h5.5c-.2 1.2-.9 2.3-2 3l3.2 2.5c1.9-1.7 3-4.3 3-7.3 0-.7-.1-1.4-.2-2.1H12Z"
                />
                <path
                  fill="#34A853"
                  d="M12 22c2.7 0 5-.9 6.7-2.4l-3.2-2.5c-.9.6-2.1 1-3.5 1-2.7 0-5-1.8-5.8-4.3H2.9v2.6C4.6 19.8 8 22 12 22Z"
                />
                <path
                  fill="#FBBC05"
                  d="M6.2 13.8c-.2-.6-.3-1.2-.3-1.8s.1-1.2.3-1.8V7.6H2.9C2.3 8.9 2 10.4 2 12s.3 3.1.9 4.4l3.3-2.6Z"
                />
                <path
                  fill="#4285F4"
                  d="M12 5.9c1.5 0 2.8.5 3.9 1.5l2.9-2.9C17 2.9 14.7 2 12 2 8 2 4.6 4.2 2.9 7.6l3.3 2.6C7 7.7 9.3 5.9 12 5.9Z"
                />
              </svg>
              <span>
                {isGoogleLoading
                  ? "Redirecting to Google…"
                  : "Continue with Google"}
              </span>
            </button>

            {!googleEnabled ? (
              <p className="mt-2.5 text-center text-xs text-[var(--text-muted)]">
                Google sign-in activates once{" "}
                <code className="text-[var(--text-secondary)]">
                  GOOGLE_CLIENT_ID
                </code>{" "}
                and{" "}
                <code className="text-[var(--text-secondary)]">
                  GOOGLE_CLIENT_SECRET
                </code>{" "}
                are configured in environment variables.
              </p>
            ) : null}
          </div>
        </section>
      </div>
    </div>
  );
}
