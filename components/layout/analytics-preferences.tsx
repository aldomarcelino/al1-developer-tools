"use client";

import { X } from "lucide-react";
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
  if (banner) {
    if (consent !== "undecided") return null;
    return (
      <section className={styles.banner} aria-labelledby="analytics-banner-title">
        <h2 id="analytics-banner-title">{copy.title}</h2>
        <ActionButton
          className={styles.close}
          size="sm"
          variant="ghost"
          iconOnly
          aria-label={copy.close}
          onClick={() => setAnalyticsConsent("denied")}
        >
          <X size={16} aria-hidden="true" />
        </ActionButton>
        <p>
          {copy.prompt} <Link href="/privacy#analytics">{copy.privacyPolicy}</Link>
        </p>
        <form
          className={styles.choices}
          onSubmit={(event) => {
            event.preventDefault();
            const choice = new FormData(event.currentTarget).get("analytics");
            setAnalyticsConsent(choice === "granted" ? "granted" : "denied");
          }}
        >
          <label>
            <input type="checkbox" name="analytics" value="granted" defaultChecked />
            {copy.agreement}
          </label>
          <ActionButton type="submit" variant="primary" size="sm">
            {copy.save}
          </ActionButton>
        </form>
      </section>
    );
  }

  const labelId = "analytics-settings-title";

  return (
    <section id="analytics" className={styles.settings} aria-labelledby={labelId}>
      <div>
        <h2 id={labelId}>{copy.title}</h2>
        <p>{copy.description}</p>
        <Link href="/privacy#analytics">{copy.privacyPolicy}</Link>
      </div>
      <div className={styles.actions}>
        <ActionButton
          size="sm"
          aria-pressed={consent === "denied"}
          onClick={() => setAnalyticsConsent("denied")}
        >
          {copy.decline}
        </ActionButton>
        <ActionButton
          size="sm"
          aria-pressed={consent === "granted"}
          onClick={() => setAnalyticsConsent("granted")}
        >
          {copy.allow}
        </ActionButton>
      </div>
    </section>
  );
}
