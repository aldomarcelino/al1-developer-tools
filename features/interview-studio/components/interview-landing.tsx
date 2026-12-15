"use client";

import { ArrowRight, ArrowUpRight, ListChecks, Mic, Play } from "lucide-react";
import { ToolFaq } from "@/components/cummon/tool-faq";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import type { StudioTab } from "../types";
import styles from "../styles.module.css";

type StudioDict = Dictionary["interviewStudio"];

export function InterviewLanding({
  t,
  ready,
  hasProjects,
  onStart,
  onTrySample,
  onOpenTab,
}: {
  t: StudioDict;
  ready: boolean;
  hasProjects: boolean;
  onStart: () => void;
  onTrySample: () => void;
  onOpenTab: (tab: StudioTab) => void;
}) {
  const packetItems: Array<{ tab: StudioTab; title: string; sub: string }> = [
    {
      tab: "questions",
      title: t.tabs.questions,
      sub: t.landing.highlights[0],
    },
    {
      tab: "workshop",
      title: `${t.tabs.workshop} & ${t.workshop.tabStories}`,
      sub: t.landing.highlights[1],
    },
    {
      tab: "mock",
      title: t.tabs.mock,
      sub: t.landing.highlights[2],
    },
    {
      tab: "research",
      title: t.tabs.research,
      sub: t.overview.checklistTitle,
    },
  ];

  return (
    <>
      <section className={styles.heroSplit} aria-labelledby="interview-studio-title">
        <div className={styles.heroCopy}>
          <span className={styles.kicker}>
            <Mic size={15} aria-hidden="true" />
            {t.overview.roadmapTitle}
          </span>
          <h1 id="interview-studio-title" className={styles.heroTitle}>
            {t.title}
          </h1>
          <p className={styles.heroLead}>{t.subtitle}</p>
          <div className={styles.actions}>
            <button
              type="button"
              className={styles.primaryBtn}
              disabled={!ready}
              onClick={onStart}
            >
              {hasProjects ? t.landing.resume : t.landing.start}
              <ArrowRight size={16} aria-hidden="true" />
            </button>
            {!hasProjects && (
              <button
                type="button"
                className={styles.secondaryBtn}
                disabled={!ready}
                onClick={onTrySample}
              >
                <Play size={15} aria-hidden="true" />
                {t.landing.trySample}
              </button>
            )}
          </div>
        </div>

        <aside className={styles.packetCard} aria-labelledby="interview-packet-title">
          <header className={styles.packetHeader}>
            <ListChecks size={20} aria-hidden="true" />
            <h2 id="interview-packet-title" className={styles.packetTitle}>
              {t.landing.previewTitle}
            </h2>
          </header>
          <ol className={styles.packetList}>
            {packetItems.map((item, idx) => (
              <li key={item.tab}>
                <button
                  type="button"
                  className={styles.packetItem}
                  disabled={!ready}
                  onClick={() => onOpenTab(item.tab)}
                >
                  <span className={styles.packetNum} aria-hidden="true">
                    {String(idx + 1).padStart(2, "0")}
                  </span>
                  <span className={styles.packetItemCopy}>
                    <strong>{item.title}</strong>
                    <small>{item.sub}</small>
                  </span>
                  <ArrowUpRight size={16} aria-hidden="true" />
                </button>
              </li>
            ))}
          </ol>
        </aside>
      </section>

      <ToolFaq
        title={t.landing.faqTitle}
        items={t.landing.faqs}
        className={styles.faqSection}
      />
    </>
  );
}
