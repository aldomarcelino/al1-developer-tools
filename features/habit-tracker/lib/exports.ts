import type { Dictionary } from "@/lib/i18n/dictionaries";
import { BRAND_COLORS } from "../../../lib/brand-colors.ts";
import { downloadBlob } from "../../../lib/browser/download.ts";
import { dayKey, ordinal, monthStart } from "./dates.ts";
import { statusLabel, type Translate } from "./labels.ts";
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
  done: BRAND_COLORS.lime,
  exceeded: BRAND_COLORS.green,
  partial: BRAND_COLORS.orange,
  missed: BRAND_COLORS.lilac,
  skipped: BRAND_COLORS.mutedDark,
  rest: BRAND_COLORS.lime,
  pending: BRAND_COLORS.lime,
  future: BRAND_COLORS.lime,
};

export function drawYear(
  context: CanvasRenderingContext2D,
  year: number,
  status: (date: string) => Status,
  x: number,
  y: number,
  width: number,
  t: Translate
) {
  const side = Math.min(28, Math.floor(width / 28));
  const column = width / 4;
  for (let month = 0; month < 12; month++) {
    const start = ordinal(
      String(year) + "-" + String(month + 1).padStart(2, "0") + "-01"
    );
    const startX = x + (month % 4) * column;
    const startY = y + Math.floor(month / 4) * (side * 5 + 48);
    context.fillStyle = context.canvas.dataset.dark === "true" ? BRAND_COLORS.surface : BRAND_COLORS.ink;
    context.font = "bold 18px sans-serif";
    context.fillText(
      new Intl.DateTimeFormat(t("en", "id"), { month: "short", timeZone: "UTC" }).format(
        new Date(start * 86400000)
      ),
      startX,
      startY
    );
    for (let d = 0; d < monthStart(start, 1) - start; d++) {
      context.fillStyle = statusColors[status(dayKey(start + d))];
      context.fillRect(
        startX + (d % 7) * side,
        startY + 12 + Math.floor(d / 7) * side,
        side - 3,
        side - 3
      );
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
  status: (date: string) => Status,
  t: Translate,
  dict: Dictionary["habitTracker"]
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
  context.fillText(t("Year in Pixels", "Setahun dalam Piksel") + " · " + year, 62, 95);
  drawYear(context, year, status, 64, 160, 960, t);
  context.font = "18px sans-serif";
  (["rest", "partial", "done", "exceeded"] as const).forEach((state, i) => {
    context.fillStyle = statusColors[state];
    context.fillRect(64 + i * 236, 718, 20, 20);
    context.fillStyle = BRAND_COLORS.ink;
    context.fillText(statusLabel(state, dict), 91 + i * 236, 735);
  });
  await downloadCanvas(canvas, "ramupod-habits-" + year + ".png");
}
