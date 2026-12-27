import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { QueryClientProvider } from "@tanstack/react-query";
import {
  ProtectedRoute,
  PublicOnlyRoute,
} from "./components/auth/ProtectedRoute";
import { AppShell } from "./components/layout/AppShell";
import { MoonlightBackdrop } from "./components/layout/MoonlightBackdrop";
import { queryClient } from "./lib/queryClient";
import { AuthPage } from "./pages/AuthPage";
import { DashboardPage } from "./pages/DashboardPage";
import { ModulePlaceholderPage } from "./pages/ModulePlaceholderPage";
import { SettingsPage } from "./pages/SettingsPage";

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <MoonlightBackdrop />
        <Routes>
          <Route element={<PublicOnlyRoute />}>
            <Route path="/login" element={<AuthPage mode="login" />} />
            <Route path="/register" element={<AuthPage mode="register" />} />
          </Route>

          <Route element={<ProtectedRoute />}>
            <Route element={<AppShell />}>
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route
                path="/transactions"
                element={
                  <ModulePlaceholderPage
                    title="Expenses & Income Activity"
                    description="Full transaction logging, category filtering, search, and CSV export will be activated in the next development phase."
                    tablesReady={["transactions", "categories"]}
                  />
                }
              />
              <Route
                path="/budgets"
                element={
                  <ModulePlaceholderPage
                    title="Budgets & Savings Goals"
                    description="Monthly category caps, threshold alerts, and goal contribution ledgers are ready in Neon and will open in Phase 2."
                    tablesReady={["budgets", "savings_goals", "goal_contributions"]}
                  />
                }
              />
              <Route
                path="/borrow-lend"
                element={
                  <ModulePlaceholderPage
                    title="Borrow & Lend Ledger"
                    description="Track money lent to or borrowed from classmates and roommates with partial repayments and due-date reminders."
                    tablesReady={["borrow_lend", "repayments"]}
                  />
                }
              />
              <Route
                path="/subscriptions"
                element={
                  <ModulePlaceholderPage
                    title="Recurring Subscriptions"
                    description="Monitor student plans, hostel utilities, and upcoming renewal dates without surprise charges."
                    tablesReady={["subscriptions", "notifications"]}
                  />
                }
              />
              <Route path="/settings" element={<SettingsPage />} />
            </Route>
          </Route>

          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  );
}

export default App;
