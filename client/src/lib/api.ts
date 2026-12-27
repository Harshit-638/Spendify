import type {
  AdminOverviewResponse,
  AdminUpdateUserRoleInput,
  AuthCapabilities,
  BorrowLendItem,
  BorrowLendListQuery,
  BorrowLendListResponse,
  BudgetItem,
  CategoryItem,
  ContributeGoalInput,
  CopyBudgetsInput,
  CreateBorrowLendInput,
  CreateBudgetInput,
  CreateCategoryInput,
  CreateSavingsGoalInput,
  CreateTransactionInput,
  DashboardOverview,
  NotificationItem,
  RepayBorrowLendInput,
  SavingsGoalItem,
  TransactionItem,
  TransactionListQuery,
  TransactionListResponse,
  UpdateBorrowLendInput,
  UpdateBudgetInput,
  UpdateCategoryInput,
  UpdateSavingsGoalInput,
  UpdateTransactionInput,
  UpdateUserProfileInput,
  UserProfile,
} from "@spendify/shared";

const RAW_API_URL = import.meta.env.VITE_API_URL?.trim() ?? "";

export function getApiBaseUrl(): string {
  if (!RAW_API_URL) return "";

  if (typeof window !== "undefined") {
    const isLocalBrowser =
      window.location.hostname === "localhost" ||
      window.location.hostname === "127.0.0.1";
    const pointsToLocalhost =
      /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/i.test(RAW_API_URL);

    // Never allow a leaked localhost VITE_API_URL to break a deployed origin
    if (!isLocalBrowser && pointsToLocalhost) {
      return "";
    }
  }

  return RAW_API_URL.replace(/\/+$/, "");
}

const API_BASE = getApiBaseUrl();

export class ApiError extends Error {
  status: number;
  code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

async function apiRequest<T>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      ...init,
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
        ...(init.headers ?? {}),
      },
    });
  } catch {
    throw new ApiError(
      0,
      "NETWORK_ERROR",
      "Unable to connect. Please try again.",
    );
  }

  const payload = await response.json().catch(() => null);

  if (!response.ok) {
    const message =
      payload?.error?.message ||
      payload?.message ||
      `Request failed with status ${response.status}`;
    const code = payload?.error?.code || "API_ERROR";
    throw new ApiError(response.status, code, message);
  }

  return payload as T;
}

function buildQueryString(params: Record<string, string | number | undefined>) {
  const searchParams = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== "") {
      searchParams.set(key, String(value));
    }
  }
  const qs = searchParams.toString();
  return qs ? `?${qs}` : "";
}

export const spendifyApi = {
  getAuthCapabilities: () => apiRequest<AuthCapabilities>("/api/config/auth"),
  getMe: () => apiRequest<UserProfile>("/api/users/me"),
  updateMe: (input: UpdateUserProfileInput) =>
    apiRequest<UserProfile>("/api/users/me", {
      method: "PATCH",
      body: JSON.stringify(input),
    }),
  getDashboardOverview: () =>
    apiRequest<DashboardOverview>("/api/dashboard/overview"),
  getCategories: () =>
    apiRequest<{ items: CategoryItem[] }>("/api/categories"),
  createCategory: (input: CreateCategoryInput) =>
    apiRequest<CategoryItem>("/api/categories", {
      method: "POST",
      body: JSON.stringify(input),
    }),
  updateCategory: (id: string, input: UpdateCategoryInput) =>
    apiRequest<CategoryItem>(`/api/categories/${id}`, {
      method: "PATCH",
      body: JSON.stringify(input),
    }),
  deleteCategory: (id: string) =>
    apiRequest<{ ok: boolean; id: string }>(`/api/categories/${id}`, {
      method: "DELETE",
    }),
  getTransactions: (query: Partial<TransactionListQuery> = {}) =>
    apiRequest<TransactionListResponse>(
      `/api/transactions${buildQueryString({
        search: query.search,
        type: query.type,
        categoryId: query.categoryId,
        currencyCode: query.currencyCode,
        from: query.from,
        to: query.to,
        page: query.page,
        limit: query.limit,
      })}`,
    ),
  createTransaction: (input: CreateTransactionInput) =>
    apiRequest<TransactionItem>("/api/transactions", {
      method: "POST",
      body: JSON.stringify(input),
    }),
  updateTransaction: (id: string, input: UpdateTransactionInput) =>
    apiRequest<TransactionItem>(`/api/transactions/${id}`, {
      method: "PATCH",
      body: JSON.stringify(input),
    }),
  deleteTransaction: (id: string) =>
    apiRequest<{ ok: boolean; id: string }>(`/api/transactions/${id}`, {
      method: "DELETE",
    }),
  getBudgets: (month?: string) =>
    apiRequest<{ month: string; items: BudgetItem[] }>(
      `/api/budgets${buildQueryString({ month })}`,
    ),
  createBudget: (input: CreateBudgetInput) =>
    apiRequest<BudgetItem>("/api/budgets", {
      method: "POST",
      body: JSON.stringify(input),
    }),
  updateBudget: (id: string, input: UpdateBudgetInput) =>
    apiRequest<BudgetItem>(`/api/budgets/${id}`, {
      method: "PATCH",
      body: JSON.stringify(input),
    }),
  deleteBudget: (id: string) =>
    apiRequest<{ ok: boolean; id: string }>(`/api/budgets/${id}`, {
      method: "DELETE",
    }),
  copyBudgets: (input: CopyBudgetsInput) =>
    apiRequest<{ copiedCount: number; items: BudgetItem[] }>(
      "/api/budgets/copy",
      {
        method: "POST",
        body: JSON.stringify(input),
      },
    ),
  getNotifications: (limit = 15) =>
    apiRequest<{ items: NotificationItem[] }>(
      `/api/notifications?limit=${limit}`,
    ),
  markNotificationRead: (id: string) =>
    apiRequest<{ id: string; isRead: boolean }>(
      `/api/notifications/${id}/read`,
      { method: "PATCH" },
    ),
  markAllNotificationsRead: () =>
    apiRequest<{ ok: boolean }>("/api/notifications/read-all", {
      method: "POST",
    }),
  getGoals: () => apiRequest<{ items: SavingsGoalItem[] }>("/api/goals"),
  createGoal: (input: CreateSavingsGoalInput) =>
    apiRequest<SavingsGoalItem>("/api/goals", {
      method: "POST",
      body: JSON.stringify(input),
    }),
  updateGoal: (id: string, input: UpdateSavingsGoalInput) =>
    apiRequest<SavingsGoalItem>(`/api/goals/${id}`, {
      method: "PATCH",
      body: JSON.stringify(input),
    }),
  contributeGoal: (id: string, input: ContributeGoalInput) =>
    apiRequest<SavingsGoalItem>(`/api/goals/${id}/contribute`, {
      method: "POST",
      body: JSON.stringify(input),
    }),
  deleteGoal: (id: string) =>
    apiRequest<{ ok: boolean; id: string }>(`/api/goals/${id}`, {
      method: "DELETE",
    }),
  getBorrowLend: (query: Partial<BorrowLendListQuery> = {}) =>
    apiRequest<BorrowLendListResponse>(
      `/api/borrow-lend${buildQueryString({
        direction: query.direction,
        status: query.status,
      })}`,
    ),
  createBorrowLend: (input: CreateBorrowLendInput) =>
    apiRequest<BorrowLendItem>("/api/borrow-lend", {
      method: "POST",
      body: JSON.stringify(input),
    }),
  updateBorrowLend: (id: string, input: UpdateBorrowLendInput) =>
    apiRequest<BorrowLendItem>(`/api/borrow-lend/${id}`, {
      method: "PATCH",
      body: JSON.stringify(input),
    }),
  repayBorrowLend: (id: string, input: RepayBorrowLendInput) =>
    apiRequest<BorrowLendItem>(`/api/borrow-lend/${id}/repay`, {
      method: "POST",
      body: JSON.stringify(input),
    }),
  deleteBorrowLend: (id: string) =>
    apiRequest<{ ok: boolean; id: string }>(`/api/borrow-lend/${id}`, {
      method: "DELETE",
    }),
  getAdminOverview: () =>
    apiRequest<AdminOverviewResponse>("/api/admin/overview"),
  updateAdminUserRole: (userId: string, input: AdminUpdateUserRoleInput) =>
    apiRequest<{ id: string; role: "student" | "admin" }>(
      `/api/admin/users/${userId}/role`,
      {
        method: "PATCH",
        body: JSON.stringify(input),
      },
    ),
};
