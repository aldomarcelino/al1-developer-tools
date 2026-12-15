import { Temporal } from "@js-temporal/polyfill";
import { addDays } from "./dates.ts";
import { newTimeBlock, type RecurrenceRule, type TimeBlock } from "./model.ts";
import type { BlockOccurrence } from "./engine.ts";

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function escapeIcsText(text: string): string {
  return text
    .replace(/\\/g, "\\\\")
    .replace(/\r?\n/g, "\\n")
    .replace(/,/g, "\\,")
    .replace(/;/g, "\\;");
}

function unescapeIcsText(text: string): string {
  return text
    .replace(/\\n/gi, "\n")
    .replace(/\\,/g, ",")
    .replace(/\\;/g, ";")
    .replace(/\\\\/g, "\\");
}

function toIcsDate(dateStr: string): string {
  return dateStr.replace(/-/g, "");
}

function toIcsDateTime(dateStr: string, minutes: number): string {
  const h = Math.floor(minutes / 60) % 24;
  const m = minutes % 60;
  return `${toIcsDate(dateStr)}T${pad2(h)}${pad2(m)}00`;
}

function toRrule(rule: RecurrenceRule): string | null {
  const wdNames = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"];
  const parts: string[] = [];
  switch (rule.freq) {
    case "daily":
      parts.push(`FREQ=DAILY;INTERVAL=${rule.interval}`);
      break;
    case "weekdays":
      parts.push("FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR");
      break;
    case "weekly":
    case "custom_days": {
      const days =
        rule.byWeekdays && rule.byWeekdays.length > 0
          ? rule.byWeekdays.map((d) => wdNames[d]).join(",")
          : "";
      parts.push(`FREQ=WEEKLY;INTERVAL=${rule.interval}${days ? `;BYDAY=${days}` : ""}`);
      break;
    }
    case "monthly":
      parts.push(`FREQ=MONTHLY;INTERVAL=${rule.interval}`);
      break;
    case "yearly":
      parts.push(`FREQ=YEARLY;INTERVAL=${rule.interval}`);
      break;
  }
  if (rule.endType === "on_date" && rule.endDate) {
    parts.push(`UNTIL=${toIcsDate(rule.endDate)}T235959Z`);
  } else if (rule.endType === "after_count" && rule.count) {
    parts.push(`COUNT=${rule.count}`);
  }
  return parts.join(";");
}

export function exportOccurrencesToIcs(
  occurrences: BlockOccurrence[],
  calendarName = "Ramupod Planner"
): string {
  const nowStamp = new Date().toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z";
  const lines: string[] = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Ramupod//Daily Weekly Planner//EN",
    "CALSCALE:GREGORIAN",
    `X-WR-CALNAME:${escapeIcsText(calendarName)}`,
  ];

  for (const occ of occurrences) {
    lines.push("BEGIN:VEVENT");
    lines.push(`UID:${occ.occurrenceKey.replace(/[^a-zA-Z0-9_-]/g, "_")}@ramupod.local`);
    lines.push(`DTSTAMP:${nowStamp}`);
    if (occ.allDay || occ.startMinutes === null || occ.endMinutes === null) {
      lines.push(`DTSTART;VALUE=DATE:${toIcsDate(occ.date)}`);
      lines.push(`DTEND;VALUE=DATE:${toIcsDate(addDays(occ.date, 1))}`);
    } else {
      const tz = occ.timeZone || "UTC";
      lines.push(`DTSTART;TZID=${tz}:${toIcsDateTime(occ.date, occ.startMinutes)}`);
      lines.push(`DTEND;TZID=${tz}:${toIcsDateTime(occ.date, occ.endMinutes)}`);
    }
    lines.push(`SUMMARY:${escapeIcsText(occ.title)}`);
    if (occ.notes.trim()) {
      lines.push(`DESCRIPTION:${escapeIcsText(occ.notes.trim())}`);
    }
    lines.push("END:VEVENT");
  }

  lines.push("END:VCALENDAR");
  return lines.join("\r\n");
}

export function exportBlocksToIcs(
  blocks: TimeBlock[],
  calendarName = "Ramupod Planner"
): string {
  const nowStamp = new Date().toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z";
  const lines: string[] = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Ramupod//Daily Weekly Planner//EN",
    "CALSCALE:GREGORIAN",
    `X-WR-CALNAME:${escapeIcsText(calendarName)}`,
  ];

  for (const blk of blocks) {
    lines.push("BEGIN:VEVENT");
    lines.push(`UID:${blk.id}@ramupod.local`);
    lines.push(`DTSTAMP:${nowStamp}`);
    if (blk.allDay || blk.startMinutes === null || blk.endMinutes === null) {
      lines.push(`DTSTART;VALUE=DATE:${toIcsDate(blk.date)}`);
      lines.push(`DTEND;VALUE=DATE:${toIcsDate(addDays(blk.date, 1))}`);
    } else {
      lines.push(
        `DTSTART;TZID=${blk.timeZone}:${toIcsDateTime(blk.date, blk.startMinutes)}`
      );
      lines.push(`DTEND;TZID=${blk.timeZone}:${toIcsDateTime(blk.date, blk.endMinutes)}`);
    }
    lines.push(`SUMMARY:${escapeIcsText(blk.title)}`);
    if (blk.notes.trim()) {
      lines.push(`DESCRIPTION:${escapeIcsText(blk.notes.trim())}`);
    }
    if (blk.recurrence) {
      const rrule = toRrule(blk.recurrence);
      if (rrule) lines.push(`RRULE:${rrule}`);
    }
    lines.push("END:VEVENT");
  }

  lines.push("END:VCALENDAR");
  return lines.join("\r\n");
}

export interface IcsImportPreview {
  valid: boolean;
  error?: string;
  events: Array<{
    block: TimeBlock;
    isDuplicate: boolean;
  }>;
  unsupportedProperties: string[];
}

function unfoldIcsLines(raw: string): string[] {
  const normalized = raw.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  const rawLines = normalized.split("\n");
  const unfolded: string[] = [];
  for (const line of rawLines) {
    if ((line.startsWith(" ") || line.startsWith("\t")) && unfolded.length > 0) {
      unfolded[unfolded.length - 1] += line.slice(1);
    } else if (line.trim()) {
      unfolded.push(line);
    }
  }
  return unfolded;
}

function parseIcsDateTime(
  value: string,
  tzid?: string
): {
  date: string;
  minutes: number | null;
  allDay: boolean;
  timeZone?: string;
} | null {
  const clean = value.trim();
  const dateOnly = clean.match(/^(\d{4})(\d{2})(\d{2})$/);
  if (dateOnly) {
    const iso = `${dateOnly[1]}-${dateOnly[2]}-${dateOnly[3]}`;
    try {
      Temporal.PlainDate.from(iso);
      return { date: iso, minutes: null, allDay: true };
    } catch {
      return null;
    }
  }

  const dtMatch = clean.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})?(Z)?$/);
  if (!dtMatch) return null;

  const isoDate = `${dtMatch[1]}-${dtMatch[2]}-${dtMatch[3]}`;
  const h = parseInt(dtMatch[4], 10);
  const m = parseInt(dtMatch[5], 10);
  if (h > 23 || m > 59) return null;

  if (dtMatch[7] === "Z") {
    try {
      const instant = Temporal.Instant.from(`${isoDate}T${pad2(h)}:${pad2(m)}:00Z`);
      const localTz = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
      const zoned = instant.toZonedDateTimeISO(localTz);
      return {
        date: zoned.toPlainDate().toString(),
        minutes: zoned.hour * 60 + zoned.minute,
        allDay: false,
        timeZone: localTz,
      };
    } catch {
      return null;
    }
  }

  return {
    date: isoDate,
    minutes: h * 60 + m,
    allDay: false,
    timeZone: tzid,
  };
}

function parseRrule(raw: string): RecurrenceRule | null {
  const kv = new Map<string, string>();
  for (const part of raw.split(";")) {
    const [k, v] = part.split("=");
    if (k && v) kv.set(k.toUpperCase(), v.toUpperCase());
  }
  const freqRaw = kv.get("FREQ");
  if (!freqRaw) return null;
  const interval = Math.max(1, parseInt(kv.get("INTERVAL") ?? "1", 10) || 1);
  const wdMap: Record<string, number> = {
    SU: 0,
    MO: 1,
    TU: 2,
    WE: 3,
    TH: 4,
    FR: 5,
    SA: 6,
  };
  const byDay = kv
    .get("BYDAY")
    ?.split(",")
    .map((d) => wdMap[d.trim()])
    .filter((d) => typeof d === "number");

  let freq: RecurrenceRule["freq"] = "weekly";
  if (freqRaw === "DAILY") freq = "daily";
  else if (freqRaw === "WEEKLY") freq = "weekly";
  else if (freqRaw === "MONTHLY") freq = "monthly";
  else if (freqRaw === "YEARLY") freq = "yearly";
  else return null;

  let endType: RecurrenceRule["endType"] = "never";
  let endDate: string | undefined;
  let count: number | undefined;
  if (kv.has("COUNT")) {
    endType = "after_count";
    count = Math.max(1, parseInt(kv.get("COUNT") ?? "10", 10) || 10);
  } else if (kv.has("UNTIL")) {
    const u = kv.get("UNTIL") ?? "";
    const m = u.match(/^(\d{4})(\d{2})(\d{2})/);
    if (m) {
      endType = "on_date";
      endDate = `${m[1]}-${m[2]}-${m[3]}`;
    }
  }

  return {
    freq,
    interval,
    byWeekdays: byDay && byDay.length > 0 ? byDay : undefined,
    endType,
    endDate,
    count,
  };
}

export function parseIcsPreview(
  icsText: string,
  existingBlocks: TimeBlock[],
  defaultCategoryId = "work"
): IcsImportPreview {
  if (!icsText.includes("BEGIN:VCALENDAR")) {
    return {
      valid: false,
      error: "Missing BEGIN:VCALENDAR header.",
      events: [],
      unsupportedProperties: [],
    };
  }

  const lines = unfoldIcsLines(icsText);
  const events: IcsImportPreview["events"] = [];
  const unsupported = new Set<string>();

  let inEvent = false;
  let cur: Record<string, { value: string; params: Record<string, string> }> = {};

  for (const line of lines) {
    if (line === "BEGIN:VEVENT") {
      inEvent = true;
      cur = {};
      continue;
    }
    if (line === "END:VEVENT") {
      inEvent = false;
      const summary = cur.SUMMARY?.value
        ? unescapeIcsText(cur.SUMMARY.value)
        : "Imported event";
      const dtStartRaw = cur.DTSTART;
      if (dtStartRaw) {
        const parsedStart = parseIcsDateTime(dtStartRaw.value, dtStartRaw.params.TZID);
        if (parsedStart) {
          const dtEndRaw = cur.DTEND;
          const parsedEnd = dtEndRaw
            ? parseIcsDateTime(dtEndRaw.value, dtEndRaw.params.TZID)
            : null;
          let endMinutes = parsedStart.allDay
            ? null
            : (parsedEnd?.minutes ?? (parsedStart.minutes ?? 540) + 60);
          if (
            !parsedStart.allDay &&
            endMinutes !== null &&
            parsedStart.minutes !== null &&
            endMinutes <= parsedStart.minutes
          ) {
            endMinutes = Math.min(1440, parsedStart.minutes + 60);
          }

          const recurrence = cur.RRULE ? parseRrule(cur.RRULE.value) : null;
          if (cur.RRULE && !recurrence) {
            unsupported.add("RRULE");
          }

          const block = newTimeBlock({
            kind: "event",
            title: summary,
            notes: cur.DESCRIPTION?.value ? unescapeIcsText(cur.DESCRIPTION.value) : "",
            date: parsedStart.date,
            startMinutes: parsedStart.minutes,
            endMinutes,
            allDay: parsedStart.allDay,
            categoryId: defaultCategoryId,
            timeZone: parsedStart.timeZone,
            recurrence,
          });

          const isDuplicate = existingBlocks.some(
            (b) =>
              b.title.toLowerCase() === block.title.toLowerCase() &&
              b.date === block.date &&
              b.startMinutes === block.startMinutes
          );

          events.push({ block, isDuplicate });
        }
      }
      continue;
    }

    if (!inEvent) continue;
    const colonIdx = line.indexOf(":");
    if (colonIdx === -1) continue;
    const keyPart = line.slice(0, colonIdx);
    const value = line.slice(colonIdx + 1);
    const [propName, ...paramParts] = keyPart.split(";");
    const params: Record<string, string> = {};
    for (const p of paramParts) {
      const [pk, pv] = p.split("=");
      if (pk && pv) params[pk.toUpperCase()] = pv;
    }
    const upper = propName.toUpperCase();
    if (
      upper === "ATTENDEE" ||
      upper === "VALARM" ||
      upper === "EXDATE" ||
      upper === "RDATE"
    ) {
      unsupported.add(upper);
    }
    cur[upper] = { value, params };
  }

  return {
    valid: true,
    events,
    unsupportedProperties: [...unsupported],
  };
}
