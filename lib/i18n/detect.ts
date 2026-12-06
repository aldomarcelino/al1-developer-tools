import { FALLBACK_LOCALE, isLocale, type Locale } from "./config";

const INDONESIAN_TIMEZONES = new Set([
  "Asia/Jakarta",
  "Asia/Pontianak",
  "Asia/Makassar",
  "Asia/Ujung_Pandang",
  "Asia/Jayapura",
]);

function localeFromCountry(country: string | null | undefined): Locale | null {
  if (!country) return null;
  const code = country.trim().toUpperCase();
  if (!code || code === "XX" || code === "T1") return null;
  return code === "ID" ? "id" : "en";
}

function localeFromLanguageTag(tag: string | null | undefined): Locale | null {
  if (!tag) return null;
  const normalized = tag.trim().toLowerCase();
  if (normalized.startsWith("id")) return "id";
  if (normalized.startsWith("en")) return "en";
  return null;
}

/**
 * Detect initial locale on the server from cookie, geo-location headers, or Accept-Language.
 * Falls back to Indonesian ("id") when location/language cannot be resolved.
 */
export function detectLocaleFromHeaders(headers: {
  get(name: string): string | null;
}, cookieLocale?: string | null): Locale {
  if (isLocale(cookieLocale)) return cookieLocale;

  const countryHeader =
    headers.get("cf-ipcountry") ??
    headers.get("x-vercel-ip-country") ??
    headers.get("x-country-code");
  const byCountry = localeFromCountry(countryHeader);
  if (byCountry) return byCountry;

  const acceptLang = headers.get("accept-language");
  if (acceptLang) {
    const primary = acceptLang.split(",")[0]?.split(";")[0];
    const byLang = localeFromLanguageTag(primary);
    if (byLang) return byLang;
  }

  return FALLBACK_LOCALE;
}

/**
 * Detect locale on the client from timezone and navigator languages when no preference is stored.
 * Falls back to Indonesian ("id") if detection is inconclusive.
 */
export function detectClientLocale(): Locale {
  if (typeof window === "undefined") return FALLBACK_LOCALE;

  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (tz) {
      if (INDONESIAN_TIMEZONES.has(tz)) return "id";
      // Non-Indonesian timezone detected -> English unless browser language is Indonesian.
      const navLang = navigator.language;
      if (localeFromLanguageTag(navLang) === "id") return "id";
      return "en";
    }
  } catch {
    /* Intl may be restricted in some environments. */
  }

  try {
    const languages = navigator.languages?.length
      ? navigator.languages
      : [navigator.language];
    for (const lang of languages) {
      const matched = localeFromLanguageTag(lang);
      if (matched) return matched;
    }
  } catch {
    /* Navigator language access may fail. */
  }

  return FALLBACK_LOCALE;
}
