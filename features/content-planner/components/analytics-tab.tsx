"use client";

import { useMemo, useRef, useState } from "react";
import { BarChart3, Download, FileText, HardDrive, Plus, Upload } from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import { Alert } from "@/components/ui/alert";
import { Checkbox } from "@/components/ui/checkbox";
import { CustomSelect } from "@/components/ui/custom-select";
import { DatePicker } from "@/components/ui/date-picker";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { NumberInput } from "@/components/ui/number-input";
import { TextField } from "@/components/ui/text-field";
import { downloadBlob } from "@/lib/browser/download";
import { useI18n } from "@/lib/i18n/context";
import { PLATFORM_SPECS } from "../data/platform-specs";
import { computeWorkspaceAnalytics } from "../services/analytics";
import {
  exportCalendarCsv,
  exportCampaignsCsv,
  exportIdeasCsv,
  exportMetricsCsv,
  exportWorkspaceIcs,
  generateWorkspacePdf,
  validateWorkspaceBackupJson,
  type BackupImportValidationResult,
} from "../services/exports";
import { formatIsoDate } from "../services/scheduling-intelligence";
import type { StorageStats } from "../store/storage";
import type { ContentWorkspace, PerformanceSnapshot, PlatformId } from "../types";
import styles from "../styles.module.css";

interface AnalyticsTabProps {
  workspace: ContentWorkspace;
  allWorkspaces: ContentWorkspace[];
  storageStats: StorageStats | null;
  onSelectContent: (itemId: string) => void;
  onAddSnapshot: (itemId: string, snapshot: Omit<PerformanceSnapshot, "id">) => void;
  onImportWorkspaces: (imported: ContentWorkspace[], mode: "merge" | "replace") => void;
}

function parseOptionalMetric(raw: string): number | null {
  const trimmed = raw.trim();
  if (trimmed === "") return null;
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function AnalyticsTab({
  workspace,
  allWorkspaces,
  storageStats,
  onSelectContent,
  onAddSnapshot,
  onImportWorkspaces,
}: AnalyticsTabProps) {
  const { t, locale } = useI18n();
  const dict = t.contentPlanner;
  const lang = locale === "id" ? "id" : "en";

  // Filters
  const [filterPlatform, setFilterPlatform] = useState("all");
  const [filterPillar, setFilterPillar] = useState("all");
  const [filterCampaign, setFilterCampaign] = useState("all");

  // Manual Snapshot Logger (keeps blank vs 0 strictly distinct)
  const activeItems = useMemo(
    () => workspace.items.filter((i) => !i.archived),
    [workspace.items]
  );
  const [targetContentId, setTargetContentId] = useState(() => activeItems[0]?.id ?? "");
  const [snapLabel, setSnapLabel] = useState("24h");
  const [snapDate, setSnapDate] = useState(() => formatIsoDate(new Date()));
  const [impressions, setImpressions] = useState("");
  const [reach, setReach] = useState("");
  const [views, setViews] = useState("");
  const [likes, setLikes] = useState("");
  const [comments, setComments] = useState("");
  const [shares, setShares] = useState("");
  const [saves, setSaves] = useState("");
  const [clicks, setClicks] = useState("");
  const [followersGained, setFollowersGained] = useState("");

  // ICS option & Backup Import
  const [icsIncludeDeadlines, setIcsIncludeDeadlines] = useState(true);
  const [importPreview, setImportPreview] = useState<BackupImportValidationResult | null>(
    null
  );
  const [busyPdf, setBusyPdf] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const summary = useMemo(
    () =>
      computeWorkspaceAnalytics(workspace, {
        platform: filterPlatform as PlatformId | "all",
        pillarId: filterPillar,
        campaignId: filterCampaign,
      }),
    [workspace, filterPlatform, filterPillar, filterCampaign]
  );

  const handleLogSnapshot = () => {
    const resolvedId = targetContentId || activeItems[0]?.id;
    if (!resolvedId) return;
    onAddSnapshot(resolvedId, {
      label: snapLabel.trim() || "Manual",
      recordedAt: snapDate || formatIsoDate(new Date()),
      impressions: parseOptionalMetric(impressions),
      reach: parseOptionalMetric(reach),
      views: parseOptionalMetric(views),
      likes: parseOptionalMetric(likes),
      comments: parseOptionalMetric(comments),
      shares: parseOptionalMetric(shares),
      saves: parseOptionalMetric(saves),
      clicks: parseOptionalMetric(clicks),
      followersGained: parseOptionalMetric(followersGained),
    });
    setImpressions("");
    setReach("");
    setViews("");
    setLikes("");
    setComments("");
    setShares("");
    setSaves("");
    setClicks("");
    setFollowersGained("");
  };

  const handlePdfExport = async (
    kind: "calendar" | "weekly" | "campaign" | "performance"
  ) => {
    setBusyPdf(true);
    try {
      const bytes = await generateWorkspacePdf(workspace, kind, lang);
      const copy = new Uint8Array(bytes.byteLength);
      copy.set(bytes);
      downloadBlob(
        new Blob([copy], { type: "application/pdf" }),
        `content-planner-${kind}.pdf`
      );
    } finally {
      setBusyPdf(false);
    }
  };

  const handleImportFile = async (file: File | undefined) => {
    if (!file) return;
    const text = await file.text();
    const res = validateWorkspaceBackupJson(text);
    setImportPreview(res);
  };

  const renderInsightText = (insight: (typeof summary.insights)[number]): string => {
    if (insight.key === "planned_vs_published") {
      return `Published ${insight.params.published} of ${insight.params.planned} scheduled items in this filtered view (n=${insight.sampleSize}).`;
    }
    if (insight.key === "saves_by_format") {
      return `${String(insight.params.topFormat).replace(/_/g, " ")} averaged ${insight.params.topAvgSaves} saves vs ${insight.params.otherAvgSaves} for ${String(insight.params.otherFormat).replace(/_/g, " ")} across logged snapshots (n=${insight.sampleSize}).`;
    }
    if (insight.key === "impressions_by_pillar") {
      return `Pillar "${insight.params.topPillar}" averaged ${insight.params.topAvg} impressions vs ${insight.params.otherAvg} for "${insight.params.otherPillar}" (n=${insight.sampleSize}).`;
    }
    if (insight.key === "concentration") {
      return `Top ${insight.params.count} posts account for ${insight.params.sharePercent}% of logged engagements across ${insight.params.totalCount} items.`;
    }
    return `Log performance snapshots on at least 2 published posts to compare formats or pillars cleanly.`;
  };

  return (
    <div className={styles.root}>
      <Alert variant="info">{dict.analytics.honestyBanner}</Alert>

      {/* Filters & Summary Strip */}
      <div className={styles.panel}>
        <div className={styles.sectionHeader}>
          <h2 className={styles.sectionTitle}>
            <BarChart3 size={17} aria-hidden="true" /> {dict.analytics.title}
          </h2>
          <div className={styles.toolbar}>
            <CustomSelect
              value={filterPlatform}
              onChange={setFilterPlatform}
              variant="compact"
              ariaLabel={dict.library.allPlatforms}
              options={[
                { value: "all", label: dict.library.allPlatforms },
                ...workspace.activePlatforms.map((p) => ({
                  value: p,
                  label: PLATFORM_SPECS[p].name,
                })),
              ]}
            />
            <CustomSelect
              value={filterPillar}
              onChange={setFilterPillar}
              variant="compact"
              ariaLabel={dict.library.allPillars}
              options={[
                { value: "all", label: dict.library.allPillars },
                ...workspace.pillars.map((p) => ({ value: p.id, label: p.name })),
              ]}
            />
            <CustomSelect
              value={filterCampaign}
              onChange={setFilterCampaign}
              variant="compact"
              ariaLabel={dict.library.allCampaigns}
              options={[
                { value: "all", label: dict.library.allCampaigns },
                ...workspace.campaigns.map((c) => ({ value: c.id, label: c.name })),
              ]}
            />
          </div>
        </div>

        <div className={styles.statsStrip}>
          <div className={styles.statCell}>
            <span className={styles.statValue}>{summary.totalItems}</span>
            <span className={styles.statLabel}>{dict.analytics.stats.totalItems}</span>
          </div>
          <div className={styles.statCell}>
            <span className={styles.statValue}>{summary.plannedCount}</span>
            <span className={styles.statLabel}>{dict.analytics.stats.plannedDates}</span>
          </div>
          <div className={styles.statCell}>
            <span className={styles.statValue}>{summary.publishedCount}</span>
            <span className={styles.statLabel}>
              {dict.analytics.stats.confirmedPublished}
            </span>
          </div>
          <div className={styles.statCell}>
            <span className={styles.statValue}>{summary.itemsWithSnapshots}</span>
            <span className={styles.statLabel}>{dict.analytics.stats.withSnapshots}</span>
          </div>
        </div>
      </div>

      {/* Log Manual Performance Snapshot */}
      <section className={styles.panel}>
        <h3 className={styles.sectionTitle}>{dict.analytics.logSnapshot}</h3>
        {activeItems.length === 0 ? (
          <p className={styles.sectionSub}>{dict.library.repurpose.noSource}</p>
        ) : (
          <>
            <div className={styles.threeCol}>
              <CustomSelect
                label={dict.analytics.selectContent}
                layout="stacked"
                variant="compact"
                value={targetContentId || activeItems[0]?.id || ""}
                onChange={setTargetContentId}
                options={activeItems.map((i) => ({
                  value: i.id,
                  label: `${i.title} (${PLATFORM_SPECS[i.platform].name})`,
                }))}
              />
              <TextField
                label={dict.analytics.snapshotLabel}
                value={snapLabel}
                onChange={(e) => setSnapLabel(e.target.value)}
                placeholder={dict.analytics.snapshotPlaceholder}
                variant="compact"
              />
              <DatePicker
                label={dict.analytics.snapshotDate}
                value={snapDate}
                onChange={(v) => v && setSnapDate(v)}
                locale={lang}
                variant="compact"
              />
            </div>

            <div className={styles.threeCol}>
              <NumberInput
                label={dict.analytics.metrics.impressions}
                type="text"
                value={impressions}
                onChange={(e) => setImpressions(e.target.value)}
                placeholder={dict.analytics.metrics.blankIfUnavailable}
                variant="compact"
              />
              <NumberInput
                label={dict.analytics.metrics.reach}
                type="text"
                value={reach}
                onChange={(e) => setReach(e.target.value)}
                placeholder={dict.analytics.metrics.blankIfUnavailable}
                variant="compact"
              />
              <NumberInput
                label={dict.analytics.metrics.views}
                type="text"
                value={views}
                onChange={(e) => setViews(e.target.value)}
                placeholder={dict.analytics.metrics.blankIfUnavailable}
                variant="compact"
              />
              <NumberInput
                label={dict.analytics.metrics.likesReactions}
                type="text"
                value={likes}
                onChange={(e) => setLikes(e.target.value)}
                placeholder={dict.analytics.metrics.zeroOrBlank}
                variant="compact"
              />
              <NumberInput
                label={dict.analytics.metrics.comments}
                type="text"
                value={comments}
                onChange={(e) => setComments(e.target.value)}
                placeholder={dict.analytics.metrics.zeroOrBlank}
                variant="compact"
              />
              <NumberInput
                label={dict.analytics.metrics.shares}
                type="text"
                value={shares}
                onChange={(e) => setShares(e.target.value)}
                placeholder={dict.analytics.metrics.zeroOrBlank}
                variant="compact"
              />
              <NumberInput
                label={dict.analytics.metrics.saves}
                type="text"
                value={saves}
                onChange={(e) => setSaves(e.target.value)}
                placeholder={dict.analytics.metrics.zeroOrBlank}
                variant="compact"
              />
              <NumberInput
                label={dict.analytics.metrics.clicks}
                type="text"
                value={clicks}
                onChange={(e) => setClicks(e.target.value)}
                placeholder={dict.analytics.metrics.zeroOrBlank}
                variant="compact"
              />
              <NumberInput
                label={dict.analytics.metrics.followersGained}
                type="text"
                value={followersGained}
                onChange={(e) => setFollowersGained(e.target.value)}
                placeholder={dict.analytics.metrics.zeroOrBlank}
                variant="compact"
              />
            </div>

            <div>
              <ActionButton variant="primary" onClick={handleLogSnapshot}>
                <Plus size={15} aria-hidden="true" />
                {dict.analytics.logSnapshot}
              </ActionButton>
            </div>
          </>
        )}
      </section>

      {/* Observations & Recorded Snapshots */}
      <div className={styles.twoCol}>
        <section className={styles.panel}>
          <h3 className={styles.sectionTitle}>{dict.analytics.insightsTitle}</h3>
          <div className={styles.listRows}>
            {summary.insights.map((ins) => (
              <div key={ins.id} className={styles.listRow}>
                <span>{renderInsightText(ins)}</span>
              </div>
            ))}
          </div>
          <div className={styles.sectionSub}>
            <strong>{dict.analytics.formulasTitle}:</strong> ER(Impressions) = (likes +
            comments + shares + saves) / impressions * 100 | CTR = clicks / impressions *
            100
          </div>
        </section>

        <section className={styles.panel}>
          <h3 className={styles.sectionTitle}>{dict.analytics.topPostsTitle}</h3>
          {summary.topPosts.length === 0 ? (
            <p className={styles.sectionSub}>{dict.analytics.noSnapshots}</p>
          ) : (
            <div className={styles.listRows}>
              {summary.topPosts.map(({ item, snapshot, derived }) => (
                <div key={item.id} className={styles.listRow}>
                  <div>
                    <button
                      type="button"
                      onClick={() => onSelectContent(item.id)}
                      style={{
                        background: "none",
                        border: "none",
                        padding: 0,
                        fontWeight: 700,
                        cursor: "pointer",
                        color: "var(--text)",
                        textAlign: "left",
                      }}
                    >
                      {item.title}
                    </button>
                    <div className={styles.sectionSub}>
                      {PLATFORM_SPECS[item.platform].name} · {snapshot.label} (
                      {snapshot.recordedAt})
                    </div>
                  </div>
                  <div className={styles.topbarGroup}>
                    <span className={styles.statusBadge}>
                      Imp: {snapshot.impressions ?? "-"}
                    </span>
                    <span className={`${styles.badge} ${styles.tone_lime}`}>
                      ER:{" "}
                      {derived.engagementRateByImpressions !== null
                        ? `${derived.engagementRateByImpressions}%`
                        : "-"}
                    </span>
                    {derived.clickThroughRate !== null && (
                      <span className={styles.statusBadge}>
                        CTR: {derived.clickThroughRate}%
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Export, ICS, Backup & Local Storage Center */}
      <section className={styles.panel}>
        <h2 className={styles.sectionTitle}>{dict.analytics.exportCenter}</h2>

        <div className={styles.toolbar}>
          <ActionButton
            variant="secondary"
            size="sm"
            onClick={() =>
              downloadBlob(
                new Blob([exportCalendarCsv(workspace)], {
                  type: "text/csv;charset=utf-8",
                }),
                "content-calendar.csv"
              )
            }
          >
            <Download size={14} aria-hidden="true" /> {dict.analytics.exports.csvCalendar}
          </ActionButton>
          <ActionButton
            variant="secondary"
            size="sm"
            onClick={() =>
              downloadBlob(
                new Blob([exportIdeasCsv(workspace)], {
                  type: "text/csv;charset=utf-8",
                }),
                "idea-bank.csv"
              )
            }
          >
            <Download size={14} aria-hidden="true" /> {dict.analytics.exports.csvIdeas}
          </ActionButton>
          <ActionButton
            variant="secondary"
            size="sm"
            onClick={() =>
              downloadBlob(
                new Blob([exportMetricsCsv(workspace)], {
                  type: "text/csv;charset=utf-8",
                }),
                "content-metrics.csv"
              )
            }
          >
            <Download size={14} aria-hidden="true" /> {dict.analytics.exports.csvMetrics}
          </ActionButton>
          <ActionButton
            variant="secondary"
            size="sm"
            onClick={() =>
              downloadBlob(
                new Blob([exportCampaignsCsv(workspace)], {
                  type: "text/csv;charset=utf-8",
                }),
                "campaigns.csv"
              )
            }
          >
            <Download size={14} aria-hidden="true" />{" "}
            {dict.analytics.exports.csvCampaigns}
          </ActionButton>
        </div>

        <div className={styles.toolbar}>
          <ActionButton
            variant="secondary"
            size="sm"
            disabled={busyPdf}
            onClick={() => handlePdfExport("calendar")}
          >
            <FileText size={14} aria-hidden="true" /> {dict.analytics.exports.pdfCalendar}
          </ActionButton>
          <ActionButton
            variant="secondary"
            size="sm"
            disabled={busyPdf}
            onClick={() => handlePdfExport("weekly")}
          >
            <FileText size={14} aria-hidden="true" /> {dict.analytics.exports.pdfWeekly}
          </ActionButton>
          <ActionButton
            variant="secondary"
            size="sm"
            disabled={busyPdf}
            onClick={() => handlePdfExport("campaign")}
          >
            <FileText size={14} aria-hidden="true" />{" "}
            {dict.analytics.exports.pdfCampaigns}
          </ActionButton>
          <ActionButton
            variant="secondary"
            size="sm"
            disabled={busyPdf}
            onClick={() => handlePdfExport("performance")}
          >
            <FileText size={14} aria-hidden="true" />{" "}
            {dict.analytics.exports.pdfPerformance}
          </ActionButton>
        </div>

        <div className={styles.toolbar}>
          <ActionButton
            variant="secondary"
            size="sm"
            onClick={() =>
              downloadBlob(
                new Blob(
                  [
                    exportWorkspaceIcs(workspace, {
                      includeProductionDeadlines: icsIncludeDeadlines,
                    }),
                  ],
                  { type: "text/calendar;charset=utf-8" }
                ),
                "content-planner.ics"
              )
            }
          >
            <Download size={14} aria-hidden="true" /> {dict.analytics.exports.icsSnapshot}
          </ActionButton>
          <label
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "8px",
              cursor: "pointer",
              fontSize: "0.84rem",
            }}
          >
            <Checkbox
              checked={icsIncludeDeadlines}
              onChange={(e) => setIcsIncludeDeadlines(e.target.checked)}
            />
            <span>{dict.analytics.exports.icsIncludeDeadlines}</span>
          </label>
        </div>
        <p className={styles.sectionSub}>{dict.analytics.icsDisclaimer}</p>

        <div className={styles.toolbar}>
          <ActionButton
            variant="primary"
            size="sm"
            onClick={() =>
              downloadBlob(
                new Blob(
                  [
                    JSON.stringify(
                      {
                        version: 1,
                        exportedAt: new Date().toISOString(),
                        workspaces: allWorkspaces,
                      },
                      null,
                      2
                    ),
                  ],
                  { type: "application/json" }
                ),
                `ramupod-content-planner-backup-${formatIsoDate(new Date())}.json`
              )
            }
          >
            <Download size={14} aria-hidden="true" /> {dict.analytics.exports.jsonBackup}
          </ActionButton>
          <ActionButton
            variant="secondary"
            size="sm"
            onClick={() => fileInputRef.current?.click()}
          >
            <Upload size={14} aria-hidden="true" /> {dict.analytics.importJson}
          </ActionButton>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            className={styles.srOnly}
            onChange={(e) => {
              handleImportFile(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
        </div>

        {/* Storage Usage */}
        <div
          style={{
            borderTop: "1px dashed var(--border)",
            paddingTop: "12px",
            display: "grid",
            gap: "6px",
          }}
        >
          <div className={styles.topbarGroup}>
            <HardDrive size={15} aria-hidden="true" />
            <strong>{dict.analytics.storageTitle}:</strong>
            {storageStats && (
              <span className={styles.statusBadge}>
                {dict.analytics.storageStats
                  .replace("{state}", formatBytes(storageStats.stateBytes))
                  .replace("{assets}", formatBytes(storageStats.assetBytes))
                  .replace("{count}", String(storageStats.assetCount))}
              </span>
            )}
          </div>
          <p className={styles.sectionSub}>{dict.analytics.storageNotice}</p>
        </div>
      </section>

      {/* Validated Import Preview Modal */}
      <ModalDialog
        open={Boolean(importPreview)}
        onClose={() => setImportPreview(null)}
        title={dict.analytics.importPreviewTitle}
        maxWidth={500}
        footer={
          importPreview?.valid ? (
            <>
              <ActionButton variant="secondary" onClick={() => setImportPreview(null)}>
                {dict.common.cancel}
              </ActionButton>
              <ActionButton
                variant="secondary"
                onClick={() => {
                  onImportWorkspaces(importPreview.workspaces, "merge");
                  setImportPreview(null);
                }}
              >
                {dict.analytics.importMerge}
              </ActionButton>
              <ActionButton
                variant="primary"
                onClick={() => {
                  onImportWorkspaces(importPreview.workspaces, "replace");
                  setImportPreview(null);
                }}
              >
                {dict.analytics.importReplace}
              </ActionButton>
            </>
          ) : (
            <ActionButton variant="secondary" onClick={() => setImportPreview(null)}>
              {dict.common.close}
            </ActionButton>
          )
        }
      >
        {importPreview &&
          (importPreview.valid ? (
            <div className={styles.root}>
              <Alert variant="success">
                {dict.analytics.importValidSummary
                  .replace("{workspaces}", String(importPreview.workspaces.length))
                  .replace("{items}", String(importPreview.itemCount))
                  .replace("{ideas}", String(importPreview.ideaCount))
                  .replace("{campaigns}", String(importPreview.campaignCount))}
              </Alert>
              <div className={styles.listRows}>
                {importPreview.workspaces.map((w) => (
                  <div key={w.id} className={styles.listRow}>
                    <strong>{w.name}</strong>
                    <span className={styles.statusBadge}>
                      {dict.analytics.importWorkspaceItems.replace(
                        "{count}",
                        String(w.items.length)
                      )}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <Alert variant="error">
              {importPreview.error ?? dict.analytics.importInvalidJson}
            </Alert>
          ))}
      </ModalDialog>
    </div>
  );
}
