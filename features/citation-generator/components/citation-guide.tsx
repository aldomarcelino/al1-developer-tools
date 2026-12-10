"use client";

import React from "react";
import Link from "next/link";
import { useI18n } from "@/lib/i18n/context";
import styles from "../styles.module.css";

const copyByLocale = {
  en: {
    aria: "Citation Guide & FAQ",
    title: "Academic Referencing Guide & FAQ",
    q1: "APA 7 vs IEEE vs MLA 9: Which style should I use?",
    a1_1: " is standard for psychology, education, economics, and most Indonesian university theses. ",
    a1_2: " uses numbered brackets ",
    a1_3: " and is standard for engineering and computer science. ",
    a1_4: " is common in literature and humanities.",
    q2: "How are Indonesian single-name authors handled?",
    a2_1: "Enable ",
    a2_bold: "Single name or organization",
    a2_2: " next to any author to keep mononyms (e.g., ",
    a2_3: ") or institutional names (e.g., ",
    a2_4: ") intact instead of splitting them into first and last names.",
    q3: "How do I cite Indonesian laws, skripsi, or reports?",
    a3_1: "Select ",
    a3_bold1: "Government Regulation / Law (UU/PP)",
    a3_2: " or ",
    a3_bold2: "Thesis / Skripsi",
    a3_3: " in the Source Type dropdown, enter the title, year, and issuing institution. Plan your full thesis milestones with our ",
    a3_link: "Graduation & Thesis Planner",
    q4: "What is the difference between parenthetical and narrative citations?",
    a4_1: "Parenthetical citations place the author and year in parentheses at the end of a clause, like ",
    a4_2: ". Narrative citations integrate the author into the sentence, like ",
    q5: "Does valid formatting mean a source is verified?",
    a5_1: "No. CSL formatting only guarantees punctuation and ordering rules. Always verify author names, publication years, DOIs, and claims against the original paper. Keep your literature notes organized in ",
    a5_link: "Notes",
    q6: "Can I export to Word, LaTeX, Zotero, or Mendeley?",
    a6_1: "Yes. Export a formatted ",
    a6_2: " (with hanging indents), ",
    a6_3: " for our ",
    a6_latex: "LaTeX Editor",
    a6_4: " for Zotero and Mendeley. Stay focused during writing sessions with our ",
    a6_pomo: "Pomodoro Timer",
  },
  id: {
    aria: "Panduan Sitasi & FAQ",
    title: "Panduan Referensi Akademik & FAQ",
    q1: "APA 7 vs IEEE vs MLA 9: Gaya mana yang sebaiknya saya pakai?",
    a1_1: " adalah standar untuk psikologi, pendidikan, ekonomi, dan sebagian besar skripsi di universitas Indonesia. ",
    a1_2: " menggunakan tanda kurung siku bernomor ",
    a1_3: " dan umum dipakai di bidang teknik serta ilmu komputer. ",
    a1_4: " lazim digunakan pada bidang sastra dan humaniora.",
    q2: "Bagaimana penulisan penulis Indonesia dengan satu kata nama?",
    a2_1: "Aktifkan opsi ",
    a2_bold: "Nama tunggal atau organisasi",
    a2_2: " di samping nama penulis agar mononim (mis. ",
    a2_3: ") atau nama lembaga (mis. ",
    a2_4: ") tetap utuh dan tidak terpotong menjadi nama depan dan belakang.",
    q3: "Bagaimana cara mensitasi UU/PP, skripsi, atau laporan resmi Indonesia?",
    a3_1: "Pilih ",
    a3_bold1: "Peraturan Pemerintah / UU (UU/PP)",
    a3_2: " atau ",
    a3_bold2: "Skripsi / Tesis / Disertasi",
    a3_3: " pada pilihan Jenis Sumber, lalu isi judul, tahun, dan institusi penerbitnya. Rencanakan jadwal skripsi Anda dengan ",
    a3_link: "Perencana Kelulusan & Skripsi",
    q4: "Apa bedanya sitasi parentetik dan naratif?",
    a4_1: "Sitasi parentetik menempatkan penulis dan tahun di dalam tanda kurung di akhir klausa, seperti ",
    a4_2: ". Sitasi naratif menyatukan nama penulis ke dalam kalimat, seperti ",
    q5: "Apakah format yang rapi berarti sumbernya otomatis terverifikasi?",
    a5_1: "Tidak. Pemformatan CSL hanya menjamin aturan tanda baca dan urutan. Selalu periksa ulang nama penulis, tahun terbit, DOI, dan isi klaim pada naskah aslinya. Simpan catatan literatur Anda dengan rapi di ",
    a5_link: "Catatan",
    q6: "Bisakah hasil sitasi diekspor ke Word, LaTeX, Zotero, atau Mendeley?",
    a6_1: "Ya. Ekspor ke ",
    a6_2: " (sudah termasuk indentasi menggantung), ",
    a6_3: " untuk ",
    a6_latex: "Editor LaTeX",
    a6_4: " untuk Zotero dan Mendeley. Jaga fokus saat menulis dengan ",
    a6_pomo: "Timer Pomodoro",
  },
} as const;

export function CitationGuide() {
  const { locale } = useI18n();
  const c = copyByLocale[locale];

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
