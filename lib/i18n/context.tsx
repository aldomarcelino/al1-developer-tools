"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { SETTINGS_CHANGE_EVENT } from "@/lib/browser/settings";
import {
  FALLBACK_LOCALE,
  isLocale,
  LOCALE_COOKIE_NAME,
  LOCALE_STORAGE_KEY,
  type Locale,
} from "./config";
import { detectClientLocale } from "./detect";
import { en } from "./dictionaries/en";
import { id } from "./dictionaries/id";
import type { Dictionary } from "./dictionaries/types";

const DICTIONARIES: Record<Locale, Dictionary> = {
  id,
  en,
};

export interface I18nContextValue {
  locale: Locale;
  isAutoDetected: boolean;
  setLocale: (next: Locale) => void;
  t: Dictionary;
}

const I18nContext = createContext<I18nContextValue>({
  locale: FALLBACK_LOCALE,
  isAutoDetected: true,
  setLocale: () => {},
  t: DICTIONARIES[FALLBACK_LOCALE],
});

function persistLocaleCookie(locale: Locale) {
  if (typeof document === "undefined") return;
  document.cookie = `${LOCALE_COOKIE_NAME}=${locale}; path=/; max-age=31536000; SameSite=Lax`;
}

export function clearStoredLocalePreference(): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.removeItem(LOCALE_STORAGE_KEY);
  } catch {
    /* Storage may be disabled. */
  }
  if (typeof document !== "undefined") {
    document.cookie = `${LOCALE_COOKIE_NAME}=; path=/; max-age=0; SameSite=Lax`;
  }
}

export function I18nProvider({
  initialLocale = FALLBACK_LOCALE,
  hasServerGeo = false,
  children,
}: {
  initialLocale?: Locale;
  hasServerGeo?: boolean;
  children: ReactNode;
}) {
  const [locale, setLocaleState] = useState<Locale>(initialLocale);
  const [isAutoDetected, setIsAutoDetected] = useState<boolean>(true);

  const syncFromBrowser = useCallback(() => {
    try {
      const stored = localStorage.getItem(LOCALE_STORAGE_KEY);
      if (isLocale(stored)) {
        setLocaleState(stored);
        setIsAutoDetected(false);
        document.documentElement.lang = stored;
        persistLocaleCookie(stored);
        return;
      }
    } catch {
      /* Storage may be disabled. */
    }

    const resolved = hasServerGeo ? initialLocale : detectClientLocale();
    setLocaleState(resolved);
    setIsAutoDetected(true);
    document.documentElement.lang = resolved;
  }, [hasServerGeo, initialLocale]);

  useEffect(() => {
    syncFromBrowser();

    const handleSync = () => syncFromBrowser();
    window.addEventListener("storage", handleSync);
    window.addEventListener(SETTINGS_CHANGE_EVENT, handleSync);
    return () => {
      window.removeEventListener("storage", handleSync);
      window.removeEventListener(SETTINGS_CHANGE_EVENT, handleSync);
    };
  }, [syncFromBrowser]);

  const setLocale = useCallback((next: Locale) => {
    try {
      localStorage.setItem(LOCALE_STORAGE_KEY, next);
    } catch {
      /* Storage may be disabled. */
    }
    persistLocaleCookie(next);
    if (typeof document !== "undefined") {
      document.documentElement.lang = next;
    }
    setLocaleState(next);
    setIsAutoDetected(false);
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent(SETTINGS_CHANGE_EVENT));
    }
  }, []);

  const value = useMemo<I18nContextValue>(
    () => ({
      locale,
      isAutoDetected,
      setLocale,
      t: DICTIONARIES[locale] ?? DICTIONARIES[FALLBACK_LOCALE],
    }),
    [locale, isAutoDetected, setLocale]
  );

  return <I18nContext value={value}>{children}</I18nContext>;
}

export function useI18n(): I18nContextValue {
  return useContext(I18nContext);
}
