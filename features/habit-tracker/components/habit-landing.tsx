"use client";

import { useState } from "react";
import { ArrowRight, Check, Plus } from "lucide-react";
import { ToolFaq } from "@/components/cummon/tool-faq";
import { ToolHeader } from "@/components/cummon/tool-header";
import { ActionButton } from "@/components/ui/action-button";
import { formatMessage } from "@/lib/i18n/format-message";
import shared from "@/styles/shared/toolkit.module.css";
import { habitIcons, templateMeta, type HabitMessages } from "../lib/labels";
import styles from "../styles.module.css";

const starterHabitIndexes = [6, 7, 9] as const;
const calendarBackdrop = [
  0, 1, 2, 1, 0, 1, 0, 1, 2, 3, 2, 1, 0, 1, 2, 1, 2, 3, 2, 1, 0, 1, 2, 3, 2, 3, 2, 1, 2,
  3, 2, 3, 2, 1, 0, 3, 2, 3, 2, 1, 0, 0,
];

export function HabitLanding({
  t,
  ready,
  hasHabits,
  onStart,
  onSetup,
}: {
  t: HabitMessages;
  ready: boolean;
  hasHabits: boolean;
  onStart: () => void;
  onSetup: () => void;
}) {
  const [checked, setChecked] = useState<number[]>([starterHabitIndexes[0]]);
  const completed = checked.length;
  const total = starterHabitIndexes.length;
  const percent = Math.round((completed * 100) / total);
  const copy = t.landing;

  return (
    <>
      <section className={styles.hero}>
        <div className={styles.heroCopy}>
          <ToolHeader title={copy.title} />
          <p className={styles.heroDesc}>{copy.description}</p>
          <div className={styles.actions}>
            <ActionButton variant="primary" disabled={!ready} onClick={onStart}>
              {hasHabits ? copy.resume : copy.start} <ArrowRight aria-hidden="true" />
            </ActionButton>
            {!hasHabits && (
              <ActionButton disabled={!ready} onClick={onSetup}>
                <Plus aria-hidden="true" /> {t.setUpWithSuggestions}
              </ActionButton>
            )}
          </div>
        </div>
        <div className={styles.previewStage}>
          <div className={styles.previewCalendar} aria-hidden="true">
            {calendarBackdrop.map((level, index) => (
              <span key={index} data-level={level}>
                {level === 3 && <Check size={19} strokeWidth={2.5} />}
              </span>
            ))}
          </div>
          <section className={styles.preview} aria-label={copy.preview}>
            <div className={styles.heading}>
              <h2>{copy.preview}</h2>
              <span className={styles.previewCount} aria-live="polite">
                {formatMessage(t.scheduledHabitsCompleted, {
                  completed,
                  scheduled: total,
                })}
              </span>
            </div>
            <div
              className={styles.previewTrack}
              role="progressbar"
              aria-label={copy.preview}
              aria-valuenow={percent}
            >
              <div style={{ width: percent + "%" }} />
            </div>
            <ul className={styles.previewHabits}>
              {starterHabitIndexes.map((index) => {
                const meta = templateMeta[index];
                const Icon = habitIcons[meta.icon];
                const name = t.templates[index].name;
                const done = checked.includes(index);
                return (
                  <li key={index}>
                    <ActionButton
                      className={styles.previewHabit}
                      aria-pressed={done}
                      onClick={() =>
                        setChecked((items) =>
                          done
                            ? items.filter((item) => item !== index)
                            : [...items, index]
                        )
                      }
                    >
                      <span className={styles.habitIcon} data-color={meta.color}>
                        <Icon size={18} aria-hidden="true" />
                      </span>
                      <strong>{name}</strong>
                      <span className={styles.previewCheck} aria-hidden="true">
                        {done && <Check size={15} />}
                      </span>
                    </ActionButton>
                  </li>
                );
              })}
            </ul>
          </section>
        </div>
      </section>
      <ToolFaq title={copy.faqTitle} items={copy.questions} className={shared.panel} />
    </>
  );
}
