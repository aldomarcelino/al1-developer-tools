import { FALLBACK_LOCALE, isLocale, type Locale } from "./config.ts";

export function normalizeLocale(value: string | null | undefined): Locale | undefined {
  const language = value?.trim().toLowerCase().split("-")[0];
  return isLocale(language) ? language : undefined;
}

function localeFromLanguages(value: string | null): Locale | undefined {
  const preferences = (value ?? "").split(",").map((entry) => {
    const [tag, weight] = entry
      .trim()
      .toLowerCase()
      .split(/\s*;\s*/, 2);
    return {
      locale: normalizeLocale(tag),
      quality: weight === undefined ? 1 : Number(weight.match(/^q\s*=\s*(.+)$/)?.[1]),
    };
  });

  return preferences
    .filter(({ locale, quality }) => locale && quality > 0 && quality <= 1)
    .sort((left, right) => right.quality - left.quality)
    .at(0)?.locale;
}

export function detectLocaleFromHeaders(headers: Pick<Headers, "get">): Locale {
  const language = localeFromLanguages(headers.get("accept-language"));
  if (language) return language;

  for (const name of ["cf-ipcountry", "x-vercel-ip-country", "x-country-code"]) {
    const country = headers.get(name)?.trim().toUpperCase();
    if (country && /^[A-Z]{2}$/.test(country) && country !== "XX") {
      return country === "ID" ? "id" : "en";
    }
  }

  return FALLBACK_LOCALE;
}

export function resolveRequestLocale(
  headers: Pick<Headers, "get">,
  cookieLocale?: string | null
) {
  const automaticLocale = detectLocaleFromHeaders(headers);
  const preferredLocale = normalizeLocale(cookieLocale);
  return { automaticLocale, preferredLocale, locale: preferredLocale ?? automaticLocale };
}
