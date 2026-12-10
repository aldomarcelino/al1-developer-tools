"use client";

import { useState } from "react";
import { LayoutTemplate, X } from "lucide-react";
import type { Translate } from "../lib/labels";
import { PLANNER_TEMPLATES, type PlannerTemplateDef } from "../lib/templates";
import styles from "../styles.module.css";

export function TemplatesModal({
  locale,
  t,
  hasExistingData,
  onApplyTemplate,
  onClose,
}: {
  locale: "en" | "id";
  t: Translate;
  hasExistingData: boolean;
  onApplyTemplate: (template: PlannerTemplateDef, mode: "merge" | "replace") => void;
  onClose: () => void;
}) {
  const [selected, setSelected] = useState<PlannerTemplateDef | null>(null);
  const [mode, setMode] = useState<"merge" | "replace">("merge");

  return (
    <div className={styles.modalBackdrop} role="dialog" aria-modal="true" aria-label={t("Planner Templates", "Template Planner")}>
      <div className={`${styles.modalCard} ${styles.modalWide}`}>
        <div className={styles.sectionHeader}>
          <h2 style={{ margin: 0, fontSize: "1.15rem", fontWeight: 800, display: "flex", alignItems: "center", gap: 8 }}>
            <LayoutTemplate size={18} color="var(--palette-orange)" />
            {t("Planner Template Gallery", "Galeri Template Planner")}
          </h2>
          <button type="button" className={styles.iconBtn} onClick={onClose} aria-label={t("Close", "Tutup")}>
            <X size={16} />
          </button>
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(230px, 1fr))",
            gap: 12,
          }}
        >
          {PLANNER_TEMPLATES.map((tpl) => {
            const isSelected = selected?.id === tpl.id;
            const highlights = locale === "id" ? tpl.highlightsId : tpl.highlights;
            return (
              <button
                key={tpl.id}
                type="button"
                onClick={() => setSelected(tpl)}
                style={{
                  textAlign: "left",
                  padding: 14,
                  borderRadius: 16,
                  border: isSelected
                    ? "2px solid var(--ink)"
                    : "1px solid var(--border)",
                  background: isSelected
                    ? "var(--control-hover-bg)"
                    : "var(--surface-inset)",
                  color: "inherit",
                  cursor: "pointer",
                  display: "flex",
                  flexDirection: "column",
                  gap: 8,
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <span
                    style={{
                      width: 14,
                      height: 14,
                      borderRadius: 5,
                      background: tpl.accentColor,
                      border: "1px solid var(--border-strong)",
                    }}
                  />
                  <strong style={{ fontSize: "0.94rem" }}>
                    {locale === "id" ? tpl.nameId : tpl.name}
                  </strong>
                </div>
                <p style={{ margin: 0, fontSize: "0.8rem", color: "var(--muted)", lineHeight: 1.4 }}>
                  {locale === "id" ? tpl.descriptionId : tpl.description}
                </p>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
                  {highlights.map((h) => (
                    <span key={h} className={styles.badge}>
                      {h}
                    </span>
                  ))}
                </div>
              </button>
            );
          })}
        </div>

        {selected && (
          <div
            style={{
              padding: 14,
              borderRadius: 14,
              border: "1.5px solid var(--border-strong)",
              background: "var(--surface-inset)",
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 12,
            }}
          >
            <div>
              <strong>
                {t("Apply", "Terapkan")}: {locale === "id" ? selected.nameId : selected.name}
              </strong>
              {hasExistingData && (
                <div style={{ display: "flex", gap: 12, marginTop: 6, fontSize: "0.82rem" }}>
                  <label style={{ display: "flex", alignItems: "center", gap: 6 }}>
                    <input
                      type="radio"
                      name="tpl-mode"
                      checked={mode === "merge"}
                      onChange={() => setMode("merge")}
                    />
                    {t("Add to existing schedule", "Tambahkan ke jadwal saat ini")}
                  </label>
                  <label style={{ display: "flex", alignItems: "center", gap: 6 }}>
                    <input
                      type="radio"
                      name="tpl-mode"
                      checked={mode === "replace"}
                      onChange={() => setMode("replace")}
                    />
                    {t("Replace current tasks & blocks", "Ganti tugas & jadwal saat ini")}
                  </label>
                </div>
              )}
            </div>
            <button
              type="button"
              className={styles.primaryBtn}
              onClick={() => {
                onApplyTemplate(selected, hasExistingData ? mode : "replace");
                onClose();
              }}
            >
              {t("Confirm & Apply", "Konfirmasi & Terapkan")}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
