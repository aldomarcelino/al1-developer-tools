"use client";

import { useState } from "react";
import { Calendar } from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import { TextField } from "@/components/ui/text-field";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import { formatMessage } from "@/lib/i18n/format-message";
import { resolveFilename } from "../lib/matcher";
import type { SubmissionProject } from "../lib/types";
import styles from "../styles.module.css";

type SubmissionCopy = Dictionary["documentSubmission"];

interface ReadinessSummary {
  readinessPercent: number | null;
  readyRequired: number;
  totalRequired: number;
  needsAttentionCount: number;
  manualReviewCount: number;
  missingRequired: number;
}

interface ReadinessHeroProps {
  project: SubmissionProject;
  readiness: ReadinessSummary;
  hasAttachedFiles: boolean;
  copy: SubmissionCopy;
  onUpdateName: (fullName: string) => void;
  onUpdateDeadline: (deadline: string) => void;
}

function getDeadlineBadge(
  deadline: string,
  copy: SubmissionCopy
): { label: string; tone: "orange" | "yellow" | "neutral" } | null {
  if (!deadline) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(`${deadline}T00:00:00`);
  if (Number.isNaN(target.getTime())) return null;
  const diffDays = Math.round((target.getTime() - today.getTime()) / 86_400_000);
  if (diffDays < 0) return { label: copy.pastDeadline, tone: "orange" };
  if (diffDays === 0) return { label: copy.dueToday, tone: "yellow" };
  return {
    label: formatMessage(copy.daysLeft, { days: diffDays }),
    tone: diffDays <= 3 ? "orange" : "neutral",
  };
}

export function ReadinessHero({
  project,
  readiness,
  hasAttachedFiles,
  copy,
  onUpdateName,
  onUpdateDeadline,
}: ReadinessHeroProps) {
  const [showDeadlineInput, setShowDeadlineInput] = useState(Boolean(project.deadline));
  const sampleReq = project.requirements[0];
  const sampleFilename = sampleReq
    ? resolveFilename(
        sampleReq.filenamePattern,
        sampleReq,
        project.namingVars,
        sampleReq.acceptedFormats[0] ?? "pdf"
      )
    : `CV_${(project.namingVars.fullName || "Applicant").replace(/\s+/g, "_")}.pdf`;

  const deadlineBadge = getDeadlineBadge(project.deadline, copy);
  const pct = readiness.readinessPercent ?? 0;
  const remainingRequired = Math.max(
    0,
    readiness.totalRequired - readiness.readyRequired
  );

  const guidanceHeadline =
    readiness.totalRequired === 0
      ? copy.addRequiredDocumentsToTrack
      : remainingRequired === 0
        ? copy.nextAllReady
        : !hasAttachedFiles
          ? copy.nextUploadRequired
          : formatMessage(copy.nextFinishRemaining, { count: remainingRequired });

  return (
    <section className={styles.readinessGrid} aria-label={copy.submissionReadiness}>
      <div className={styles.readinessHeroMain}>
        <div className={styles.readinessTop}>
          <span className={styles.heroEyebrow}>{project.title}</span>
          {deadlineBadge && (
            <span
              className={`${styles.badge} ${
                deadlineBadge.tone === "orange"
                  ? styles.badgeOrange
                  : deadlineBadge.tone === "yellow"
                    ? styles.badgeYellow
                    : ""
              }`}
            >
              {deadlineBadge.label}
            </span>
          )}
        </div>

        <p className={styles.nextActionHeadline}>{guidanceHeadline}</p>

        <div className={styles.progressRow}>
          <div className={styles.progressTrack} aria-hidden="true">
            <div className={styles.progressFill} style={{ width: `${pct}%` }} />
          </div>
          <span className={styles.pctSummary}>
            <strong>{readiness.readinessPercent !== null ? `${pct}%` : "-"}</strong>
            {readiness.totalRequired > 0 && (
              <span>
                {" "}
                ·{" "}
                {formatMessage(copy.requiredDocumentsReady, {
                  ready: readiness.readyRequired,
                  total: readiness.totalRequired,
                })}
              </span>
            )}
          </span>
        </div>
      </div>

      <div className={styles.readinessSetup}>
        <TextField
          variant="compact"
          label={copy.applicantNameForFilenames}
          value={project.namingVars.fullName}
          onChange={(e) => onUpdateName(e.target.value)}
        />

        <div className={styles.setupMetaRow}>
          <span className={styles.filenameCaption}>
            {copy.filenamePreviewLabel} <code>{sampleFilename}</code>
          </span>
          {!showDeadlineInput && (
            <ActionButton
              size="sm"
              variant="ghost"
              onClick={() => setShowDeadlineInput(true)}
            >
              <Calendar size={13} aria-hidden="true" />
              {copy.setDeadline}
            </ActionButton>
          )}
        </div>

        {showDeadlineInput && (
          <TextField
            variant="compact"
            type="date"
            label={copy.deadlineOptional}
            value={project.deadline}
            onChange={(e) => onUpdateDeadline(e.target.value)}
          />
        )}
      </div>
    </section>
  );
}
