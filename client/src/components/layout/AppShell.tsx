import { useEffect, useRef, useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeftRight,
  Bell,
  Check,
  LayoutDashboard,
  LogOut,
  Settings,
  Wallet,
} from "lucide-react";
import { BrandMark } from "../BrandMark";
import { spendifyApi } from "../../lib/api";
import { signOut, useSession } from "../../lib/auth-client";
import { formatRelativeTime } from "../../lib/format";

const NAV_ITEMS = [
  { to: "/dashboard", label: "Overview", icon: LayoutDashboard },
  { to: "/transactions", label: "Transactions", icon: ArrowLeftRight },
  { to: "/budgets", label: "Budgets", icon: Wallet },
  { to: "/settings", label: "Settings", icon: Settings },
] as const;

export function AppShell() {
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const { data: session } = useSession();
  const [notifOpen, setNotifOpen] = useState(false);
  const notifRegionRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setNotifOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!notifOpen) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setNotifOpen(false);
    }
    function handlePointerDown(e: MouseEvent) {
      if (
        notifRegionRef.current &&
        !notifRegionRef.current.contains(e.target as Node)
      ) {
        setNotifOpen(false);
      }
    }
    document.addEventListener("keydown", handleKeyDown);
    document.addEventListener("mousedown", handlePointerDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("mousedown", handlePointerDown);
    };
  }, [notifOpen]);

  const { data: overview } = useQuery({
    queryKey: ["dashboard-overview"],
    queryFn: spendifyApi.getDashboardOverview,
    enabled: Boolean(session?.user),
    staleTime: 30_000,
  });

  const { data: notificationsData } = useQuery({
    queryKey: ["notifications"],
    queryFn: () => spendifyApi.getNotifications(10),
    enabled: notifOpen && Boolean(session?.user),
  });

  const markReadMutation = useMutation({
    mutationFn: spendifyApi.markNotificationRead,
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["notifications"] }),
        queryClient.invalidateQueries({ queryKey: ["dashboard-overview"] }),
      ]);
    },
  });

  const markAllMutation = useMutation({
    mutationFn: spendifyApi.markAllNotificationsRead,
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["notifications"] }),
        queryClient.invalidateQueries({ queryKey: ["dashboard-overview"] }),
      ]);
    },
  });

  async function handleLogout() {
    setNotifOpen(false);
    await queryClient.cancelQueries();
    await signOut();
    navigate("/login", { replace: true });
    queryClient.clear();
  }

  const unreadCount = overview?.unreadNotificationsCount ?? 0;
  const userName = session?.user?.name || overview?.profile.name || "Student";
  const userInitials = userName
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");

  return (
    <div className="min-h-dvh pb-24 md:pb-10">
      {/* Desktop & Mobile Top Navigation Header */}
      <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-[#070b18]/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-6">
            <NavLink
              to="/dashboard"
              className="flex items-center gap-2.5 rounded-xl focus-visible:outline-2"
            >
              <BrandMark className="h-9 w-9 shrink-0" />
              <div className="leading-tight">
                <span className="block text-base font-semibold tracking-tight text-white">
                  Spendify
                </span>
                <span className="hidden text-[11px] text-slate-400 sm:block">
                  Track Smart. Spend Better.
                </span>
              </div>
            </NavLink>

            {/* Desktop Primary Navigation */}
            <nav aria-label="Primary" className="hidden md:block">
              <ul className="flex items-center gap-1">
                {NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  return (
                    <li key={item.to}>
                      <NavLink
                        to={item.to}
                        className={({ isActive }) =>
                          `flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium transition-colors ${
                            isActive
                              ? "bg-violet-500/15 text-violet-200 ring-1 ring-violet-400/30"
                              : "text-slate-300 hover:bg-slate-800/60 hover:text-white"
                          }`
                        }
                      >
                        <Icon className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                        <span>{item.label}</span>
                      </NavLink>
                    </li>
                  );
                })}
              </ul>
            </nav>
          </div>

          {/* Right Header Controls */}
          <div
            ref={notifRegionRef}
            className="relative flex items-center gap-2 sm:gap-3"
          >
            <button
              type="button"
              onClick={() => setNotifOpen((prev) => !prev)}
              aria-expanded={notifOpen}
              aria-label={`Notifications (${unreadCount} unread)`}
              className="relative flex h-11 w-11 items-center justify-center rounded-xl border border-slate-800 bg-slate-900/70 text-slate-200 transition-colors hover:border-slate-700 hover:text-white"
            >
              <Bell className="h-4 w-4" strokeWidth={1.75} />
              {unreadCount > 0 ? (
                <span className="absolute right-2 top-2 flex h-2.5 w-2.5 rounded-full bg-violet-400 ring-2 ring-[#070b18]" />
              ) : null}
            </button>

            <NavLink
              to="/settings"
              aria-label="Account settings"
              className={({ isActive }) =>
                `flex h-11 w-11 items-center justify-center rounded-xl border transition-colors ${
                  isActive
                    ? "border-violet-400/40 bg-violet-500/15 text-violet-200"
                    : "border-slate-800 bg-slate-900/70 text-slate-200 hover:border-slate-700 hover:text-white"
                }`
              }
            >
              <Settings className="h-4 w-4" strokeWidth={1.75} />
            </NavLink>

            <div className="hidden items-center gap-2.5 rounded-xl border border-slate-800 bg-slate-900/60 py-1.5 pl-2 pr-3 sm:flex">
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-violet-600/25 text-xs font-semibold text-violet-200">
                {userInitials || "S"}
              </div>
              <span className="max-w-32 truncate text-xs font-medium text-slate-200">
                {userName}
              </span>
            </div>

            <button
              type="button"
              onClick={handleLogout}
              aria-label="Sign out"
              className="flex h-11 items-center gap-1.5 rounded-xl border border-slate-800 bg-slate-900/70 px-3 text-xs font-medium text-slate-300 transition-colors hover:border-rose-500/40 hover:text-rose-200"
            >
              <LogOut className="h-4 w-4" strokeWidth={1.75} />
              <span className="hidden sm:inline">Sign out</span>
            </button>

            {/* Notifications Popover */}
            {notifOpen ? (
              <div
                role="region"
                aria-label="Notifications"
                className="lunar-card absolute right-0 top-14 z-40 w-[min(92vw,22rem)] rounded-2xl p-4 shadow-2xl shadow-black/60"
              >
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-white">
                    Notifications
                  </h2>
                  {unreadCount > 0 ? (
                    <button
                      type="button"
                      onClick={() => markAllMutation.mutate()}
                      disabled={markAllMutation.isPending}
                      className="text-xs font-medium text-violet-300 hover:text-violet-200"
                    >
                      Mark all read
                    </button>
                  ) : null}
                </div>

                {!notificationsData?.items.length ? (
                  <p className="py-4 text-center text-xs text-slate-400">
                    No notifications right now.
                  </p>
                ) : (
                  <ul className="max-h-72 space-y-2 overflow-y-auto pr-1">
                    {notificationsData.items.map((item) => (
                      <li
                        key={item.id}
                        className={`rounded-xl border p-3 text-xs ${
                          item.isRead
                            ? "border-slate-800/70 bg-slate-950/40 text-slate-400"
                            : "border-violet-500/30 bg-violet-950/25 text-slate-200"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <p className="font-medium text-white">{item.title}</p>
                          {!item.isRead ? (
                            <button
                              type="button"
                              onClick={() => markReadMutation.mutate(item.id)}
                              aria-label="Mark notification as read"
                              className="rounded-md p-1 text-violet-300 hover:bg-violet-500/20"
                            >
                              <Check className="h-3.5 w-3.5" />
                            </button>
                          ) : null}
                        </div>
                        <p className="mt-1 leading-relaxed">{item.message}</p>
                        <p className="mt-1.5 text-[10px] text-slate-500">
                          {formatRelativeTime(item.createdAt)}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ) : null}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        <Outlet />
      </main>

      {/* Mobile Fixed Bottom Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-800/90 bg-[#070b18]/95 backdrop-blur-md md:hidden"
        style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}
      >
        <ul className="grid grid-cols-4">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <li key={item.to}>
                <NavLink
                  to={item.to}
                  className={({ isActive }) =>
                    `flex min-h-14 flex-col items-center justify-center gap-1 px-1 py-2 text-[11px] font-medium transition-colors ${
                      isActive ? "text-violet-300" : "text-slate-400"
                    }`
                  }
                >
                  <Icon className="h-4 w-4" strokeWidth={1.75} />
                  <span className="truncate">{item.label}</span>
                </NavLink>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}
