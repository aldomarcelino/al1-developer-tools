"use client";

import React from "react";
import Link from "next/link";
import styles from "../styles.module.css";

export function CitationGuide() {
  return (
    <section className={styles.panel} aria-label="Citation Guide & FAQ">
      <div className={styles.panelHeader}>
        <h2 className={styles.panelTitle}>
          <span className={styles.geoSquare} aria-hidden="true" />
          Academic Referencing Guide & FAQ
        </h2>
      </div>

      <div className={styles.faqGrid}>
        <article className={styles.faqCard}>
          <h3>APA 7 vs IEEE vs MLA 9: Which style should I use?</h3>
          <p>
            <strong>APA 7th</strong> is standard for psychology, education, economics, and
            most Indonesian university theses. <strong>IEEE</strong> uses numbered
            brackets <code>[1]</code> and is standard for engineering and computer
            science. <strong>MLA 9th</strong> is common in literature and humanities.
          </p>
        </article>

        <article className={styles.faqCard}>
          <h3>How are Indonesian single-name authors handled?</h3>
          <p>
            Enable <strong>Single name or organization</strong> next to any author to keep
            mononyms (e.g., <em>Soekarno</em>) or institutional names (e.g.,{" "}
            <em>Kementerian Pendidikan</em>) intact instead of splitting them into first
            and last names.
          </p>
        </article>

        <article className={styles.faqCard}>
          <h3>How do I cite Indonesian laws, skripsi, or reports?</h3>
          <p>
            Select <strong>Government Regulation / Law (UU/PP)</strong> or{" "}
            <strong>Thesis / Skripsi</strong> in the Source Type dropdown, enter the
            title, year, and issuing institution. Plan your full thesis milestones with
            our{" "}
            <Link href="/tools/graduation-thesis-planner">
              Graduation & Thesis Planner
            </Link>
            .
          </p>
        </article>

        <article className={styles.faqCard}>
          <h3>What is the difference between parenthetical and narrative citations?</h3>
          <p>
            Parenthetical citations place the author and year in parentheses at the end of
            a clause, like <code>(Smith, 2024)</code>. Narrative citations integrate the
            author into the sentence, like <code>Smith (2024)</code>.
          </p>
        </article>

        <article className={styles.faqCard}>
          <h3>Does valid formatting mean a source is verified?</h3>
          <p>
            No. CSL formatting only guarantees punctuation and ordering rules. Always
            verify author names, publication years, DOIs, and claims against the original
            paper. Keep your literature notes organized in{" "}
            <Link href="/tools/notes">Notes</Link>.
          </p>
        </article>

        <article className={styles.faqCard}>
          <h3>Can I export to Word, LaTeX, Zotero, or Mendeley?</h3>
          <p>
            Yes. Export a formatted <strong>DOCX</strong> (with hanging indents),{" "}
            <strong>PDF</strong>, <strong>BibTeX</strong> for our{" "}
            <Link href="/tools/latex-editor">LaTeX Editor</Link>, or{" "}
            <strong>RIS / CSL-JSON</strong> for Zotero and Mendeley. Stay focused during
            writing sessions with our <Link href="/tools/pomodoro">Pomodoro Timer</Link>.
          </p>
        </article>
      </div>
    </section>
  );
}
