"use client";

import React from "react";
import { AlertTriangle, Monitor, Laptop } from "lucide-react";
import { useI18n } from "@/lib/i18n/context";
import styles from "../styles.module.css";

const copyByLocale = {
  en: {
    heading: "Screen Capture Not Supported in This Browser",
    hint: "Mobile browsers (such as iOS Safari or Android Chrome) typically restrict screen recording. Please open Ramupod on a desktop browser such as Google Chrome, Microsoft Edge, Mozilla Firefox, or macOS Safari.",
    chromeEdge: "Desktop Chrome / Edge",
    safariFirefox: "Desktop Safari / Firefox",
  },
  id: {
    heading: "Perekaman Layar Tidak Didukung di Browser Ini",
    hint: "Browser seluler (seperti iOS Safari atau Android Chrome) umumnya membatasi fitur rekam layar. Silakan buka Ramupod di browser desktop seperti Google Chrome, Microsoft Edge, Mozilla Firefox, atau macOS Safari.",
    chromeEdge: "Chrome / Edge Desktop",
    safariFirefox: "Safari / Firefox Desktop",
  },
} as const;

export function BrowserCompatBanner() {
  const { locale } = useI18n();
  const copy = copyByLocale[locale];
  return (
    <div className={styles.compatBanner} role="alert">
      <div className={styles.compatIconWrap}>
        <AlertTriangle size={24} />
      </div>
      <div className={styles.compatContent}>
        <h3>{copy.heading}</h3>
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
        <p className={styles.compatHint}>{copy.hint}</p>
        <div className={styles.compatBadges}>
          <span className={styles.compatTag}>
            <Monitor size={14} /> {copy.chromeEdge}
          </span>
          <span className={styles.compatTag}>
            <Laptop size={14} /> {copy.safariFirefox}
          </span>
        </div>
      </div>
    </div>
  );
}
