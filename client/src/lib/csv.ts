import { formatMinorToInputString, type TransactionItem } from "@spendify/shared";

function escapeCsvCell(raw: string): string {
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function transactionsToCsv(items: TransactionItem[]): string {
  const headers = [
    "Date",
    "Title",
    "Type",
    "Category",
    "Amount",
    "Currency",
    "Payment Method",
    "Note",
  ];

  const rows = items.map((tx) => [
    tx.occurredOn,
    tx.title,
    tx.type,
    tx.categoryName ?? "Uncategorized",
    formatMinorToInputString(tx.amountMinor, tx.currencyCode),
    tx.currencyCode,
    tx.paymentMethod,
    tx.note ?? "",
  ]);

  return [headers, ...rows]
    .map((cols) => cols.map((col) => escapeCsvCell(String(col))).join(","))
    .join("\r\n");
}

export function downloadCsvFile(filename: string, csvContent: string): void {
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.setAttribute("download", filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
