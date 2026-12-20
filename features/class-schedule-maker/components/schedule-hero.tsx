"use client";

import { ArrowRight, CalendarDays, FileUp, LayoutTemplate, Plus } from "lucide-react";
import { ToolHeader } from "@/components/cummon/tool-header";
import { ActionButton } from "@/components/ui/action-button";
import { useI18n } from "@/lib/i18n/context";
import { formatMinutes } from "../lib/time";
import type { ScheduleDocument } from "../lib/types";
import styles from "../styles.module.css";

interface ScheduleHeroProps {
  example: ScheduleDocument;
  hasSchedule: boolean;
  onOpenEditor: () => void;
  onCreateNew: () => void;
  onUseTemplate: () => void;
  onImport: () => void;
  onTryExample: () => void;
}

export function ScheduleHero({
  example,
  hasSchedule,
  onOpenEditor,
  onCreateNew,
  onUseTemplate,
  onImport,
  onTryExample,
}: ScheduleHeroProps) {
  const { t } = useI18n();
  const { landing, weekdays } = t.classScheduleMaker;
  const courses = new Map(example.courses.map((course) => [course.id, course]));

  return (
    <section className={`${styles.heroCard} ${styles.noPrint}`}>
      <div className={styles.heroCopy}>
        <ToolHeader title={landing.title} />
        <p className={styles.heroDesc}>{landing.description}</p>
        <div className={styles.heroActions}>
          <ActionButton
            variant="primary"
            onClick={hasSchedule ? onOpenEditor : onTryExample}
          >
            {hasSchedule ? landing.resume : landing.tryExample}
            <ArrowRight aria-hidden="true" />
          </ActionButton>
          <ActionButton onClick={onCreateNew}>
            <Plus aria-hidden="true" /> {landing.create}
          </ActionButton>
          {hasSchedule && (
            <ActionButton onClick={onTryExample}>{landing.tryExample}</ActionButton>
          )}
          <ActionButton onClick={onUseTemplate}>
            <LayoutTemplate aria-hidden="true" /> {landing.templates}
          </ActionButton>
          <ActionButton onClick={onImport}>
            <FileUp aria-hidden="true" /> {landing.import}
          </ActionButton>
        </div>
      </div>

      <div className={styles.heroVisual}>
        <figure className={styles.sampleBoard}>
          <figcaption className={styles.sampleHeader}>
            <span className={styles.sampleIcon}>
              <CalendarDays size={22} aria-hidden="true" />
            </span>
            <span>
              <strong>{landing.preview}</strong>
              <small>{example.settings.name}</small>
            </span>
          </figcaption>
          <div className={styles.sampleWeek}>
            {example.settings.visibleDays.map((day) => (
              <div className={styles.sampleDay} key={day}>
                <span className={styles.sampleDayName} title={weekdays.full[day]}>
                  {weekdays.short[day]}
                </span>
                <ul>
                  {example.sessions
                    .filter((session) => session.day === day)
                    .map((session) => {
                      const course = courses.get(session.courseId);
                      if (!course) return null;
                      return (
                        <li
                          className={styles.sampleClass}
                          key={session.id}
                          style={{ background: course.color }}
                        >
                          <strong>{course.name}</strong>
                          <span>
                            {formatMinutes(session.startMin)}–
                            {formatMinutes(session.endMin)}
                          </span>
                        </li>
                      );
                    })}
                </ul>
              </div>
            ))}
          </div>
        </figure>
      </div>
    </section>
  );
}
