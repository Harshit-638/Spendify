import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useSession } from "../../lib/auth-client";

export function ProtectedRoute() {
  const { data: session, isPending } = useSession();
  const location = useLocation();

  if (isPending) {
    return (
      <div className="flex min-h-dvh items-center justify-center px-4">
        <div className="lunar-card flex items-center gap-3 rounded-2xl px-5 py-4 text-sm text-[var(--text-secondary)]">
          <span className="h-2.5 w-2.5 rounded-full bg-[var(--accent-primary)]" />
          <span>Verifying your Spendify session…</span>
        </div>
      </div>
    );
  }

  if (!session?.user) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  return <Outlet />;
}

export function PublicOnlyRoute() {
  const { data: session, isPending } = useSession();

  if (isPending) {
    return (
      <div className="flex min-h-dvh items-center justify-center px-4">
        <div className="lunar-card flex items-center gap-3 rounded-2xl px-5 py-4 text-sm text-[var(--text-secondary)]">
          <span className="h-2.5 w-2.5 rounded-full bg-[var(--accent-primary)]" />
          <span>Loading Spendify…</span>
        </div>
      </div>
    );
  }

  if (session?.user) {
    return <Navigate to="/dashboard" replace />;
  }

  return <Outlet />;
}
