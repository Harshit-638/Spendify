import { useEffect, useRef, useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeftRight,
  BarChart3,
  Bell,
  ChevronDown,
  HandCoins,
  Home,
  LogOut,
  Moon,
  Settings,
  ShieldCheck,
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
  { to: "/dashboard", label: "Dashboard", icon: Home },
  { to: "/transactions", label: "Transactions", icon: ArrowLeftRight },
  { to: "/budgets", label: "Budgets", icon: Wallet },
  { to: "/goals", label: "Goals", icon: Target },
  { to: "/borrow-lend", label: "Borrow & Lend", icon: HandCoins },
  { to: "/analytics", label: "Analytics", icon: BarChart3 },
] as const;

const MOBILE_NAV_ITEMS = [
  { to: "/dashboard", label: "Dashboard", icon: Home },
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
  const userInitial = (userName.trim()[0] ?? "S").toUpperCase();
  const isDark = resolvedTheme === "dark";

  return (
    <div className="min-h-dvh pb-24 lg:pb-10">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-xl focus:bg-[var(--btn-primary-bg)] focus:px-4 focus:py-2 focus:text-xs focus:font-semibold focus:text-[var(--btn-primary-text)]"
      >
        Skip to main content
      </a>

      {/* Unified Top Navigation Bar matching Spendify Reference */}
      <header
        className="sticky top-0 z-30 border-b backdrop-blur-md"
        style={{
          backgroundColor: "var(--surface-topbar)",
          borderColor: "var(--border-subtle)",
          boxShadow: isDark
            ? undefined
            : "0 4px 18px -8px rgba(130, 82, 52, 0.12)",
        }}
      >
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 px-4 sm:px-6 lg:gap-3 lg:px-6 xl:px-8">
          {/* Left: Brand Logo + Tagline */}
          <NavLink
            to="/dashboard"
            className="flex shrink-0 items-center gap-2 rounded-xl"
          >
            <BrandMark className="h-8 w-8 shrink-0 xl:h-9 xl:w-9" />
            <div className="leading-tight">
              <span className="block text-sm font-semibold tracking-tight text-[var(--text-primary)] xl:text-base">
                Spendify
              </span>
              <span className="hidden text-[11px] text-[var(--text-muted)] xl:block">
                Track Smart. Spend Better.
              </span>
            </div>
          </NavLink>

          {/* Center: Horizontal Primary Navigation */}
          <nav aria-label="Primary" className="hidden shrink-0 lg:block">
            <ul className="flex items-center gap-1 xl:gap-1.5">
              {DESKTOP_NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                return (
                  <li key={item.to} className="shrink-0">
                    <NavLink
                      to={item.to}
                      className={({ isActive }) =>
                        `flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1.5 text-xs font-medium transition-colors xl:gap-2 xl:px-3.5 xl:py-2 xl:text-sm ${
                          isActive
                            ? "spendify-nav-active"
                            : "text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)]"
                        }`
                      }
                    >
                      {({ isActive }) => (
                        <>
                          <Icon
                            className="hidden h-4 w-4 shrink-0 xl:block"
                            style={{
                              color: isActive
                                ? isDark
                                  ? "var(--accent-primary)"
                                  : "#FFFFFF"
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
                        </>
                      )}
                    </NavLink>
                  </li>
                );
              })}
            </ul>
          </nav>

          {/* Right Controls: Bell, Capsule Theme Switcher, Avatar Dropdown, Sign out */}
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
              className="relative flex h-9 w-9 items-center justify-center rounded-full border border-transparent text-[var(--text-secondary)] hover:border-[var(--border-subtle)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)]"
            >
              <Bell className="h-4 w-4" strokeWidth={1.85} />
              {unreadCount > 0 ? (
                <span
                  className="absolute -right-0.5 -top-0.5 flex min-w-4 items-center justify-center rounded-full px-1 py-0.5 font-mono-num text-[10px] font-semibold leading-none text-white"
                  style={{
                    backgroundColor: "var(--negative)",
                    boxShadow: "0 0 0 2px var(--bg-canvas)",
                  }}
                >
                  {unreadCount > 9 ? "9+" : unreadCount}
                </span>
              ) : null}
            </button>

            {/* Capsule Theme Switcher matching screenshot */}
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
              className="flex h-9 items-center gap-1 rounded-full border p-1 text-xs"
              style={{
                borderColor: "var(--border-strong)",
                backgroundColor: isDark
                  ? "var(--surface-elevated)"
                  : "rgba(255, 253, 248, 0.9)",
              }}
            >
              <span
                className="flex h-6 w-6 items-center justify-center rounded-full transition-colors"
                style={
                  isDark
                    ? {
                        backgroundColor: "var(--accent-primary-soft)",
                        color: "var(--accent-primary)",
                      }
                    : { color: "var(--text-muted)" }
                }
              >
                <Moon className="h-3.5 w-3.5" strokeWidth={2} />
              </span>
              <span
                className="flex h-6 w-6 items-center justify-center rounded-full transition-colors"
                style={
                  !isDark
                    ? {
                        backgroundColor: "#FFB347",
                        color: "#26344A",
                      }
                    : { color: "var(--text-muted)" }
                }
              >
                <Sun className="h-3.5 w-3.5" strokeWidth={2} />
              </span>
            </button>

            {/* Circular Avatar + Chevron Profile Menu */}
            <button
              type="button"
              onClick={() => {
                setNotifOpen(false);
                setProfileOpen((prev) => !prev);
              }}
              aria-expanded={profileOpen}
              aria-label="Profile menu"
              className="flex h-9 items-center gap-1 rounded-full pl-0.5 pr-1.5 hover:bg-[var(--surface-hover)]"
            >
              <span
                className="flex h-8 w-8 items-center justify-center rounded-full text-xs font-semibold text-white shadow-sm"
                style={{
                  background: isDark
                    ? "linear-gradient(135deg, #3B82F6 0%, #6366F1 100%)"
                    : "linear-gradient(135deg, #6D4AFF 0%, #EA6C2F 100%)",
                }}
              >
                {userInitial}
              </span>
              <ChevronDown
                className="h-3.5 w-3.5 text-[var(--text-muted)]"
                strokeWidth={2}
              />
            </button>

            {/* Compact direct Sign Out button */}
            <button
              type="button"
              onClick={handleLogout}
              aria-label="Sign out"
              title="Sign out"
              className="flex h-8 w-8 items-center justify-center rounded-full text-[var(--text-muted)] hover:bg-[var(--negative-soft)] hover:text-[var(--negative)] lg:h-9 lg:w-9"
            >
              <LogOut className="h-4 w-4" strokeWidth={1.85} />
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
                className="lunar-card absolute right-0 top-12 z-40 w-60 rounded-2xl p-3"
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
                    to="/borrow-lend"
                    onClick={() => setProfileOpen(false)}
                    className="flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)]"
                  >
                    <HandCoins className="h-3.5 w-3.5" />
                    <span>Borrow &amp; Lend</span>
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
                  {overview?.profile.role === "admin" ? (
                    <NavLink
                      to="/admin"
                      onClick={() => setProfileOpen(false)}
                      className="flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs font-semibold text-[var(--accent-primary)] hover:bg-[var(--surface-hover)]"
                    >
                      <ShieldCheck className="h-3.5 w-3.5" />
                      <span>Admin Portal</span>
                    </NavLink>
                  ) : null}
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
        className="mx-auto w-full max-w-7xl px-4 py-5 focus:outline-none sm:px-6 lg:px-8"
      >
        <Outlet />
      </main>

      {/* Mobile & Tablet Fixed 4-Item Bottom Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-30 border-t backdrop-blur-lg lg:hidden"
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
