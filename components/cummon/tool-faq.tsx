"use client";

import type { ReactNode } from "react";
import { Accordion } from "@/components/ui/accordion";
import styles from "./tool-faq.module.css";

export interface ToolFaqItem {
  id?: string;
  question: string;
  answer: ReactNode;
}

export interface ToolFaqProps {
  title: string;
  items: readonly ToolFaqItem[];
  className?: string;
}

/**
 * Reusable Q&A accordion section with Geometric Minimalism header.
 */
export function ToolFaq({ title, items, className = "" }: ToolFaqProps) {
  if (items.length === 0) return null;

  return (
    <section
      className={[styles.section, className].filter(Boolean).join(" ")}
      aria-label={title}
    >
      <div className={styles.header}>
        <h2 className={styles.title}>
          <span className={styles.accent} aria-hidden="true" />
          <span>{title}</span>
        </h2>
      </div>
      <div className={styles.list}>
        {items.map((item, idx) => (
          <Accordion
            key={item.id ?? `${item.question}-${idx}`}
            title={item.question}
            variant="section"
          >
            <div className={styles.answer}>{item.answer}</div>
          </Accordion>
        ))}
      </div>
    </section>
  );
}
