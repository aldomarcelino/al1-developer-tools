"use client";

import { TextField, TextAreaField } from "@/components/ui/text-field";
import { Checkbox } from "@/components/ui/checkbox";
import { useState } from "react";
import {
  AlertCircle,
  BookOpen,
  Check,
  CheckCircle2,
  Copy,
  Mail,
  Plus,
  SearchCheck,
  ListPlus,
  X,
} from "lucide-react";
import { useI18n } from "@/lib/i18n/context";
import { analyzeJobDescription, reviewCoverLetter } from "../lib/analyzer";
import type { CoverLetterDocument, DocumentSectionId } from "../lib/types";
import {
  buildAchievementStatement,
  CLOSING_STARTERS,
  generateApplicationEmail,
  OPENING_STARTERS,
} from "../lib/writing-engine";
import local from "../styles.module.css";

interface ContextualPanelProps {
  doc: CoverLetterDocument;
  onUpdateDoc: (updater: (prev: CoverLetterDocument) => CoverLetterDocument) => void;
  onInsertParagraph: (sectionId: DocumentSectionId, text: string) => void;
  onCopyText: (text: string, label: string) => void;
}

export function ContextualPanel({
  doc,
  onUpdateDoc,
  onInsertParagraph,
  onCopyText,
}: ContextualPanelProps) {
  const { t } = useI18n();
  const copy = t.coverLetterBuilder;
  const [tab, setTab] = useState<"keywords" | "helpers" | "review" | "email">("review");
  const [customKw, setCustomKw] = useState("");
  const [includeAttachmentNote, setIncludeAttachmentNote] = useState(true);

  // Achievement builder state
  const [achAction, setAchAction] = useState("");
  const [achTask, setAchTask] = useState("");
  const [achTools, setAchTools] = useState("");
  const [achResult, setAchResult] = useState("");
  const [achMetric, setAchMetric] = useState("");

  const kwAnalysis = analyzeJobDescription(doc);
  const review = reviewCoverLetter(doc);
  const emailDraft = generateApplicationEmail(doc, includeAttachmentNote);
  const builtAchievement = buildAchievementStatement({
    language: doc.language,
    action: achAction,
    task: achTask,
    tools: achTools,
    result: achResult,
    metric: achMetric,
  });

  return (
    <div className={local.formGroup}>
      <div className={local.row}>
        {(
          [
            ["keywords", copy.tabKeywords, SearchCheck],
            ["helpers", copy.tabHelpers, BookOpen],
            ["review", copy.tabReview, CheckCircle2],
            ["email", copy.tabEmail, Mail],
          ] as const
        ).map(([id, label, Icon]) => (
          <button
            key={id}
            type="button"
            className={`${local.btnSmall} ${tab === id ? local.btnActive : ""}`}
            aria-pressed={tab === id}
            onClick={() => setTab(id)}
          >
            <Icon size={13} />
            {label}
          </button>
        ))}
      </div>

      {/* Keywords Tab */}
      {tab === "keywords" && (
        <div style={{ display: "grid", gap: "12px" }}>
          <div className={local.guidanceBox}>
            <strong>
              {copy.keywordCoverage}: {kwAnalysis.coveragePct}%
            </strong>
            <div style={{ marginTop: "4px", color: "var(--muted)" }}>
              {copy.keywordCoverageExplain}
            </div>
          </div>

          <div className={local.row}>
            <TextField
              className={local.input}
              style={{ flex: 1 }}
              placeholder={copy.addKeywordPlaceholder}
              value={customKw}
              onChange={(e) => setCustomKw(e.target.value)}
              standalone
              aria-label={copy.addKeywordPlaceholder}
            />
            <button
              type="button"
              className={local.btnSmall}
              disabled={!customKw.trim()}
              onClick={() => {
                const kw = customKw.trim();
                onUpdateDoc((prev) => ({
                  ...prev,
                  customKeywords: [...prev.customKeywords, kw],
                }));
                setCustomKw("");
              }}
            >
              <Plus size={13} />
            </button>
          </div>

          {kwAnalysis.alreadyMentioned.length > 0 && (
            <div style={{ display: "grid", gap: "6px" }}>
              <strong style={{ fontSize: "12px" }}>{copy.kwMentioned}</strong>
              <div className={local.chipRow}>
                {kwAnalysis.alreadyMentioned.map((kw) => (
                  <span key={kw} className={local.chipSuccess}>
                    <Check size={11} />
                    {kw}
                  </span>
                ))}
              </div>
            </div>
          )}

          {kwAnalysis.userSkillsNotMentioned.length > 0 && (
            <div style={{ display: "grid", gap: "6px" }}>
              <strong style={{ fontSize: "12px" }}>{copy.kwUserSkillsMissing}</strong>
              <div className={local.chipRow}>
                {kwAnalysis.userSkillsNotMentioned.map((kw) => (
                  <span key={kw} className={local.chipInfo}>
                    {kw}
                    <button
                      type="button"
                      style={{
                        border: "none",
                        background: "none",
                        cursor: "pointer",
                        padding: 0,
                        color: "inherit",
                      }}
                      onClick={() =>
                        onUpdateDoc((prev) => ({
                          ...prev,
                          ignoredKeywords: [...prev.ignoredKeywords, kw],
                        }))
                      }
                      aria-label={`${copy.ignoreKeyword} ${kw}`}
                    >
                      <X size={11} />
                    </button>
                  </span>
                ))}
              </div>
            </div>
          )}

          {kwAnalysis.unsupportedRequirements.length > 0 && (
            <div style={{ display: "grid", gap: "6px" }}>
              <strong style={{ fontSize: "12px" }}>{copy.kwUnsupported}</strong>
              <p className={local.disclaimer}>{copy.kwUnsupportedNote}</p>
              <div className={local.chipRow}>
                {kwAnalysis.unsupportedRequirements.map((kw) => (
                  <span key={kw} className={local.chipWarning}>
                    {kw}
                    <button
                      type="button"
                      style={{
                        border: "none",
                        background: "none",
                        cursor: "pointer",
                        padding: 0,
                        color: "inherit",
                      }}
                      onClick={() =>
                        onUpdateDoc((prev) => ({
                          ...prev,
                          ignoredKeywords: [...prev.ignoredKeywords, kw],
                        }))
                      }
                      aria-label={`${copy.ignoreKeyword} ${kw}`}
                    >
                      <X size={11} />
                    </button>
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Helpers Tab: Achievement Builder & Paragraph Library */}
      {tab === "helpers" && (
        <div style={{ display: "grid", gap: "14px" }}>
          <div
            style={{
              display: "grid",
              gap: "8px",
              padding: "12px",
              borderRadius: "12px",
              border: "1px solid var(--border)",
              background: "var(--surface-inset)",
            }}
          >
            <strong
              style={{
                fontSize: "13px",
                display: "flex",
                alignItems: "center",
                gap: "6px",
              }}
            >
              <ListPlus size={14} />
              {copy.achievementBuilderTitle}
            </strong>
            <TextField
              className={local.input}
              placeholder={copy.achActionPh}
              value={achAction}
              onChange={(e) => setAchAction(e.target.value)}
              standalone
              aria-label={copy.achActionPh}
            />
            <TextField
              className={local.input}
              placeholder={copy.achTaskPh}
              value={achTask}
              onChange={(e) => setAchTask(e.target.value)}
              standalone
              aria-label={copy.achTaskPh}
            />
            <TextField
              className={local.input}
              placeholder={copy.achToolsPh}
              value={achTools}
              onChange={(e) => setAchTools(e.target.value)}
              standalone
              aria-label={copy.achToolsPh}
            />
            <TextField
              className={local.input}
              placeholder={copy.achResultPh}
              value={achResult}
              onChange={(e) => setAchResult(e.target.value)}
              standalone
              aria-label={copy.achResultPh}
            />
            <TextField
              className={local.input}
              placeholder={copy.achMetricPh}
              value={achMetric}
              onChange={(e) => setAchMetric(e.target.value)}
              standalone
              aria-label={copy.achMetricPh}
            />
            {builtAchievement && (
              <div style={{ display: "grid", gap: "6px" }}>
                <div className={local.guidanceBox}>{builtAchievement}</div>
                <button
                  type="button"
                  className={local.btnSmall}
                  onClick={() => {
                    onUpdateDoc((prev) => ({
                      ...prev,
                      background: {
                        ...prev.background,
                        achievements: [...prev.background.achievements, builtAchievement],
                      },
                    }));
                    onInsertParagraph(
                      "experience",
                      `${doc.sections.find((s) => s.id === "experience")?.body ?? ""} ${builtAchievement}`.trim()
                    );
                    setAchAction("");
                    setAchTask("");
                    setAchTools("");
                    setAchResult("");
                    setAchMetric("");
                  }}
                >
                  <Plus size={13} />
                  {copy.insertAchievement}
                </button>
              </div>
            )}
          </div>

          <div style={{ display: "grid", gap: "8px" }}>
            <strong style={{ fontSize: "12px" }}>{copy.openingLibraryTitle}</strong>
            {OPENING_STARTERS.map((item) => {
              const text = doc.language === "id" ? item.textId : item.textEn;
              return (
                <div
                  key={item.id}
                  style={{
                    padding: "10px",
                    borderRadius: "10px",
                    border: "1px solid var(--border)",
                    display: "grid",
                    gap: "6px",
                    fontSize: "12px",
                  }}
                >
                  <strong>{doc.language === "id" ? item.labelId : item.labelEn}</strong>
                  <span style={{ color: "var(--muted)" }}>{text}</span>
                  <button
                    type="button"
                    className={local.btnSmall}
                    onClick={() => onInsertParagraph("opening", text)}
                  >
                    {copy.useStarter}
                  </button>
                </div>
              );
            })}
          </div>

          <div style={{ display: "grid", gap: "8px" }}>
            <strong style={{ fontSize: "12px" }}>{copy.closingLibraryTitle}</strong>
            {CLOSING_STARTERS.map((item) => {
              const text = doc.language === "id" ? item.textId : item.textEn;
              return (
                <div
                  key={item.id}
                  style={{
                    padding: "10px",
                    borderRadius: "10px",
                    border: "1px solid var(--border)",
                    display: "grid",
                    gap: "6px",
                    fontSize: "12px",
                  }}
                >
                  <strong>{doc.language === "id" ? item.labelId : item.labelEn}</strong>
                  <span style={{ color: "var(--muted)" }}>{text}</span>
                  <button
                    type="button"
                    className={local.btnSmall}
                    onClick={() => onInsertParagraph("closing", text)}
                  >
                    {copy.useStarter}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Review Tab */}
      {tab === "review" && (
        <div style={{ display: "grid", gap: "12px" }}>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "1fr 1fr",
              gap: "8px",
              fontSize: "12px",
            }}
          >
            <div
              style={{
                padding: "8px 10px",
                borderRadius: "10px",
                background: "var(--surface-inset)",
                border: "1px solid var(--border)",
              }}
            >
              <div style={{ color: "var(--muted)" }}>{copy.wordCountLabel}</div>
              <strong>{review.wordCount}</strong>
            </div>
            <div
              style={{
                padding: "8px 10px",
                borderRadius: "10px",
                background: "var(--surface-inset)",
                border: "1px solid var(--border)",
              }}
            >
              <div style={{ color: "var(--muted)" }}>{copy.readingTimeLabel}</div>
              <strong>~{review.readingTimeMinutes} min</strong>
            </div>
          </div>

          {review.needsAttention.length > 0 && (
            <div style={{ display: "grid", gap: "6px" }}>
              <strong style={{ fontSize: "12px" }}>{copy.needsAttentionTitle}</strong>
              {review.needsAttention.map((f) => (
                <div
                  key={f.id}
                  style={{
                    padding: "8px 10px",
                    borderRadius: "10px",
                    background: "var(--warning-bg)",
                    border: "1px solid var(--warning-border)",
                    fontSize: "12px",
                    display: "flex",
                    justifyContent: "space-between",
                    gap: "8px",
                  }}
                >
                  <span style={{ display: "flex", gap: "6px" }}>
                    <AlertCircle size={14} style={{ flexShrink: 0, marginTop: "2px" }} />
                    {copy[f.labelKey as keyof typeof copy] as string}
                  </span>
                  <button
                    type="button"
                    style={{
                      border: "none",
                      background: "none",
                      cursor: "pointer",
                      padding: 0,
                      color: "inherit",
                    }}
                    onClick={() =>
                      onUpdateDoc((prev) => ({
                        ...prev,
                        dismissedReviewIds: [...prev.dismissedReviewIds, f.id],
                      }))
                    }
                    aria-label={copy.dismissLabel}
                  >
                    <X size={13} />
                  </button>
                </div>
              ))}
            </div>
          )}

          {review.optionalImprovement.length > 0 && (
            <div style={{ display: "grid", gap: "6px" }}>
              <strong style={{ fontSize: "12px" }}>{copy.optionalTitle}</strong>
              {review.optionalImprovement.map((f) => (
                <div
                  key={f.id}
                  style={{
                    padding: "8px 10px",
                    borderRadius: "10px",
                    background: "var(--info-bg)",
                    border: "1px solid var(--info-border)",
                    fontSize: "12px",
                    display: "flex",
                    justifyContent: "space-between",
                    gap: "8px",
                  }}
                >
                  <span>{copy[f.labelKey as keyof typeof copy] as string}</span>
                  <button
                    type="button"
                    style={{
                      border: "none",
                      background: "none",
                      cursor: "pointer",
                      padding: 0,
                      color: "inherit",
                    }}
                    onClick={() =>
                      onUpdateDoc((prev) => ({
                        ...prev,
                        dismissedReviewIds: [...prev.dismissedReviewIds, f.id],
                      }))
                    }
                    aria-label={copy.dismissLabel}
                  >
                    <X size={13} />
                  </button>
                </div>
              ))}
            </div>
          )}

          {review.completed.length > 0 && (
            <div style={{ display: "grid", gap: "6px" }}>
              <strong style={{ fontSize: "12px" }}>{copy.completedTitle}</strong>
              {review.completed.map((f) => (
                <div
                  key={f.id}
                  style={{
                    padding: "8px 10px",
                    borderRadius: "10px",
                    background: "var(--success-bg)",
                    border: "1px solid var(--success-border)",
                    fontSize: "12px",
                    display: "flex",
                    gap: "6px",
                    alignItems: "center",
                  }}
                >
                  <CheckCircle2 size={14} />
                  <span>{copy[f.labelKey as keyof typeof copy] as string}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Application Email Tab */}
      {tab === "email" && (
        <div style={{ display: "grid", gap: "10px" }}>
          <label
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "6px",
              fontSize: "12px",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            <Checkbox
              checked={includeAttachmentNote}
              onChange={(e) => setIncludeAttachmentNote(e.target.checked)}
            />
            <span>{copy.includeAttachmentNote}</span>
          </label>

          <div className={local.field}>
            <span>{copy.emailSubjectLabel}</span>
            <div className={local.row}>
              <TextField
                className={local.input}
                style={{ flex: 1 }}
                readOnly
                value={emailDraft.subject}
                standalone
              />
              <button
                type="button"
                className={local.btnSmall}
                onClick={() => onCopyText(emailDraft.subject, copy.emailSubjectLabel)}
              >
                <Copy size={13} />
              </button>
            </div>
          </div>

          <div className={local.field}>
            <span>{copy.emailBodyLabel}</span>
            <TextAreaField
              className={local.textarea}
              style={{ minHeight: "220px" }}
              readOnly
              value={emailDraft.body}
              standalone
            />
            <button
              type="button"
              className={local.btnSmall}
              onClick={() => onCopyText(emailDraft.body, copy.emailBodyLabel)}
            >
              <Copy size={13} />
              {copy.copyEmailBody}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
