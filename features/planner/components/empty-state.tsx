"use client";

import { BRAND_COLORS } from "../../../lib/brand-colors.ts";
import { Sparkles, LayoutTemplate, Play } from "lucide-react";
import type { Translate } from "../lib/labels";
import styles from "../styles.module.css";

export function OnboardingHero({
  t,
  onPlanFirstDay,
  onExploreTemplates,
  onTrySample,
}: {
  t: Translate;
  onPlanFirstDay: () => void;
  onExploreTemplates: () => void;
  onTrySample: () => void;
}) {
  return (
    <div
      style={{
        padding: "36px 24px",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        textAlign: "center",
        gap: "16px",
      }}
    >
      <svg
        width="168"
        height="112"
        viewBox="0 0 168 112"
        fill="none"
        aria-hidden="true"
      >
        <rect
          x="14"
          y="18"
          width="96"
          height="76"
          rx="14"
          fill="var(--palette-lime)"
          stroke="var(--ink)"
          strokeWidth="2"
        />
        <rect
          x="36"
          y="10"
          width="116"
          height="84"
          rx="16"
          fill={BRAND_COLORS.surface}
          stroke="var(--ink)"
          strokeWidth="2"
        />
        <rect x="48" y="26" width="54" height="12" rx="6" fill="var(--palette-orange)" />
        <rect x="48" y="46" width="88" height="14" rx="7" fill="var(--palette-lilac)" />
        <rect x="48" y="66" width="66" height="14" rx="7" fill="var(--palette-green)" />
        <circle
          cx="132"
          cy="28"
          r="14"
          fill="var(--palette-lilac)"
          stroke="var(--ink)"
          strokeWidth="2"
        />
        <path
          d="M126 28l4 4 8-8"
          stroke="var(--ink)"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>

      <div style={{ maxWidth: "460px" }}>
        <h2 style={{ fontSize: "1.45rem", fontWeight: 800, margin: "0 0 8px" }}>
          {t("Make space for what matters.", "Beri ruang untuk hal yang penting.")}
        </h2>
        <p style={{ margin: 0, color: "var(--muted)", fontSize: "0.95rem", lineHeight: 1.5 }}>
          {t(
            "Plan your days, organize your tasks, and build a schedule that works for you.",
            "Rencanakan hari Anda, atur tugas, dan susun jadwal yang benar-benar realistis."
          )}
        </p>
      </div>

      <div style={{ display: "flex", flexWrap: "wrap", gap: "10px", justifyContent: "center" }}>
        <button type="button" className={styles.primaryBtn} onClick={onPlanFirstDay}>
          <Sparkles size={15} />
          {t("Plan your first day", "Rencanakan hari pertamamu")}
        </button>
        <button type="button" className={styles.iconBtn} onClick={onExploreTemplates}>
          <LayoutTemplate size={15} />
          {t("Explore templates", "Jelajahi template")}
        </button>
        <button type="button" className={styles.iconBtn} onClick={onTrySample}>
          <Play size={15} />
          {t("Try sample planner", "Coba planner contoh")}
        </button>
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
        <button type="button" className={styles.iconBtn} onClick={onAction}>
          {actionLabel}
        </button>
      )}
    </div>
  );
}
