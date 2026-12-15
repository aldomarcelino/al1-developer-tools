import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { BRAND_COLORS } from "../../../lib/brand-colors.ts";
import type {
  AssignmentItem,
  AssignmentWorkspace,
  Semester,
  Subject,
} from "../types/index.ts";
import { computeSubjectGradeSummary } from "./grades-insights.ts";
import {
  deriveSubmissionState,
  evaluateAssignmentPriority,
  getProgressPercent,
} from "./priority-engine.ts";

function hexToRgb(hex: string) {
  const clean = hex.replace("#", "");
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  return rgb(r, g, b);
}

function safePdfText(input: string): string {
  return input
    .replace(/[\u2014\u2013]/g, "-")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\u2026/g, "...")
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, " ");
}

function csvCell(val: string | number | boolean | null | undefined): string {
  if (val === null || val === undefined) return "";
  const str = String(val);
  const guarded = /^[=+\-@]/.test(str) ? `'${str}` : str;
  if (/[",\n\r]/.test(guarded)) {
    return `"${guarded.replace(/"/g, '""')}"`;
  }
  return guarded;
}

function toCsv(
  headers: string[],
  rows: Array<Array<string | number | boolean | null | undefined>>
): string {
  return [
    headers.map(csvCell).join(","),
    ...rows.map((r) => r.map(csvCell).join(",")),
  ].join("\n");
}

export function exportAssignmentsCsv(workspace: AssignmentWorkspace): string {
  const subMap = new Map(workspace.subjects.map((s) => [s.id, s.name]));
  const headers = [
    "Title",
    "Subject",
    "Type",
    "Status",
    "Priority",
    "Due Date",
    "Due Time",
    "Estimated Minutes",
    "Progress (%)",
    "Grade Weight (%)",
    "Submission State",
  ];
  const rows = workspace.assignments
    .filter((a) => !a.archived)
    .map((a) => {
      const ev = evaluateAssignmentPriority(a, workspace);
      return [
        a.title,
        a.subjectId ? (subMap.get(a.subjectId) ?? "") : "",
        a.assignmentType,
        a.status,
        ev.effectivePriority,
        a.hasDeadline ? (a.dueDate ?? "") : "No deadline",
        a.dueTime ?? "",
        a.estimatedMinutes ?? "",
        getProgressPercent(a),
        a.gradeWeightPercent ?? "",
        deriveSubmissionState(a),
      ];
    });
  return toCsv(headers, rows);
}

export function exportSubmissionsCsv(workspace: AssignmentWorkspace): string {
  const subMap = new Map(workspace.subjects.map((s) => [s.id, s.name]));
  const headers = [
    "Assignment",
    "Subject",
    "Due Date",
    "Submission Method",
    "Submission State",
    "Submitted At",
    "URL",
  ];
  const rows = workspace.assignments
    .filter((a) => !a.archived)
    .map((a) => [
      a.title,
      a.subjectId ? (subMap.get(a.subjectId) ?? "") : "",
      a.hasDeadline ? (a.dueDate ?? "") : "",
      a.submissionMethod,
      deriveSubmissionState(a),
      a.actualSubmittedAt ?? "",
      a.submissionUrl,
    ]);
  return toCsv(headers, rows);
}

export function exportStudyLogsCsv(workspace: AssignmentWorkspace): string {
  const assignMap = new Map(workspace.assignments.map((a) => [a.id, a.title]));
  const headers = ["Assignment", "Started At", "Ended At", "Duration (min)", "Notes"];
  const rows = workspace.studyLogs.map((l) => [
    assignMap.get(l.assignmentId) ?? l.assignmentId,
    l.startedAt,
    l.endedAt,
    l.durationMinutes,
    l.notes,
  ]);
  return toCsv(headers, rows);
}

export function exportGradesCsv(workspace: AssignmentWorkspace): string {
  const subMap = new Map(workspace.subjects.map((s) => [s.id, s.name]));
  const headers = [
    "Assignment",
    "Subject",
    "Received Score",
    "Max Score",
    "Percent (%)",
    "Weight (%)",
  ];
  const rows = workspace.assignments
    .filter(
      (a) =>
        typeof a.receivedScore === "number" &&
        typeof a.maxScore === "number" &&
        a.maxScore > 0
    )
    .map((a) => [
      a.title,
      a.subjectId ? (subMap.get(a.subjectId) ?? "") : "",
      a.receivedScore,
      a.maxScore,
      (((a.receivedScore ?? 0) / (a.maxScore ?? 1)) * 100).toFixed(1),
      a.gradeWeightPercent ?? "",
    ]);
  return toCsv(headers, rows);
}

function escapeIcs(str: string): string {
  return str
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r?\n/g, "\\n");
}

/**
 * Exports static RFC 5545 ICS calendar snapshots (deadlines, target dates, study blocks).
 * Explicitly static file export, not live background calendar synchronization.
 */
export function exportAssignmentIcs(
  workspace: AssignmentWorkspace,
  options: { includeStudyBlocks?: boolean } = {}
): string {
  const tz = workspace.timeZone || "UTC";
  const nowStamp = new Date()
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d{3}Z$/, "Z");
  const subMap = new Map(workspace.subjects.map((s) => [s.id, s.name]));

  const lines: string[] = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Ramupod//Assignment Tracker//EN",
    "CALSCALE:GREGORIAN",
    `X-WR-CALNAME:${escapeIcs(workspace.name)}`,
    `X-WR-TIMEZONE:${escapeIcs(tz)}`,
  ];

  for (const a of workspace.assignments) {
    if (a.archived) continue;
    const subj = a.subjectId ? (subMap.get(a.subjectId) ?? "") : "";
    if (a.hasDeadline && a.dueDate) {
      const ymd = a.dueDate.replace(/-/g, "");
      lines.push("BEGIN:VEVENT");
      lines.push(`UID:due-${a.id}@ramupod.local`);
      lines.push(`DTSTAMP:${nowStamp}`);
      if (a.dueTime && /^\d{2}:\d{2}$/.test(a.dueTime)) {
        lines.push(`DTSTART;TZID=${tz}:${ymd}T${a.dueTime.replace(":", "")}00`);
      } else {
        lines.push(`DTSTART;VALUE=DATE:${ymd}`);
      }
      lines.push(`SUMMARY:${escapeIcs(`[Due] ${a.title}${subj ? ` (${subj})` : ""}`)}`);
      lines.push(
        `DESCRIPTION:${escapeIcs(
          `Static deadline snapshot from Ramupod Assignment Tracker. Status: ${a.status}`
        )}`
      );
      lines.push("END:VEVENT");
    }

    if (a.personalTargetDate) {
      lines.push("BEGIN:VEVENT");
      lines.push(`UID:target-${a.id}@ramupod.local`);
      lines.push(`DTSTAMP:${nowStamp}`);
      lines.push(`DTSTART;VALUE=DATE:${a.personalTargetDate.replace(/-/g, "")}`);
      lines.push(`SUMMARY:${escapeIcs(`[Target] ${a.title}`)}`);
      lines.push("END:VEVENT");
    }
  }

  if (options.includeStudyBlocks) {
    for (const blk of workspace.plannedBlocks) {
      const ymd = blk.date.replace(/-/g, "");
      const hm = (blk.startTime || "19:00").replace(":", "");
      lines.push("BEGIN:VEVENT");
      lines.push(`UID:study-${blk.id}@ramupod.local`);
      lines.push(`DTSTAMP:${nowStamp}`);
      lines.push(`DTSTART;TZID=${tz}:${ymd}T${hm}00`);
      lines.push(`SUMMARY:${escapeIcs(`[Study ${blk.durationMinutes}m] ${blk.label}`)}`);
      lines.push("END:VEVENT");
    }
  }

  lines.push("END:VCALENDAR");
  return lines.join("\r\n");
}

export async function generateAssignmentPdf(
  workspace: AssignmentWorkspace,
  kind: "overview" | "deadlines" | "study_plan" | "grades",
  locale: "en" | "id"
): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);

  const ink = hexToRgb(BRAND_COLORS.ink);
  const orange = hexToRgb(BRAND_COLORS.orange);
  const muted = hexToRgb(BRAND_COLORS.muted);

  let page = doc.addPage([595.28, 841.89]);
  let y = 740;

  const titles = {
    overview: locale === "id" ? "Ringkasan Tugas Akademik" : "Weekly Assignment Overview",
    deadlines: locale === "id" ? "Daftar Tenggat Mendatang" : "Upcoming Deadlines",
    study_plan: locale === "id" ? "Rencana Belajar" : "Smart Study Plan",
    grades: locale === "id" ? "Ringkasan Nilai" : "Grade Summary Report",
  };

  page.drawRectangle({
    x: 40,
    y: 775,
    width: 515,
    height: 36,
    color: orange,
    borderColor: ink,
    borderWidth: 1.5,
  });
  page.drawText(safePdfText(`Ramupod Assignment Tracker - ${titles[kind]}`), {
    x: 52,
    y: 789,
    size: 13,
    font: bold,
    color: ink,
  });
  page.drawText(safePdfText(`${workspace.name} | TZ: ${workspace.timeZone}`), {
    x: 52,
    y: 760,
    size: 9,
    font,
    color: muted,
  });

  const ensureSpace = (needed: number) => {
    if (y - needed < 50) {
      page = doc.addPage([595.28, 841.89]);
      y = 790;
    }
  };

  const subMap = new Map(workspace.subjects.map((s) => [s.id, s.name]));

  if (kind === "overview" || kind === "deadlines") {
    const list = workspace.assignments
      .filter((a) => !a.archived)
      .sort((a, b) => (a.dueDate ?? "9999").localeCompare(b.dueDate ?? "9999"));
    for (const a of list) {
      ensureSpace(34);
      const subj = a.subjectId ? (subMap.get(a.subjectId) ?? "") : "";
      const ev = evaluateAssignmentPriority(a, workspace);
      page.drawText(
        safePdfText(
          `${a.hasDeadline ? (a.dueDate ?? "-") : "No deadline"} | ${a.title}${subj ? ` (${subj})` : ""}`
        ),
        { x: 40, y, size: 10, font: bold, color: ink }
      );
      y -= 13;
      page.drawText(
        safePdfText(
          `Status: ${a.status} | Priority: ${ev.effectivePriority.toUpperCase()} | Progress: ${getProgressPercent(a)}%`
        ),
        { x: 48, y, size: 8.5, font, color: muted }
      );
      y -= 19;
    }
  } else if (kind === "study_plan") {
    for (const blk of workspace.plannedBlocks) {
      ensureSpace(28);
      page.drawText(
        safePdfText(
          `${blk.date} ${blk.startTime} (${blk.durationMinutes} min) - ${blk.label}`
        ),
        { x: 40, y, size: 9.5, font, color: ink }
      );
      y -= 16;
    }
    if (workspace.plannedBlocks.length === 0) {
      page.drawText(safePdfText("No study sessions scheduled yet."), {
        x: 40,
        y,
        size: 10,
        font,
        color: muted,
      });
    }
  } else {
    for (const s of workspace.subjects) {
      ensureSpace(36);
      const summary = computeSubjectGradeSummary(s, workspace.assignments);
      page.drawText(safePdfText(`${s.name} (${s.code || "No code"})`), {
        x: 40,
        y,
        size: 10.5,
        font: bold,
        color: ink,
      });
      y -= 13;
      page.drawText(
        safePdfText(
          `Current avg: ${summary.currentPerformancePercent ?? "-"}% | Weight covered: ${summary.gradedWeightCovered}% | Max achievable: ${summary.maxAchievableGradePercent}%`
        ),
        { x: 48, y, size: 8.5, font, color: muted }
      );
      y -= 20;
    }
  }

  return doc.save();
}

function sanitizeText(val: unknown, maxLen = 10000): string {
  if (typeof val !== "string") return "";
  return val
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, "")
    .replace(/<[^>]+>/g, "")
    .slice(0, maxLen);
}

export interface BackupImportValidation {
  valid: boolean;
  error?: string;
  workspaces: AssignmentWorkspace[];
  assignmentCount: number;
  subjectCount: number;
  duplicateIdsCount: number;
}

export function validateAssignmentBackupJson(
  rawJson: string,
  existingIds: Set<string> = new Set()
): BackupImportValidation {
  try {
    const parsed = JSON.parse(rawJson) as unknown;
    if (!parsed || typeof parsed !== "object") {
      return {
        valid: false,
        error: "File must contain a valid JSON backup object.",
        workspaces: [],
        assignmentCount: 0,
        subjectCount: 0,
        duplicateIdsCount: 0,
      };
    }

    const root = parsed as Record<string, unknown>;
    const rawList = Array.isArray(root.workspaces)
      ? root.workspaces
      : root.name && Array.isArray(root.assignments)
        ? [root]
        : null;

    if (!rawList || rawList.length === 0) {
      return {
        valid: false,
        error: "No assignment workspace records found.",
        workspaces: [],
        assignmentCount: 0,
        subjectCount: 0,
        duplicateIdsCount: 0,
      };
    }

    let assignmentCount = 0;
    let subjectCount = 0;
    let duplicateIdsCount = 0;

    const sanitized: AssignmentWorkspace[] = rawList.map((wRaw, idx) => {
      const w = (wRaw ?? {}) as Record<string, unknown>;
      const rawAssignments = Array.isArray(w.assignments) ? w.assignments : [];
      const rawSubjects = Array.isArray(w.subjects) ? w.subjects : [];
      assignmentCount += rawAssignments.length;
      subjectCount += rawSubjects.length;

      const assignments: AssignmentItem[] = rawAssignments.map((aRaw) => {
        const a = (aRaw ?? {}) as Record<string, unknown>;
        const id = sanitizeText(a.id, 80) || `asg-${Date.now()}`;
        if (existingIds.has(id)) duplicateIdsCount++;
        return {
          ...(a as unknown as AssignmentItem),
          id,
          title: sanitizeText(a.title, 240) || "Untitled Assignment",
          description: sanitizeText(a.description),
          instructions: sanitizeText(a.instructions),
          notes: sanitizeText(a.notes),
          submissionNotes: sanitizeText(a.submissionNotes),
          lecturerFeedback: sanitizeText(a.lecturerFeedback),
          gradeReflection: sanitizeText(a.gradeReflection),
        };
      });

      const subjects: Subject[] = rawSubjects.map((sRaw) => {
        const s = (sRaw ?? {}) as Record<string, unknown>;
        return {
          ...(s as unknown as Subject),
          id: sanitizeText(s.id, 80) || `sub-${Date.now()}`,
          name: sanitizeText(s.name, 140) || "Untitled Subject",
          notes: sanitizeText(s.notes, 2000),
        };
      });

      return {
        ...(w as unknown as AssignmentWorkspace),
        id: sanitizeText(w.id, 80) || `aws-imp-${Date.now()}-${idx}`,
        name: sanitizeText(w.name, 140) || `Academic Workspace ${idx + 1}`,
        institution: sanitizeText(w.institution, 160),
        assignments,
        subjects,
        semesters: Array.isArray(w.semesters) ? (w.semesters as Semester[]) : [],
        studyLogs: Array.isArray(w.studyLogs)
          ? (w.studyLogs as AssignmentWorkspace["studyLogs"])
          : [],
        plannedBlocks: Array.isArray(w.plannedBlocks)
          ? (w.plannedBlocks as AssignmentWorkspace["plannedBlocks"])
          : [],
        customTemplates: Array.isArray(w.customTemplates)
          ? (w.customTemplates as AssignmentWorkspace["customTemplates"])
          : [],
        weeklyReviews:
          w.weeklyReviews && typeof w.weeklyReviews === "object"
            ? (w.weeklyReviews as AssignmentWorkspace["weeklyReviews"])
            : {},
      };
    });

    return {
      valid: true,
      workspaces: sanitized,
      assignmentCount,
      subjectCount,
      duplicateIdsCount,
    };
  } catch (err) {
    return {
      valid: false,
      error: err instanceof Error ? err.message : "Invalid JSON file.",
      workspaces: [],
      assignmentCount: 0,
      subjectCount: 0,
      duplicateIdsCount: 0,
    };
  }
}
