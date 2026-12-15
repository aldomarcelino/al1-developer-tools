"use client";

import { useState } from "react";
import {
  ArrowRight,
  CalendarRange,
  Check,
  Clock,
  LayoutTemplate,
  ListOrdered,
  Play,
  Printer,
} from "lucide-react";
import { ToolFaq } from "@/components/cummon/tool-faq";
import { ToolHeader } from "@/components/cummon/tool-header";
import { ActionButton } from "@/components/ui/action-button";
import { formatMessage } from "@/lib/i18n/format-message";
import shared from "@/styles/shared/toolkit.module.css";
import type { PlannerMessages } from "../lib/labels";
import styles from "../styles.module.css";

const BLOCK_META = [
  { color: "orange", endTime: "11:00", duration: "2h" },
  { color: "lilac", endTime: "12:15", duration: "45m" },
  { color: "green", endTime: "15:30", duration: "1h 30m" },
] as const;

const PREVIEW_DAYS = [12, 13, 14, 15, 16] as const;

const SCHEDULE_BLOCKS = [
  { column: 1, row: 2, length: 2, tone: "orange" },
  { column: 1, row: 7, length: 3, tone: "lilac" },
  { column: 2, row: 1, length: 3, tone: "green" },
  { column: 2, row: 9, length: 2, tone: "lime" },
  { column: 3, row: 2, length: 3, tone: "lime" },
  { column: 4, row: 1, length: 2, tone: "lilac" },
  { column: 4, row: 8, length: 3, tone: "orange" },
  { column: 5, row: 3, length: 3, tone: "green" },
  { column: 5, row: 8, length: 2, tone: "lilac" },
] as const;

export function PlannerLanding({
  t,
  ready,
  hasData,
  onStart,
  onOpenTemplates,
  onTrySample,
}: {
  t: PlannerMessages;
  ready: boolean;
  hasData: boolean;
  onStart: () => void;
  onOpenTemplates: () => void;
  onTrySample: () => void;
}) {
  const [checked, setChecked] = useState<number[]>([0]);
  const [activeDay, setActiveDay] = useState(2);
  const blocks = t.landing.previewBlocks;
  const completed = checked.length;
  const total = blocks.length;
  const percent = Math.round((completed * 100) / Math.max(1, total));

  return (
    <>
      <section className={styles.hero}>
        <div className={styles.heroCopy}>
          <ToolHeader title={t.dailyWeeklyPlanner} />
          <p className={styles.heroDesc}>{t.landing.description}</p>

          <div className={styles.actions}>
            <ActionButton variant="primary" disabled={!ready} onClick={onStart}>
              {hasData ? t.landing.resume : t.landing.start}{" "}
              <ArrowRight size={16} aria-hidden="true" />
            </ActionButton>
            {!hasData && (
              <>
                <ActionButton disabled={!ready} onClick={onOpenTemplates}>
                  <LayoutTemplate size={15} aria-hidden="true" />
                  {t.browseTemplates}
                </ActionButton>
                <ActionButton disabled={!ready} onClick={onTrySample}>
                  <Play size={15} aria-hidden="true" />
                  {t.trySamplePlanner}
                </ActionButton>
              </>
            )}
          </div>

          <ul className={styles.heroHighlights} aria-label={t.plannerActions}>
            <li className={styles.heroHighlightItem}>
              <CalendarRange size={15} aria-hidden="true" />
              <span>
                {t.daily} · {t.weekly} · {t.monthly}
              </span>
            </li>
            <li className={styles.heroHighlightItem}>
              <ListOrdered size={15} aria-hidden="true" />
              <span>{t.makeTheseThreeThingsHappen}</span>
            </li>
            <li className={styles.heroHighlightItem}>
              <Printer size={15} aria-hidden="true" />
              <span>{t.printStudio}</span>
            </li>
          </ul>
        </div>

        <div className={styles.previewStage}>
          <div className={styles.scheduleBackdrop} aria-hidden="true">
            <div
              className={styles.scheduleSelectedDay}
              style={{ gridColumn: activeDay + 1 }}
            />
            {SCHEDULE_BLOCKS.map(({ column, row, length, tone }) => (
              <span
                key={`${column}-${row}`}
                className={styles.scheduleBlock}
                data-tone={tone}
                style={{ gridArea: `${row} / ${column} / span ${length}` }}
              />
            ))}
          </div>
          <section className={styles.preview} aria-label={t.landing.preview}>
            <div className={styles.previewTopBar}>
              <div className={styles.previewHeading}>
                <span className={styles.previewDayBadge}>{t.today}</span>
                <h2>{t.landing.preview}</h2>
              </div>
              <div className={styles.previewWeekStrip} role="group" aria-label={t.weekly}>
                {PREVIEW_DAYS.map((dayNum, idx) => (
                  <button
                    key={dayNum}
                    type="button"
                    aria-pressed={activeDay === idx}
                    className={`${styles.previewDayChip} ${
                      activeDay === idx ? styles.previewDayChipActive : ""
                    }`}
                    onClick={() => setActiveDay(idx)}
                  >
                    {dayNum}
                  </button>
                ))}
              </div>
            </div>

            <ul className={styles.previewTimeline}>
              {blocks.map((block, index) => {
                const done = checked.includes(index);
                const meta = BLOCK_META[index % BLOCK_META.length];
                return (
                  <li key={block.time} className={styles.previewSlotRow}>
                    <span className={styles.previewAxisTime}>{block.time}</span>
                    <button
                      type="button"
                      className={styles.previewTimeCard}
                      data-color={meta.color}
                      aria-pressed={done}
                      onClick={() =>
                        setChecked((items) =>
                          done
                            ? items.filter((item) => item !== index)
                            : [...items, index]
                        )
                      }
                    >
                      <span className={styles.previewCardAccent} aria-hidden="true" />
                      <span className={styles.previewCardBody}>
                        <strong className={styles.previewTitle}>{block.title}</strong>
                        <span className={styles.previewCardMeta}>
                          <Clock size={11} aria-hidden="true" />
                          {block.time} – {meta.endTime} · {meta.duration}
                        </span>
                      </span>
                      <span className={styles.previewCheck} aria-hidden="true">
                        {done && <Check size={13} strokeWidth={2.75} />}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>

            <div className={styles.previewFooter}>
              <div className={styles.previewWorkloadLabel}>
                <span>{t.workload}</span>
                <span className={styles.previewCount} aria-live="polite">
                  {formatMessage(t.landing.blocksCompleted, { completed, total })}
                </span>
              </div>
              <div
                className={styles.previewTrack}
                role="progressbar"
                aria-label={t.landing.preview}
                aria-valuenow={percent}
              >
                <div style={{ width: `${percent}%` }} />
              </div>
            </div>
          </section>
        </div>
      </section>

      <ToolFaq
        title={t.plannerQA}
        items={t.seoSections.map(({ title, body }) => ({
          question: title,
          answer: body,
        }))}
        className={shared.panel}
      />
    </>
  );
}
