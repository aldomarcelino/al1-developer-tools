"use client";

import React from "react";
import { AlertTriangle, Monitor, Laptop } from "lucide-react";
import { useI18n } from "@/lib/i18n/context";
import styles from "../styles.module.css";

export function BrowserCompatBanner() {
  const { locale, t } = useI18n();
  const c = t.screenRecorder.browserCompat;
  return (
    <div className={styles.compatBanner} role="alert">
      <div className={styles.compatIconWrap}>
        <AlertTriangle size={24} />
      </div>
      <div className={styles.compatContent}>
        <h3>{c.heading}</h3>
        {locale === "id" ? (
          <p>
            Browser atau perangkat Anda saat ini tidak mendukung Screen Capture API (
            <code>getDisplayMedia</code>).
          </p>
        ) : (
          <p>
            Your current browser or device environment does not support the Screen Capture
            API (<code>getDisplayMedia</code>).
          </p>
        )}
        <p className={styles.compatHint}>{c.hint}</p>
        <div className={styles.compatBadges}>
          <span className={styles.compatTag}>
            <Monitor size={14} /> {c.chromeEdge}
          </span>
          <span className={styles.compatTag}>
            <Laptop size={14} /> {c.safariFirefox}
          </span>
        </div>
      </div>
    </div>
  );
}
