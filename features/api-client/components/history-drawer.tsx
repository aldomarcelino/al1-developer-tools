"use client";

import React from "react";
import { Clock, Trash2 } from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import { useI18n } from "@/lib/i18n/context";
import type { HistoryEntry, HttpMethod } from "../lib/types";
import styles from "../styles.module.css";

function methodClass(method: HttpMethod): string {
  switch (method) {
    case "GET":
      return styles.methodGet;
    case "POST":
      return styles.methodPost;
    case "PUT":
      return styles.methodPut;
    case "PATCH":
      return styles.methodPatch;
    case "DELETE":
      return styles.methodDelete;
    default:
      return styles.methodOther;
  }
}

function formatShortTime(ts: number): string {
  try {
    return new Date(ts).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  } catch {
    return "";
  }
}

export interface HistoryDrawerProps {
  entries: HistoryEntry[];
  onRestore: (entry: HistoryEntry) => void;
  onDelete: (id: string) => void;
  onClearAll: () => void;
}

export function HistoryDrawer({
  entries,
  onRestore,
  onDelete,
  onClearAll,
}: HistoryDrawerProps) {
  const { t } = useI18n();
  const h = t.apiClient.history;

  return (
    <section className={styles.historyPanel} aria-label={h.ariaLabel}>
      <div className={styles.historyHeader}>
        <h2 className={styles.historyTitle}>
          <Clock size={14} aria-hidden="true" />
          {h.title} ({entries.length}/30)
        </h2>
        {entries.length > 0 ? (
          <ActionButton size="sm" variant="ghost" dangerHover onClick={onClearAll}>
            <Trash2 size={13} aria-hidden="true" />
            {h.clearAll}
          </ActionButton>
        ) : null}
      </div>

      <p className={styles.historyPrivacyNote}>{h.privacyNote}</p>

      {entries.length === 0 ? (
        <p className={styles.helperText}>{h.empty}</p>
      ) : (
        <div className={styles.historyList}>
          {entries.map((entry) => (
            <div key={entry.id} className={styles.historyRow}>
              <button
                type="button"
                className={styles.historyRowBtn}
                onClick={() => onRestore(entry)}
                title={h.restoreTitle}
              >
                <span className={`${styles.methodBadge} ${methodClass(entry.method)}`}>
                  {entry.method}
                </span>
                <span className={styles.historyUrl}>{entry.sanitizedUrl}</span>
                {entry.status !== null ? (
                  <span className={styles.metaPill}>{entry.status}</span>
                ) : null}
                <span className={styles.historyTime}>
                  {formatShortTime(entry.timestamp)}
                </span>
              </button>
              <ActionButton
                size="sm"
                iconOnly
                dangerHover
                title={h.deleteEntry}
                aria-label={h.deleteEntry}
                onClick={() => onDelete(entry.id)}
              >
                <Trash2 size={13} aria-hidden="true" />
              </ActionButton>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
