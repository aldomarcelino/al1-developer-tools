"use client";

import React from "react";
import Link from "next/link";
import { useI18n } from "@/lib/i18n/context";
import styles from "../styles.module.css";

export function FlashcardGuide() {
  const { t } = useI18n();
  const c = t.flashcardMaker.guide;

  return (
    <section className={styles.panel} aria-label={c.aria}>
      <div className={styles.panelHeader}>
        <h2 className={styles.panelTitle}>
          <span className={styles.geoSquare} style={{ background: "var(--palette-green)" }} />
          {c.title}
        </h2>
      </div>

      <div className={styles.faqGrid}>
        <article className={styles.faqCard}>
          <h3>{c.c1Title}</h3>
          <p>{c.c1Body}</p>
        </article>

        <article className={styles.faqCard}>
          <h3>{c.c2Title}</h3>
          <p>{c.c2Body}</p>
        </article>

        <article className={styles.faqCard}>
          <h3>{c.c3Title}</h3>
          <p>
            {c.c3Body1}
            <code>{"{{c1::answer}}"}</code>
            {c.c3Body2}
          </p>
        </article>

        <article className={styles.faqCard}>
          <h3>{c.c4Title}</h3>
          <p>{c.c4Body}</p>
        </article>

        <article className={styles.faqCard}>
          <h3>{c.c5Title}</h3>
          <p>{c.c5Body}</p>
        </article>

        <article className={styles.faqCard}>
          <h3>{c.c6Title}</h3>
          <p>
            {c.c6_1}
            <Link href="/tools/pomodoro">{c.c6_pomo}</Link>
            {c.c6_2}
            <Link href="/tools/class-schedule-maker">{c.c6_sched}</Link>
            {c.c6_3}
            <Link href="/tools/graduation-thesis-planner">{c.c6_thesis}</Link>
            {c.c6_4}
            <Link href="/tools/citation-generator">{c.c6_cite}</Link>
            {c.c6_5}
            <Link href="/tools/habit-tracker">{c.c6_habit}</Link>
            {c.c6_6}
            <Link href="/tools/notes">{c.c6_notes}</Link>.
          </p>
        </article>
      </div>
    </section>
  );
}
