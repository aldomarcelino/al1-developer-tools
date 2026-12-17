"use client";

import { useMemo, useRef, useState } from "react";
import { BarChart3, Bell, Download, FileText, Upload } from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import { Alert } from "@/components/ui/alert";
import { Checkbox } from "@/components/ui/checkbox";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { TextAreaField } from "@/components/ui/text-field";
import { downloadBlob } from "@/lib/browser/download";
import { useI18n } from "@/lib/i18n/context";
import {
  exportAssignmentIcs,
  exportAssignmentsCsv,
  exportGradesCsv,
  exportStudyLogsCsv,
  exportSubmissionsCsv,
  generateAssignmentPdf,
  validateAssignmentBackupJson,
  type BackupImportValidation,
} from "../services/exports";
import {
  computeAcademicInsights,
  computeWeeklySnapshotStats,
} from "../services/grades-insights";
import { addDaysIso, formatIsoDate } from "../services/priority-engine";
import type { AssignmentStorageStats } from "../store/storage";
import type { AssignmentWorkspace, WeeklyReviewNote } from "../types/index";
import styles from "../styles.module.css";

interface InsightsTabProps {
  workspace: AssignmentWorkspace;
  allWorkspaces: AssignmentWorkspace[];
  storageStats: AssignmentStorageStats | null;
  onUpdateReminders: (patch: Partial<AssignmentWorkspace["reminders"]>) => void;
  onSaveWeeklyReview: (review: WeeklyReviewNote) => void;
  onImportWorkspaces: (
    imported: AssignmentWorkspace[],
    mode: "merge" | "replace"
  ) => void;
}

function getCurrentMondayIso(): string {
  const now = new Date();
  const dow = now.getDay();
  const diff = dow === 0 ? -6 : 1 - dow;
  return addDaysIso(formatIsoDate(now), diff);
}

export function InsightsTab({
  workspace,
  allWorkspaces,
  storageStats,
  onUpdateReminders,
  onSaveWeeklyReview,
  onImportWorkspaces,
}: InsightsTabProps) {
  const { t, locale } = useI18n();
  const dict = t.assignmentTracker;
  const lang = locale === "id" ? "id" : "en";
  const weekStart = getCurrentMondayIso();

  const report = useMemo(() => computeAcademicInsights(workspace), [workspace]);
  const weeklyStats = useMemo(
    () => computeWeeklySnapshotStats(workspace, weekStart),
    [workspace, weekStart]
  );

  const existingReview = workspace.weeklyReviews[weekStart];
  const [reviewForm, setReviewForm] = useState<WeeklyReviewNote>(() => ({
    weekStart,
    wentWell: existingReview?.wentWell ?? "",
    tookLonger: existingReview?.tookLonger ?? "",
    prioritizeNext: existingReview?.prioritizeNext ?? "",
    earlyPrepDeadlines: existingReview?.earlyPrepDeadlines ?? "",
    updatedAt: new Date().toISOString(),
  }));

  const [icsIncludeBlocks, setIcsIncludeBlocks] = useState(true);
  const [busyPdf, setBusyPdf] = useState(false);
  const [importPreview, setImportPreview] = useState<BackupImportValidation | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const renderInsight = (ins: (typeof report.insights)[number]) => {
    if (ins.code === "due_48h") {
      return `You have ${ins.meta.count} assignment(s) due within the next 48 hours.`;
    }
    if (ins.code === "ready_not_submitted") {
      return `You have ${ins.meta.count} assignment(s) marked Ready to Submit that have not been confirmed submitted.`;
    }
    if (ins.code === "underestimated_type") {
      return `${String(ins.meta.type).replace(/_/g, " ")} assignments exceeded initial effort estimates in ${ins.meta.count} recorded cases.`;
    }
    if (ins.code === "dominant_workload_type") {
      return `${String(ins.meta.type).replace(/_/g, " ")} tasks account for ~${ins.meta.hours}h of remaining workload (n=${ins.sampleSize}).`;
    }
    return `Add and complete a few assignments or study sessions to surface pattern comparisons cleanly (n=${ins.sampleSize}).`;
  };

  const handlePdf = async (kind: "overview" | "deadlines" | "study_plan" | "grades") => {
    setBusyPdf(true);
    try {
      const bytes = await generateAssignmentPdf(workspace, kind, lang);
      const copy = new Uint8Array(bytes.byteLength);
      copy.set(bytes);
      downloadBlob(
        new Blob([copy], { type: "application/pdf" }),
        `assignment-tracker-${kind}.pdf`
      );
    } finally {
      setBusyPdf(false);
    }
  };

  return (
    <div className={styles.root}>
      <Alert variant="info">{dict.insights.honestyBanner}</Alert>

      <div className={styles.statsStrip}>
        <div className={styles.statCell}>
          <span className={styles.statValue}>{report.completedCount}</span>
          <span className={styles.statLabel}>{dict.insights.stats.submittedGraded}</span>
        </div>
        <div className={styles.statCell}>
          <span className={styles.statValue}>{report.submittedOnTimeCount}</span>
          <span className={styles.statLabel}>{dict.insights.stats.submittedOnTime}</span>
        </div>
        <div className={styles.statCell}>
          <span className={styles.statValue}>{report.submittedLateCount}</span>
          <span className={styles.statLabel}>{dict.insights.stats.submittedLate}</span>
        </div>
        <div className={styles.statCell}>
          <span className={styles.statValue}>
            {(report.totalTrackedMinutes / 60).toFixed(1)}h
          </span>
          <span className={styles.statLabel}>{dict.insights.stats.trackedStudyTime}</span>
        </div>
      </div>

      <div className={styles.twoCol}>
        <section className={styles.panel}>
          <h2 className={styles.sectionTitle}>
            <BarChart3 size={17} aria-hidden="true" /> {dict.insights.title}
          </h2>
          <div className={styles.listRows}>
            {report.insights.map((ins) => (
              <div key={ins.id} className={styles.listRow}>
                <span>{renderInsight(ins)}</span>
                <span className={styles.statusBadge}>n={ins.sampleSize}</span>
              </div>
            ))}
          </div>

          <div
            style={{
              borderTop: "1px dashed var(--border)",
              paddingTop: "12px",
              display: "grid",
              gap: "8px",
            }}
          >
            <div className={styles.sectionHeader}>
              <h3 className={styles.sectionTitle}>
                <Bell size={15} aria-hidden="true" /> {dict.insights.remindersTitle}
              </h3>
              {"Notification" in (typeof window !== "undefined" ? window : {}) && (
                <ActionButton
                  size="sm"
                  variant="secondary"
                  onClick={async () => {
                    const perm = await Notification.requestPermission();
                    onUpdateReminders({
                      browserNotificationsEnabled: perm === "granted",
                    });
                  }}
                >
                  {dict.insights.enableNotifications}
                </ActionButton>
              )}
            </div>
            <div className={styles.pillToggleGroup}>
              {(
                [
                  ["due7d", dict.insights.reminderWindows.due7d],
                  ["due3d", dict.insights.reminderWindows.due3d],
                  ["due1d", dict.insights.reminderWindows.due1d],
                  ["due2h", dict.insights.reminderWindows.due2h],
                  ["overdue", dict.insights.reminderWindows.overdue],
                  ["readyNotSubmitted", dict.insights.reminderWindows.readyNotSubmitted],
                ] as const
              ).map(([key, label]) => (
                <label
                  key={key}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "6px",
                    fontSize: "0.82rem",
                    cursor: "pointer",
                  }}
                >
                  <Checkbox
                    checked={workspace.reminders[key]}
                    onChange={(e) => onUpdateReminders({ [key]: e.target.checked })}
                  />
                  <span>{label}</span>
                </label>
              ))}
            </div>
          </div>
        </section>

        {/* Weekly Review */}
        <section className={styles.panel}>
          <div className={styles.sectionHeader}>
            <div>
              <h3 className={styles.sectionTitle}>
                {dict.insights.weeklyReviewTitle} ({weekStart})
              </h3>
              <p className={styles.sectionSub}>
                {dict.insights.weeklySummary
                  .replace("{done}", String(weeklyStats.completedCount))
                  .replace("{onTime}", String(weeklyStats.onTimeCount))
                  .replace("{hours}", (weeklyStats.actualStudyMinutes / 60).toFixed(1))
                  .replace("{nextWeek}", String(weeklyStats.nextWeekDueCount))}
              </p>
            </div>
            <ActionButton
              variant="primary"
              size="sm"
              onClick={() =>
                onSaveWeeklyReview({
                  ...reviewForm,
                  updatedAt: new Date().toISOString(),
                })
              }
            >
              {dict.common.save}
            </ActionButton>
          </div>

          <TextAreaField
            label={dict.insights.reviewPrompts.wentWell}
            value={reviewForm.wentWell}
            rows={2}
            onChange={(e) => setReviewForm((p) => ({ ...p, wentWell: e.target.value }))}
          />
          <TextAreaField
            label={dict.insights.reviewPrompts.tookLonger}
            value={reviewForm.tookLonger}
            rows={2}
            onChange={(e) => setReviewForm((p) => ({ ...p, tookLonger: e.target.value }))}
          />
          <TextAreaField
            label={dict.insights.reviewPrompts.prioritizeNext}
            value={reviewForm.prioritizeNext}
            rows={2}
            onChange={(e) =>
              setReviewForm((p) => ({ ...p, prioritizeNext: e.target.value }))
            }
          />
        </section>
      </div>

      {/* Exports & Backup Center */}
      <section className={styles.panel}>
        <h2 className={styles.sectionTitle}>{dict.insights.exportCenter}</h2>

        <div className={styles.toolbar}>
          <ActionButton
            size="sm"
            variant="secondary"
            onClick={() =>
              downloadBlob(
                new Blob([exportAssignmentsCsv(workspace)], {
                  type: "text/csv;charset=utf-8",
                }),
                "assignments.csv"
              )
            }
          >
            <Download size={14} aria-hidden="true" />{" "}
            {dict.insights.exports.csvAssignments}
          </ActionButton>
          <ActionButton
            size="sm"
            variant="secondary"
            onClick={() =>
              downloadBlob(
                new Blob([exportSubmissionsCsv(workspace)], {
                  type: "text/csv;charset=utf-8",
                }),
                "submissions.csv"
              )
            }
          >
            <Download size={14} aria-hidden="true" />{" "}
            {dict.insights.exports.csvSubmissions}
          </ActionButton>
          <ActionButton
            size="sm"
            variant="secondary"
            onClick={() =>
              downloadBlob(
                new Blob([exportStudyLogsCsv(workspace)], {
                  type: "text/csv;charset=utf-8",
                }),
                "study-sessions.csv"
              )
            }
          >
            <Download size={14} aria-hidden="true" /> {dict.insights.exports.csvStudyLogs}
          </ActionButton>
          <ActionButton
            size="sm"
            variant="secondary"
            onClick={() =>
              downloadBlob(
                new Blob([exportGradesCsv(workspace)], {
                  type: "text/csv;charset=utf-8",
                }),
                "grades.csv"
              )
            }
          >
            <Download size={14} aria-hidden="true" /> {dict.insights.exports.csvGrades}
          </ActionButton>
        </div>

        <div className={styles.toolbar}>
          <ActionButton
            size="sm"
            variant="secondary"
            disabled={busyPdf}
            onClick={() => handlePdf("overview")}
          >
            <FileText size={14} aria-hidden="true" /> {dict.insights.exports.pdfOverview}
          </ActionButton>
          <ActionButton
            size="sm"
            variant="secondary"
            disabled={busyPdf}
            onClick={() => handlePdf("deadlines")}
          >
            <FileText size={14} aria-hidden="true" /> {dict.insights.exports.pdfDeadlines}
          </ActionButton>
          <ActionButton
            size="sm"
            variant="secondary"
            disabled={busyPdf}
            onClick={() => handlePdf("study_plan")}
          >
            <FileText size={14} aria-hidden="true" /> {dict.insights.exports.pdfStudyPlan}
          </ActionButton>
          <ActionButton
            size="sm"
            variant="secondary"
            disabled={busyPdf}
            onClick={() => handlePdf("grades")}
          >
            <FileText size={14} aria-hidden="true" /> {dict.insights.exports.pdfGrades}
          </ActionButton>
        </div>

        <div className={styles.toolbar}>
          <ActionButton
            size="sm"
            variant="secondary"
            onClick={() =>
              downloadBlob(
                new Blob(
                  [
                    exportAssignmentIcs(workspace, {
                      includeStudyBlocks: icsIncludeBlocks,
                    }),
                  ],
                  { type: "text/calendar;charset=utf-8" }
                ),
                "assignment-deadlines.ics"
              )
            }
          >
            <Download size={14} aria-hidden="true" /> {dict.insights.exports.icsSnapshot}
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
              checked={icsIncludeBlocks}
              onChange={(e) => setIcsIncludeBlocks(e.target.checked)}
            />
            <span>{dict.insights.exports.icsIncludeBlocks}</span>
          </label>
        </div>
        <p className={styles.sectionSub}>{dict.insights.icsNote}</p>

        <div className={styles.toolbar}>
          <ActionButton
            size="sm"
            variant="primary"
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
                `ramupod-assignment-tracker-backup-${formatIsoDate(new Date())}.json`
              )
            }
          >
            <Download size={14} aria-hidden="true" /> {dict.insights.exports.jsonBackup}
          </ActionButton>
          <ActionButton
            size="sm"
            variant="secondary"
            onClick={() => fileRef.current?.click()}
          >
            <Upload size={14} aria-hidden="true" /> {dict.insights.importJson}
          </ActionButton>
          <input
            ref={fileRef}
            type="file"
            accept=".json,application/json"
            className={styles.srOnly}
            onChange={async (e) => {
              const file = e.target.files?.[0];
              if (file) {
                const txt = await file.text();
                const existingIds = new Set(
                  allWorkspaces.flatMap((w) => w.assignments.map((a) => a.id))
                );
                setImportPreview(validateAssignmentBackupJson(txt, existingIds));
              }
              e.target.value = "";
            }}
          />
          {storageStats && (
            <span className={styles.statusBadge}>
              {dict.insights.storageSummary
                .replace("{kb}", String(Math.round(storageStats.stateBytes / 1024)))
                .replace("{count}", String(storageStats.assetCount))}
            </span>
          )}
        </div>
      </section>

      <ModalDialog
        open={Boolean(importPreview)}
        onClose={() => setImportPreview(null)}
        title={dict.insights.importModalTitle}
        maxWidth={480}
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
                {dict.insights.importMerge}
              </ActionButton>
              <ActionButton
                variant="primary"
                onClick={() => {
                  onImportWorkspaces(importPreview.workspaces, "replace");
                  setImportPreview(null);
                }}
              >
                {dict.insights.importReplace}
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
            <Alert variant="success">
              {dict.insights.importValidSummary
                .replace("{workspaces}", String(importPreview.workspaces.length))
                .replace("{assignments}", String(importPreview.assignmentCount))
                .replace("{subjects}", String(importPreview.subjectCount))}
              {importPreview.duplicateIdsCount > 0 &&
                dict.insights.importDuplicateNote.replace(
                  "{count}",
                  String(importPreview.duplicateIdsCount)
                )}
            </Alert>
          ) : (
            <Alert variant="error">
              {importPreview.error ?? dict.insights.importInvalidJson}
            </Alert>
          ))}
      </ModalDialog>
    </div>
  );
}
