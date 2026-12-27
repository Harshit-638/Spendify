import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Activity,
  Database,
  ShieldCheck,
  Users,
} from "lucide-react";
import { spendifyApi } from "../lib/api";
import { useSession } from "../lib/auth-client";
import { formatDisplayDate } from "../lib/format";

export function AdminPage() {
  const { data: session } = useSession();
  const queryClient = useQueryClient();
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const { data, isPending, isError, error } = useQuery({
    queryKey: ["admin-overview"],
    queryFn: spendifyApi.getAdminOverview,
    retry: false,
  });

  const roleMutation = useMutation({
    mutationFn: ({
      userId,
      role,
    }: {
      userId: string;
      role: "student" | "admin";
    }) => spendifyApi.updateAdminUserRole(userId, { role }),
    onSuccess: async (updated) => {
      setErrorMessage(null);
      setStatusMessage(`Updated account role to ${updated.role}.`);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["admin-overview"] }),
        queryClient.invalidateQueries({ queryKey: ["user-profile"] }),
      ]);
    },
    onError: (err) => {
      setStatusMessage(null);
      setErrorMessage(
        err instanceof Error ? err.message : "Could not update account role.",
      );
    },
  });

  if (isPending) {
    return (
      <div className="space-y-4">
        <div className="lunar-card h-24 animate-pulse rounded-2xl p-6" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className="lunar-card h-28 animate-pulse rounded-2xl p-5"
            />
          ))}
        </div>
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="lunar-card rounded-2xl p-6 text-sm text-[var(--negative)]">
        {error instanceof Error
          ? error.message
          : "Unable to load administrator overview."}
      </div>
    );
  }

  const formatUptime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const hrs = Math.floor(mins / 60);
    if (hrs > 0) return `${hrs}h ${mins % 60}m`;
    if (mins > 0) return `${mins}m ${seconds % 60}s`;
    return `${seconds}s`;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
            Admin Portal
          </h1>
          <p className="mt-0.5 text-sm text-[var(--text-muted)]">
            System health, aggregate usage counts, and role management. Student
            transactions and private financial details remain hidden.
          </p>
        </div>

        <span
          className="inline-flex w-fit items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold"
          style={{
            borderColor: "var(--border-strong)",
            backgroundColor: "var(--accent-primary-soft)",
            color: "var(--accent-primary)",
          }}
        >
          <ShieldCheck className="h-3.5 w-3.5" />
          <span>Authorized Admin</span>
        </span>
      </div>

      {statusMessage ? (
        <div
          role="status"
          aria-live="polite"
          className="rounded-xl border px-4 py-2.5 text-xs font-medium"
          style={{
            borderColor: "var(--positive)",
            backgroundColor: "var(--positive-soft)",
            color: "var(--positive)",
          }}
        >
          {statusMessage}
        </div>
      ) : null}

      {errorMessage ? (
        <div
          role="status"
          aria-live="polite"
          className="rounded-xl border px-4 py-2.5 text-xs font-medium"
          style={{
            borderColor: "var(--negative)",
            backgroundColor: "var(--negative-soft)",
            color: "var(--negative)",
          }}
        >
          {errorMessage}
        </div>
      ) : null}

      {/* Top System & Usage Summary */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="lunar-card rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-[var(--text-muted)]">
            <span>Registered Users</span>
            <Users className="h-4 w-4 text-[var(--accent-primary)]" />
          </div>
          <p className="mt-2 font-mono-num text-2xl font-bold text-[var(--text-primary)]">
            {data.stats.totalUsers}
          </p>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            {data.stats.studentCount} students • {data.stats.adminCount} admins
          </p>
        </div>

        <div className="lunar-card rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-[var(--text-muted)]">
            <span>Platform Usage</span>
            <Activity className="h-4 w-4 text-[var(--accent-secondary)]" />
          </div>
          <p className="mt-2 font-mono-num text-2xl font-bold text-[var(--text-primary)]">
            {data.stats.totalTransactions}
          </p>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            Logged transactions (totals hidden for privacy)
          </p>
        </div>

        <div className="lunar-card rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-[var(--text-muted)]">
            <span>Planning Records</span>
            <ShieldCheck className="h-4 w-4 text-[var(--positive)]" />
          </div>
          <p className="mt-2 font-mono-num text-2xl font-bold text-[var(--text-primary)]">
            {data.stats.totalBudgets +
              data.stats.totalGoals +
              data.stats.totalBorrowLendRecords}
          </p>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            {data.stats.totalBudgets} budgets • {data.stats.totalGoals} goals •{" "}
            {data.stats.totalBorrowLendRecords} borrow/lend
          </p>
        </div>

        <div className="lunar-card rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-[var(--text-muted)]">
            <span>Neon Database</span>
            <Database
              className="h-4 w-4"
              style={{
                color:
                  data.system.databaseStatus === "connected"
                    ? "var(--positive)"
                    : "var(--negative)",
              }}
            />
          </div>
          <p
            className="mt-2 text-2xl font-bold capitalize"
            style={{
              color:
                data.system.databaseStatus === "connected"
                  ? "var(--positive)"
                  : "var(--negative)",
            }}
          >
            {data.system.databaseStatus}
          </p>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            {data.system.environment} • Uptime{" "}
            {formatUptime(data.system.uptimeSeconds)}
          </p>
        </div>
      </div>

      {/* Privacy-Respecting User Directory */}
      <section className="lunar-card overflow-hidden rounded-2xl">
        <div
          className="border-b px-5 py-4"
          style={{ borderColor: "var(--border-subtle)" }}
        >
          <h2 className="text-base font-semibold text-[var(--text-primary)]">
            Registered Accounts
          </h2>
          <p className="text-xs text-[var(--text-muted)]">
            Account metadata only. Financial amounts and credentials are never
            exposed here.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[600px] text-left text-sm">
            <thead>
              <tr
                className="border-b text-xs text-[var(--text-muted)]"
                style={{ borderColor: "var(--border-subtle)" }}
              >
                <th className="px-5 py-3 font-medium">Name</th>
                <th className="px-5 py-3 font-medium">Email</th>
                <th className="px-5 py-3 font-medium">Joined</th>
                <th className="px-5 py-3 font-medium">Role</th>
                <th className="px-5 py-3 text-right font-medium">Action</th>
              </tr>
            </thead>
            <tbody
              className="divide-y"
              style={{ borderColor: "var(--border-subtle)" }}
            >
              {data.users.map((account) => {
                const isSelf = account.id === session?.user?.id;
                const nextRole =
                  account.role === "admin" ? "student" : "admin";
                return (
                  <tr
                    key={account.id}
                    style={{ borderColor: "var(--border-subtle)" }}
                  >
                    <td className="px-5 py-3.5 font-medium text-[var(--text-primary)]">
                      {account.name}
                      {isSelf ? (
                        <span className="ml-2 text-[11px] text-[var(--text-muted)]">
                          (You)
                        </span>
                      ) : null}
                    </td>
                    <td className="px-5 py-3.5 text-xs text-[var(--text-secondary)]">
                      {account.email}
                    </td>
                    <td className="px-5 py-3.5 text-xs text-[var(--text-muted)]">
                      {formatDisplayDate(account.createdAt.slice(0, 10))}
                    </td>
                    <td className="px-5 py-3.5">
                      <span
                        className="inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize"
                        style={
                          account.role === "admin"
                            ? {
                                backgroundColor: "var(--accent-primary-soft)",
                                color: "var(--accent-primary)",
                              }
                            : {
                                backgroundColor: "var(--surface-elevated)",
                                color: "var(--text-secondary)",
                              }
                        }
                      >
                        {account.role}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <button
                        type="button"
                        disabled={isSelf || roleMutation.isPending}
                        onClick={() =>
                          roleMutation.mutate({
                            userId: account.id,
                            role: nextRole,
                          })
                        }
                        className="spendify-btn-secondary inline-flex min-h-8 items-center rounded-lg px-2.5 text-xs font-medium disabled:opacity-40"
                      >
                        {account.role === "admin"
                          ? "Set student"
                          : "Promote admin"}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
