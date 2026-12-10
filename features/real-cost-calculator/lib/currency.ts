import type { CurrencyCode } from "./types.ts";

export interface CurrencySpec {
  code: CurrencyCode;
  symbol: string;
  name: string;
  locale: string;
  decimals: number;
}

export const CURRENCIES: Record<CurrencyCode, CurrencySpec> = {
  IDR: { code: "IDR", symbol: "Rp", name: "Indonesian Rupiah", locale: "id-ID", decimals: 0 },
  USD: { code: "USD", symbol: "$", name: "US Dollar", locale: "en-US", decimals: 2 },
  EUR: { code: "EUR", symbol: "€", name: "Euro", locale: "de-DE", decimals: 2 },
  GBP: { code: "GBP", symbol: "£", name: "British Pound", locale: "en-GB", decimals: 2 },
  SGD: { code: "SGD", symbol: "S$", name: "Singapore Dollar", locale: "en-SG", decimals: 2 },
  MYR: { code: "MYR", symbol: "RM", name: "Malaysian Ringgit", locale: "ms-MY", decimals: 2 },
  JPY: { code: "JPY", symbol: "¥", name: "Japanese Yen", locale: "ja-JP", decimals: 0 },
};

export function formatCurrency(amount: number, code: CurrencyCode, compact = false): string {
  if (!Number.isFinite(amount)) return "—";
  const spec = CURRENCIES[code] ?? CURRENCIES.IDR;
  const isWhole = Math.abs(amount - Math.round(amount)) < 0.005;
  const maxFrac = spec.decimals === 0 ? 0 : isWhole ? 0 : 2;

  try {
    return new Intl.NumberFormat(spec.locale, {
      style: "currency",
      currency: spec.code,
      minimumFractionDigits: 0,
      maximumFractionDigits: maxFrac,
      ...(compact ? { notation: "compact", maximumSignificantDigits: 3 } : {}),
    }).format(amount);
  } catch {
    return `${spec.symbol}${Math.round(amount).toLocaleString()}`;
  }
}

/**
 * Parses Indonesian ("15.000.000" or "15.000.000,50") and English ("15,000.50") currency strings.
 */
export function parseCurrencyInput(raw: string, code: CurrencyCode): number | null {
  const cleaned = raw.replace(/[^\d.,-]/g, "").trim();
  if (!cleaned) return 0;

  const isIdStyle = code === "IDR" || code === "EUR";
  let normalized = cleaned;

  if (cleaned.includes(",") && cleaned.includes(".")) {
    const lastComma = cleaned.lastIndexOf(",");
    const lastDot = cleaned.lastIndexOf(".");
    if (lastComma > lastDot) {
      normalized = cleaned.replaceAll(".", "").replace(",", ".");
    } else {
      normalized = cleaned.replaceAll(",", "");
    }
  } else if (cleaned.includes(".")) {
    const parts = cleaned.split(".");
    if (parts.length > 2 || (isIdStyle && parts[1]?.length === 3)) {
      normalized = cleaned.replaceAll(".", "");
    }
  } else if (cleaned.includes(",")) {
    const parts = cleaned.split(",");
    if (parts.length > 2 || (!isIdStyle && parts[1]?.length === 3)) {
      normalized = cleaned.replaceAll(",", "");
    } else {
      normalized = cleaned.replace(",", ".");
    }
  }

  const num = Number(normalized);
  return Number.isFinite(num) ? num : null;
}
