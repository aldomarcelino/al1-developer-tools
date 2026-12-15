import type { Locale } from "../../../lib/i18n/config.ts";
import { BRAND_COLORS } from "../../../lib/brand-colors.ts";
import { downloadBlob } from "../../../lib/browser/download.ts";
import { dayKey, ordinal, monthStart } from "./dates.ts";
import { statusLabel, type HabitMessages } from "./labels.ts";
import type { Status } from "./engine.ts";
import type { Workspace } from "./model.ts";

export function backup(data: Workspace) {
  downloadBlob(
    new Blob([JSON.stringify(data)], { type: "application/json" }),
    "ramupod-habits.json"
  );
}

export function csv(data: Workspace) {
  function cell(value: string) {
    const safe =
      /^[\s\uFEFF]*[=+\-@]/.test(value) || /^[\t\r\n]/.test(value) ? "'" + value : value;
    return '"' + safe.replaceAll('"', '""') + '"';
  }
  const rows = [["habit", "date", "status", "value", "note"]];
  for (const habit of data.habits)
    for (const [date, record] of Object.entries(data.records[habit.id] ?? {}).sort(
      ([a], [b]) => a.localeCompare(b)
    ))
      rows.push([
        habit.name,
        date,
        record.status,
        String(record.value ?? ""),
        record.note,
      ]);
  downloadBlob(
    new Blob(["\uFEFF" + rows.map((row) => row.map(cell).join(",")).join("\r\n")], {
      type: "text/csv;charset=utf-8",
    }),
    "ramupod-habit-records.csv"
  );
}

const statusColors: Record<Status, string> = {
  done: BRAND_COLORS.green,
  exceeded: BRAND_COLORS.success,
  partial: BRAND_COLORS.orange,
  progressed: BRAND_COLORS.green,
  missed: BRAND_COLORS.mutedDark,
  skipped: BRAND_COLORS.muted,
  rest: BRAND_COLORS.lime,
  pending: BRAND_COLORS.lime,
  future: BRAND_COLORS.lime,
};

type AnnualSample = { state: Status; rate: number | null };

export function drawYear(
  context: CanvasRenderingContext2D,
  year: number,
  sample: (date: string) => AnnualSample,
  x: number,
  y: number,
  width: number,
  locale: Locale
) {
  const side = Math.min(28, Math.floor(width / 28));
  const column = width / 4;
  for (let month = 0; month < 12; month++) {
    const start = ordinal(
      String(year) + "-" + String(month + 1).padStart(2, "0") + "-01"
    );
    const startX = x + (month % 4) * column;
    const startY = y + Math.floor(month / 4) * (side * 5 + 48);
    context.fillStyle =
      context.canvas.dataset.dark === "true" ? BRAND_COLORS.surface : BRAND_COLORS.ink;
    context.font = "bold 18px sans-serif";
    context.fillText(
      new Intl.DateTimeFormat(locale, { month: "short", timeZone: "UTC" }).format(
        new Date(start * 86400000)
      ),
      startX,
      startY
    );
    for (let d = 0; d < monthStart(start, 1) - start; d++) {
      const { state, rate } = sample(dayKey(start + d));
      if (state === "progressed") {
        const safeRate = rate && rate > 0 ? Math.min(0.95, rate) : 0.25;
        context.fillStyle = BRAND_COLORS.surface;
        context.fillRect(
          startX + (d % 7) * side,
          startY + 12 + Math.floor(d / 7) * side,
          side - 3,
          side - 3
        );
        context.globalAlpha = 0.22 + safeRate * 0.68;
        context.fillStyle = BRAND_COLORS.green;
      } else {
        context.fillStyle = statusColors[state];
      }
      context.fillRect(
        startX + (d % 7) * side,
        startY + 12 + Math.floor(d / 7) * side,
        side - 3,
        side - 3
      );
      context.globalAlpha = 1;
    }
  }
}

export function downloadCanvas(canvas: HTMLCanvasElement, name: string) {
  return new Promise<void>((resolve, reject) =>
    canvas.toBlob((blob) => {
      if (!blob) {
        reject(new Error("PNG unavailable"));
        return;
      }
      downloadBlob(blob, name);
      resolve();
    }, "image/png")
  );
}

export async function exportAnnual(
  year: number,
  sample: (date: string) => AnnualSample,
  locale: Locale,
  t: HabitMessages
) {
  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 760;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas unavailable");
  context.fillStyle = BRAND_COLORS.lime;
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = BRAND_COLORS.ink;
  context.font = "bold 52px sans-serif";
  context.fillText(t.yearInPixels + " · " + year, 62, 95);
  drawYear(context, year, sample, 64, 160, 960, locale);
  context.font = "18px sans-serif";
  (["rest", "partial", "progressed", "done", "exceeded"] as const).forEach((state, i) => {
    if (state === "progressed") {
      context.fillStyle = BRAND_COLORS.surface;
      context.fillRect(64 + i * 190, 718, 20, 20);
      context.globalAlpha = 0.55;
    }
    context.fillStyle = statusColors[state];
    context.fillRect(64 + i * 190, 718, 20, 20);
    context.globalAlpha = 1;
    context.fillStyle = BRAND_COLORS.ink;
    context.fillText(statusLabel(state, t), 91 + i * 190, 735);
  });
  await downloadCanvas(canvas, "ramupod-habits-" + year + ".png");
}
