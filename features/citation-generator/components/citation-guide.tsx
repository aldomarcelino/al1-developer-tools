"use client";

import React from "react";
import Link from "next/link";
import { useI18n } from "@/lib/i18n/context";
import styles from "../styles.module.css";

export function CitationGuide() {
  const { t } = useI18n();
  const c = t.citationGenerator.guide;

  return (
    <section className={styles.panel} aria-label={c.aria}>
      <div className={styles.panelHeader}>
        <h2 className={styles.panelTitle}>
          <span className={styles.geoSquare} aria-hidden="true" />
          {c.title}
        </h2>
      </div>

      <div className={styles.faqGrid}>
        <article className={styles.faqCard}>
          <h3>{c.q1}</h3>
          <p>
            <strong>APA 7th</strong>
            {c.a1_1}
            <strong>IEEE</strong>
            {c.a1_2}
            <code>[1]</code>
            {c.a1_3}
            <strong>MLA 9th</strong>
            {c.a1_4}
          </p>
        </article>

        <article className={styles.faqCard}>
          <h3>{c.q2}</h3>
          <p>
            {c.a2_1}
            <strong>{c.a2_bold}</strong>
            {c.a2_2}
            <em>Soekarno</em>
            {c.a2_3}
            <em>Kementerian Pendidikan</em>
            {c.a2_4}
          </p>
        </article>

        <article className={styles.faqCard}>
          <h3>{c.q3}</h3>
          <p>
            {c.a3_1}
            <strong>{c.a3_bold1}</strong>
            {c.a3_2}
            <strong>{c.a3_bold2}</strong>
            {c.a3_3}
            <Link href="/tools/graduation-thesis-planner">{c.a3_link}</Link>.
          </p>
        </article>

        <article className={styles.faqCard}>
          <h3>{c.q4}</h3>
          <p>
            {c.a4_1}
            <code>(Smith, 2024)</code>
            {c.a4_2}
            <code>Smith (2024)</code>.
          </p>
        </article>

        <article className={styles.faqCard}>
          <h3>{c.q5}</h3>
          <p>
            {c.a5_1}
            <Link href="/tools/notes">{c.a5_link}</Link>.
          </p>
        </article>

        <article className={styles.faqCard}>
          <h3>{c.q6}</h3>
          <p>
            {c.a6_1}
            <strong>DOCX</strong>
            {c.a6_2}
            <strong>PDF</strong>, <strong>BibTeX</strong>
            {c.a6_3}
            <Link href="/tools/latex-editor">{c.a6_latex}</Link>,{" "}
            <strong>RIS / CSL-JSON</strong>
            {c.a6_4}
            <Link href="/tools/pomodoro">{c.a6_pomo}</Link>.
          </p>
        </article>
      </div>
    </section>
  );
}
