"use client";

import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  CheckSquare,
  Copy,
  Download,
  ExternalLink,
  Plus,
  Trash2,
} from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import { Alert } from "@/components/ui/alert";
import { Checkbox } from "@/components/ui/checkbox";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { CustomSelect } from "@/components/ui/custom-select";
import { DatePicker } from "@/components/ui/date-picker";
import { NumberInput } from "@/components/ui/number-input";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { TextAreaField, TextField } from "@/components/ui/text-field";
import { downloadBlob } from "@/lib/browser/download";
import { prepareToolFile } from "@/lib/browser/tool-file-handoff";
import { useI18n } from "@/lib/i18n/context";
import { CONTENT_FORMATS, PRIORITIES } from "../constants";
import { FORMAT_DEFINITIONS } from "../data/format-templates";
import { PLATFORM_SPECS } from "../data/platform-specs";
import { computeDerivedMetrics } from "../services/analytics";
import { exportContentItemMarkdown } from "../services/exports";
import { formatIsoDate } from "../services/scheduling-intelligence";
import { getAssetBlob } from "../store/storage";
import type {
  ContentAsset,
  ContentFormat,
  ContentItem,
  ContentTemplate,
  ContentWorkspace,
  EffortLevel,
  PerformanceSnapshot,
  PlatformId,
  PriorityLevel,
  SceneRow,
} from "../types";
import styles from "../styles.module.css";

interface ContentEditorPanelProps {
  workspace: ContentWorkspace;
  item: ContentItem;
  onBack: () => void;
  onUpdate: (patch: Partial<ContentItem>) => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onAttachFile: (file: File) => Promise<ContentAsset | null>;
  onAttachLink: (title: string, url: string) => void;
  onRemoveAsset: (asset: ContentAsset) => void;
  onAddSnapshot: (snapshot: Omit<PerformanceSnapshot, "id">) => void;
  onSaveCustomTemplate: (tpl: ContentTemplate) => void;
}

export function ContentEditorPanel({
  workspace,
  item,
  onBack,
  onUpdate,
  onDuplicate,
  onDelete,
  onAttachFile,
  onAttachLink,
  onRemoveAsset,
  onAddSnapshot,
  onSaveCustomTemplate,
}: ContentEditorPanelProps) {
  const { t, locale } = useI18n();
  const dict = t.contentPlanner;
  const lang = locale === "id" ? "id" : "en";

  const [subTab, setSubTab] = useState<
    "writing" | "checklist" | "preview" | "assets" | "metrics"
  >("writing");
  const [copied, setCopied] = useState(false);
  const [newTaskText, setNewTaskText] = useState("");
  const [linkTitle, setLinkTitle] = useState("");
  const [linkUrl, setLinkUrl] = useState("");
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [objectUrls, setObjectUrls] = useState<Record<string, string>>({});

  // Quick snapshot logger inside editor
  const [snapLabel, setSnapLabel] = useState("24h");
  const [snapDate, setSnapDate] = useState(() => formatIsoDate(new Date()));
  const [snapImps, setSnapImps] = useState("");
  const [snapLikes, setSnapLikes] = useState("");
  const [snapComments, setSnapComments] = useState("");
  const [snapSaves, setSnapSaves] = useState("");

  const formatDef = FORMAT_DEFINITIONS[item.format];
  const platformSpec = PLATFORM_SPECS[item.platform];

  // Hydrate preview object URLs for locally stored IndexedDB image assets and revoke on unmount
  useEffect(() => {
    let active = true;
    const urlsCreated: string[] = [];
    const loadUrls = async () => {
      const next: Record<string, string> = {};
      for (const ast of item.assets) {
        if (ast.kind === "image") {
          const blob = await getAssetBlob(ast.urlOrBlobId);
          if (blob && active) {
            const url = URL.createObjectURL(blob);
            urlsCreated.push(url);
            next[ast.id] = url;
          }
        }
      }
      if (active) setObjectUrls(next);
    };
    loadUrls();
    return () => {
      active = false;
      for (const url of urlsCreated) {
        URL.revokeObjectURL(url);
      }
    };
  }, [item.assets]);

  const combinedText = useMemo(() => {
    const parts = formatDef.sections
      .map((s) => item.sections[s.key]?.trim())
      .filter(Boolean);
    if (parts.length === 0 && item.scenes.length > 0) {
      return item.scenes
        .map((sc) => sc.voiceOver)
        .filter(Boolean)
        .join("\n\n");
    }
    return parts.join("\n\n");
  }, [formatDef.sections, item.sections, item.scenes]);

  const wordCount = useMemo(() => {
    const trimmed = combinedText.trim();
    return trimmed ? trimmed.split(/\s+/).length : 0;
  }, [combinedText]);

  const charCount = combinedText.length;
  const readSec = Math.round((wordCount / 220) * 60);
  const speakSec = Math.round((wordCount / 135) * 60);

  const handleCopyFull = async () => {
    if (!combinedText) return;
    await navigator.clipboard.writeText(combinedText);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  };

  const handleOpenTeleprompter = () => {
    const scriptText =
      item.scenes.length > 0
        ? item.scenes
            .map((sc) => sc.voiceOver)
            .filter(Boolean)
            .join("\n\n")
        : combinedText || item.title;
    const file = new File(
      [scriptText],
      `${(item.title || "script").toLowerCase().replace(/\s+/g, "-")}.txt`,
      { type: "text/plain" }
    );
    const url = prepareToolFile(
      {
        tool: "teleprompter",
        label: dict.editor.handoffTeleprompter,
        mode: "text",
      },
      file
    );
    window.open(url, "_blank", "noopener,noreferrer");
  };

  const addSceneRow = () => {
    const next: SceneRow = {
      id: `sc-${Date.now()}`,
      sceneNumber: item.scenes.length + 1,
      durationSeconds: 5,
      voiceOver: "",
      visual: "",
      onScreenText: "",
      done: false,
    };
    onUpdate({ scenes: [...item.scenes, next] });
  };

  const doneTasks = item.checklist.filter((t) => t.done).length;

  return (
    <div className={styles.root}>
      {/* Editor Header Bar */}
      <div className={styles.panel}>
        <div className={styles.sectionHeader}>
          <div className={styles.topbarGroup}>
            <ActionButton
              variant="secondary"
              size="sm"
              iconOnly
              aria-label={dict.editor.backLabel}
              tooltip={dict.editor.backLabel}
              onClick={onBack}
            >
              <ArrowLeft size={15} aria-hidden="true" />
            </ActionButton>
            <span className={styles.statusBadge}>{platformSpec.name}</span>
            <span className={styles.statusBadge}>
              {doneTasks}/{item.checklist.length} tasks
            </span>
          </div>

          <div className={styles.topbarGroup}>
            <ActionButton variant="secondary" size="sm" onClick={handleCopyFull}>
              <Copy size={14} aria-hidden="true" />
              {copied ? dict.editor.copied : dict.editor.copyCaption}
            </ActionButton>
            <ActionButton variant="secondary" size="sm" onClick={handleOpenTeleprompter}>
              <ExternalLink size={14} aria-hidden="true" />
              {dict.editor.handoffTeleprompter}
            </ActionButton>
            <ActionButton
              variant="secondary"
              size="sm"
              onClick={() =>
                downloadBlob(
                  new Blob([exportContentItemMarkdown(item, lang)], {
                    type: "text/markdown;charset=utf-8",
                  }),
                  `${(item.title || "draft").toLowerCase().replace(/\s+/g, "-")}.md`
                )
              }
            >
              <Download size={14} aria-hidden="true" />
              .md
            </ActionButton>
            <ActionButton variant="secondary" size="sm" onClick={onDuplicate}>
              {dict.editor.duplicateDraft}
            </ActionButton>
            <ActionButton
              variant="danger"
              size="sm"
              onClick={() => setConfirmDeleteOpen(true)}
            >
              <Trash2 size={14} aria-hidden="true" />
              {dict.common.delete}
            </ActionButton>
          </div>
        </div>

        <TextField
          value={item.title}
          onChange={(e) => onUpdate({ title: e.target.value })}
          placeholder={dict.editor.titlePlaceholder}
          aria-label={dict.editor.titleLabel}
        />

        <SegmentedTabs
          value={subTab}
          onChange={(v) => setSubTab(v as typeof subTab)}
          size="sm"
          options={[
            { value: "writing", label: dict.editor.writingTab },
            {
              value: "checklist",
              label: `${dict.editor.checklistTab} (${doneTasks}/${item.checklist.length})`,
            },
            { value: "preview", label: dict.editor.previewTab },
            {
              value: "assets",
              label: `${dict.editor.assetsTab} (${item.assets.length})`,
            },
            {
              value: "metrics",
              label: `${dict.editor.metricsTab} (${item.snapshots.length})`,
            },
          ]}
        />
      </div>

      {/* Main Editor + Right Metadata Column */}
      <div className={styles.editorGrid}>
        <div>
          {subTab === "writing" && (
            <div className={styles.root}>
              {/* Live counts + platform length guidance */}
              <div className={styles.panel}>
                <div className={styles.sectionHeader}>
                  <div className={styles.topbarGroup}>
                    <span className={styles.statusBadge}>
                      {dict.editor.wordCount}: {wordCount}
                    </span>
                    <span className={styles.statusBadge}>
                      {dict.editor.charCount}: {charCount}
                      {platformSpec.hardCharLimit
                        ? ` / ${platformSpec.hardCharLimit}`
                        : ""}
                    </span>
                    <span className={styles.statusBadge}>
                      {dict.editor.readTime}: ~{readSec}s
                    </span>
                    <span className={styles.statusBadge}>
                      {dict.editor.speakTime}: ~{speakSec}s
                    </span>
                  </div>
                  <ActionButton
                    variant="secondary"
                    size="sm"
                    onClick={() =>
                      onSaveCustomTemplate({
                        id: `tpl-${Date.now()}`,
                        name:
                          item.title ||
                          `${platformSpec.name} ${dict.editor.templateSuffix}`,
                        format: item.format,
                        sections: formatDef.sections.map((s) => ({
                          key: s.key,
                          label: s.label[lang],
                          placeholder: s.placeholder[lang],
                        })),
                        defaultChecklist: item.checklist.map((c) => c.title),
                        isCustom: true,
                      })
                    }
                  >
                    {dict.editor.saveTemplate}
                  </ActionButton>
                </div>
                <p className={styles.sectionSub}>
                  {platformSpec.guidanceNote[lang]}{" "}
                  {dict.editor.recommendedChars.replace(
                    "{count}",
                    String(platformSpec.recommendedMaxChars)
                  )}
                </p>
                {item.format === "linkedin_carousel" && (
                  <p className={styles.sectionSub}>{dict.editor.handoffCarouselHint}</p>
                )}
              </div>

              {/* Format-specific structured writing boxes */}
              <div className={styles.panel}>
                {formatDef.sections.map((field) => (
                  <TextAreaField
                    key={field.key}
                    label={field.label[lang]}
                    value={item.sections[field.key] ?? ""}
                    placeholder={field.placeholder[lang]}
                    rows={field.rows ?? 3}
                    onChange={(e) =>
                      onUpdate({
                        sections: {
                          ...item.sections,
                          [field.key]: e.target.value,
                        },
                      })
                    }
                  />
                ))}

                {/* Short-Form Video Scene Table */}
                {item.format === "short_video" && (
                  <div className={styles.root} style={{ marginTop: "8px" }}>
                    <div className={styles.sectionHeader}>
                      <h3 className={styles.sectionTitle}>{dict.editor.scenesTitle}</h3>
                      <ActionButton size="sm" variant="secondary" onClick={addSceneRow}>
                        <Plus size={14} aria-hidden="true" />
                        {dict.editor.addScene}
                      </ActionButton>
                    </div>
                    {item.scenes.map((sc, idx) => (
                      <div key={sc.id} className={styles.listRow}>
                        <div style={{ width: "100%", display: "grid", gap: "8px" }}>
                          <div className={styles.sectionHeader}>
                            <strong>Scene #{sc.sceneNumber}</strong>
                            <div className={styles.topbarGroup}>
                              <NumberInput
                                value={sc.durationSeconds}
                                min={1}
                                max={300}
                                variant="compact"
                                aria-label={dict.editor.secondsLabel}
                                onChange={(e) => {
                                  const sec = Number(e.target.value) || 5;
                                  onUpdate({
                                    scenes: item.scenes.map((row, rIdx) =>
                                      rIdx === idx
                                        ? { ...row, durationSeconds: sec }
                                        : row
                                    ),
                                  });
                                }}
                              />
                              <ActionButton
                                size="sm"
                                variant="ghost"
                                iconOnly
                                aria-label={dict.editor.removeScene}
                                onClick={() =>
                                  onUpdate({
                                    scenes: item.scenes
                                      .filter((_, rIdx) => rIdx !== idx)
                                      .map((row, rIdx) => ({
                                        ...row,
                                        sceneNumber: rIdx + 1,
                                      })),
                                  })
                                }
                              >
                                <Trash2 size={14} aria-hidden="true" />
                              </ActionButton>
                            </div>
                          </div>
                          <div className={styles.threeCol}>
                            <TextField
                              label={dict.editor.voiceOverLabel}
                              value={sc.voiceOver}
                              variant="compact"
                              onChange={(e) =>
                                onUpdate({
                                  scenes: item.scenes.map((row, rIdx) =>
                                    rIdx === idx
                                      ? { ...row, voiceOver: e.target.value }
                                      : row
                                  ),
                                })
                              }
                            />
                            <TextField
                              label={dict.editor.visualLabel}
                              value={sc.visual}
                              variant="compact"
                              onChange={(e) =>
                                onUpdate({
                                  scenes: item.scenes.map((row, rIdx) =>
                                    rIdx === idx
                                      ? { ...row, visual: e.target.value }
                                      : row
                                  ),
                                })
                              }
                            />
                            <TextField
                              label={dict.editor.onScreenTextLabel}
                              value={sc.onScreenText}
                              variant="compact"
                              onChange={(e) =>
                                onUpdate({
                                  scenes: item.scenes.map((row, rIdx) =>
                                    rIdx === idx
                                      ? { ...row, onScreenText: e.target.value }
                                      : row
                                  ),
                                })
                              }
                            />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <TextAreaField
                  label={dict.editor.researchNotesLabel}
                  value={item.researchNotes}
                  placeholder={dict.editor.researchNotesPlaceholder}
                  rows={2}
                  onChange={(e) => onUpdate({ researchNotes: e.target.value })}
                />
                <TextAreaField
                  label={dict.editor.visualNotesLabel}
                  value={item.visualDirection}
                  placeholder={dict.editor.visualNotesPlaceholder}
                  rows={2}
                  onChange={(e) => onUpdate({ visualDirection: e.target.value })}
                />
              </div>
            </div>
          )}

          {subTab === "checklist" && (
            <section className={styles.panel}>
              <h3 className={styles.sectionTitle}>
                <CheckSquare size={16} aria-hidden="true" /> {dict.editor.checklistTab}
              </h3>

              <div className={styles.listRows}>
                {item.checklist.map((task, idx) => (
                  <div key={task.id} className={styles.listRow}>
                    <label
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "8px",
                        cursor: "pointer",
                        textDecoration: task.done ? "line-through" : "none",
                      }}
                    >
                      <Checkbox
                        checked={task.done}
                        onChange={(e) =>
                          onUpdate({
                            checklist: item.checklist.map((t, i) =>
                              i === idx ? { ...t, done: e.target.checked } : t
                            ),
                          })
                        }
                      />
                      <span>{task.title}</span>
                    </label>
                    <ActionButton
                      size="sm"
                      variant="ghost"
                      iconOnly
                      aria-label={dict.common.delete}
                      onClick={() =>
                        onUpdate({
                          checklist: item.checklist.filter((_, i) => i !== idx),
                        })
                      }
                    >
                      <Trash2 size={14} aria-hidden="true" />
                    </ActionButton>
                  </div>
                ))}
              </div>

              <div className={styles.inlineAddRow}>
                <TextField
                  value={newTaskText}
                  onChange={(e) => setNewTaskText(e.target.value)}
                  placeholder={dict.editor.addTaskPlaceholder}
                  variant="compact"
                />
                <button
                  type="button"
                  className={styles.inlineAddBtn}
                  aria-label={dict.editor.addTaskLabel}
                  onClick={() => {
                    if (!newTaskText.trim()) return;
                    onUpdate({
                      checklist: [
                        ...item.checklist,
                        {
                          id: `t-${Date.now()}`,
                          title: newTaskText.trim(),
                          done: false,
                        },
                      ],
                    });
                    setNewTaskText("");
                  }}
                >
                  <Plus size={16} aria-hidden="true" />
                </button>
              </div>
            </section>
          )}

          {subTab === "preview" && (
            <section className={styles.panel}>
              <Alert variant="info">{dict.editor.previewDisclaimer}</Alert>
              <div className={styles.previewFrame}>
                <div className={styles.sectionHeader}>
                  <strong>{workspace.brandName || workspace.name}</strong>
                  <span className={styles.statusBadge}>{platformSpec.name}</span>
                </div>
                <div
                  style={{ whiteSpace: "pre-wrap", fontSize: "0.9rem", lineHeight: 1.55 }}
                >
                  {platformSpec.foldPreviewChars &&
                  combinedText.length > platformSpec.foldPreviewChars ? (
                    <>
                      {combinedText.slice(0, platformSpec.foldPreviewChars)}
                      <div className={styles.previewFoldLine}>
                        {dict.editor.feedFoldNote.replace(
                          "{count}",
                          String(platformSpec.foldPreviewChars)
                        )}
                      </div>
                      {combinedText.slice(platformSpec.foldPreviewChars)}
                    </>
                  ) : (
                    combinedText || dict.editor.previewEmpty
                  )}
                </div>
              </div>
            </section>
          )}

          {subTab === "assets" && (
            <section className={styles.panel}>
              <h3 className={styles.sectionTitle}>{dict.editor.assetsTab}</h3>
              <div>
                <label
                  className={styles.statLabel}
                  style={{ display: "block", marginBottom: "6px" }}
                >
                  {dict.editor.uploadAsset}
                </label>
                <input
                  type="file"
                  accept="image/*,.pdf,.txt,.md"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (file) await onAttachFile(file);
                    e.target.value = "";
                  }}
                />
              </div>

              <div className={styles.twoCol}>
                <TextField
                  label={dict.editor.linkTitleLabel}
                  value={linkTitle}
                  onChange={(e) => setLinkTitle(e.target.value)}
                  placeholder={dict.editor.linkTitlePlaceholder}
                  variant="compact"
                />
                <TextField
                  label={dict.editor.externalUrlLabel}
                  value={linkUrl}
                  onChange={(e) => setLinkUrl(e.target.value)}
                  placeholder="https://..."
                  variant="compact"
                />
              </div>
              <div>
                <ActionButton
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    if (!linkUrl.trim()) return;
                    onAttachLink(linkTitle, linkUrl);
                    setLinkTitle("");
                    setLinkUrl("");
                  }}
                >
                  <Plus size={14} aria-hidden="true" />
                  {dict.editor.addLinkAsset}
                </ActionButton>
              </div>

              <div className={styles.listRows}>
                {item.assets.map((ast) => (
                  <div key={ast.id} className={styles.listRow}>
                    <div>
                      <strong>{ast.title}</strong>
                      <div className={styles.sectionSub}>{ast.kind}</div>
                      {ast.kind === "image" && objectUrls[ast.id] && (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img
                          src={objectUrls[ast.id]}
                          alt={ast.title}
                          style={{
                            maxWidth: "220px",
                            maxHeight: "140px",
                            borderRadius: "8px",
                            marginTop: "6px",
                            border: "1px solid var(--border)",
                          }}
                        />
                      )}
                      {ast.kind === "link" && (
                        <a
                          href={ast.urlOrBlobId}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={styles.sectionSub}
                        >
                          {ast.urlOrBlobId}
                        </a>
                      )}
                    </div>
                    <ActionButton
                      size="sm"
                      variant="ghost"
                      iconOnly
                      aria-label={dict.common.delete}
                      onClick={() => onRemoveAsset(ast)}
                    >
                      <Trash2 size={14} aria-hidden="true" />
                    </ActionButton>
                  </div>
                ))}
              </div>
            </section>
          )}

          {subTab === "metrics" && (
            <section className={styles.panel}>
              <h3 className={styles.sectionTitle}>{dict.editor.metricsTab}</h3>
              <div className={styles.twoCol}>
                <TextField
                  label={dict.analytics.snapshotLabel}
                  value={snapLabel}
                  onChange={(e) => setSnapLabel(e.target.value)}
                  variant="compact"
                />
                <DatePicker
                  label={dict.analytics.snapshotDate}
                  value={snapDate}
                  onChange={(v) => v && setSnapDate(v)}
                  locale={lang}
                  variant="compact"
                />
                <NumberInput
                  label={dict.analytics.metrics.impressions}
                  type="text"
                  value={snapImps}
                  onChange={(e) => setSnapImps(e.target.value)}
                  placeholder={dict.analytics.metrics.blankIfUnknown}
                  variant="compact"
                />
                <NumberInput
                  label={dict.analytics.metrics.likes}
                  type="text"
                  value={snapLikes}
                  onChange={(e) => setSnapLikes(e.target.value)}
                  variant="compact"
                />
                <NumberInput
                  label={dict.analytics.metrics.comments}
                  type="text"
                  value={snapComments}
                  onChange={(e) => setSnapComments(e.target.value)}
                  variant="compact"
                />
                <NumberInput
                  label={dict.analytics.metrics.saves}
                  type="text"
                  value={snapSaves}
                  onChange={(e) => setSnapSaves(e.target.value)}
                  variant="compact"
                />
              </div>
              <div>
                <ActionButton
                  size="sm"
                  variant="primary"
                  onClick={() => {
                    const num = (s: string) => (s.trim() === "" ? null : Number(s));
                    onAddSnapshot({
                      label: snapLabel || dict.editor.snapshotDefaultName,
                      recordedAt: snapDate,
                      impressions: num(snapImps),
                      likes: num(snapLikes),
                      comments: num(snapComments),
                      saves: num(snapSaves),
                    });
                    setSnapImps("");
                    setSnapLikes("");
                    setSnapComments("");
                    setSnapSaves("");
                  }}
                >
                  <Plus size={14} aria-hidden="true" />
                  {dict.analytics.logSnapshot}
                </ActionButton>
              </div>
              <div className={styles.listRows}>
                {item.snapshots.map((sn) => {
                  const derived = computeDerivedMetrics(sn);
                  return (
                    <div key={sn.id} className={styles.listRow}>
                      <strong>
                        {sn.label} ({sn.recordedAt})
                      </strong>
                      <div className={styles.topbarGroup}>
                        <span className={styles.statusBadge}>
                          Imp: {sn.impressions ?? "-"}
                        </span>
                        <span className={styles.statusBadge}>
                          Eng: {derived.totalEngagements ?? "-"}
                        </span>
                        <span className={styles.statusBadge}>
                          ER:{" "}
                          {derived.engagementRateByImpressions !== null
                            ? `${derived.engagementRateByImpressions}%`
                            : "-"}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}
        </div>

        {/* Right Metadata Panel */}
        <aside className={styles.panel}>
          <h3 className={styles.sectionTitle}>{dict.editor.metaTitle}</h3>
          <CustomSelect
            label={dict.common.fields.platform}
            layout="stacked"
            variant="compact"
            value={item.platform}
            onChange={(v) => onUpdate({ platform: v as PlatformId })}
            options={workspace.activePlatforms.map((p) => ({
              value: p,
              label: PLATFORM_SPECS[p].name,
            }))}
          />
          <CustomSelect
            label={dict.common.fields.format}
            layout="stacked"
            variant="compact"
            value={item.format}
            onChange={(v) => onUpdate({ format: v as ContentFormat })}
            options={CONTENT_FORMATS.map((f) => ({
              value: f,
              label: f.replace(/_/g, " "),
            }))}
          />
          <CustomSelect
            label={dict.common.fields.stage}
            layout="stacked"
            variant="compact"
            value={item.statusId}
            onChange={(statusId) => onUpdate({ statusId })}
            options={workspace.statuses.map((s) => ({
              value: s.id,
              label: s.label,
            }))}
          />
          <CustomSelect
            label={dict.common.fields.pillar}
            layout="stacked"
            variant="compact"
            value={item.pillarId ?? "none"}
            onChange={(v) => onUpdate({ pillarId: v === "none" ? null : v })}
            options={[
              { value: "none", label: dict.common.none },
              ...workspace.pillars.map((p) => ({ value: p.id, label: p.name })),
            ]}
          />
          <CustomSelect
            label={dict.common.fields.campaign}
            layout="stacked"
            variant="compact"
            value={item.campaignId ?? "none"}
            onChange={(v) => onUpdate({ campaignId: v === "none" ? null : v })}
            options={[
              { value: "none", label: dict.common.none },
              ...workspace.campaigns.map((c) => ({ value: c.id, label: c.name })),
            ]}
          />
          <DatePicker
            label={dict.calendar.dateModePublish}
            value={item.plannedDate ?? ""}
            onChange={(v) => onUpdate({ plannedDate: v || null })}
            locale={lang}
            variant="compact"
          />
          <TextField
            label={dict.common.fields.plannedTime}
            value={item.plannedTime ?? ""}
            onChange={(e) => onUpdate({ plannedTime: e.target.value || null })}
            placeholder={dict.common.fields.plannedTimePlaceholder}
            variant="compact"
          />
          <DatePicker
            label={dict.calendar.dateModeDeadlines}
            value={item.productionDeadline ?? ""}
            onChange={(v) => onUpdate({ productionDeadline: v || null })}
            locale={lang}
            variant="compact"
          />
          <CustomSelect
            label={dict.common.fields.priority}
            layout="stacked"
            variant="compact"
            value={item.priority}
            onChange={(v) => onUpdate({ priority: v as PriorityLevel })}
            options={PRIORITIES.map((p) => ({
              value: p,
              label: dict.common.levels[p],
            }))}
          />
          <CustomSelect
            label={dict.common.fields.effort}
            layout="stacked"
            variant="compact"
            value={item.estimatedEffort}
            onChange={(v) => onUpdate({ estimatedEffort: v as EffortLevel })}
            options={[
              { value: "low", label: dict.common.levels.low },
              { value: "medium", label: dict.common.levels.medium },
              { value: "high", label: dict.common.levels.high },
            ]}
          />
          <label
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "8px",
              cursor: "pointer",
              fontSize: "0.86rem",
              fontWeight: 600,
            }}
          >
            <Checkbox
              checked={item.evergreen}
              onChange={(e) => onUpdate({ evergreen: e.target.checked })}
            />
            <span>{dict.common.fields.evergreen}</span>
          </label>
          <TextField
            label={dict.board.publishedUrl}
            value={item.publishedUrl}
            onChange={(e) => onUpdate({ publishedUrl: e.target.value })}
            placeholder="https://..."
            variant="compact"
          />
        </aside>
      </div>

      <ConfirmDialog
        open={confirmDeleteOpen}
        onClose={() => setConfirmDeleteOpen(false)}
        onConfirm={() => {
          setConfirmDeleteOpen(false);
          onDelete();
        }}
        title={dict.common.confirmDeleteTitle}
        description={dict.common.confirmDeleteDesc}
        confirmLabel={dict.common.delete}
        cancelLabel={dict.common.cancel}
        tone="danger"
      />
    </div>
  );
}
