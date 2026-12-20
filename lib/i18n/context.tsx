"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import { SETTINGS_CHANGE_EVENT } from "@/lib/browser/settings";
import {
  LOCALE_COOKIE_NAME,
  LOCALE_RESET_EVENT,
  LOCALE_STORAGE_KEY,
  type Locale,
} from "./config";
import {
  loadCommonDictionary,
  type CommonDictionary,
  type Dictionary,
} from "./dictionaries";
import { normalizeLocale } from "./locale";

type Selection = {
  locale: Locale;
  preferredLocale?: Locale;
  messages: Dictionary;
};

interface I18nContextValue {
  locale: Locale;
  isAutoDetected: boolean;
  setLocale: (next: Locale) => Promise<boolean>;
  t: Dictionary;
}

export const I18nContext = createContext<I18nContextValue | null>(null);

function persistLocaleCookie(locale: Locale) {
  document.cookie = `${LOCALE_COOKIE_NAME}=${locale}; path=/; max-age=31536000; SameSite=Lax`;
}

function readLocaleCookie() {
  const prefix = `${LOCALE_COOKIE_NAME}=`;
  const cookie = document.cookie
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(prefix));
  return normalizeLocale(cookie?.slice(prefix.length));
}

function readBrowserPreference() {
  const cookieLocale = readLocaleCookie();
  if (cookieLocale) return cookieLocale;

  try {
    const stored = normalizeLocale(localStorage.getItem(LOCALE_STORAGE_KEY));
    if (stored) persistLocaleCookie(stored);
    return stored;
  } catch {
    return undefined;
  }
}

export function I18nProvider({
  automaticLocale,
  preferredLocale,
  messages,
  children,
}: {
  automaticLocale: Locale;
  preferredLocale?: Locale;
  messages: CommonDictionary;
  children: ReactNode;
}) {
  const router = useRouter();
  const initialLocale = preferredLocale ?? automaticLocale;
  const [selection, setSelection] = useState<Selection>({
    locale: initialLocale,
    preferredLocale,
    messages: messages as Dictionary,
  });
  const selectionVersion = useRef(0);

  useEffect(() => {
    setSelection({
      locale: initialLocale,
      preferredLocale,
      messages: messages as Dictionary,
    });
  }, [initialLocale, preferredLocale, messages]);

  const applyPreference = useCallback(
    async (preference: Locale | undefined) => {
      const version = ++selectionVersion.current;
      const locale = preference ?? automaticLocale;
      const nextMessages =
        locale === initialLocale ? messages : await loadCommonDictionary(locale);
      if (version !== selectionVersion.current) return false;

      setSelection({
        locale,
        preferredLocale: preference,
        messages: nextMessages as Dictionary,
      });
      return true;
    },
    [automaticLocale, initialLocale, messages]
  );

  useEffect(() => {
    async function syncPreference(fromEvent: boolean) {
      const preference = readBrowserPreference();
      if (!fromEvent && preference === preferredLocale) return;
      if (await applyPreference(preference)) {
        // Refresh metadata and scoped page namespaces when the server can see the new preference.
        if (
          (fromEvent || preference !== preferredLocale) &&
          readLocaleCookie() === preference
        ) {
          router.refresh();
        }
      }
    }

    function handleStorage(event: StorageEvent) {
      if (event.key === LOCALE_STORAGE_KEY || event.key === null) {
        void syncPreference(true).catch(console.error);
      }
    }

    function handleReset() {
      void syncPreference(true).catch(console.error);
    }

    void syncPreference(false).catch(console.error);
    window.addEventListener("storage", handleStorage);
    window.addEventListener(LOCALE_RESET_EVENT, handleReset);
    return () => {
      window.removeEventListener("storage", handleStorage);
      window.removeEventListener(LOCALE_RESET_EVENT, handleReset);
    };
  }, [applyPreference, preferredLocale, router]);

  useEffect(() => {
    document.documentElement.lang = selection.locale;
  }, [selection.locale]);

  const setLocale = useCallback(
    async (next: Locale) => {
      if (!(await applyPreference(next))) return false;
      persistLocaleCookie(next);
      try {
        localStorage.setItem(LOCALE_STORAGE_KEY, next);
      } catch {
        /* Storage may be disabled. */
      }
      window.dispatchEvent(new CustomEvent(SETTINGS_CHANGE_EVENT));
      if (readLocaleCookie() === next) router.refresh();
      return true;
    },
    [applyPreference, router]
  );

  const value = useMemo<I18nContextValue>(
    () => ({
      locale: selection.locale,
      isAutoDetected: !selection.preferredLocale,
      setLocale,
      t: selection.messages,
    }),
    [selection, setLocale]
  );

  return <I18nContext value={value}>{children}</I18nContext>;
}

export function useI18n(): I18nContextValue {
  const value = useContext(I18nContext);
  if (!value) throw new Error("useI18n must be used within I18nProvider");
  return value;
}
