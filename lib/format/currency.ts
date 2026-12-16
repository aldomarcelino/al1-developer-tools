export type CurrencyCode = "IDR" | "USD" | "EUR" | "GBP" | "SGD" | "MYR" | "JPY";

export interface CurrencySpec {
  code: CurrencyCode;
  symbol: string;
  name: string;
  locale: string;
  decimals: number;
}

export const CURRENCIES: Record<CurrencyCode, CurrencySpec> = {
  IDR: {
    code: "IDR",
    symbol: "Rp",
    name: "Indonesian Rupiah",
    locale: "id-ID",
    decimals: 0,
  },
  USD: { code: "USD", symbol: "$", name: "US Dollar", locale: "en-US", decimals: 2 },
  EUR: { code: "EUR", symbol: "€", name: "Euro", locale: "de-DE", decimals: 2 },
  GBP: { code: "GBP", symbol: "£", name: "British Pound", locale: "en-GB", decimals: 2 },
  SGD: {
    code: "SGD",
    symbol: "S$",
    name: "Singapore Dollar",
    locale: "en-SG",
    decimals: 2,
  },
  MYR: {
    code: "MYR",
    symbol: "RM",
    name: "Malaysian Ringgit",
    locale: "ms-MY",
    decimals: 2,
  },
  JPY: { code: "JPY", symbol: "¥", name: "Japanese Yen", locale: "ja-JP", decimals: 0 },
};

export function formatCurrency(
  amount: number,
  code: CurrencyCode,
  compact = false
): string {
  if (!Number.isFinite(amount)) return "-";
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

export interface CurrencyInputFormatOptions {
  currency?: CurrencyCode | string;
  locale?: string;
  decimals?: number;
  symbol?: string;
  allowNegative?: boolean;
}

export interface ResolvedCurrencyInputSpec {
  code?: string;
  locale: string;
  decimals: number;
  symbol: string;
}

const DECIMAL_COMMA_CACHE = new Map<string, boolean>();

function usesCommaDecimal(locale: string): boolean {
  const cached = DECIMAL_COMMA_CACHE.get(locale);
  if (cached !== undefined) return cached;
  let result = false;
  try {
    const parts = new Intl.NumberFormat(locale).formatToParts(1.1);
    const dec = parts.find((p) => p.type === "decimal")?.value;
    result = dec === ",";
  } catch {
    result =
      locale.toLowerCase().startsWith("id") || locale.toLowerCase().startsWith("de");
  }
  DECIMAL_COMMA_CACHE.set(locale, result);
  return result;
}

export function resolveCurrencyInputSpec(
  options?: CurrencyCode | string | CurrencyInputFormatOptions
): ResolvedCurrencyInputSpec {
  if (typeof options === "string") {
    const upper = options.toUpperCase() as CurrencyCode;
    const known = CURRENCIES[upper];
    if (known) {
      return {
        code: known.code,
        locale: known.locale,
        decimals: known.decimals,
        symbol: known.symbol,
      };
    }
    return { code: upper, locale: "en-US", decimals: 2, symbol: upper };
  }

  const rawCurrency = options?.currency?.toUpperCase() as CurrencyCode | undefined;
  const known = rawCurrency ? CURRENCIES[rawCurrency] : undefined;
  const fallback = known ?? (options?.locale ? undefined : CURRENCIES.IDR);

  return {
    code: known?.code ?? rawCurrency,
    locale: options?.locale ?? fallback?.locale ?? "en-US",
    decimals: options?.decimals ?? fallback?.decimals ?? 2,
    symbol: options?.symbol ?? known?.symbol ?? rawCurrency ?? fallback?.symbol ?? "",
  };
}

/**
 * Formats a numeric amount without currency symbol for clean display inside inputs.
 * Zero values return an empty string so placeholders stay visible.
 */
export function formatCurrencyInputDisplay(
  amount: number,
  options?: CurrencyCode | string | CurrencyInputFormatOptions
): string {
  const allowNegative = typeof options === "object" && Boolean(options?.allowNegative);
  if (!Number.isFinite(amount) || amount === 0 || (!allowNegative && amount < 0)) {
    return "";
  }
  const spec = resolveCurrencyInputSpec(options);
  const isWhole = Math.abs(amount - Math.round(amount)) < 0.005;
  const maxFrac = spec.decimals <= 0 ? 0 : isWhole ? 0 : spec.decimals;
  try {
    return new Intl.NumberFormat(spec.locale, {
      minimumFractionDigits: 0,
      maximumFractionDigits: maxFrac,
    }).format(amount);
  } catch {
    return String(amount);
  }
}

/**
 * Parses locale-formatted currency input strings such as Indonesian/European
 * ("15.000.000", "15.000.000,50") and English ("1,200", "15,000.50").
 */
export function parseCurrencyInput(
  raw: string,
  options?: CurrencyCode | string | CurrencyInputFormatOptions
): number | null {
  const cleaned = raw.replace(/[^\d.,-]/g, "").trim();
  if (!cleaned || cleaned === "-") return 0;

  const spec = resolveCurrencyInputSpec(options);
  const isCommaDecimal = usesCommaDecimal(spec.locale);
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
    if (parts.length > 2 || (isCommaDecimal && parts[1]?.length === 3)) {
      normalized = cleaned.replaceAll(".", "");
    }
  } else if (cleaned.includes(",")) {
    const parts = cleaned.split(",");
    if (parts.length > 2 || (!isCommaDecimal && parts[1]?.length === 3)) {
      normalized = cleaned.replaceAll(",", "");
    } else {
      normalized = cleaned.replace(",", ".");
    }
  }

  const num = Number(normalized);
  return Number.isFinite(num) ? num : null;
}
