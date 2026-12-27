import { useEffect, useId, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, RotateCcw, Save, UserCheck } from "lucide-react";
import {
  CURRENCY_LIST,
  CURRENCY_META,
  formatMinorToInputString,
  parseMajorToMinor,
  type CurrencyCode,
} from "@spendify/shared";
import { spendifyApi } from "../lib/api";

export function SettingsPage() {
  const queryClient = useQueryClient();

  const currencyId = useId();
  const universityId = useId();
  const monthlyLimitId = useId();
  const dailyLimitId = useId();

  const { data: profile, isPending } = useQuery({
    queryKey: ["user-profile"],
    queryFn: spendifyApi.getMe,
  });

  const [currencyCode, setCurrencyCode] = useState<CurrencyCode>("INR");
  const [universityName, setUniversityName] = useState("");
  const [monthlyLimitMajor, setMonthlyLimitMajor] = useState("0");
  const [dailyLimitMajor, setDailyLimitMajor] = useState("0");
  const [notifyBudgetAlerts, setNotifyBudgetAlerts] = useState(true);
  const [notifyDebtReminders, setNotifyDebtReminders] = useState(true);
  const [notifyGoalMilestones, setNotifyGoalMilestones] = useState(true);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!profile) return;
    setCurrencyCode(profile.currencyCode);
    setUniversityName(profile.universityName ?? "");
    setMonthlyLimitMajor(
      formatMinorToInputString(
        profile.monthlyBudgetLimitMinor,
        profile.currencyCode,
      ),
    );
    setDailyLimitMajor(
      formatMinorToInputString(profile.dailyLimitMinor, profile.currencyCode),
    );
    setNotifyBudgetAlerts(profile.notifyBudgetAlerts);
    setNotifyDebtReminders(profile.notifyDebtReminders);
    setNotifyGoalMilestones(profile.notifyGoalMilestones);
  }, [profile]);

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
    setCurrencyCode(profile.currencyCode);
    setUniversityName(profile.universityName ?? "");
    setMonthlyLimitMajor(
      formatMinorToInputString(
        profile.monthlyBudgetLimitMinor,
        profile.currencyCode,
      ),
    );
    setDailyLimitMajor(
      formatMinorToInputString(profile.dailyLimitMinor, profile.currencyCode),
    );
    setNotifyBudgetAlerts(profile.notifyBudgetAlerts);
    setNotifyDebtReminders(profile.notifyDebtReminders);
    setNotifyGoalMilestones(profile.notifyGoalMilestones);
    setSavedNotice(null);
    setFormError(null);
  };

  if (isPending) {
    return (
      <div className="lunar-card h-72 animate-pulse rounded-2xl p-6" />
    );
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-white">
          Student Account &amp; Currency
        </h1>
        <p className="mt-1 text-sm text-slate-400">
          Choose your preferred display currency, campus details, and spending
          guardrails. Existing records keep their original currency.
        </p>
      </div>

      {profile ? (
        <section
          aria-label="Account summary"
          className="lunar-card flex flex-wrap items-center justify-between gap-3 rounded-2xl p-5"
        >
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-white">
              {profile.name}
            </p>
            <p className="truncate text-xs text-slate-400">{profile.email}</p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-700/80 bg-slate-900/80 px-3 py-1 text-xs text-slate-200">
            <UserCheck className="h-3.5 w-3.5 text-emerald-400" />
            <span>
              {profile.emailVerified ? "Verified account" : "Active session"}
            </span>
          </span>
        </section>
      ) : null}

      <form
        onSubmit={handleSubmit}
        className="lunar-card space-y-5 rounded-3xl p-6 sm:p-8"
      >
        {savedNotice ? (
          <div
            role="status"
            aria-live="polite"
            className="flex items-center gap-2 rounded-xl border border-emerald-500/35 bg-emerald-950/35 px-4 py-3 text-sm text-emerald-200"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
            <span>{savedNotice}</span>
          </div>
        ) : null}

        {formError ? (
          <div
            role="status"
            aria-live="polite"
            className="rounded-xl border border-rose-500/35 bg-rose-950/40 px-4 py-3 text-sm text-rose-200"
          >
            {formError}
          </div>
        ) : null}

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor={currencyId}
              className="mb-1.5 block text-sm font-medium text-slate-200"
            >
              Preferred Currency
            </label>
            <select
              id={currencyId}
              value={currencyCode}
              onChange={(e) =>
                handleCurrencyChange(e.target.value as CurrencyCode)
              }
              className="min-h-12 w-full rounded-xl border border-slate-700/70 bg-slate-950/75 px-3.5 text-base text-white focus:border-violet-400 focus:outline-none"
            >
              {CURRENCY_LIST.map((item) => (
                <option key={item.code} value={item.code}>
                  {item.name} ({item.code} • {item.symbol})
                </option>
              ))}
            </select>
            <p className="mt-1.5 text-xs text-slate-400">
              Selected: {selectedMeta.name} ({selectedMeta.code},{" "}
              {selectedMeta.symbol}) • {selectedMeta.decimals} decimal places
            </p>
          </div>

          <div>
            <label
              htmlFor={universityId}
              className="mb-1.5 block text-sm font-medium text-slate-200"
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
              className="min-h-12 w-full rounded-xl border border-slate-700/70 bg-slate-950/75 px-3.5 text-base text-white placeholder:text-slate-500 focus:border-violet-400 focus:outline-none"
            />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor={monthlyLimitId}
              className="mb-1.5 block text-sm font-medium text-slate-200"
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
              className="min-h-12 w-full rounded-xl border border-slate-700/70 bg-slate-950/75 px-3.5 text-base text-white focus:border-violet-400 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor={dailyLimitId}
              className="mb-1.5 block text-sm font-medium text-slate-200"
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
              className="min-h-12 w-full rounded-xl border border-slate-700/70 bg-slate-950/75 px-3.5 text-base text-white focus:border-violet-400 focus:outline-none"
            />
          </div>
        </div>

        <fieldset className="space-y-3 rounded-2xl border border-slate-800 bg-slate-950/40 p-4">
          <legend className="px-1 text-xs font-semibold uppercase tracking-wider text-slate-400">
            Notification Preferences
          </legend>

          <label className="flex cursor-pointer items-center justify-between gap-3 text-sm text-slate-200">
            <span>Budget threshold alerts (80% &amp; 100%)</span>
            <input
              type="checkbox"
              checked={notifyBudgetAlerts}
              onChange={(e) => setNotifyBudgetAlerts(e.target.checked)}
              className="h-4 w-4 accent-violet-500"
            />
          </label>

          <label className="flex cursor-pointer items-center justify-between gap-3 text-sm text-slate-200">
            <span>Borrow &amp; Lend due-date reminders</span>
            <input
              type="checkbox"
              checked={notifyDebtReminders}
              onChange={(e) => setNotifyDebtReminders(e.target.checked)}
              className="h-4 w-4 accent-violet-500"
            />
          </label>

          <label className="flex cursor-pointer items-center justify-between gap-3 text-sm text-slate-200">
            <span>Savings goal milestone alerts</span>
            <input
              type="checkbox"
              checked={notifyGoalMilestones}
              onChange={(e) => setNotifyGoalMilestones(e.target.checked)}
              className="h-4 w-4 accent-violet-500"
            />
          </label>
        </fieldset>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="submit"
            disabled={mutation.isPending}
            className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-violet-600 px-5 text-sm font-semibold text-white transition-colors hover:bg-violet-500 disabled:opacity-60"
          >
            <Save className="h-4 w-4" />
            <span>{mutation.isPending ? "Saving…" : "Save preferences"}</span>
          </button>

          <button
            type="button"
            onClick={resetToSaved}
            disabled={mutation.isPending}
            className="inline-flex min-h-12 items-center gap-2 rounded-xl border border-slate-700/80 bg-slate-900/70 px-4 text-sm font-medium text-slate-200 hover:border-slate-600 hover:text-white disabled:opacity-60"
          >
            <RotateCcw className="h-4 w-4" />
            <span>Reset changes</span>
          </button>
        </div>
      </form>
    </div>
  );
}
