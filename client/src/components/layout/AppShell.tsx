import { useEffect, useRef, useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeftRight,
  Bell,
  LayoutDashboard,
  LogOut,
  Settings,
  Wallet,
} from "lucide-react";
import { BrandMark } from "../BrandMark";
import { NotificationsPopover } from "./NotificationsPopover";
import { spendifyApi } from "../../lib/api";
import { signOut, useSession } from "../../lib/auth-client";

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

  const { data: notificationsData, isPending: isNotificationsLoading } =
    useQuery({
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
    <div className="min-h-dvh pb-28 md:pb-12">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-xl focus:bg-violet-600 focus:px-4 focus:py-2 focus:text-xs focus:font-semibold focus:text-white"
      >
        Skip to main content
      </a>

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
                <span className="absolute -right-1 -top-1 flex min-w-5 items-center justify-center rounded-full bg-violet-500 px-1 py-0.5 font-mono-num text-[10px] font-semibold leading-none text-white ring-2 ring-[#070b18]">
                  {unreadCount > 9 ? "9+" : unreadCount}
                </span>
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

            {notifOpen ? (
              <NotificationsPopover
                items={notificationsData?.items ?? []}
                unreadCount={unreadCount}
                isLoading={isNotificationsLoading}
                isMarkingAll={markAllMutation.isPending}
                onMarkRead={(id) => markReadMutation.mutate(id)}
                onMarkAllRead={() => markAllMutation.mutate()}
              />
            ) : null}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto max-w-7xl px-4 py-6 focus:outline-none sm:px-6 lg:px-8"
      >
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
