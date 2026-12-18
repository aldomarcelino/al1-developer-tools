"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { ActionButton } from "@/components/ui/action-button";
import {
  getAnalyticsConsent,
  setAnalyticsConsent,
  subscribeAnalyticsConsent,
} from "@/lib/browser/analytics-consent";
import { useI18n } from "@/lib/i18n/context";
import styles from "./analytics-preferences.module.css";

const serverSnapshot = () => "pending" as const;

export function useAnalyticsConsent() {
  return useSyncExternalStore<ReturnType<typeof getAnalyticsConsent> | "pending">(
    subscribeAnalyticsConsent,
    getAnalyticsConsent,
    serverSnapshot
  );
}

export function AnalyticsPreferences({ banner = false }: { banner?: boolean }) {
  const { t } = useI18n();
  const copy = t.analytics;
  const consent = useAnalyticsConsent();
  if (banner && consent !== "undecided") return null;

  const labelId = banner ? "analytics-banner-title" : "analytics-settings-title";

  return (
    <section
      id={banner ? undefined : "analytics"}
      className={banner ? styles.banner : styles.settings}
      aria-labelledby={labelId}
    >
      <div>
        <h2 id={labelId}>{copy.title}</h2>
        <p>{copy.description}</p>
        <Link href="/privacy#analytics">{copy.privacyPolicy}</Link>
      </div>
      <div className={styles.actions}>
        <ActionButton
          size="sm"
          aria-pressed={banner ? undefined : consent === "denied"}
          onClick={() => setAnalyticsConsent("denied")}
        >
          {copy.decline}
        </ActionButton>
        <ActionButton
          size="sm"
          aria-pressed={banner ? undefined : consent === "granted"}
          onClick={() => setAnalyticsConsent("granted")}
        >
          {copy.allow}
        </ActionButton>
      </div>
    </section>
  );
}
