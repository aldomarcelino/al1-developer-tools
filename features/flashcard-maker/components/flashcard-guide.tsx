"use client";

import React from "react";
import Link from "next/link";
import { useI18n } from "@/lib/i18n/context";
import styles from "../styles.module.css";

const copyByLocale = {
  en: {
    aria: "Study Science & Flashcard Guide",
    title: "How to Get More Out of Flashcards",
    c1Title: "Active Recall Beats Re-Reading",
    c1Body:
      "Reading notes feels fluent, but pulling an answer from memory before flipping strengthens neural retrieval pathways. Say or type the answer first, then flip to check yourself.",
    c2Title: "Why Spaced Repetition Works",
    c2Body:
      "Ramupod uses deterministic SM-2 scheduling: cards you miss reset to short minute-level intervals, while cards you recall easily stretch from days to weeks so you spend time only where it matters.",
    c3Title: "Keep One Idea Per Card",
    c3Body1:
      "Short, atomic prompts prevent false confidence. For formulas, dates, or definitions in context, switch the card type to Cloze Deletion using ",
    c3Body2: " syntax.",
    c4Title: "Free Practice vs Review Mode",
    c4Body:
      "Use Spaced Review for daily memory maintenance. Before an exam, use Free Practice or Cram Mode to drill all cards without distorting your long-term SM-2 intervals.",
    c5Title: "Duplex Printable PDFs & Anki TSV",
    c5Body:
      "Print physical index cards with mirrored duplex alignment for long-edge or short-edge printers, or export your deck to CSV, JSON backup, or Anki-ready TSV anytime with zero account lock-in.",
    c6Title: "Pair With Your Study Workflow",
    c6_1: "Combine focused card blocks with the ",
    c6_pomo: "Pomodoro Timer",
    c6_2: ", plan weekly blocks in the ",
    c6_sched: "Class Schedule Maker",
    c6_3: ", track theses in ",
    c6_thesis: "Thesis Planner",
    c6_4: ", format sources in ",
    c6_cite: "Citation Generator",
    c6_5: ", build consistency with ",
    c6_habit: "Habit Tracker",
    c6_6: ", and draft summaries in ",
    c6_notes: "Notes",
  },
  id: {
    aria: "Panduan Sains Belajar & Flashcard",
    title: "Cara Memaksimalkan Belajar dengan Flashcard",
    c1Title: "Mengingat Aktif Lebih Efektif daripada Membaca Ulang",
    c1Body:
      "Membaca catatan memang terasa lancar, tetapi menarik jawaban dari ingatan sebelum membalik kartu jauh lebih kuat melatih daya ingat. Ucapkan atau ketik jawabannya dulu, baru balik kartu untuk mengecek.",
    c2Title: "Mengapa Spaced Repetition Bekerja",
    c2Body:
      "Ramupod menggunakan penjadwalan SM-2 deterministik: kartu yang salah diulang dalam hitungan menit, sedangkan kartu yang mudah diingat dijadwalkan ulang beberapa hari hingga minggu kemudian agar waktu belajar lebih fokus.",
    c3Title: "Satu Ide untuk Satu Kartu",
    c3Body1:
      "Pertanyaan singkat mencegah rasa percaya diri palsu. Untuk rumus, tanggal, atau definisi dalam konteks kalimat, ubah tipe kartu ke Isian Rumpang (Cloze) dengan sintaks ",
    c3Body2: ".",
    c4Title: "Latihan Bebas vs Mode Ulasan",
    c4Body:
      "Gunakan Ulasan Terjadwal untuk menjaga ingatan harian. Menjelang ujian, pakai Latihan Bebas untuk melatih semua kartu tanpa mengacaukan jadwal SM-2 jangka panjang Anda.",
    c5Title: "PDF Cetak Bolak-Balik & TSV Anki",
    c5Body:
      "Cetak kartu fisik dengan perataan bolak-balik (duplex) untuk printer tepi panjang maupun pendek, atau ekspor dek ke CSV, cadangan JSON, maupun TSV siap pakai untuk Anki kapan saja.",
    c6Title: "Padukan dengan Alur Belajar Anda",
    c6_1: "Kombinasikan sesi kartu dengan ",
    c6_pomo: "Timer Pomodoro",
    c6_2: ", atur jadwal mingguan di ",
    c6_sched: "Pembuat Jadwal Kuliah",
    c6_3: ", pantau skripsi di ",
    c6_thesis: "Perencana Skripsi",
    c6_4: ", rapikan referensi di ",
    c6_cite: "Generator Sitasi",
    c6_5: ", bangun konsistensi dengan ",
    c6_habit: "Pelacak Kebiasaan",
    c6_6: ", dan tulis ringkasan di ",
    c6_notes: "Catatan",
  },
} as const;

export function FlashcardGuide() {
  const { locale } = useI18n();
  const c = copyByLocale[locale];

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
