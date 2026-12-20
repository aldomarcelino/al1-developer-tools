"use client";

import Link from "next/link";
import { ToolFaq } from "@/components/cummon/tool-faq";
import { useI18n } from "@/lib/i18n/context";
import styles from "../styles.module.css";

export function FlashcardGuide() {
  const { t } = useI18n();
  const c = t.flashcardMaker.guide;

  return (
    <ToolFaq
      title={c.title}
      className={styles.panel}
      items={[
        { question: c.c1Title, answer: c.c1Body },
        { question: c.c2Title, answer: c.c2Body },
        {
          question: c.c3Title,
          answer: (
            <>
              {c.c3Body1}
              <code>{"{{c1::answer}}"}</code>
              {c.c3Body2}
            </>
          ),
        },
        { question: c.c4Title, answer: c.c4Body },
        { question: c.c5Title, answer: c.c5Body },
        {
          question: c.c6Title,
          answer: (
            <>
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
            </>
          ),
        },
      ]}
    />
  );
}
