"use client";

import React from "react";
import Link from "next/link";
import { useI18n } from "@/lib/i18n/context";
import styles from "../styles.module.css";

export function ScheduleGuide() {
  const { t } = useI18n();
  const g = t.classScheduleMaker.guide;

  return (
    <section className={`${styles.mainPanel} ${styles.noPrint}`} aria-label={g.ariaLabel}>
      <div className={styles.panelHeader}>
        <h2 className={styles.panelTitle}>
          <span className={styles.geoSquare} aria-hidden="true" />
          {g.heading}
        </h2>
      </div>

      <div className={styles.faqGrid}>
        <article className={styles.faqCard}>
          <h3>{g.q1Title}</h3>
          <p>
            {g.q1BodyPrefix}
            <strong>{g.q1BodyCta}</strong>
            {g.q1BodySuffix}
          </p>
        </article>

        <article className={styles.faqCard}>
          <h3>{g.q2Title}</h3>
          <p>
            {g.q2BodyPrefix}
            <Link href="/tools/graduation-thesis-planner">{g.q2Link}</Link>
            {g.q2BodySuffix}
          </p>
        </article>

        <article className={styles.faqCard}>
          <h3>{g.q3Title}</h3>
          <p>
            {g.q3BodyPrefix}
            <strong>{g.q3BodyCta}</strong>
            {g.q3BodySuffix}
          </p>
        </article>

        <article className={styles.faqCard}>
          <h3>{g.q4Title}</h3>
          <p>
            {g.q4BodyPrefix}
            <strong>{g.q4BodyCta}</strong>
            {g.q4BodySuffix}
            <Link href="/tools/pomodoro">{g.q4Link}</Link>
            {g.q4BodyEnd}
          </p>
        </article>

        <article className={styles.faqCard}>
          <h3>{g.q5Title}</h3>
          <p>
            {g.q5BodyPrefix}
            <strong>{g.q5BodyCta}</strong>
            {g.q5BodySuffix}
            <Link href="/tools/pdf-editor">{g.q5Link}</Link>
            {g.q5BodyEnd}
          </p>
        </article>

        <article className={styles.faqCard}>
          <h3>{g.q6Title}</h3>
          <p>
            {g.q6BodyPrefix}
            <strong>{g.q6BodyCta}</strong>
            {g.q6BodySuffix}
            <Link href="/tools/notes">{g.q6Link1}</Link>
            {g.q6BodyMid}
            <Link href="/tools/image-compressor">{g.q6Link2}</Link>
            {g.q6BodyEnd}
          </p>
        </article>
      </div>
    </section>
  );
}
