"use client";

import Link from "next/link";
import { ToolFaq } from "@/components/cummon/tool-faq";
import { useI18n } from "@/lib/i18n/context";
import styles from "../styles.module.css";

export function ScheduleGuide() {
  const { t } = useI18n();
  const g = t.classScheduleMaker.guide;

  return (
    <ToolFaq
      className={`${styles.mainPanel} ${styles.noPrint}`}
      title={g.heading}
      items={[
        {
          question: g.q1Title,
          answer: (
            <>
              {g.q1BodyPrefix}
              <strong>{g.q1BodyCta}</strong>
              {g.q1BodySuffix}
            </>
          ),
        },
        {
          question: g.q2Title,
          answer: (
            <>
              {g.q2BodyPrefix}
              <Link href="/tools/graduation-thesis-planner">{g.q2Link}</Link>
              {g.q2BodySuffix}
            </>
          ),
        },
        {
          question: g.q3Title,
          answer: (
            <>
              {g.q3BodyPrefix}
              <strong>{g.q3BodyCta}</strong>
              {g.q3BodySuffix}
            </>
          ),
        },
        {
          question: g.q4Title,
          answer: (
            <>
              {g.q4BodyPrefix}
              <strong>{g.q4BodyCta}</strong>
              {g.q4BodySuffix}
              <Link href="/tools/pomodoro">{g.q4Link}</Link>
              {g.q4BodyEnd}
            </>
          ),
        },
        {
          question: g.q5Title,
          answer: (
            <>
              {g.q5BodyPrefix}
              <strong>{g.q5BodyCta}</strong>
              {g.q5BodySuffix}
              <Link href="/tools/pdf-editor">{g.q5Link}</Link>
              {g.q5BodyEnd}
            </>
          ),
        },
        {
          question: g.q6Title,
          answer: (
            <>
              {g.q6BodyPrefix}
              <strong>{g.q6BodyCta}</strong>
              {g.q6BodySuffix}
              <Link href="/tools/notes">{g.q6Link1}</Link>
              {g.q6BodyMid}
              <Link href="/tools/image-compressor">{g.q6Link2}</Link>
              {g.q6BodyEnd}
            </>
          ),
        },
      ]}
    />
  );
}
