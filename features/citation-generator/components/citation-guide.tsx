"use client";

import Link from "next/link";
import { ToolFaq } from "@/components/cummon/tool-faq";
import { useI18n } from "@/lib/i18n/context";
import styles from "../styles.module.css";

export function CitationGuide() {
  const { t } = useI18n();
  const c = t.citationGenerator.guide;

  return (
    <ToolFaq
      title={c.title}
      className={styles.guideSection}
      items={[
        {
          id: "citation-faq-1",
          question: c.q1,
          answer: (
            <>
              <strong>APA 7th</strong>
              {c.a1_1}
              <strong>IEEE</strong>
              {c.a1_2}
              <code>[1]</code>
              {c.a1_3}
              <strong>MLA 9th</strong>
              {c.a1_4}
            </>
          ),
        },
        {
          id: "citation-faq-2",
          question: c.q2,
          answer: (
            <>
              {c.a2_1}
              <strong>{c.a2_bold}</strong>
              {c.a2_2}
              <em>Soekarno</em>
              {c.a2_3}
              <em>Kementerian Pendidikan</em>
              {c.a2_4}
            </>
          ),
        },
        {
          id: "citation-faq-3",
          question: c.q3,
          answer: (
            <>
              {c.a3_1}
              <strong>{c.a3_bold1}</strong>
              {c.a3_2}
              <strong>{c.a3_bold2}</strong>
              {c.a3_3}
              <Link href="/tools/graduation-thesis-planner">{c.a3_link}</Link>.
            </>
          ),
        },
        {
          id: "citation-faq-4",
          question: c.q4,
          answer: (
            <>
              {c.a4_1}
              <code>(Smith, 2024)</code>
              {c.a4_2}
              <code>Smith (2024)</code>.
            </>
          ),
        },
        {
          id: "citation-faq-5",
          question: c.q5,
          answer: (
            <>
              {c.a5_1}
              <Link href="/tools/notes">{c.a5_link}</Link>.
            </>
          ),
        },
        {
          id: "citation-faq-6",
          question: c.q6,
          answer: (
            <>
              {c.a6_1}
              <strong>DOCX</strong>
              {c.a6_2}
              <strong>PDF</strong>, <strong>BibTeX</strong>
              {c.a6_3}
              <Link href="/tools/latex-editor">{c.a6_latex}</Link>,{" "}
              <strong>RIS / CSL-JSON</strong>
              {c.a6_4}
              <Link href="/tools/pomodoro">{c.a6_pomo}</Link>.
            </>
          ),
        },
      ]}
    />
  );
}
