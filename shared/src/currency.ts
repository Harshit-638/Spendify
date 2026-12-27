import { z } from "zod";

export const SUPPORTED_CURRENCY_CODES = [
  "INR",
  "USD",
  "EUR",
  "GBP",
  "AED",
  "CAD",
  "JPY",
] as const;

export const currencyCodeSchema = z.enum(SUPPORTED_CURRENCY_CODES);
export type CurrencyCode = z.infer<typeof currencyCodeSchema>;

export interface CurrencyMetadata {
  code: CurrencyCode;
  name: string;
  symbol: string;
  locale: string;
  decimals: 0 | 2;
  minorFactor: 1 | 100;
}

export const CURRENCY_META: Record<CurrencyCode, CurrencyMetadata> = {
  INR: {
    code: "INR",
    name: "Indian Rupee",
    symbol: "₹",
    locale: "en-IN",
    decimals: 2,
    minorFactor: 100,
  },
  USD: {
    code: "USD",
    name: "US Dollar",
    symbol: "$",
    locale: "en-US",
    decimals: 2,
    minorFactor: 100,
  },
  EUR: {
    code: "EUR",
    name: "Euro",
    symbol: "€",
    locale: "en-IE",
    decimals: 2,
    minorFactor: 100,
  },
  GBP: {
    code: "GBP",
    name: "British Pound",
    symbol: "£",
    locale: "en-GB",
    decimals: 2,
    minorFactor: 100,
  },
  AED: {
    code: "AED",
    name: "UAE Dirham",
    symbol: "AED",
    locale: "en-AE",
    decimals: 2,
    minorFactor: 100,
  },
  CAD: {
    code: "CAD",
    name: "Canadian Dollar",
    symbol: "CA$",
    locale: "en-CA",
    decimals: 2,
    minorFactor: 100,
  },
  JPY: {
    code: "JPY",
    name: "Japanese Yen",
    symbol: "¥",
    locale: "ja-JP",
    decimals: 0,
    minorFactor: 1,
  },
};

export const CURRENCY_LIST: CurrencyMetadata[] = SUPPORTED_CURRENCY_CODES.map(
  (code) => CURRENCY_META[code],
);

/**
 * Formats integer minor units with Intl.NumberFormat without floating-point drift.
 */
export function formatMoneyMinor(
  amountMinor: number,
  currencyCode: CurrencyCode = "INR",
): string {
  const meta = CURRENCY_META[currencyCode] ?? CURRENCY_META.INR;
  const safeInt = Math.trunc(amountMinor);

  if (meta.decimals === 0) {
    return new Intl.NumberFormat(meta.locale, {
      style: "currency",
      currency: meta.code,
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(safeInt);
  }

  const isNegative = safeInt < 0;
  const abs = Math.abs(safeInt);
  const whole = Math.floor(abs / meta.minorFactor);
  const fraction = abs % meta.minorFactor;
  const decimalValue = Number(
    `${isNegative ? "-" : ""}${whole}.${String(fraction).padStart(meta.decimals, "0")}`,
  );

  return new Intl.NumberFormat(meta.locale, {
    style: "currency",
    currency: meta.code,
    minimumFractionDigits: fraction === 0 ? 0 : meta.decimals,
    maximumFractionDigits: meta.decimals,
  }).format(decimalValue);
}

/**
 * Parses a decimal string (e.g. "25.50" or "1500") into exact integer minor units.
 * Returns null if the string is invalid or exceeds the currency's decimal places.
 */
export function parseMajorToMinor(
  rawValue: string,
  currencyCode: CurrencyCode,
): number | null {
  const meta = CURRENCY_META[currencyCode] ?? CURRENCY_META.INR;
  const trimmed = rawValue.trim();
  if (!trimmed) return 0;

  if (!/^\d+(\.\d+)?$/.test(trimmed)) {
    return null;
  }

  const [wholePart = "0", fracPart = ""] = trimmed.split(".");
  if (fracPart.length > meta.decimals) {
    return null;
  }

  const wholeNum = Number(wholePart);
  if (!Number.isSafeInteger(wholeNum)) {
    return null;
  }

  if (meta.decimals === 0) {
    return wholeNum;
  }

  const paddedFrac = fracPart.padEnd(meta.decimals, "0");
  const fracNum = Number(paddedFrac);
  const total = wholeNum * meta.minorFactor + fracNum;

  return Number.isSafeInteger(total) ? total : null;
}

/**
 * Converts integer minor units to an exact plain string for form inputs.
 */
export function formatMinorToInputString(
  amountMinor: number,
  currencyCode: CurrencyCode,
): string {
  const meta = CURRENCY_META[currencyCode] ?? CURRENCY_META.INR;
  const safeInt = Math.max(0, Math.trunc(amountMinor));

  if (meta.decimals === 0) {
    return String(safeInt);
  }

  const whole = Math.floor(safeInt / meta.minorFactor);
  const fraction = safeInt % meta.minorFactor;
  if (fraction === 0) {
    return String(whole);
  }

  const padded = String(fraction).padStart(meta.decimals, "0").replace(/0+$/, "");
  return `${whole}.${padded}`;
}

export type ExchangeRatesMap = Partial<Record<CurrencyCode, number>>;

/**
 * Converts an integer minor-unit amount between two ISO currencies using
 * USD-base (or common-base) rates. Returns null when rates are unavailable.
 */
export function convertMoneyMinor(
  amountMinor: number,
  fromCurrency: CurrencyCode,
  toCurrency: CurrencyCode,
  rates?: ExchangeRatesMap | null,
): number | null {
  if (fromCurrency === toCurrency) {
    return Math.trunc(amountMinor);
  }
  if (!rates) {
    return null;
  }

  const fromRate = rates[fromCurrency];
  const toRate = rates[toCurrency];
  if (
    typeof fromRate !== "number" ||
    typeof toRate !== "number" ||
    !Number.isFinite(fromRate) ||
    !Number.isFinite(toRate) ||
    fromRate <= 0 ||
    toRate <= 0
  ) {
    return null;
  }

  const fromFactor = CURRENCY_META[fromCurrency].minorFactor;
  const toFactor = CURRENCY_META[toCurrency].minorFactor;
  const majorAmount = Math.trunc(amountMinor) / fromFactor;
  const convertedMajor = (majorAmount / fromRate) * toRate;

  return Math.round(convertedMajor * toFactor);
}
