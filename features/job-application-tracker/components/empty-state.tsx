"use client";

import { Plus, BriefcaseBusiness } from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import type { Dictionary } from "@/lib/i18n/dictionaries";

type TrackerCopy = Dictionary["jobApplicationTracker"];
import styles from "../tracker.module.css";

interface EmptyStateProps {
  variant: "onboarding" | "no-matches" | "no-archived";
  copy: TrackerCopy;
  onAddFirst?: () => void;
  onExploreSample?: () => void;
  onResetFilters?: () => void;
}

function GeometricCareerIllustration() {
  return (
    <svg width="172" height="112" viewBox="0 0 172 112" fill="none" aria-hidden="true">
      {/* Background connecting path */}
      <path
        d="M24 78 C54 78, 56 34, 88 34 C118 34, 120 56, 148 56"
        stroke="currentColor"
        strokeWidth="2"
        strokeDasharray="5 5"
        opacity="0.45"
      />
      {/* Left stacked card */}
      <rect
        x="10"
        y="46"
        width="44"
        height="48"
        rx="10"
        fill="var(--palette-lilac)"
        stroke="var(--ink)"
        strokeWidth="2"
      />
      <rect x="18" y="57" width="22" height="5" rx="2.5" fill="var(--ink)" />
      <rect x="18" y="67" width="28" height="4" rx="2" fill="var(--ink)" opacity="0.45" />
      {/* Center briefcase / milestone */}
      <rect
        x="62"
        y="18"
        width="52"
        height="42"
        rx="12"
        fill="var(--palette-lime)"
        stroke="var(--ink)"
        strokeWidth="2"
      />
      <path
        d="M79 18 V12 C79 10.3 80.3 9 82 9 H94 C95.7 9 97 10.3 97 12 V18"
        stroke="var(--ink)"
        strokeWidth="2"
      />
      <circle
        cx="88"
        cy="39"
        r="7"
        fill="var(--palette-orange)"
        stroke="var(--ink)"
        strokeWidth="2"
      />
      {/* Right offer badge */}
      <rect
        x="122"
        y="36"
        width="40"
        height="46"
        rx="12"
        fill="var(--palette-green)"
        stroke="var(--ink)"
        strokeWidth="2"
      />
      <path
        d="M134 59 L140 65 L151 52"
        stroke="var(--ink)"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Accent circle */}
      <circle
        cx="102"
        cy="86"
        r="10"
        fill="var(--palette-lilac)"
        stroke="var(--ink)"
        strokeWidth="2"
      />
    </svg>
  );
}

export function EmptyState({
  variant,
  copy,
  onAddFirst,
  onExploreSample,
  onResetFilters,
}: EmptyStateProps) {
  if (variant === "onboarding") {
    return (
      <section className={styles.emptyState} aria-label={copy.empty.headline}>
        <GeometricCareerIllustration />
        <h2 className={styles.emptyTitle}>{copy.empty.headline}</h2>
        <p className={styles.emptyDesc}>{copy.empty.description}</p>
        <div className={styles.emptyActions}>
          {onAddFirst && (
            <ActionButton variant="primary" onClick={onAddFirst}>
              <Plus size={16} />
              {copy.empty.addFirst}
            </ActionButton>
          )}
          {onExploreSample && (
            <ActionButton variant="secondary" onClick={onExploreSample}>
              <BriefcaseBusiness size={16} />
              {copy.empty.exploreSample}
            </ActionButton>
          )}
        </div>
      </section>
    );
  }

  if (variant === "no-archived") {
    return (
      <section className={styles.emptyState}>
        <h2 className={styles.emptyTitle}>{copy.empty.noArchivedTitle}</h2>
        <p className={styles.emptyDesc}>{copy.empty.noArchivedDesc}</p>
      </section>
    );
  }

  return (
    <section className={styles.emptyState}>
      <h2 className={styles.emptyTitle}>{copy.empty.noMatchesTitle}</h2>
      <p className={styles.emptyDesc}>{copy.empty.noMatchesDesc}</p>
      {onResetFilters && (
        <ActionButton variant="secondary" onClick={onResetFilters}>
          {copy.filters.reset}
        </ActionButton>
      )}
    </section>
  );
}
