"use client";

import { CustomSelect } from "@/components/ui/custom-select";
import { useState } from "react";
import { LayoutTemplate, X } from "lucide-react";
import type { PlannerMessages } from "../lib/labels";
import { PLANNER_TEMPLATES, type PlannerTemplateDef } from "../lib/templates";
import styles from "../styles.module.css";

export function TemplatesModal({
  t,
  hasExistingData,
  onApplyTemplate,
  onClose,
}: {
  t: PlannerMessages;
  hasExistingData: boolean;
  onApplyTemplate: (template: PlannerTemplateDef, mode: "merge" | "replace") => void;
  onClose: () => void;
}) {
  const [selected, setSelected] = useState<PlannerTemplateDef | null>(null);
  const [mode, setMode] = useState<"merge" | "replace">("merge");

  return (
    <div
      className={styles.modalBackdrop}
      role="dialog"
      aria-modal="true"
      aria-label={t.plannerTemplates}
    >
      <div className={`${styles.modalCard} ${styles.modalWide}`}>
        <div className={styles.sectionHeader}>
          <h2
            style={{
              margin: 0,
              fontSize: "1.15rem",
              fontWeight: 800,
              display: "flex",
              alignItems: "center",
              gap: 8,
            }}
          >
            <LayoutTemplate size={18} color="var(--palette-orange)" />
            {t.plannerTemplateGallery}
          </h2>
          <button
            type="button"
            className={styles.iconBtn}
            onClick={onClose}
            aria-label={t.close}
          >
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
            const { name, description, highlights } = t.templateCards[tpl.id];
            return (
              <button
                key={tpl.id}
                type="button"
                onClick={() => setSelected(tpl)}
                style={{
                  textAlign: "left",
                  padding: 14,
                  borderRadius: 16,
                  border: isSelected ? "2px solid var(--ink)" : "1px solid var(--border)",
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
                    {name}
                  </strong>
                </div>
                <p
                  style={{
                    margin: 0,
                    fontSize: "0.8rem",
                    color: "var(--muted)",
                    lineHeight: 1.4,
                  }}
                >
                  {description}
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
            <div className={styles.label}>
              <strong>
                {t.apply}: {t.templateCards[selected.id].name}
              </strong>
              {hasExistingData && (
                <CustomSelect
                  variant="basic"
                  ariaLabel={t.howToApplyTemplate}
                  value={mode}
                  onChange={(value) => setMode(value as "merge" | "replace")}
                  options={[
                    {
                      value: "merge",
                      label: t.addToExistingSchedule,
                    },
                    {
                      value: "replace",
                      label: t.replaceCurrentTasksBlocks,
                    },
                  ]}
                />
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
              {t.confirmApply}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
