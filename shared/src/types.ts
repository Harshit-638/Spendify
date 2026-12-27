import type { CurrencyCode } from "./currency.js";
import type {
  BorrowLendDirection,
  BorrowLendStatus,
  NotificationType,
  PaymentMethod,
  TransactionType,
  UserRole,
} from "./schemas.js";

export interface AuthCapabilities {
  googleEnabled: boolean;
  emailPasswordEnabled: boolean;
}

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  image: string | null;
  emailVerified: boolean;
  role: UserRole;
  currencyCode: CurrencyCode;
  monthlyBudgetLimitMinor: number;
  dailyLimitMinor: number;
  universityName: string | null;
  notifyBudgetAlerts: boolean;
  notifyDebtReminders: boolean;
  notifyGoalMilestones: boolean;
}

export interface CategoryItem {
  id: string;
  name: string;
  type: TransactionType;
  icon: string;
  color: string;
  isDefault: boolean;
}

export interface TransactionItem {
  id: string;
  title: string;
  type: TransactionType;
  currencyCode: CurrencyCode;
  amountMinor: number;
  categoryId: string | null;
  categoryName: string | null;
  categoryColor: string | null;
  paymentMethod: PaymentMethod;
  occurredOn: string;
  note: string | null;
  createdAt: string;
}

export interface TransactionCurrencyTotal {
  currencyCode: CurrencyCode;
  totalIncomeMinor: number;
  totalExpenseMinor: number;
  netMinor: number;
  count: number;
}

export interface TransactionListResponse {
  items: TransactionItem[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  summaryByCurrency: TransactionCurrencyTotal[];
}

export interface RepaymentItem {
  id: string;
  borrowLendId: string;
  currencyCode: CurrencyCode;
  amountMinor: number;
  note: string | null;
  paidOn: string;
  createdAt: string;
}

export interface BorrowLendItem {
  id: string;
  direction: BorrowLendDirection;
  personName: string;
  personContact: string | null;
  currencyCode: CurrencyCode;
  principalMinor: number;
  remainingMinor: number;
  repaidMinor: number;
  reason: string | null;
  issuedOn: string;
  dueOn: string | null;
  status: BorrowLendStatus;
  settledAt: string | null;
  createdAt: string;
  repayments: RepaymentItem[];
}

export interface BorrowLendCurrencyTotal {
  currencyCode: CurrencyCode;
  totalLentOpenMinor: number;
  totalBorrowedOpenMinor: number;
  openCount: number;
}

export interface BorrowLendListResponse {
  items: BorrowLendItem[];
  summaryByCurrency: BorrowLendCurrencyTotal[];
}

export interface AdminUserSummary {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  emailVerified: boolean;
  createdAt: string;
}

export interface AdminOverviewResponse {
  stats: {
    totalUsers: number;
    studentCount: number;
    adminCount: number;
    totalTransactions: number;
    totalBudgets: number;
    totalGoals: number;
    totalBorrowLendRecords: number;
  };
  system: {
    databaseStatus: "connected" | "disconnected";
    environment: string;
    uptimeSeconds: number;
  };
  users: AdminUserSummary[];
}

export interface CurrencySummary {
  currencyCode: CurrencyCode;
  monthlyIncomeMinor: number;
  monthlyExpenseMinor: number;
  netBalanceMinor: number;
  todaySpentMinor: number;
  totalSavedMinor: number;
  totalSavingsTargetMinor: number;
  totalLentOpenMinor: number;
  totalBorrowedOpenMinor: number;
  activeSubscriptionsCount: number;
  monthlySubscriptionsMinor: number;
}

export interface SpendingTrendPoint {
  month: string;
  currencyCode: CurrencyCode;
  incomeMinor: number;
  expenseMinor: number;
}

export interface DailyTrendPoint {
  day: string;
  currencyCode: CurrencyCode;
  incomeMinor: number;
  expenseMinor: number;
}

export interface CategoryBreakdownItem {
  categoryId: string | null;
  name: string;
  color: string;
  currencyCode: CurrencyCode;
  totalMinor: number;
  percentage: number;
}

export interface RecentTransactionItem {
  id: string;
  title: string;
  type: TransactionType;
  currencyCode: CurrencyCode;
  amountMinor: number;
  occurredOn: string;
  categoryName: string | null;
  categoryColor: string | null;
}

export interface PrimarySavingsGoal {
  id: string;
  title: string;
  currencyCode: CurrencyCode;
  currentMinor: number;
  targetMinor: number;
  targetDate: string | null;
  accentColor: string;
}

export type SavingsGoalStatus = "active" | "completed" | "archived";

export interface SavingsGoalItem extends PrimarySavingsGoal {
  status: SavingsGoalStatus;
  remainingMinor: number;
  percentage: number;
  createdAt: string;
}

export type BudgetStatus = "ok" | "warning" | "exceeded";

export interface BudgetItem {
  id: string;
  categoryId: string | null;
  categoryName: string;
  categoryColor: string;
  month: string;
  currencyCode: CurrencyCode;
  limitMinor: number;
  spentMinor: number;
  remainingMinor: number;
  percentage: number;
  alertThresholdPct: number;
  status: BudgetStatus;
}

export interface NotificationItem {
  id: string;
  type: NotificationType;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
}

export interface DashboardOverview {
  profile: UserProfile;
  currencySummaries: CurrencySummary[];
  preferredSummary: CurrencySummary;
  hasMixedCurrencies: boolean;
  exchangeRateConfigured: boolean;
  spendingTrend: SpendingTrendPoint[];
  dailyTrend?: DailyTrendPoint[];
  categoryBreakdown: CategoryBreakdownItem[];
  recentTransactions: RecentTransactionItem[];
  primaryGoal: PrimarySavingsGoal | null;
  monthlyBudgets: BudgetItem[];
  unreadNotificationsCount: number;
}
