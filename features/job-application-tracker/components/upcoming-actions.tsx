"use client";

import { BRAND_COLORS } from "../../../lib/brand-colors.ts";
import { useState } from "react";
import {
  Bell,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  ExternalLink,
  X,
} from "lucide-react";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/dictionaries";

type TrackerCopy = Dictionary["jobApplicationTracker"];
import { parseLocalDate } from "../lib/attention";
import type { AttentionItem } from "../types";
import styles from "../tracker.module.css";

interface UpcomingActionsProps {
  items: AttentionItem[];
  copy: TrackerCopy;
  locale: Locale;
  onOpenApplication: (applicationId: string) => void;
  onMarkFollowUpDone: (applicationId: string) => void;
  onSnoozeFollowUp: (applicationId: string) => void;
  onDismissSuggestion: (applicationId: string) => void;
  onCompleteEvent: (eventId: string) => void;
}

export function UpcomingActions({
  items,
  copy,
  locale,
  onOpenApplication,
  onMarkFollowUpDone,
  onSnoozeFollowUp,
  onDismissSuggestion,
  onCompleteEvent,
}: UpcomingActionsProps) {
  const [collapsed, setCollapsed] = useState(false);

  const kindLabel = (item: AttentionItem): string => {
    switch (item.kind) {
      case "upcoming-interview":
        return copy.upcoming.interview;
      case "assessment-deadline":
        return copy.upcoming.assessmentDeadline;
      case "overdue-assessment":
        return copy.upcoming.overdueAssessment;
      case "offer-deadline":
        return copy.upcoming.offerDeadline;
      case "follow-up-due":
        return copy.upcoming.followUpDue;
      case "follow-up-suggested":
        return copy.upcoming.followUpSuggested;
    }
  };

  const formatDue = (iso: string): string => {
    const d = parseLocalDate(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return new Intl.DateTimeFormat(locale === "id" ? "id-ID" : "en-US", {
      month: "short",
      day: "numeric",
      hour: iso.includes("T") ? "2-digit" : undefined,
      minute: iso.includes("T") ? "2-digit" : undefined,
    }).format(d);
  };

  return (
    <section className={styles.attentionPanel} aria-label={copy.upcoming.title}>
      <div className={styles.attentionHeader}>
        <h2 className={styles.attentionTitle}>
          <Bell size={16} />
          <span>{copy.upcoming.title}</span>
          <span className={styles.columnCount}>{items.length}</span>
        </h2>
        {items.length > 0 && (
          <button
            type="button"
            className={styles.miniBtn}
            onClick={() => setCollapsed((c) => !c)}
            aria-expanded={!collapsed}
          >
            {collapsed ? <ChevronDown size={14} /> : <ChevronUp size={14} />}
          </button>
        )}
      </div>

      {items.length === 0 ? (
        <p className={styles.attentionMeta} style={{ margin: 0 }}>
          {copy.upcoming.empty}
        </p>
      ) : (
        !collapsed && (
          <div className={styles.attentionList}>
            {items.slice(0, 6).map((item) => (
              <div
                key={item.id}
                className={`${styles.attentionCard} ${
                  item.isOverdue ? styles.attentionCardOverdue : ""
                }`}
              >
                <div className={styles.attentionCardTop}>
                  <div>
                    <button
                      type="button"
                      className={styles.attentionCompanyBtn}
                      onClick={() => onOpenApplication(item.applicationId)}
                    >
                      {item.companyName} · {item.jobTitle}
                    </button>
                    <div className={styles.attentionMeta}>
                      {kindLabel(item)}: {item.title} · {formatDue(item.dueAt)}
                      {item.daysSinceApplied !== undefined &&
                        ` (${copy.upcoming.daysAgo.replace("{days}", String(item.daysSinceApplied))})`}
                    </div>
                  </div>
                  <span
                    className={styles.tagPill}
                    style={{
                      background: item.isOverdue
                        ? BRAND_COLORS.error
                        : item.isDeadline
                          ? BRAND_COLORS.lime
                          : BRAND_COLORS.lilac,
                      color: "var(--ink)",
                    }}
                  >
                    {item.isOverdue
                      ? copy.upcoming.overdueBadge
                      : item.isDeadline
                        ? copy.upcoming.deadlineBadge
                        : copy.upcoming.suggestionBadge}
                  </span>
                </div>

                <div className={styles.attentionActions}>
                  <button
                    type="button"
                    className={styles.miniBtn}
                    onClick={() => onOpenApplication(item.applicationId)}
                  >
                    <ExternalLink size={12} />
                    {copy.upcoming.openApp}
                  </button>

                  {item.eventId ? (
                    <button
                      type="button"
                      className={styles.miniBtn}
                      onClick={() => onCompleteEvent(item.eventId!)}
                    >
                      <Check size={12} />
                      {copy.upcoming.markDone}
                    </button>
                  ) : (
                    <>
                      <button
                        type="button"
                        className={styles.miniBtn}
                        onClick={() => onMarkFollowUpDone(item.applicationId)}
                      >
                        <Check size={12} />
                        {copy.upcoming.markDone}
                      </button>
                      <button
                        type="button"
                        className={styles.miniBtn}
                        onClick={() => onSnoozeFollowUp(item.applicationId)}
                      >
                        <Clock size={12} />
                        {copy.upcoming.snooze7d}
                      </button>
                      {item.kind === "follow-up-suggested" && (
                        <button
                          type="button"
                          className={styles.miniBtn}
                          onClick={() => onDismissSuggestion(item.applicationId)}
                        >
                          <X size={12} />
                          {copy.upcoming.dismiss}
                        </button>
                      )}
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        )
      )}
    </section>
  );
}
