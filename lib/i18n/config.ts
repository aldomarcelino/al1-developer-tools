export const SUPPORTED_LOCALES = ["id", "en"] as const;

export type Locale = (typeof SUPPORTED_LOCALES)[number];

/** Default fallback locale when user location/preference cannot be determined. */
export const FALLBACK_LOCALE: Locale = "id";

export const LOCALE_STORAGE_KEY = "ramupod-locale";
export const LOCALE_RESET_EVENT = "ramupod:locale-reset";
export const LOCALE_COOKIE_NAME = "ramupod-locale";

export const LOCALE_OPTIONS: ReadonlyArray<{
  value: Locale;
  label: string;
  nativeLabel: string;
  shortCode: string;
}> = [
  {
    value: "id",
    label: "Indonesian",
    nativeLabel: "Bahasa Indonesia",
    shortCode: "ID",
  },
  {
    value: "en",
    label: "English",
    nativeLabel: "English",
    shortCode: "EN",
  },
];

export function isLocale(value: string | null | undefined): value is Locale {
  return SUPPORTED_LOCALES.some((locale) => locale === value);
}
