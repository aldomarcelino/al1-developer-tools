"use client";

import { ActionButton } from "@/components/ui/action-button";
import { CustomSelect } from "@/components/ui/custom-select";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { useState } from "react";
import { LayoutTemplate } from "lucide-react";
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
    <ModalDialog
      open
      onClose={onClose}
      maxWidth={960}
      ariaLabel={t.plannerTemplates}
      title={
        <span className={styles.sidebarTitleWithIcon}>
          <LayoutTemplate size={18} color="var(--palette-orange)" aria-hidden="true" />
          {t.plannerTemplateGallery}
        </span>
      }
    >
      <div className={styles.modalBodyStack}>
        <div className={styles.templateGrid}>
          {PLANNER_TEMPLATES.map((tpl) => {
            const isSelected = selected?.id === tpl.id;
            const { name, description, highlights } = t.templateCards[tpl.id];
            return (
              <button
                key={tpl.id}
                type="button"
                aria-pressed={isSelected}
                onClick={() => setSelected(tpl)}
                className={`${styles.templateCard} ${
                  isSelected ? styles.templateCardSelected : ""
                }`}
              >
                <div className={styles.templateCardHeader}>
                  <span
                    className={styles.templateSwatch}
                    style={{ background: tpl.accentColor }}
                  />
                  <strong className={styles.templateCardTitle}>{name}</strong>
                </div>
                <p className={styles.templateCardDesc}>{description}</p>
                <div className={styles.templateTags}>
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
          <div className={styles.templateApplyBar}>
            <div className={styles.label}>
              <strong>
                {t.apply}: {t.templateCards[selected.id].name}
              </strong>
              {hasExistingData && (
                <CustomSelect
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
            <ActionButton
              variant="primary"
              size="sm"
              onClick={() => {
                onApplyTemplate(selected, hasExistingData ? mode : "replace");
                onClose();
              }}
            >
              {t.confirmApply}
            </ActionButton>
          </div>
        )}
      </div>
    </ModalDialog>
  );
}
