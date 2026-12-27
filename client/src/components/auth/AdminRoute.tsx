import { Link, Outlet } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ShieldAlert } from "lucide-react";
import { spendifyApi } from "../../lib/api";

export function AdminRoute() {
  const {
    data: profile,
    isPending,
    isError,
  } = useQuery({
    queryKey: ["user-profile"],
    queryFn: spendifyApi.getMe,
    retry: false,
  });

  if (isPending) {
    return (
      <div className="lunar-card flex items-center gap-3 rounded-2xl px-5 py-4 text-sm text-[var(--text-secondary)]">
        <span className="h-2.5 w-2.5 rounded-full bg-[var(--accent-primary)]" />
        <span>Verifying administrator permissions…</span>
      </div>
    );
  }

  if (isError || profile?.role !== "admin") {
    return (
      <section
        aria-label="Access denied"
        className="lunar-card mx-auto max-w-lg rounded-2xl p-8 text-center"
      >
        <div
          className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl"
          style={{
            backgroundColor: "var(--negative-soft)",
            color: "var(--negative)",
          }}
        >
          <ShieldAlert className="h-6 w-6" />
        </div>
        <h1 className="mt-4 text-xl font-semibold text-[var(--text-primary)]">
          Admin Access Restricted
        </h1>
        <p className="mt-2 text-sm text-[var(--text-muted)]">
          This area is protected and available only to authorized Spendify
          administrators. Student accounts cannot access admin tools.
        </p>
        <Link
          to="/dashboard"
          className="spendify-btn-primary mt-5 inline-flex min-h-10 items-center rounded-xl px-4 text-xs font-semibold"
        >
          Return to Dashboard
        </Link>
      </section>
    );
  }

  return <Outlet />;
}
