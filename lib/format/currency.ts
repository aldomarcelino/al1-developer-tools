export type CurrencyCode = "IDR" | "USD" | "EUR" | "GBP" | "SGD" | "MYR" | "JPY";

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
