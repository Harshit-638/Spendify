import { useEffect, useRef, useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeftRight,
  BarChart3,
  Bell,
  ChevronDown,
  LayoutDashboard,
  LogOut,
  Moon,
  Settings,
  Sun,
  Target,
  Wallet,
} from "lucide-react";
import { BrandMark } from "../BrandMark";
import { NotificationsPopover } from "./NotificationsPopover";
import { spendifyApi } from "../../lib/api";
import { signOut, useSession } from "../../lib/auth-client";
import { useTheme } from "../../lib/theme-context";

const DESKTOP_NAV_ITEMS = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/transactions", label: "Transactions", icon: ArrowLeftRight },
  { to: "/budgets", label: "Budgets", icon: Wallet },
  { to: "/goals", label: "Savings Goals", icon: Target },
  { to: "/analytics", label: "Analytics", icon: BarChart3 },
] as const;

const MOBILE_NAV_ITEMS = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/transactions", label: "Transactions", icon: ArrowLeftRight },
  { to: "/budgets", label: "Budgets", icon: Wallet },
  { to: "/settings", label: "Settings", icon: Settings },
] as const;

export function AppShell() {
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const { data: session } = useSession();
  const { resolvedTheme, toggleTheme } = useTheme();
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const headerMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setNotifOpen(false);
    setProfileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!notifOpen && !profileOpen) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setNotifOpen(false);
        setProfileOpen(false);
      }
    }
    function handlePointerDown(e: MouseEvent) {
      if (
        headerMenuRef.current &&
        !headerMenuRef.current.contains(e.target as Node)
      ) {
        setNotifOpen(false);
        setProfileOpen(false);
      }
    }
    document.addEventListener("keydown", handleKeyDown);
    document.addEventListener("mousedown", handlePointerDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("mousedown", handlePointerDown);
    };
  }, [notifOpen, profileOpen]);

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
    setProfileOpen(false);
    await queryClient.cancelQueries();
    await signOut();
    navigate("/login", { replace: true });
    queryClient.clear();
  }

  const unreadCount = overview?.unreadNotificationsCount ?? 0;
  const userName = session?.user?.name || overview?.profile.name || "Student";
  const userEmail = session?.user?.email || overview?.profile.email || "";
  const preferredCurrency = overview?.profile.currencyCode ?? "INR";
  const userInitials = userName
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");

  const isDark = resolvedTheme === "dark";

  return (
    <div className="min-h-dvh pb-24 md:pb-12">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-xl focus:bg-[var(--accent-primary)] focus:px-4 focus:py-2 focus:text-xs focus:font-semibold focus:text-white"
      >
        Skip to main content
      </a>

      {/* Unified Sticky Top Navigation Bar */}
      <header
        className="sticky top-0 z-30 border-b backdrop-blur-md"
        style={{
          backgroundColor: "var(--surface-topbar)",
          borderColor: "var(--border-subtle)",
        }}
      >
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 px-4 sm:px-6 lg:gap-4 lg:px-8">
          {/* Left: Brand + Primary Desktop Navigation */}
          <div className="flex shrink-0 items-center gap-3 lg:gap-6">
            <NavLink
              to="/dashboard"
              className="flex shrink-0 items-center gap-2.5 rounded-xl"
            >
              <BrandMark className="h-9 w-9 shrink-0" />
              <div className="leading-tight">
                <span className="block text-base font-semibold tracking-tight text-[var(--text-primary)]">
                  Spendify
                </span>
                <span className="hidden text-[11px] text-[var(--text-muted)] 2xl:block">
                  Track Smart. Spend Better.
                </span>
              </div>
            </NavLink>

            <nav aria-label="Primary" className="hidden shrink-0 md:block">
              <ul className="flex items-center gap-0.5 lg:gap-1">
                {DESKTOP_NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  return (
                    <li key={item.to} className="shrink-0">
                      <NavLink
                        to={item.to}
                        className={({ isActive }) =>
                          `relative flex items-center gap-1.5 whitespace-nowrap rounded-xl px-2 py-2 text-xs font-medium transition-colors lg:px-3 lg:text-sm ${
                            isActive
                              ? "text-[var(--text-primary)]"
                              : "text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)]"
                          }`
                        }
                        style={({ isActive }) =>
                          isActive
                            ? {
                                backgroundColor: "var(--accent-primary-soft)",
                                boxShadow:
                                  "inset 0 0 0 1px var(--border-strong)",
                              }
                            : undefined
                        }
                      >
                        {({ isActive }) => (
                          <>
                            <Icon
                              className="hidden h-4 w-4 shrink-0 xl:block"
                              style={{
                                color: isActive
                                  ? "var(--accent-primary)"
                                  : "var(--text-muted)",
                              }}
                              strokeWidth={1.85}
                            />
                            <span>
                              {item.to === "/goals" ? (
                                <>
                                  <span className="hidden lg:inline">
                                    Savings{" "}
                                  </span>
                                  Goals
                                </>
                              ) : (
                                item.label
                              )}
                            </span>
                            {isActive ? (
                              <span
                                aria-hidden="true"
                                className="absolute inset-x-3 -bottom-px h-0.5 rounded-full"
                                style={{
                                  backgroundColor: "var(--accent-primary)",
                                }}
                              />
                            ) : null}
                          </>
                        )}
                      </NavLink>
                    </li>
                  );
                })}
              </ul>
            </nav>
          </div>

          {/* Right Controls: Notifications, Theme Switcher, Profile Menu, Sign out */}
          <div
            ref={headerMenuRef}
            className="relative flex shrink-0 items-center gap-1.5 sm:gap-2"
          >
            <button
              type="button"
              onClick={() => {
                setProfileOpen(false);
                setNotifOpen((prev) => !prev);
              }}
              aria-expanded={notifOpen}
              aria-label={`Notifications (${unreadCount} unread)`}
              className="spendify-btn-secondary relative flex h-10 w-10 items-center justify-center rounded-xl"
            >
              <Bell className="h-4 w-4" strokeWidth={1.8} />
              {unreadCount > 0 ? (
                <span
                  className="absolute -right-1 -top-1 flex min-w-5 items-center justify-center rounded-full px-1 py-0.5 font-mono-num text-[10px] font-semibold leading-none text-white"
                  style={{
                    backgroundColor: "var(--accent-primary)",
                    boxShadow: "0 0 0 2px var(--bg-canvas)",
                  }}
                >
                  {unreadCount > 9 ? "9+" : unreadCount}
                </span>
              ) : null}
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={
                isDark
                  ? "Switch to Sunrise & Sunset Nature light theme"
                  : "Switch to Moonlight Galaxy dark theme"
              }
              title={
                isDark
                  ? "Switch to Sunrise & Sunset Nature"
                  : "Switch to Moonlight Galaxy"
              }
              className="spendify-btn-secondary flex h-10 items-center gap-2 rounded-xl px-2.5 text-xs font-medium"
            >
              {isDark ? (
                <Sun className="h-4 w-4 text-amber-300" strokeWidth={1.85} />
              ) : (
                <Moon
                  className="h-4 w-4 text-[var(--accent-primary)]"
                  strokeWidth={1.85}
                />
              )}
              <span className="hidden 2xl:inline text-[var(--text-secondary)]">
                {isDark ? "Moonlight" : "Sunrise"}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setNotifOpen(false);
                setProfileOpen((prev) => !prev);
              }}
              aria-expanded={profileOpen}
              aria-label="Profile menu"
              className="spendify-btn-secondary flex h-10 items-center gap-2 rounded-xl px-2 sm:px-2.5"
            >
              <span
                className="flex h-6 w-6 items-center justify-center rounded-lg text-xs font-semibold"
                style={{
                  backgroundColor: "var(--accent-primary-soft)",
                  color: "var(--accent-primary)",
                }}
              >
                {userInitials || "S"}
              </span>
              <span className="hidden max-w-24 truncate text-xs font-medium text-[var(--text-primary)] xl:inline">
                {userName}
              </span>
              <ChevronDown
                className="hidden h-3.5 w-3.5 text-[var(--text-muted)] sm:block"
                strokeWidth={1.8}
              />
            </button>

            <button
              type="button"
              onClick={handleLogout}
              aria-label="Sign out"
              className="spendify-btn-secondary flex h-10 items-center gap-1.5 rounded-xl px-2.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--negative)] sm:px-3"
            >
              <LogOut className="h-4 w-4" strokeWidth={1.8} />
              <span className="hidden 2xl:inline">Sign out</span>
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

            {profileOpen ? (
              <div
                role="region"
                aria-label="Profile menu"
                className="lunar-card absolute right-0 top-13 z-40 w-60 rounded-2xl p-3"
                style={{ backgroundColor: "var(--surface-card-strong)" }}
              >
                <div
                  className="border-b pb-2.5"
                  style={{ borderColor: "var(--border-subtle)" }}
                >
                  <p className="truncate text-sm font-semibold text-[var(--text-primary)]">
                    {userName}
                  </p>
                  {userEmail ? (
                    <p className="truncate text-xs text-[var(--text-muted)]">
                      {userEmail}
                    </p>
                  ) : null}
                  <p className="mt-1 text-[11px] font-medium text-[var(--accent-primary)]">
                    Currency: {preferredCurrency}
                  </p>
                </div>

                <div className="mt-2 space-y-1">
                  <NavLink
                    to="/goals"
                    onClick={() => setProfileOpen(false)}
                    className="flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)]"
                  >
                    <Target className="h-3.5 w-3.5" />
                    <span>Savings Goals</span>
                  </NavLink>
                  <NavLink
                    to="/analytics"
                    onClick={() => setProfileOpen(false)}
                    className="flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)]"
                  >
                    <BarChart3 className="h-3.5 w-3.5" />
                    <span>Analytics</span>
                  </NavLink>
                  <NavLink
                    to="/settings"
                    onClick={() => setProfileOpen(false)}
                    className="flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)]"
                  >
                    <Settings className="h-3.5 w-3.5" />
                    <span>Settings &amp; Themes</span>
                  </NavLink>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto w-full max-w-7xl px-4 py-6 focus:outline-none sm:px-6 lg:px-8"
      >
        <Outlet />
      </main>

      {/* Mobile Fixed 4-Item Bottom Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-30 border-t backdrop-blur-lg md:hidden"
        style={{
          backgroundColor: "var(--surface-topbar)",
          borderColor: "var(--border-subtle)",
          paddingBottom: "env(safe-area-inset-bottom, 0px)",
        }}
      >
        <ul className="grid grid-cols-4">
          {MOBILE_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <li key={item.to}>
                <NavLink
                  to={item.to}
                  className={({ isActive }) =>
                    `flex min-h-14 flex-col items-center justify-center gap-1 px-1 py-2 text-[11px] font-medium transition-colors ${
                      isActive
                        ? "text-[var(--accent-primary)]"
                        : "text-[var(--text-muted)]"
                    }`
                  }
                >
                  <Icon className="h-4 w-4" strokeWidth={1.85} />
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
