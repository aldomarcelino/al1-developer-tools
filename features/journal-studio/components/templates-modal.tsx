"use client";

import { useState } from "react";
import { ArrowDown, ArrowUp, Clock, Copy, Pencil, Plus, Trash2, X } from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import { NumberInput } from "@/components/ui/number-input";
import { TextField } from "@/components/ui/text-field";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { useI18n } from "@/lib/i18n/context";
import { formatMessage } from "@/lib/i18n/format-message";
import {
  BRAND_ACCENTS,
  TEMPLATE_ICONS,
  type BrandAccent,
  type JournalTemplate,
  type TemplateIconId,
  type TemplateQuestion,
} from "../types";
import { createId } from "../lib/model";
import { TemplateArtwork } from "./mood-icon";
import styles from "../styles.module.css";

interface TemplatesModalProps {
  open: boolean;
  onClose: () => void;
  builtInTemplates: readonly JournalTemplate[];
  customTemplates: readonly JournalTemplate[];
  onUseTemplate: (template: JournalTemplate) => void;
  onSaveCustomTemplate: (template: JournalTemplate) => void;
  onDeleteCustomTemplate: (templateId: string) => void;
}

export function TemplatesModal({
  open,
  onClose,
  builtInTemplates,
  customTemplates,
  onUseTemplate,
  onSaveCustomTemplate,
  onDeleteCustomTemplate,
}: TemplatesModalProps) {
  const { t } = useI18n();
  const c = t.journalStudio.templates;
  const bc = c.builder;

  const [tab, setTab] = useState<"all" | "custom">("all");
  const [editing, setEditing] = useState<JournalTemplate | null>(null);
  const [builderOpen, setBuilderOpen] = useState(false);

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [estimatedMinutes, setEstimatedMinutes] = useState(5);
  const [icon, setIcon] = useState<TemplateIconId>("feather");
  const [accent, setAccent] = useState<BrandAccent>("orange");
  const [questions, setQuestions] = useState<TemplateQuestion[]>([]);

  const startCreate = () => {
    setEditing(null);
    setName("");
    setDescription("");
    setEstimatedMinutes(5);
    setIcon("feather");
    setAccent("orange");
    setQuestions([{ id: createId("q"), prompt: "" }]);
    setBuilderOpen(true);
  };

  const startEdit = (template: JournalTemplate) => {
    setEditing(template);
    setName(template.name);
    setDescription(template.description);
    setEstimatedMinutes(template.estimatedMinutes);
    setIcon(template.icon);
    setAccent(template.accent);
    setQuestions(
      template.questions.length > 0
        ? template.questions.map((q) => ({ ...q }))
        : [{ id: createId("q"), prompt: "" }]
    );
    setBuilderOpen(true);
  };

  const duplicateTemplate = (template: JournalTemplate) => {
    const nowIso = new Date().toISOString();
    const copy: JournalTemplate = {
      ...template,
      id: createId("tpl"),
      name: `${template.name} (Copy)`,
      isBuiltIn: false,
      category: "custom",
      questions: template.questions.map((q, idx) => ({
        id: `${createId("q")}-${idx}`,
        prompt: q.prompt,
      })),
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    onSaveCustomTemplate(copy);
    setTab("custom");
  };

  const moveQuestion = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= questions.length) return;
    setQuestions((prev) => {
      const next = [...prev];
      const [moved] = next.splice(index, 1);
      next.splice(target, 0, moved);
      return next;
    });
  };

  const handleSaveBuilder = () => {
    const cleanName = name.trim();
    if (!cleanName) return;
    const nowIso = new Date().toISOString();
    const cleanQuestions = questions
      .map((q) => ({ ...q, prompt: q.prompt.trim() }))
      .filter((q) => q.prompt.length > 0);

    const saved: JournalTemplate = {
      id: editing?.id ?? createId("tpl"),
      name: cleanName,
      description: description.trim(),
      estimatedMinutes: Math.max(1, Math.min(60, Math.round(estimatedMinutes || 5))),
      icon,
      accent,
      category: "custom",
      questions: cleanQuestions,
      isBuiltIn: false,
      createdAt: editing?.createdAt ?? nowIso,
      updatedAt: nowIso,
    };
    onSaveCustomTemplate(saved);
    setBuilderOpen(false);
    setEditing(null);
    setTab("custom");
  };

  const displayed =
    tab === "all" ? [...builtInTemplates, ...customTemplates] : [...customTemplates];

  return (
    <ModalDialog
      open={open}
      onClose={() => {
        setBuilderOpen(false);
        onClose();
      }}
      title={builderOpen ? (editing ? bc.editTitle : bc.createTitle) : c.modalTitle}
      eyebrow={c.modalEyebrow}
      maxWidth={860}
    >
      {builderOpen ? (
        <div className={styles.builderStack}>
          <div className={styles.builderGridTwo}>
            <TextField
              label={bc.nameLabel}
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={bc.namePlaceholder}
              maxLength={80}
              autoFocus
            />
            <NumberInput
              label={bc.minutesLabel}
              min={1}
              max={60}
              value={estimatedMinutes}
              onChange={(e) => setEstimatedMinutes(Number(e.target.value))}
            />
          </div>

          <TextField
            label={bc.descriptionLabel}
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder={bc.descriptionPlaceholder}
            maxLength={240}
          />

          <div className={styles.builderGridTwo}>
            <div className={styles.formField}>
              <span className={styles.microLabel}>{bc.iconLabel}</span>
              <div className={styles.chipWrap}>
                {TEMPLATE_ICONS.map((ic) => (
                  <button
                    key={ic}
                    type="button"
                    aria-pressed={icon === ic}
                    className={`${styles.chipBtn} ${icon === ic ? styles.chipBtnActive : ""}`}
                    onClick={() => setIcon(ic)}
                  >
                    {ic}
                  </button>
                ))}
              </div>
            </div>

            <div className={styles.formField}>
              <span className={styles.microLabel}>{bc.accentLabel}</span>
              <div className={styles.accentSwatchRow}>
                {BRAND_ACCENTS.map((ac) => (
                  <button
                    key={ac}
                    type="button"
                    aria-pressed={accent === ac}
                    className={`${styles.accentSwatch} ${
                      accent === ac ? styles.accentSwatchActive : ""
                    }`}
                    data-accent={ac}
                    onClick={() => setAccent(ac)}
                    aria-label={ac}
                  />
                ))}
              </div>
            </div>
          </div>

          <div className={styles.formField}>
            <div className={styles.sectionHeader}>
              <span className={styles.microLabel}>{bc.questionsLabel}</span>
              <ActionButton
                variant="secondary"
                size="sm"
                onClick={() =>
                  setQuestions((prev) => [...prev, { id: createId("q"), prompt: "" }])
                }
              >
                <Plus size={13} aria-hidden="true" />
                {bc.addQuestion}
              </ActionButton>
            </div>
            <div className={styles.questionBuilderList}>
              {questions.map((q, idx) => (
                <div key={q.id} className={styles.questionBuilderRow}>
                  <TextField
                    standalone
                    aria-label={bc.questionPlaceholder}
                    variant="compact"
                    type="text"
                    value={q.prompt}
                    onChange={(e) =>
                      setQuestions((prev) =>
                        prev.map((item) =>
                          item.id === q.id ? { ...item, prompt: e.target.value } : item
                        )
                      )
                    }
                    placeholder={bc.questionPlaceholder}
                  />
                  <button
                    type="button"
                    className={styles.iconGhostBtn}
                    onClick={() => moveQuestion(idx, -1)}
                    disabled={idx === 0}
                    aria-label={bc.moveUp}
                    title={bc.moveUp}
                  >
                    <ArrowUp size={14} />
                  </button>
                  <button
                    type="button"
                    className={styles.iconGhostBtn}
                    onClick={() => moveQuestion(idx, 1)}
                    disabled={idx === questions.length - 1}
                    aria-label={bc.moveDown}
                    title={bc.moveDown}
                  >
                    <ArrowDown size={14} />
                  </button>
                  <button
                    type="button"
                    className={styles.iconGhostBtn}
                    onClick={() =>
                      setQuestions((prev) => prev.filter((item) => item.id !== q.id))
                    }
                    aria-label={bc.removeQuestion}
                    title={bc.removeQuestion}
                  >
                    <X size={14} />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className={styles.modalActionsRight}>
            <ActionButton variant="secondary" onClick={() => setBuilderOpen(false)}>
              {bc.cancel}
            </ActionButton>
            <ActionButton
              variant="primary"
              disabled={!name.trim()}
              onClick={handleSaveBuilder}
            >
              {bc.saveTemplate}
            </ActionButton>
          </div>
        </div>
      ) : (
        <div className={styles.templatesModalStack}>
          <div className={styles.templatesTopBar}>
            <div className={styles.subTabsRow}>
              <button
                type="button"
                className={`${styles.subTabBtn} ${tab === "all" ? styles.subTabActive : ""}`}
                onClick={() => setTab("all")}
              >
                {c.allTab} ({builtInTemplates.length + customTemplates.length})
              </button>
              <button
                type="button"
                className={`${styles.subTabBtn} ${tab === "custom" ? styles.subTabActive : ""}`}
                onClick={() => setTab("custom")}
              >
                {c.customTab} ({customTemplates.length})
              </button>
            </div>

            <ActionButton variant="primary" size="sm" onClick={startCreate}>
              <Plus size={14} aria-hidden="true" />
              {c.createCustom}
            </ActionButton>
          </div>

          <p className={styles.modalLead}>{c.subtitle}</p>

          {displayed.length === 0 ? (
            <div className={styles.emptyStateBox}>
              <p className={styles.sectionSub}>{c.emptyCustom}</p>
              <ActionButton variant="secondary" size="sm" onClick={startCreate}>
                <Plus size={14} aria-hidden="true" />
                {c.createCustom}
              </ActionButton>
            </div>
          ) : (
            <div className={styles.templatesGrid}>
              {displayed.map((tpl) => (
                <article key={tpl.id} className={styles.templateCard}>
                  <div className={styles.templateCardHead}>
                    <TemplateArtwork icon={tpl.icon} accent={tpl.accent} />
                    <div className={styles.templateMetaBadges}>
                      <span className={styles.durationPill}>
                        <Clock size={12} aria-hidden="true" />
                        {formatMessage(c.estimatedTime, {
                          minutes: tpl.estimatedMinutes,
                        })}
                      </span>
                    </div>
                  </div>

                  <h3 className={styles.templateTitle}>{tpl.name}</h3>
                  <p className={styles.templateDesc}>{tpl.description}</p>

                  {tpl.questions.length > 0 ? (
                    <ul className={styles.templatePreviewList}>
                      {tpl.questions.slice(0, 3).map((q) => (
                        <li key={q.id}>{q.prompt}</li>
                      ))}
                      {tpl.questions.length > 3 && (
                        <li className={styles.templateMoreCount}>
                          +{tpl.questions.length - 3}
                        </li>
                      )}
                    </ul>
                  ) : (
                    <p className={styles.openCanvasLabel}>{c.openCanvas}</p>
                  )}

                  <div className={styles.templateCardFooter}>
                    <ActionButton
                      variant="primary"
                      size="sm"
                      onClick={() => {
                        onUseTemplate(tpl);
                        onClose();
                      }}
                    >
                      {c.useTemplate}
                    </ActionButton>
                    <div className={styles.rowActions}>
                      <button
                        type="button"
                        className={styles.iconGhostBtn}
                        onClick={() => duplicateTemplate(tpl)}
                        title={c.duplicate}
                        aria-label={c.duplicate}
                      >
                        <Copy size={14} />
                      </button>
                      {!tpl.isBuiltIn && (
                        <>
                          <button
                            type="button"
                            className={styles.iconGhostBtn}
                            onClick={() => startEdit(tpl)}
                            title={c.edit}
                            aria-label={c.edit}
                          >
                            <Pencil size={14} />
                          </button>
                          <button
                            type="button"
                            className={styles.iconGhostBtn}
                            onClick={() => onDeleteCustomTemplate(tpl.id)}
                            title={c.delete}
                            aria-label={c.delete}
                          >
                            <Trash2 size={14} />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      )}
    </ModalDialog>
  );
}
