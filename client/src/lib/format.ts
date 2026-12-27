export function formatDisplayDate(isoDate: string): string {
  const parts = isoDate.split("-");
  if (parts.length !== 3) return isoDate;
  const year = Number(parts[0]);
  const monthIndex = Number(parts[1]) - 1;
  const day = Number(parts[2]);
  if (!Number.isFinite(year) || !Number.isFinite(monthIndex) || !Number.isFinite(day)) {
    return isoDate;
  }
  const date = new Date(Date.UTC(year, monthIndex, day));
  return date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

export function formatRelativeTime(isoTimestamp: string): string {
  const timestampMs = Date.parse(isoTimestamp);
  if (Number.isNaN(timestampMs)) return "";

  const diffSeconds = Math.max(0, Math.floor((Date.now() - timestampMs) / 1000));
  if (diffSeconds < 60) return "Just now";
  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) return `${diffMinutes}m ago`;
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 30) return `${diffDays}d ago`;
  return formatDisplayDate(isoTimestamp.slice(0, 10));
}

export function formatShortMonth(yyyyMm: string): string {
  const [yearStr, monthStr] = yyyyMm.split("-");
  const date = new Date(
    Date.UTC(Number(yearStr), Math.max(0, Number(monthStr) - 1), 1),
  );
  return date.toLocaleDateString("en-US", { month: "short", timeZone: "UTC" });
}

export function getPreviousMonthYYYYMM(monthYYYYMM: string): string {
  const [yearStr, monthStr] = monthYYYYMM.split("-");
  const year = Number(yearStr);
  const monthIndex = Number(monthStr) - 1;
  const prev = new Date(Date.UTC(year, monthIndex - 1, 1));
  return `${prev.getUTCFullYear()}-${String(prev.getUTCMonth() + 1).padStart(2, "0")}`;
}
