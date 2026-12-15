import {
  APPLICATION_PRIORITIES,
  APPLICATION_SOURCES,
  APPLICATION_STAGES,
  EMPLOYMENT_TYPES,
  WORK_ARRANGEMENTS,
  type ApplicationPriority,
  type ApplicationSource,
  type ApplicationStage,
  type EmploymentType,
  type JobApplication,
  type RecruitmentEvent,
  type TrackerStoreData,
  type WorkArrangement,
} from "../types.ts";
import { createApplication, todayIsoDate } from "./model.ts";
import { migrateTrackerData } from "./storage.ts";

export function exportStoreToJson(store: TrackerStoreData): string {
  return JSON.stringify(
    {
      exportedAt: new Date().toISOString(),
      source: "ramupod-job-application-tracker",
      ...store,
    },
    null,
    2
  );
}

export function parseJsonBackup(
  rawText: string
): { ok: true; data: TrackerStoreData } | { ok: false; error: string } {
  try {
    const parsed = JSON.parse(rawText);
    const migrated = migrateTrackerData(parsed);
    if (!migrated) {
      return { ok: false, error: "Invalid backup structure." };
    }
    return { ok: true, data: { ...migrated, isDemoMode: false } };
  } catch {
    return { ok: false, error: "Could not parse JSON file." };
  }
}

export function mergeStores(
  current: TrackerStoreData,
  incoming: TrackerStoreData
): TrackerStoreData {
  const existingIds = new Set(current.applications.map((a) => a.id));
  const newApps = incoming.applications.filter((a) => !existingIds.has(a.id));
  const addedIds = new Set(newApps.map((a) => a.id));

  return {
    ...current,
    isDemoMode: false,
    applications: [...newApps, ...current.applications],
    stageHistory: [
      ...current.stageHistory,
      ...incoming.stageHistory.filter((h) => addedIds.has(h.applicationId)),
    ],
    events: [
      ...current.events,
      ...incoming.events.filter((e) => addedIds.has(e.applicationId)),
    ],
    tasks: [
      ...current.tasks,
      ...incoming.tasks.filter((t) => addedIds.has(t.applicationId)),
    ],
  };
}

function escapeCsvCell(value: unknown): string {
  if (value === undefined || value === null) return "";
  const str = String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replaceAll('"', '""')}"`;
  }
  return str;
}

export function exportApplicationsToCsv(applications: JobApplication[]): string {
  const headers = [
    "Company",
    "Position",
    "Stage",
    "Applied Date",
    "Employment Type",
    "Work Arrangement",
    "Location",
    "Expected Salary",
    "Offered Salary",
    "Currency",
    "Salary Period",
    "Source",
    "Priority",
    "Job URL",
    "Recruiter Name",
    "Recruiter Contact",
    "Tags",
    "Notes",
    "Archived",
  ];

  const rows = applications.map((app) =>
    [
      app.companyName,
      app.jobTitle,
      app.stage,
      app.appliedDate ?? "",
      app.employmentType ?? "",
      app.workArrangement ?? "",
      app.location ?? "",
      app.expectedSalary ?? "",
      app.offeredSalary ?? "",
      app.currency ?? "",
      app.salaryPeriod ?? "",
      app.source ?? "",
      app.priority,
      app.jobUrl ?? "",
      app.recruiterName ?? "",
      app.recruiterContact ?? "",
      app.tags.join("; "),
      app.notes ?? "",
      app.archived ? "yes" : "no",
    ]
      .map(escapeCsvCell)
      .join(",")
  );

  return `\uFEFF${[headers.join(","), ...rows].join("\r\n")}`;
}

export interface ParsedCsv {
  headers: string[];
  rows: string[][];
}

export function parseCsvText(text: string): ParsedCsv {
  const cleaned = text.replace(/^\uFEFF/, "");
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentCell = "";
  let inQuotes = false;

  // Detect delimiter on first line (comma or semicolon)
  const firstLine = cleaned.split(/\r?\n/, 1)[0] ?? "";
  const delimiter = firstLine.split(";").length > firstLine.split(",").length ? ";" : ",";

  for (let i = 0; i < cleaned.length; i += 1) {
    const ch = cleaned[i];
    const next = cleaned[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        currentCell += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        currentCell += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      currentRow.push(currentCell.trim());
      currentCell = "";
    } else if (ch === "\r" && next === "\n") {
      currentRow.push(currentCell.trim());
      if (currentRow.some((c) => c !== "")) rows.push(currentRow);
      currentRow = [];
      currentCell = "";
      i += 1;
    } else if (ch === "\n" || ch === "\r") {
      currentRow.push(currentCell.trim());
      if (currentRow.some((c) => c !== "")) rows.push(currentRow);
      currentRow = [];
      currentCell = "";
    } else {
      currentCell += ch;
    }
  }

  if (currentCell !== "" || currentRow.length > 0) {
    currentRow.push(currentCell.trim());
    if (currentRow.some((c) => c !== "")) rows.push(currentRow);
  }

  if (rows.length === 0) return { headers: [], rows: [] };
  const [headers, ...dataRows] = rows;
  return { headers, rows: dataRows };
}

export type CsvImportField =
  | "ignore"
  | "companyName"
  | "jobTitle"
  | "stage"
  | "appliedDate"
  | "employmentType"
  | "workArrangement"
  | "location"
  | "expectedSalary"
  | "source"
  | "priority"
  | "jobUrl"
  | "notes"
  | "tags";

export function guessCsvColumnMapping(headers: string[]): CsvImportField[] {
  return headers.map((header) => {
    const h = header.toLowerCase().trim();
    if (/company|perusahaan|org/.test(h)) return "companyName";
    if (/title|position|role|posisi|jabatan/.test(h)) return "jobTitle";
    if (/stage|status|tahap/.test(h)) return "stage";
    if (/date|tanggal|applied/.test(h)) return "appliedDate";
    if (/type|tipe/.test(h)) return "employmentType";
    if (/arrangement|remote|hybrid|mode/.test(h)) return "workArrangement";
    if (/location|lokasi|city|kota/.test(h)) return "location";
    if (/salary|gaji|compensation/.test(h)) return "expectedSalary";
    if (/source|sumber/.test(h)) return "source";
    if (/priority|prioritas/.test(h)) return "priority";
    if (/url|link|tautan/.test(h)) return "jobUrl";
    if (/tag/.test(h)) return "tags";
    if (/note|catatan/.test(h)) return "notes";
    return "ignore";
  });
}

export interface CsvValidatedRow {
  rowIndex: number;
  companyName: string;
  jobTitle: string;
  stage: ApplicationStage;
  appliedDate?: string;
  employmentType?: EmploymentType;
  workArrangement?: WorkArrangement;
  location?: string;
  expectedSalary?: number;
  source?: ApplicationSource;
  priority: ApplicationPriority;
  jobUrl?: string;
  tags: string[];
  notes?: string;
  isDuplicate: boolean;
  error?: string;
}

function normalizeEnum<T extends string>(
  value: string,
  allowed: readonly T[]
): T | undefined {
  const normalized = value.toLowerCase().trim().replace(/\s+/g, "-");
  return allowed.find((item) => item === normalized);
}

export function validateCsvImport(
  parsed: ParsedCsv,
  mapping: CsvImportField[],
  existingApplications: JobApplication[]
): CsvValidatedRow[] {
  const existingKeys = new Set(
    existingApplications.map(
      (a) => `${a.companyName.toLowerCase().trim()}::${a.jobTitle.toLowerCase().trim()}`
    )
  );

  return parsed.rows.map((row, idx) => {
    const record: Partial<Record<CsvImportField, string>> = {};
    mapping.forEach((field, colIdx) => {
      if (field !== "ignore" && row[colIdx]) {
        record[field] = row[colIdx];
      }
    });

    const companyName = (record.companyName ?? "").trim();
    const jobTitle = (record.jobTitle ?? "").trim();

    let error: string | undefined;
    if (!companyName || !jobTitle) {
      error = "Missing company name or job title";
    }

    const stage =
      (record.stage && normalizeEnum(record.stage, APPLICATION_STAGES)) || "applied";
    const employmentType = record.employmentType
      ? normalizeEnum(record.employmentType, EMPLOYMENT_TYPES)
      : undefined;
    const workArrangement = record.workArrangement
      ? normalizeEnum(record.workArrangement, WORK_ARRANGEMENTS)
      : undefined;
    const source = record.source
      ? normalizeEnum(record.source, APPLICATION_SOURCES)
      : undefined;
    const priority =
      (record.priority && normalizeEnum(record.priority, APPLICATION_PRIORITIES)) ||
      "medium";

    const salaryNum = record.expectedSalary
      ? Number(record.expectedSalary.replace(/[^0-9.]/g, ""))
      : undefined;
    const expectedSalary =
      salaryNum !== undefined && Number.isFinite(salaryNum) && salaryNum > 0
        ? salaryNum
        : undefined;

    const appliedDate =
      record.appliedDate && /^\d{4}-\d{2}-\d{2}$/.test(record.appliedDate.trim())
        ? record.appliedDate.trim()
        : undefined;

    const tags = record.tags
      ? record.tags
          .split(/[;,]/)
          .map((t) => t.trim())
          .filter(Boolean)
      : [];

    const dedupeKey = `${companyName.toLowerCase()}::${jobTitle.toLowerCase()}`;
    const isDuplicate = Boolean(companyName && jobTitle && existingKeys.has(dedupeKey));

    return {
      rowIndex: idx + 1,
      companyName,
      jobTitle,
      stage,
      appliedDate,
      employmentType,
      workArrangement,
      location: record.location?.trim() || undefined,
      expectedSalary,
      source,
      priority,
      jobUrl: record.jobUrl?.trim() || undefined,
      tags,
      notes: record.notes?.trim() || undefined,
      isDuplicate,
      error,
    };
  });
}

export function applyCsvImport(
  store: TrackerStoreData,
  rows: CsvValidatedRow[],
  skipDuplicates = true
): TrackerStoreData {
  let next = { ...store, isDemoMode: false };
  for (const row of rows) {
    if (row.error) continue;
    if (skipDuplicates && row.isDuplicate) continue;
    next = createApplication(next, {
      companyName: row.companyName,
      jobTitle: row.jobTitle,
      stage: row.stage,
      appliedDate:
        row.appliedDate ?? (row.stage !== "saved" ? todayIsoDate() : undefined),
      employmentType: row.employmentType,
      workArrangement: row.workArrangement,
      location: row.location,
      expectedSalary: row.expectedSalary,
      source: row.source,
      priority: row.priority,
      jobUrl: row.jobUrl,
      tags: row.tags,
      notes: row.notes,
    }).store;
  }
  return next;
}

function formatIcsUtc(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return (
    `${date.getUTCFullYear()}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}` +
    `T${pad(date.getUTCHours())}${pad(date.getUTCMinutes())}${pad(date.getUTCSeconds())}Z`
  );
}

function escapeIcsText(text: string): string {
  return text
    .replaceAll("\\", "\\\\")
    .replaceAll(";", "\\;")
    .replaceAll(",", "\\,")
    .replaceAll("\n", "\\n");
}

export function generateIcsCalendar(
  events: RecruitmentEvent[],
  applicationsById: Map<string, JobApplication>
): string {
  const nowStamp = formatIcsUtc(new Date());
  const vevents = events
    .map((event) => {
      const start = new Date(event.deadline || event.dateTime);
      if (Number.isNaN(start.getTime())) return null;
      const end = new Date(start.getTime() + 60 * 60 * 1000);
      const app = applicationsById.get(event.applicationId);
      const summary = app
        ? `${event.title} at ${app.companyName} (${app.jobTitle})`
        : event.title;
      const descriptionParts = [
        app ? `Role: ${app.jobTitle} at ${app.companyName}` : "",
        event.interviewer ? `Interviewer: ${event.interviewer}` : "",
        event.prepNotes ? `Notes: ${event.prepNotes}` : "",
      ].filter(Boolean);

      return [
        "BEGIN:VEVENT",
        `UID:${event.id}@ramupod.local`,
        `DTSTAMP:${nowStamp}`,
        `DTSTART:${formatIcsUtc(start)}`,
        `DTEND:${formatIcsUtc(end)}`,
        `SUMMARY:${escapeIcsText(summary)}`,
        event.locationOrUrl ? `LOCATION:${escapeIcsText(event.locationOrUrl)}` : "",
        descriptionParts.length > 0
          ? `DESCRIPTION:${escapeIcsText(descriptionParts.join("\n"))}`
          : "",
        "END:VEVENT",
      ]
        .filter(Boolean)
        .join("\r\n");
    })
    .filter(Boolean);

  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Ramupod//Job Application Tracker//EN",
    "CALSCALE:GREGORIAN",
    ...vevents,
    "END:VCALENDAR",
  ].join("\r\n");
}
