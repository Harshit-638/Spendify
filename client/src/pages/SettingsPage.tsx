import { useCallback, useEffect, useId, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CheckCircle2,
  Monitor,
  Moon,
  RotateCcw,
  Save,
  ShieldCheck,
  Sun,
  UserCheck,
} from "lucide-react";
import {
  CURRENCY_LIST,
  CURRENCY_META,
  formatMinorToInputString,
  parseMajorToMinor,
  type CurrencyCode,
} from "@spendify/shared";
import { spendifyApi } from "../lib/api";
import {
  useOptionalTheme,
  type ThemePreference,
} from "../lib/theme-context";

const THEME_OPTIONS: {
  id: ThemePreference;
  title: string;
  subtitle: string;
  icon: typeof Moon;
  previewImage?: string;
  previewBg: string;
  previewCard: string;
  previewAccent: string;
}[] = [
  {
    id: "dark",
    title: "Moonlight Galaxy",
    subtitle: "Mountains, moon, northern lights & falling stars",
    icon: Moon,
    previewImage: "/landscapes/aurora-emerald.webp",
    previewBg: "linear-gradient(135deg, #060914 0%, #0f172a 100%)",
    previewCard: "rgba(15, 23, 42, 0.86)",
    previewAccent: "#8B5CF6",
  },
  {
    id: "light",
    title: "Sunrise & Sunset Nature",
    subtitle: "Golden sunlight, alpine peaks & classic landscapes",
    icon: Sun,
    previewImage: "/landscapes/beach-sunset.webp",
    previewBg: "linear-gradient(135deg, #FFF4DF 0%, #F47B65 100%)",
    previewCard: "rgba(255, 253, 248, 0.92)",
    previewAccent: "#FFB347",
  },
  {
    id: "system",
    title: "System",
    subtitle: "Match your device setting automatically",
    icon: Monitor,
    previewBg: "linear-gradient(135deg, #0F172A 50%, #FAF6F0 50%)",
    previewCard: "rgba(139, 92, 246, 0.16)",
    previewAccent: "#6D4AFF",
  },
];

export function SettingsPage() {
  const queryClient = useQueryClient();
  const { theme, resolvedTheme, setTheme } = useOptionalTheme();

  const fullNameId = useId();
  const currencyId = useId();
  const universityId = useId();
  const monthlyLimitId = useId();
  const dailyLimitId = useId();

  const { data: profile, isPending } = useQuery({
    queryKey: ["user-profile"],
    queryFn: spendifyApi.getMe,
  });

  const [fullName, setFullName] = useState("");
  const [currencyCode, setCurrencyCode] = useState<CurrencyCode>("INR");
  const [universityName, setUniversityName] = useState("");
  const [monthlyLimitMajor, setMonthlyLimitMajor] = useState("0");
  const [dailyLimitMajor, setDailyLimitMajor] = useState("0");
  const [notifyBudgetAlerts, setNotifyBudgetAlerts] = useState(true);
  const [notifyDebtReminders, setNotifyDebtReminders] = useState(true);
  const [notifyGoalMilestones, setNotifyGoalMilestones] = useState(true);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const applyProfileToForm = useCallback((saved: NonNullable<typeof profile>) => {
    setFullName(saved.name);
    setCurrencyCode(saved.currencyCode);
    setUniversityName(saved.universityName ?? "");
    setMonthlyLimitMajor(
      formatMinorToInputString(saved.monthlyBudgetLimitMinor, saved.currencyCode),
    );
    setDailyLimitMajor(
      formatMinorToInputString(saved.dailyLimitMinor, saved.currencyCode),
    );
    setNotifyBudgetAlerts(saved.notifyBudgetAlerts);
    setNotifyDebtReminders(saved.notifyDebtReminders);
    setNotifyGoalMilestones(saved.notifyGoalMilestones);
  }, []);

  useEffect(() => {
    if (!profile) return;
    applyProfileToForm(profile);
  }, [profile, applyProfileToForm]);

  const mutation = useMutation({
    mutationFn: spendifyApi.updateMe,
    onSuccess: async () => {
      setFormError(null);
      setSavedNotice("Currency and preferences saved to Neon PostgreSQL.");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["user-profile"] }),
        queryClient.invalidateQueries({ queryKey: ["dashboard-overview"] }),
      ]);
    },
    onError: (err) => {
      setSavedNotice(null);
      setFormError(
        err instanceof Error ? err.message : "Failed to save preferences.",
      );
    },
  });

  const selectedMeta = CURRENCY_META[currencyCode] ?? CURRENCY_META.INR;

  function handleCurrencyChange(nextCode: CurrencyCode) {
    setCurrencyCode(nextCode);
    setSavedNotice(null);
    setFormError(null);

    // Strip decimal places cleanly if switching to a 0-decimal currency like JPY
    if (CURRENCY_META[nextCode].decimals === 0) {
      setMonthlyLimitMajor((prev) => prev.split(".")[0] || "0");
      setDailyLimitMajor((prev) => prev.split(".")[0] || "0");
    }
  }

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSavedNotice(null);
    setFormError(null);

    const trimmedName = fullName.trim();
    if (trimmedName.length < 2) {
      setFormError("Full name must be at least 2 characters.");
      return;
    }

    const monthlyMinor = parseMajorToMinor(monthlyLimitMajor, currencyCode);
    if (monthlyMinor === null || monthlyMinor < 0) {
      setFormError(
        selectedMeta.decimals === 0
          ? `Monthly budget cap must be a whole number for ${currencyCode}.`
          : `Enter a valid monthly budget cap (up to ${selectedMeta.decimals} decimal places).`,
      );
      return;
    }

    const dailyMinor = parseMajorToMinor(dailyLimitMajor, currencyCode);
    if (dailyMinor === null || dailyMinor < 0) {
      setFormError(
        selectedMeta.decimals === 0
          ? `Daily spending limit must be a whole number for ${currencyCode}.`
          : `Enter a valid daily spending limit (up to ${selectedMeta.decimals} decimal places).`,
      );
      return;
    }

    mutation.mutate({
      name: trimmedName,
      currencyCode,
      universityName: universityName.trim() || null,
      monthlyBudgetLimitMinor: monthlyMinor,
      dailyLimitMinor: dailyMinor,
      notifyBudgetAlerts,
      notifyDebtReminders,
      notifyGoalMilestones,
    });
  }

  const resetToSaved = () => {
    if (!profile) return;
    applyProfileToForm(profile);
    setSavedNotice(null);
    setFormError(null);
  };

  if (isPending) {
    return <div className="lunar-card h-72 animate-pulse rounded-2xl p-6" />;
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
          Account, Appearance &amp; Currency
        </h1>
        <p className="mt-1 text-sm text-[var(--text-muted)]">
          Switch between Moonlight Galaxy and Sunrise &amp; Sunset Nature, set
          your preferred currency, and configure spending guardrails.
        </p>
      </div>

      {/* Section 1: Profile Summary */}
      {profile ? (
        <section
          aria-label="Account summary"
          className="lunar-card flex flex-wrap items-center justify-between gap-3 rounded-2xl p-5"
        >
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-[var(--text-primary)]">
              {profile.name}
            </p>
            <p className="truncate text-xs text-[var(--text-muted)]">
              {profile.email}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span
              className="inline-flex items-center rounded-full border px-3 py-1 text-xs font-semibold capitalize"
              style={{
                borderColor: "var(--border-strong)",
                backgroundColor: "var(--accent-primary-soft)",
                color: "var(--accent-primary)",
              }}
            >
              {profile.role === "admin" ? "Admin" : "Student"}
            </span>
            <span
              className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium"
              style={{
                borderColor: "var(--border-subtle)",
                backgroundColor: "var(--surface-elevated)",
                color: "var(--text-primary)",
              }}
            >
              <UserCheck
                className="h-3.5 w-3.5"
                style={{ color: "var(--positive)" }}
              />
              <span>
                {profile.emailVerified ? "Verified account" : "Active session"}
              </span>
            </span>
          </div>
        </section>
      ) : null}

      {/* Section 2: Appearance / Theme Selector */}
      <section aria-label="Appearance" className="lunar-card rounded-2xl p-5 sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-[var(--text-primary)]">
              Appearance
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              Active theme:{" "}
              <span className="font-medium text-[var(--text-primary)]">
                {resolvedTheme === "dark"
                  ? "Moonlight Galaxy"
                  : "Sunrise & Sunset Nature"}
              </span>
              {theme === "system" ? " (via System)" : ""}
            </p>
          </div>
        </div>

        <div
          role="radiogroup"
          aria-label="Theme preference"
          className="grid gap-3 sm:grid-cols-3"
        >
          {THEME_OPTIONS.map((option) => {
            const Icon = option.icon;
            const selected = theme === option.id;
            return (
              <button
                key={option.id}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => setTheme(option.id)}
                className="flex flex-col rounded-2xl border p-3.5 text-left transition-all"
                style={{
                  backgroundColor: selected
                    ? "var(--accent-primary-soft)"
                    : "var(--surface-elevated)",
                  borderColor: selected
                    ? "var(--border-strong)"
                    : "var(--border-subtle)",
                  boxShadow: selected
                    ? "inset 0 0 0 1px var(--border-strong)"
                    : undefined,
                }}
              >
                {/* Mini Landscape / Theme Preview Swatch */}
                <div
                  aria-hidden="true"
                  className="relative mb-3 flex h-16 w-full items-center justify-between overflow-hidden rounded-xl border px-3"
                  style={{
                    background: option.previewBg,
                    borderColor: "var(--border-subtle)",
                  }}
                >
                  {option.previewImage ? (
                    <img
                      src={option.previewImage}
                      alt=""
                      width={320}
                      height={140}
                      loading="lazy"
                      decoding="async"
                      className="absolute inset-0 h-full w-full object-cover"
                    />
                  ) : null}
                  <div
                    className="relative z-10 flex h-7 w-16 flex-col justify-center gap-1 rounded-md px-2 shadow-sm"
                    style={{ backgroundColor: option.previewCard }}
                  >
                    <span
                      className="h-1.5 w-9 rounded-full"
                      style={{ backgroundColor: option.previewAccent }}
                    />
                    <span
                      className="h-1 w-6 rounded-full opacity-60"
                      style={{ backgroundColor: option.previewAccent }}
                    />
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <Icon
                    className="h-4 w-4 shrink-0"
                    style={{
                      color: selected
                        ? "var(--accent-primary)"
                        : "var(--text-muted)",
                    }}
                  />
                  <span className="text-sm font-semibold text-[var(--text-primary)]">
                    {option.title}
                  </span>
                </div>
                <span className="mt-0.5 text-xs text-[var(--text-muted)]">
                  {option.subtitle}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Section 3 & 4: Currency, Limits, Campus & Notifications */}
      <form
        onSubmit={handleSubmit}
        noValidate
        className="lunar-card space-y-5 rounded-2xl p-6 sm:p-7"
      >
        {savedNotice ? (
          <div
            role="status"
            aria-live="polite"
            className="flex items-center gap-2 rounded-xl border px-4 py-3 text-sm"
            style={{
              borderColor: "var(--positive)",
              backgroundColor: "var(--positive-soft)",
              color: "var(--positive)",
            }}
          >
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{savedNotice}</span>
          </div>
        ) : null}

        {formError ? (
          <div
            role="status"
            aria-live="polite"
            className="rounded-xl border px-4 py-3 text-sm"
            style={{
              borderColor: "var(--negative)",
              backgroundColor: "var(--negative-soft)",
              color: "var(--negative)",
            }}
          >
            {formError}
          </div>
        ) : null}

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor={fullNameId}
              className="mb-1.5 block text-sm font-medium text-[var(--text-secondary)]"
            >
              Full Name
            </label>
            <input
              id={fullNameId}
              type="text"
              required
              minLength={2}
              maxLength={80}
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="spendify-input min-h-12 w-full rounded-xl px-3.5 text-base focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor={universityId}
              className="mb-1.5 block text-sm font-medium text-[var(--text-secondary)]"
            >
              College or University
            </label>
            <input
              id={universityId}
              type="text"
              maxLength={120}
              value={universityName}
              onChange={(e) => setUniversityName(e.target.value)}
              placeholder="Optional"
              className="spendify-input min-h-12 w-full rounded-xl px-3.5 text-base focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor={currencyId}
            className="mb-1.5 block text-sm font-medium text-[var(--text-secondary)]"
          >
            Preferred Currency
          </label>
          <select
            id={currencyId}
            value={currencyCode}
            onChange={(e) =>
              handleCurrencyChange(e.target.value as CurrencyCode)
            }
            className="spendify-input min-h-12 w-full rounded-xl px-3.5 text-base focus:outline-none"
          >
            {CURRENCY_LIST.map((item) => (
              <option key={item.code} value={item.code}>
                {item.name} ({item.code} • {item.symbol})
              </option>
            ))}
          </select>
          <p className="mt-1.5 text-xs text-[var(--text-muted)]">
            Selected: {selectedMeta.name} ({selectedMeta.code},{" "}
            {selectedMeta.symbol}) • {selectedMeta.decimals} decimal places
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor={monthlyLimitId}
              className="mb-1.5 block text-sm font-medium text-[var(--text-secondary)]"
            >
              Monthly Budget Cap ({selectedMeta.code} • {selectedMeta.symbol})
            </label>
            <input
              id={monthlyLimitId}
              type="number"
              min="0"
              step={selectedMeta.decimals === 0 ? "1" : "0.01"}
              inputMode={selectedMeta.decimals === 0 ? "numeric" : "decimal"}
              value={monthlyLimitMajor}
              onChange={(e) => setMonthlyLimitMajor(e.target.value)}
              className="spendify-input min-h-12 w-full rounded-xl px-3.5 font-mono-num text-base focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor={dailyLimitId}
              className="mb-1.5 block text-sm font-medium text-[var(--text-secondary)]"
            >
              Daily Spending Limit ({selectedMeta.code} • {selectedMeta.symbol})
            </label>
            <input
              id={dailyLimitId}
              type="number"
              min="0"
              step={selectedMeta.decimals === 0 ? "1" : "0.01"}
              inputMode={selectedMeta.decimals === 0 ? "numeric" : "decimal"}
              value={dailyLimitMajor}
              onChange={(e) => setDailyLimitMajor(e.target.value)}
              className="spendify-input min-h-12 w-full rounded-xl px-3.5 font-mono-num text-base focus:outline-none"
            />
          </div>
        </div>

        <fieldset
          className="space-y-3 rounded-2xl border p-4"
          style={{
            borderColor: "var(--border-subtle)",
            backgroundColor: "var(--surface-elevated)",
          }}
        >
          <legend className="px-1 text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Notification Preferences
          </legend>

          <label className="flex cursor-pointer items-center justify-between gap-3 text-sm text-[var(--text-primary)]">
            <span>Budget threshold alerts (80% &amp; 100%)</span>
            <input
              type="checkbox"
              checked={notifyBudgetAlerts}
              onChange={(e) => setNotifyBudgetAlerts(e.target.checked)}
              className="h-4 w-4 accent-[var(--accent-primary)]"
            />
          </label>

          <label className="flex cursor-pointer items-center justify-between gap-3 text-sm text-[var(--text-primary)]">
            <span>Borrow &amp; Lend due-date reminders</span>
            <input
              type="checkbox"
              checked={notifyDebtReminders}
              onChange={(e) => setNotifyDebtReminders(e.target.checked)}
              className="h-4 w-4 accent-[var(--accent-primary)]"
            />
          </label>

          <label className="flex cursor-pointer items-center justify-between gap-3 text-sm text-[var(--text-primary)]">
            <span>Savings goal milestone alerts</span>
            <input
              type="checkbox"
              checked={notifyGoalMilestones}
              onChange={(e) => setNotifyGoalMilestones(e.target.checked)}
              className="h-4 w-4 accent-[var(--accent-primary)]"
            />
          </label>
        </fieldset>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="submit"
            disabled={mutation.isPending}
            className="spendify-btn-primary inline-flex min-h-12 items-center gap-2 rounded-xl px-5 text-sm font-semibold disabled:opacity-60"
          >
            <Save className="h-4 w-4" />
            <span>{mutation.isPending ? "Saving…" : "Save preferences"}</span>
          </button>

          <button
            type="button"
            onClick={resetToSaved}
            disabled={mutation.isPending}
            className="spendify-btn-secondary inline-flex min-h-12 items-center gap-2 rounded-xl px-4 text-sm font-medium disabled:opacity-60"
          >
            <RotateCcw className="h-4 w-4" />
            <span>Reset changes</span>
          </button>
        </div>
      </form>

      {/* Section 5: Account Security Info */}
      <section
        aria-label="Account security"
        className="lunar-card flex items-start gap-3 rounded-2xl p-5"
      >
        <div
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
          style={{
            backgroundColor: "var(--positive-soft)",
            color: "var(--positive)",
          }}
        >
          <ShieldCheck className="h-4 w-4" />
        </div>
        <div className="text-xs leading-relaxed text-[var(--text-muted)]">
          <p className="text-sm font-semibold text-[var(--text-primary)]">
            Account Security
          </p>
          <p className="mt-1">
            Your Spendify session uses HttpOnly cookies backed by Better Auth
            and PostgreSQL. All financial records remain scoped exclusively to
            your authenticated student account.
          </p>
        </div>
      </section>
    </div>
  );
}
