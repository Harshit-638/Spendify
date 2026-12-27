import type {
  AuthCapabilities,
  DashboardOverview,
  NotificationItem,
  UpdateUserProfileInput,
  UserProfile,
} from "@spendify/shared";

const API_BASE = import.meta.env.VITE_API_URL?.trim() ?? "";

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
  const response = await fetch(`${API_BASE}${path}`, {
    ...init,
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...(init.headers ?? {}),
    },
  });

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
};
