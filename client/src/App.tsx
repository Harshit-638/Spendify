import { lazy, Suspense } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { QueryClientProvider } from "@tanstack/react-query";
import { AdminRoute } from "./components/auth/AdminRoute";
import {
  ProtectedRoute,
  PublicOnlyRoute,
} from "./components/auth/ProtectedRoute";
import { AppShell } from "./components/layout/AppShell";
import { MoonlightBackdrop } from "./components/layout/MoonlightBackdrop";
import { queryClient } from "./lib/queryClient";
import { ThemeProvider } from "./lib/theme";
import { AuthPage } from "./pages/AuthPage";

const DashboardPage = lazy(() =>
  import("./pages/DashboardPage").then((m) => ({ default: m.DashboardPage })),
);
const TransactionsPage = lazy(() =>
  import("./pages/TransactionsPage").then((m) => ({
    default: m.TransactionsPage,
  })),
);
const BudgetsPage = lazy(() =>
  import("./pages/BudgetsPage").then((m) => ({ default: m.BudgetsPage })),
);
const GoalsPage = lazy(() =>
  import("./pages/GoalsPage").then((m) => ({ default: m.GoalsPage })),
);
const BorrowLendPage = lazy(() =>
  import("./pages/BorrowLendPage").then((m) => ({
    default: m.BorrowLendPage,
  })),
);
const AnalyticsPage = lazy(() =>
  import("./pages/AnalyticsPage").then((m) => ({ default: m.AnalyticsPage })),
);
const SettingsPage = lazy(() =>
  import("./pages/SettingsPage").then((m) => ({ default: m.SettingsPage })),
);
const AdminPage = lazy(() =>
  import("./pages/AdminPage").then((m) => ({ default: m.AdminPage })),
);

function RouteLoadingFallback() {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="Loading page"
      className="lunar-card h-56 animate-pulse rounded-2xl p-6"
    />
  );
}

export function App() {
  return (
    <ThemeProvider>
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>
          <MoonlightBackdrop />
          <div className="relative z-10">
            <Routes>
            <Route element={<PublicOnlyRoute />}>
              <Route path="/login" element={<AuthPage mode="login" />} />
              <Route path="/register" element={<AuthPage mode="register" />} />
            </Route>

            <Route element={<ProtectedRoute />}>
              <Route element={<AppShell />}>
                <Route
                  path="/dashboard"
                  element={
                    <Suspense fallback={<RouteLoadingFallback />}>
                      <DashboardPage />
                    </Suspense>
                  }
                />
                <Route
                  path="/transactions"
                  element={
                    <Suspense fallback={<RouteLoadingFallback />}>
                      <TransactionsPage />
                    </Suspense>
                  }
                />
                <Route
                  path="/budgets"
                  element={
                    <Suspense fallback={<RouteLoadingFallback />}>
                      <BudgetsPage />
                    </Suspense>
                  }
                />
                <Route
                  path="/goals"
                  element={
                    <Suspense fallback={<RouteLoadingFallback />}>
                      <GoalsPage />
                    </Suspense>
                  }
                />
                <Route
                  path="/borrow-lend"
                  element={
                    <Suspense fallback={<RouteLoadingFallback />}>
                      <BorrowLendPage />
                    </Suspense>
                  }
                />
                <Route
                  path="/analytics"
                  element={
                    <Suspense fallback={<RouteLoadingFallback />}>
                      <AnalyticsPage />
                    </Suspense>
                  }
                />
                <Route
                  path="/settings"
                  element={
                    <Suspense fallback={<RouteLoadingFallback />}>
                      <SettingsPage />
                    </Suspense>
                  }
                />
                <Route element={<AdminRoute />}>
                  <Route
                    path="/admin"
                    element={
                      <Suspense fallback={<RouteLoadingFallback />}>
                        <AdminPage />
                      </Suspense>
                    }
                  />
                </Route>
              </Route>
            </Route>

            <Route path="*" element={<Navigate to="/dashboard" replace />} />
            </Routes>
          </div>
        </BrowserRouter>
      </QueryClientProvider>
    </ThemeProvider>
  );
}

export default App;
