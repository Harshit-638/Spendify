import { Check } from "lucide-react";
import type { NotificationItem } from "@spendify/shared";
import { formatRelativeTime } from "../../lib/format";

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
      className="lunar-card absolute right-0 top-14 z-40 w-[min(92vw,22rem)] rounded-2xl p-4 shadow-2xl shadow-black/60"
    >
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-sm font-semibold text-white">Notifications</h2>
        {unreadCount > 0 ? (
          <button
            type="button"
            onClick={onMarkAllRead}
            disabled={isMarkingAll}
            className="text-xs font-medium text-violet-300 hover:text-violet-200 disabled:opacity-60"
          >
            Mark all read
          </button>
        ) : null}
      </div>

      {isLoading ? (
        <div className="space-y-2 py-2">
          <div className="h-12 animate-pulse rounded-xl bg-slate-800/50" />
          <div className="h-12 animate-pulse rounded-xl bg-slate-800/50" />
        </div>
      ) : !items.length ? (
        <p className="py-4 text-center text-xs text-slate-400">
          No notifications right now.
        </p>
      ) : (
        <ul className="max-h-72 space-y-2 overflow-y-auto pr-1">
          {items.map((item) => (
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
                    onClick={() => onMarkRead(item.id)}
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
  );
}
