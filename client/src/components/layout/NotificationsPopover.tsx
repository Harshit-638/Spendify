import { AlertTriangle, Bell, Check, HandCoins, Sparkles } from "lucide-react";
import type { NotificationItem, NotificationType } from "@spendify/shared";
import { formatRelativeTime } from "../../lib/format";

function getNotificationBadge(type: NotificationType) {
  switch (type) {
    case "budget_exceeded":
    case "debt_overdue":
      return { Icon: AlertTriangle, color: "var(--negative)" };
    case "budget_warning":
      return { Icon: AlertTriangle, color: "var(--warning)" };
    case "debt_due_soon":
      return { Icon: HandCoins, color: "var(--warning)" };
    case "goal_milestone":
      return { Icon: Sparkles, color: "var(--positive)" };
    default:
      return { Icon: Bell, color: "var(--accent-primary)" };
  }
}

interface NotificationsPopoverProps {
  items: NotificationItem[];
  unreadCount: number;
  isLoading: boolean;
  isMarkingAll: boolean;
  onMarkRead: (id: string) => void;
  onMarkAllRead: () => void;
}

export function NotificationsPopover({
  items,
  unreadCount,
  isLoading,
  isMarkingAll,
  onMarkRead,
  onMarkAllRead,
}: NotificationsPopoverProps) {
  return (
    <div
      role="region"
      aria-label="Notifications"
      className="lunar-card absolute right-0 top-13 z-40 w-[min(92vw,22rem)] rounded-2xl p-4"
      style={{ backgroundColor: "var(--surface-card-strong)" }}
    >
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-sm font-semibold text-[var(--text-primary)]">
          Notifications
        </h2>
        {unreadCount > 0 ? (
          <button
            type="button"
            onClick={onMarkAllRead}
            disabled={isMarkingAll}
            className="text-xs font-medium text-[var(--accent-primary)] hover:underline disabled:opacity-60"
          >
            Mark all read
          </button>
        ) : null}
      </div>

      {isLoading ? (
        <div className="space-y-2 py-2">
          <div className="h-12 animate-pulse rounded-xl bg-[var(--surface-elevated)]" />
          <div className="h-12 animate-pulse rounded-xl bg-[var(--surface-elevated)]" />
        </div>
      ) : !items.length ? (
        <p className="py-4 text-center text-xs text-[var(--text-muted)]">
          No notifications right now.
        </p>
      ) : (
        <ul className="max-h-72 space-y-2 overflow-y-auto pr-1">
          {items.map((item) => {
            const { Icon, color } = getNotificationBadge(item.type);
            return (
              <li
                key={item.id}
                className="rounded-xl border p-3 text-xs"
                style={
                  item.isRead
                    ? {
                        borderColor: "var(--border-subtle)",
                        backgroundColor: "var(--surface-elevated)",
                        color: "var(--text-muted)",
                      }
                    : {
                        borderColor: "var(--border-strong)",
                        backgroundColor: "var(--accent-primary-soft)",
                        color: "var(--text-secondary)",
                      }
                }
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2">
                    <Icon
                      aria-hidden="true"
                      className="mt-0.5 h-3.5 w-3.5 shrink-0"
                      style={{ color }}
                    />
                    <p className="font-medium text-[var(--text-primary)]">
                      {item.title}
                    </p>
                  </div>
                  {!item.isRead ? (
                    <button
                      type="button"
                      onClick={() => onMarkRead(item.id)}
                      aria-label="Mark notification as read"
                      className="rounded-md p-1 text-[var(--accent-primary)] hover:bg-[var(--accent-primary-soft)]"
                    >
                      <Check className="h-3.5 w-3.5" />
                    </button>
                  ) : null}
                </div>
                <p className="mt-1 pl-5 leading-relaxed">{item.message}</p>
                <p className="mt-1.5 pl-5 text-[10px] text-[var(--text-muted)]">
                  {formatRelativeTime(item.createdAt)}
                </p>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
