import { describe, expect, it } from "vitest";
import type { TransactionItem } from "@spendify/shared";
import { transactionsToCsv } from "../lib/csv";
import {
  formatDisplayDate,
  formatRelativeTime,
  getPreviousMonthYYYYMM,
} from "../lib/format";

describe("format helpers", () => {
  it("formats ISO dates into readable day-month-year labels", () => {
    expect(formatDisplayDate("2026-12-27")).toBe("27 Dec 2026");
    expect(formatDisplayDate("2026-01-05")).toBe("5 Jan 2026");
    expect(formatDisplayDate("invalid")).toBe("invalid");
  });

  it("computes previous month across year boundaries", () => {
    expect(getPreviousMonthYYYYMM("2026-01")).toBe("2025-12");
    expect(getPreviousMonthYYYYMM("2026-12")).toBe("2026-11");
  });

  it("formats relative timestamps cleanly", () => {
    const nowIso = new Date().toISOString();
    expect(formatRelativeTime(nowIso)).toBe("Just now");

    const fiveMinAgo = new Date(Date.now() - 5 * 60_000).toISOString();
    expect(formatRelativeTime(fiveMinAgo)).toBe("5m ago");
    expect(formatRelativeTime("not-a-date")).toBe("");
  });
});

describe("transactionsToCsv", () => {
  it("escapes commas, quotes, and formula injection characters", () => {
    const rows: TransactionItem[] = [
      {
        id: "tx-1",
        title: "=SUM(A1:A2)",
        type: "expense",
        currencyCode: "INR",
        amountMinor: 12550,
        categoryId: null,
        categoryName: "Food, Mess",
        categoryColor: "#34D399",
        paymentMethod: "upi",
        occurredOn: "2026-12-27",
        note: 'Said "hello"',
        createdAt: "2026-12-27T10:00:00Z",
      },
      {
        id: "tx-2",
        title: "+100 Bonus",
        type: "income",
        currencyCode: "JPY",
        amountMinor: 1500,
        categoryId: null,
        categoryName: null,
        categoryColor: null,
        paymentMethod: "cash",
        occurredOn: "2026-12-26",
        note: null,
        createdAt: "2026-12-26T10:00:00Z",
      },
    ];

    const csv = transactionsToCsv(rows);
    const lines = csv.split("\r\n");

    expect(lines[0]).toBe(
      "Date,Title,Type,Category,Amount,Currency,Payment Method,Note",
    );
    expect(lines[1]).toBe(
      '2026-12-27,\'=SUM(A1:A2),expense,"Food, Mess",125.5,INR,upi,"Said ""hello"""',
    );
    expect(lines[2]).toBe(
      "2026-12-26,'+100 Bonus,income,Uncategorized,1500,JPY,cash,",
    );
  });
});
