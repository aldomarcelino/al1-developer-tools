"use client";

import { CalendarCheck2, LayoutTemplate, Play, Plus } from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import type { PlannerMessages } from "../lib/labels";
import styles from "../styles.module.css";

export function OnboardingHero({
  t,
  onPlanFirstDay,
  onExploreTemplates,
  onTrySample,
}: {
  t: PlannerMessages;
  onPlanFirstDay: () => void;
  onExploreTemplates: () => void;
  onTrySample: () => void;
}) {
  return (
    <div className={styles.onboarding}>
      <span className={styles.onboardingIcon}>
        <CalendarCheck2 size={26} aria-hidden="true" />
      </span>
      <div>
        <h2>{t.startPlanning}</h2>
        <p>{t.addATaskOrTime}</p>
      </div>
      <div className={styles.onboardingActions}>
        <ActionButton size="sm" variant="primary" onClick={onPlanFirstDay}>
          <Plus size={15} aria-hidden="true" />
          {t.addYourFirstItem}
        </ActionButton>
        <ActionButton size="sm" onClick={onExploreTemplates}>
          <LayoutTemplate size={15} aria-hidden="true" />
          {t.browseTemplates}
        </ActionButton>
        <ActionButton size="sm" onClick={onTrySample}>
          <Play size={15} aria-hidden="true" />
          {t.trySamplePlanner}
        </ActionButton>
      </div>
    </div>
  );
}

export function CompactEmptyState({
  title,
  description,
  actionLabel,
  onAction,
}: {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div
      style={{
        padding: "20px 14px",
        textAlign: "center",
        borderRadius: "14px",
        border: "1px dashed var(--border-strong)",
        background: "var(--surface-inset)",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: "8px",
      }}
    >
      <svg width="44" height="32" viewBox="0 0 44 32" fill="none" aria-hidden="true">
        <rect x="4" y="4" width="22" height="22" rx="6" fill="var(--palette-lilac)" stroke="currentColor" strokeWidth="1.5" />
        <circle cx="31" cy="18" r="9" fill="var(--palette-lime)" stroke="currentColor" strokeWidth="1.5" />
      </svg>
      <div style={{ fontWeight: 700, fontSize: "0.86rem" }}>{title}</div>
      <div style={{ fontSize: "0.78rem", color: "var(--muted)", maxWidth: "260px" }}>
        {description}
      </div>
      {actionLabel && onAction && (
        <ActionButton size="sm" onClick={onAction}>
          {actionLabel}
        </ActionButton>
      )}
    </div>
  );
}
