"use client";

import React from "react";
import Link from "next/link";
import styles from "../styles.module.css";

export function ScheduleGuide() {
  return (
    <section className={`${styles.mainPanel} ${styles.noPrint}`} aria-label="Schedule Guide & FAQ">
      <div className={styles.panelHeader}>
        <h2 className={styles.panelTitle}>
          <span className={styles.geoSquare} aria-hidden="true" />
          Student Guide & FAQ
        </h2>
      </div>

      <div className={styles.faqGrid}>
        <article className={styles.faqCard}>
          <h3>How to create a class schedule</h3>
          <p>
            Click any empty time slot on the weekly calendar or press <strong>Add Class</strong>,
            enter your course name, day, and time, and optionally add room, lecturer, or SKS credits.
          </p>
        </article>

        <article className={styles.faqCard}>
          <h3>How to organize university classes & SKS</h3>
          <p>
            Add multiple weekly sessions under the same course so credits (SKS) are counted once.
            Plan your multi-semester roadmap with our{" "}
            <Link href="/tools/graduation-thesis-planner">Graduation & Thesis Planner</Link>.
          </p>
        </article>

        <article className={styles.faqCard}>
          <h3>How to avoid overlapping classes</h3>
          <p>
            The planner highlights overlapping classes automatically and warns when breaks are
            shorter than your preferred minimum. Use <strong>Compare Schedules</strong> to test
            different KRS combinations side by side.
          </p>
        </article>

        <article className={styles.faqCard}>
          <h3>How to create a class schedule wallpaper</h3>
          <p>
            Open <strong>Export & Share → Wallpaper Studio</strong>, pick your phone preset
            (e.g. 1170 × 2532 or 1080 × 2400), preview lock screen safe areas, and download a crisp
            PNG. Pair it with our <Link href="/tools/pomodoro">Pomodoro Timer</Link> for study blocks.
          </p>
        </article>

        <article className={styles.faqCard}>
          <h3>How to print a weekly timetable</h3>
          <p>
            Go to <strong>Export & Share → Print & PDF</strong>, select A4, A5, A3, or US Letter
            in portrait or landscape, enable grayscale if saving ink, and export a print-ready PDF.
            You can also annotate PDFs in our <Link href="/tools/pdf-editor">PDF Editor</Link>.
          </p>
        </article>

        <article className={styles.faqCard}>
          <h3>How to import into Google or Apple Calendar</h3>
          <p>
            Use <strong>Export & Share → Calendar (ICS)</strong> to download a standard{" "}
            <code>.ics</code> file bounded to your semester dates, then import it into Apple
            Calendar, Google Calendar, or Outlook. Keep class notes in{" "}
            <Link href="/tools/notes">Notes</Link> or shrink exported images with{" "}
            <Link href="/tools/image-compressor">Image Compressor</Link>.
          </p>
        </article>
      </div>
    </section>
  );
}
