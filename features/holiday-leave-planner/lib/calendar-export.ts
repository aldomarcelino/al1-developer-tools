import { parseDate } from "../../../lib/holidays/date-utils.ts";
import type { DateRange } from "./planning.ts";

export interface CalendarEvent extends DateRange {
  id: string;
  title: string;
  description?: string;
}

const encoder = new TextEncoder();

function escapeText(value: string) {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/\r\n|\r|\n/g, "\\n")
    .replace(/[;,]/g, "\\$&");
}

function fold(line: string) {
  let output = "";
  let bytes = 0;
  for (const char of line) {
    const width = encoder.encode(char).length;
    if (bytes + width > 75) {
      output += "\r\n ";
      bytes = 1;
    }
    output += char;
    bytes += width;
  }
  return output;
}

export function exportCalendar(
  events: readonly CalendarEvent[],
  title: string,
  now = new Date()
) {
  const stamp = now.toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z";
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Ramupod//Holiday Leave Planner//EN",
    "CALSCALE:GREGORIAN",
    `X-WR-CALNAME:${escapeText(title)}`,
  ];
  for (const event of events) {
    const start = parseDate(event.start);
    const end = parseDate(event.end).add({ days: 1 });
    lines.push(
      "BEGIN:VEVENT",
      `UID:${encodeURIComponent(event.id)}@ramupod.local`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${start.toString().replaceAll("-", "")}`,
      `DTEND;VALUE=DATE:${end.toString().replaceAll("-", "")}`,
      `SUMMARY:${escapeText(event.title)}`
    );
    if (event.description) lines.push(`DESCRIPTION:${escapeText(event.description)}`);
    lines.push("END:VEVENT");
  }
  return [...lines, "END:VCALENDAR"].map(fold).join("\r\n") + "\r\n";
}
