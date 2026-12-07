import { COURSE_PALETTE } from "./templates.ts";
import {
  createStableId,
  formatMinutes,
  getOrderedWeekdays,
  parseTimeToMinutes,
  WEEKDAY_NAMES_EN,
} from "./time.ts";
import type { ClassSession, Course, ScheduleDocument, Weekday } from "./types.ts";

export interface ImportedRowPreview {
  rowIndex: number;
  courseName: string;
  courseCode?: string;
  day: Weekday | null;
  startMin: number | null;
  endMin: number | null;
  lecturer?: string;
  room?: string;
  credits?: number;
  color?: string;
  notes?: string;
  error?: string;
}

const DAY_ALIASES: Record<string, Weekday> = {
  "0": 0,
  sun: 0,
  sunday: 0,
  min: 0,
  minggu: 0,
  ahad: 0,
  "1": 1,
  mon: 1,
  monday: 1,
  sen: 1,
  senin: 1,
  "2": 2,
  tue: 2,
  tues: 2,
  tuesday: 2,
  sel: 2,
  selasa: 2,
  "3": 3,
  wed: 3,
  wednesday: 3,
  rab: 3,
  rabu: 3,
  "4": 4,
  thu: 4,
  thur: 4,
  thurs: 4,
  thursday: 4,
  kam: 4,
  kamis: 4,
  "5": 5,
  fri: 5,
  friday: 5,
  jum: 5,
  jumat: 5,
  "6": 6,
  sat: 6,
  saturday: 6,
  sab: 6,
  sabtu: 6,
};

export function parseWeekdayAlias(raw: string): Weekday | null {
  const key = raw.trim().toLowerCase();
  return key in DAY_ALIASES ? DAY_ALIASES[key] : null;
}

export function parseManualScheduleLines(text: string): ImportedRowPreview[] {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  return lines.map((line, idx) => {
    const parts = line.split(/[,\t;|]/).map((p) => p.trim());
    // Support: Day, Start, End, Course, [Room] OR Day, Start-End, Course, [Room]
    const day = parseWeekdayAlias(parts[0] ?? "");
    let startMin: number | null = null;
    let endMin: number | null = null;
    let courseName = "";
    let room: string | undefined;

    if (parts[1] && parts[1].includes("-")) {
      const [s, e] = parts[1].split("-").map((x) => x.trim());
      startMin = parseTimeToMinutes(s);
      endMin = parseTimeToMinutes(e);
      courseName = parts[2] ?? "";
      room = parts[3] || undefined;
    } else {
      startMin = parseTimeToMinutes(parts[1] ?? "");
      endMin = parseTimeToMinutes(parts[2] ?? "");
      courseName = parts[3] ?? "";
      room = parts[4] || undefined;
    }

    let error: string | undefined;
    if (day === null) error = `Unknown weekday "${parts[0] ?? ""}"`;
    else if (startMin === null) error = `Invalid start time`;
    else if (endMin === null) error = `Invalid end time`;
    else if (!courseName) error = `Missing course name`;

    return {
      rowIndex: idx + 1,
      courseName,
      day,
      startMin,
      endMin,
      room,
      error,
    };
  });
}

function splitCsvLine(line: string, delimiter: string): string[] {
  const out: string[] = [];
  let cur = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      out.push(cur.trim());
      cur = "";
    } else {
      cur += ch;
    }
  }
  out.push(cur.trim());
  return out;
}

export interface ScheduleCsvMapping {
  courseName: number;
  courseCode: number;
  day: number;
  startTime: number;
  endTime: number;
  lecturer: number;
  room: number;
  credits: number;
  color: number;
  notes: number;
}

export function parseScheduleCsv(csvText: string): {
  headers: string[];
  rows: string[][];
  mapping: ScheduleCsvMapping;
  error?: string;
} {
  const cleaned = csvText.replace(/^\uFEFF/, "").trim();
  if (!cleaned) {
    return {
      headers: [],
      rows: [],
      mapping: {
        courseName: -1,
        courseCode: -1,
        day: -1,
        startTime: -1,
        endTime: -1,
        lecturer: -1,
        room: -1,
        credits: -1,
        color: -1,
        notes: -1,
      },
      error: "CSV file is empty.",
    };
  }
  const lines = cleaned.split(/\r?\n/).filter((l) => l.trim().length > 0);
  const first = lines[0];
  const comma = (first.match(/,/g) || []).length;
  const semi = (first.match(/;/g) || []).length;
  const delimiter = semi > comma ? ";" : ",";
  const headers = splitCsvLine(first, delimiter);
  const rows = lines.slice(1).map((l) => splitCsvLine(l, delimiter));

  const find = (names: string[]) =>
    headers.findIndex((h) => names.includes(h.toLowerCase().trim()));

  return {
    headers,
    rows,
    mapping: {
      courseName: find(["course_name", "course", "subject", "mata_kuliah", "name"]),
      courseCode: find(["course_code", "code", "kode"]),
      day: find(["day", "weekday", "hari"]),
      startTime: find(["start_time", "start", "mulai"]),
      endTime: find(["end_time", "end", "selesai"]),
      lecturer: find(["lecturer", "teacher", "dosen", "guru"]),
      room: find(["room", "ruang", "location"]),
      credits: find(["credits", "sks", "credit"]),
      color: find(["color", "warna"]),
      notes: find(["notes", "note", "catatan"]),
    },
    error: rows.length === 0 ? "CSV contains headers but no data rows." : undefined,
  };
}

export function previewCsvRows(
  rows: string[][],
  mapping: ScheduleCsvMapping
): ImportedRowPreview[] {
  return rows.map((row, idx) => {
    const courseName = (row[mapping.courseName] ?? "").trim();
    const dayRaw = row[mapping.day] ?? "";
    const day = parseWeekdayAlias(dayRaw);
    const startMin = parseTimeToMinutes(row[mapping.startTime] ?? "");
    const endMin = parseTimeToMinutes(row[mapping.endTime] ?? "");
    const creditsRaw = mapping.credits >= 0 ? Number(row[mapping.credits]) : NaN;
    const credits = Number.isFinite(creditsRaw) && creditsRaw >= 0 ? creditsRaw : undefined;
    const colorRaw = mapping.color >= 0 ? (row[mapping.color] ?? "").trim() : "";
    const color = /^#[0-9a-fA-F]{6}$/.test(colorRaw) ? colorRaw : undefined;

    let error: string | undefined;
    if (!courseName) error = "Missing course name";
    else if (day === null) error = `Invalid day "${dayRaw}"`;
    else if (startMin === null) error = `Invalid start time "${row[mapping.startTime] ?? ""}"`;
    else if (endMin === null) error = `Invalid end time "${row[mapping.endTime] ?? ""}"`;

    return {
      rowIndex: idx + 1,
      courseName,
      courseCode: mapping.courseCode >= 0 ? row[mapping.courseCode]?.trim() || undefined : undefined,
      day,
      startMin,
      endMin,
      lecturer: mapping.lecturer >= 0 ? row[mapping.lecturer]?.trim() || undefined : undefined,
      room: mapping.room >= 0 ? row[mapping.room]?.trim() || undefined : undefined,
      credits,
      color,
      notes: mapping.notes >= 0 ? row[mapping.notes]?.trim() || undefined : undefined,
      error,
    };
  });
}

export function commitImportedRows(
  rows: ImportedRowPreview[],
  existingCourses: Course[]
): { courses: Course[]; sessions: ClassSession[] } {
  const courses = [...existingCourses];
  const sessions: ClassSession[] = [];
  const byName = new Map<string, Course>(
    courses.map((c) => [c.name.toLowerCase().trim(), c])
  );

  for (const row of rows) {
    if (row.error || row.day === null || row.startMin === null || row.endMin === null) continue;
    const key = row.courseName.toLowerCase().trim();
    let course = byName.get(key);
    if (!course) {
      course = {
        id: createStableId("crs"),
        name: row.courseName,
        code: row.courseCode,
        lecturer: row.lecturer,
        defaultRoom: row.room,
        credits: row.credits,
        defaultType: "lecture",
        color: row.color ?? COURSE_PALETTE[courses.length % COURSE_PALETTE.length],
        notes: row.notes,
      };
      courses.push(course);
      byName.set(key, course);
    }

    sessions.push({
      id: createStableId("ses"),
      courseId: course.id,
      day: row.day,
      startMin: row.startMin,
      endMin: row.endMin,
      overnight: row.endMin <= row.startMin,
      room: row.room && row.room !== course.defaultRoom ? row.room : undefined,
      lecturer: row.lecturer && row.lecturer !== course.lecturer ? row.lecturer : undefined,
      notes: row.notes,
    });
  }

  return { courses, sessions };
}

export const SAMPLE_CSV_TEMPLATE = [
  "course_name,course_code,day,start_time,end_time,lecturer,room,credits,color,notes",
  "Pemrograman Web,IF204,Monday,08:00,10:00,Dr. Rina Kusuma,Lab R.301,3,#ff861f,Bring laptop",
  "Pemrograman Web,IF204,Wednesday,13:00,15:00,Dr. Rina Kusuma,R.402,3,#ff861f,Tutorial",
  "Basis Data,IF202,Tuesday,09:00,11:30,Budi Santoso,R.204,3,#26d88d,",
].join("\n");

export function exportScheduleToCsv(schedule: ScheduleDocument): string {
  const courseMap = new Map(schedule.courses.map((c) => [c.id, c]));
  const escape = (v: string | number | undefined) => {
    const str = String(v ?? "");
    return /[",\n]/.test(str) ? `"${str.replaceAll('"', '""')}"` : str;
  };
  const header = "course_name,course_code,day,start_time,end_time,lecturer,room,credits,color,notes";
  const rows = schedule.sessions.map((s) => {
    const c = courseMap.get(s.courseId);
    return [
      escape(c?.name ?? "Untitled"),
      escape(c?.code),
      escape(WEEKDAY_NAMES_EN[s.day]),
      escape(formatMinutes(s.startMin, "24h")),
      escape(formatMinutes(s.endMin, "24h")),
      escape(s.lecturer ?? c?.lecturer),
      escape(s.room ?? c?.defaultRoom),
      escape(c?.credits),
      escape(c?.color),
      escape(s.notes ?? c?.notes),
    ].join(",");
  });
  return [header, ...rows].join("\n");
}

export function exportScheduleToFormattedText(schedule: ScheduleDocument): string {
  const courseMap = new Map(schedule.courses.map((c) => [c.id, c]));
  const days = getOrderedWeekdays(schedule.settings.firstDayOfWeek, schedule.settings.visibleDays);
  const lines: string[] = [schedule.settings.name];
  if (schedule.settings.semester || schedule.settings.institution) {
    lines.push([schedule.settings.institution, schedule.settings.semester].filter(Boolean).join(" | "));
  }
  lines.push("");

  for (const day of days) {
    const list = schedule.sessions
      .filter((s) => s.day === day)
      .sort((a, b) => a.startMin - b.startMin);
    if (list.length === 0) continue;
    lines.push(`${WEEKDAY_NAMES_EN[day]}:`);
    for (const s of list) {
      const c = courseMap.get(s.courseId);
      const time = `${formatMinutes(s.startMin, schedule.settings.timeFormat)}-${formatMinutes(
        s.endMin,
        schedule.settings.timeFormat
      )}`;
      const room = s.room ?? c?.defaultRoom;
      lines.push(`  • ${time}  ${c?.name ?? "Class"}${room ? ` (${room})` : ""}`);
    }
  }
  return lines.join("\n");
}

const ICS_DAYS: Record<Weekday, string> = {
  0: "SU",
  1: "MO",
  2: "TU",
  3: "WE",
  4: "TH",
  5: "FR",
  6: "SA",
};

function escapeIcsText(text: string): string {
  return text
    .replaceAll("\\", "\\\\")
    .replaceAll(";", "\\;")
    .replaceAll(",", "\\,")
    .replaceAll("\n", "\\n");
}

function formatIcsLocalDateTime(dateStr: string, minutes: number): string {
  const cleanDate = dateStr.replaceAll("-", "");
  const h = String(Math.floor(minutes / 60) % 24).padStart(2, "0");
  const m = String(minutes % 60).padStart(2, "0");
  return `${cleanDate}T${h}${m}00`;
}

function addDaysToIsoDate(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, (d || 1) + days));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(dt.getUTCDate()).padStart(2, "0");
  return `${yy}-${mm}-${dd}`;
}

export interface IcsExportOptions {
  reminderMinutes?: number; // e.g. 15, or 0 for none
  excludedDates?: string[]; // YYYY-MM-DD
}

/**
 * Generates an RFC 5545 standards-compliant ICS calendar file bounded strictly
 * to the configured academic period start and end dates.
 */
export function exportScheduleToIcs(
  schedule: ScheduleDocument,
  options: IcsExportOptions = {}
): { ics: string; error?: string } {
  const { periodStart, periodEnd, timeZone } = schedule.settings;
  if (!periodStart || !periodEnd) {
    return { ics: "", error: "Academic period start and end dates are required for ICS export." };
  }
  if (periodEnd < periodStart) {
    return { ics: "", error: "Academic period end date must be on or after start date." };
  }

  const courseMap = new Map(schedule.courses.map((c) => [c.id, c]));
  const [sy, sm, sd] = periodStart.split("-").map(Number);
  const startUtc = new Date(Date.UTC(sy, (sm || 1) - 1, sd || 1));
  const startDow = startUtc.getUTCDay() as Weekday;
  const untilStr = `${periodEnd.replaceAll("-", "")}T235959`;
  const stamp = new Date().toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z";

  const lines: string[] = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Ramupod//Class Schedule Maker//EN",
    "CALSCALE:GREGORIAN",
    `X-WR-CALNAME:${escapeIcsText(schedule.settings.name)}`,
    `X-WR-TIMEZONE:${timeZone}`,
  ];

  for (const session of schedule.sessions) {
    const course = courseMap.get(session.courseId);
    if (!course) continue;
    const offsetDays = (session.day - startDow + 7) % 7;
    const firstOccurrenceDate = addDaysToIsoDate(periodStart, offsetDays);
    if (firstOccurrenceDate > periodEnd) continue;

    const endDate =
      session.overnight && session.endMin <= session.startMin
        ? addDaysToIsoDate(firstOccurrenceDate, 1)
        : firstOccurrenceDate;

    const dtStart = formatIcsLocalDateTime(firstOccurrenceDate, session.startMin);
    const dtEnd = formatIcsLocalDateTime(endDate, session.endMin);
    const location = [session.room ?? course.defaultRoom, course.building, course.campus]
      .filter(Boolean)
      .join(", ");
    const descParts = [
      course.code ? `Course: ${course.code}` : "",
      (session.lecturer ?? course.lecturer) ? `Lecturer: ${session.lecturer ?? course.lecturer}` : "",
      course.credits ? `Credits: ${course.credits}` : "",
      course.meetingUrl ? `Meeting URL: ${course.meetingUrl}` : "",
      session.notes ?? course.notes ?? "",
    ].filter(Boolean);

    lines.push("BEGIN:VEVENT");
    lines.push(`UID:${session.id}@ramupod.com`);
    lines.push(`DTSTAMP:${stamp}`);
    lines.push(`DTSTART;TZID=${timeZone}:${dtStart}`);
    lines.push(`DTEND;TZID=${timeZone}:${dtEnd}`);
    lines.push(`RRULE:FREQ=WEEKLY;BYDAY=${ICS_DAYS[session.day]};UNTIL=${untilStr}`);
    if (options.excludedDates && options.excludedDates.length > 0) {
      const exdates = options.excludedDates
        .map((d) => formatIcsLocalDateTime(d, session.startMin))
        .join(",");
      lines.push(`EXDATE;TZID=${timeZone}:${exdates}`);
    }
    lines.push(`SUMMARY:${escapeIcsText(course.code ? `${course.code} - ${course.name}` : course.name)}`);
    if (location) lines.push(`LOCATION:${escapeIcsText(location)}`);
    if (descParts.length > 0) lines.push(`DESCRIPTION:${escapeIcsText(descParts.join("\n"))}`);
    if (course.meetingUrl) lines.push(`URL:${course.meetingUrl}`);
    if (options.reminderMinutes && options.reminderMinutes > 0) {
      lines.push("BEGIN:VALARM");
      lines.push("ACTION:DISPLAY");
      lines.push(`DESCRIPTION:${escapeIcsText(course.name)} starts soon`);
      lines.push(`TRIGGER:-PT${Math.round(options.reminderMinutes)}M`);
      lines.push("END:VALARM");
    }
    lines.push("END:VEVENT");
  }

  lines.push("END:VCALENDAR");
  return { ics: lines.join("\r\n") };
}
