"use client";

import React from "react";
import Link from "next/link";
import { useI18n } from "@/lib/i18n/context";
import styles from "../styles.module.css";

export function RealCostGuide() {
  const { t } = useI18n();
  const c = t.realCostCalculator.guide;

  return (
    <section className={styles.panel} aria-label={c.ariaLabel}>
      <div className={styles.panelHeader}>
        <h2 className={styles.panelTitle}>
          <span className={styles.geoSquare} aria-hidden="true" />
          {c.title}
        </h2>
      </div>

      <div className={styles.faqGrid}>
        <article className={styles.faqCard}>
          <h3>{c.q1Title}</h3>
          <p>{c.q1Body}</p>
        </article>

        <article className={styles.faqCard}>
          <h3>{c.q2Title}</h3>
          <p>{c.q2Body}</p>
        </article>

        <article className={styles.faqCard}>
          <h3>{c.q3Title}</h3>
          <p>
            {c.q3Prefix}
            <Link href="/tools/percentage-calculator">{c.q3Link}</Link>
            {c.q3Suffix}
          </p>
        </article>

        <article className={styles.faqCard}>
          <h3>{c.q4Title}</h3>
          <p>{c.q4Body}</p>
        </article>

        <article className={styles.faqCard}>
          <h3>{c.q5Title}</h3>
          <p>
            {c.q5Prefix}
            <Link href="/tools/unit-converter">{c.q5Link}</Link>
            {c.q5Suffix}
          </p>
        </article>

        <article className={styles.faqCard}>
          <h3>{c.q6Title}</h3>
          <p>
            {c.q6Prefix}
            <Link href="/tools/notes">{c.q6NotesLink}</Link>
            {c.q6Middle}
            <Link href="/tools/invoice-generator">{c.q6InvoiceLink}</Link>
            {c.q6Suffix}
          </p>
        </article>
      </div>
    </section>
  );
}
