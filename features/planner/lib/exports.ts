import { BRAND_COLORS } from "../../../lib/brand-colors.ts";
import { PDFDocument } from "pdf-lib";
import type { PlannerMessages } from "./labels.ts";
import { formatDateLabel, formatMinutes, monthGridDates, weekDates } from "./dates.ts";
import { categoryColor, expandBlocksInRange, type BlockOccurrence } from "./engine.ts";
import {
  restoreWorkspace,
  type Category,
  type ExportPreferences,
  type PlannerTask,
  type PlannerWorkspaceData,
  type StudioPageSize,
  type StudioStyle,
} from "./model.ts";

export function exportWorkspaceJson(data: PlannerWorkspaceData): string {
  return JSON.stringify(
    {
      ramupodTool: "planner",
      exportedAt: new Date().toISOString(),
      ...data,
    },
    null,
    2
  );
}

export function parseAndValidateBackupJson(rawText: string): PlannerWorkspaceData {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error("Invalid JSON file.");
  }
  return restoreWorkspace(parsed);
}

function csvCell(val: string | number | null | undefined): string {
  const str = val === null || val === undefined ? "" : String(val);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportTasksCsv(
  tasks: PlannerTask[],
  categories: Category[],
  locale: "en" | "id" = "en"
): string {
  const catMap = new Map(
    categories.map((c) => [c.id, locale === "id" && c.nameId ? c.nameId : c.name])
  );
  const header = [
    "ID",
    "Title",
    "Status",
    "Priority",
    "Category",
    "Due Date",
    "Estimated Minutes",
    "Notes",
    "Created At",
  ].join(",");

  const rows = tasks.map((t) =>
    [
      csvCell(t.id),
      csvCell(t.title),
      csvCell(t.status),
      csvCell(t.priority),
      csvCell(catMap.get(t.categoryId) ?? t.categoryId),
      csvCell(t.dueDate),
      csvCell(t.estimatedMinutes),
      csvCell(t.notes),
      csvCell(t.createdAt),
    ].join(",")
  );

  return [header, ...rows].join("\n");
}

function escapeXml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function truncateText(text: string, maxChars: number): string {
  if (text.length <= maxChars) return text;
  return text.slice(0, Math.max(1, maxChars - 1)).trimEnd() + "…";
}

export function studioDimensions(
  pageSize: StudioPageSize,
  orientation: "portrait" | "landscape"
): { width: number; height: number; pdfWidthPt: number; pdfHeightPt: number } {
  const base: Record<StudioPageSize, { w: number; h: number; ptW: number; ptH: number }> =
    {
      a4: { w: 1240, h: 1754, ptW: 595.28, ptH: 841.89 },
      a5: { w: 874, h: 1240, ptW: 419.53, ptH: 595.28 },
      letter: { w: 1275, h: 1650, ptW: 612, ptH: 792 },
      square: { w: 1200, h: 1200, ptW: 600, ptH: 600 },
      portrait_4_5: { w: 1080, h: 1350, ptW: 540, ptH: 675 },
      wallpaper_9_16: { w: 1080, h: 1920, ptW: 540, ptH: 960 },
    };
  const entry = base[pageSize];
  const isFixedAspect =
    pageSize === "square" || pageSize === "portrait_4_5" || pageSize === "wallpaper_9_16";
  if (!isFixedAspect && orientation === "landscape") {
    return {
      width: entry.h,
      height: entry.w,
      pdfWidthPt: entry.ptH,
      pdfHeightPt: entry.ptW,
    };
  }
  return {
    width: entry.w,
    height: entry.h,
    pdfWidthPt: entry.ptW,
    pdfHeightPt: entry.ptH,
  };
}

interface StyleTheme {
  bg: string;
  surface: string;
  ink: string;
  muted: string;
  border: string;
  accent: string;
  accent2: string;
  fontHeading: string;
  fontBody: string;
  radius: number;
  strokeWidth: number;
}

function resolveStyleTheme(exp: ExportPreferences): StyleTheme {
  const baseAccent = exp.accentColor || BRAND_COLORS.orange;
  const baseBg = exp.inkFriendly
    ? BRAND_COLORS.surface
    : exp.bgColor || BRAND_COLORS.orange;
  const themes: Record<StudioStyle, Partial<StyleTheme>> = {
    geometric_pop: {
      bg: baseBg,
      surface: BRAND_COLORS.surface,
      ink: BRAND_COLORS.ink,
      muted: BRAND_COLORS.muted,
      border: BRAND_COLORS.ink,
      accent: baseAccent,
      accent2: BRAND_COLORS.lime,
      radius: 14,
      strokeWidth: 2,
    },
    minimal_ink: {
      bg: BRAND_COLORS.surface,
      surface: BRAND_COLORS.surface,
      ink: BRAND_COLORS.ink,
      muted: BRAND_COLORS.muted,
      border: BRAND_COLORS.ink,
      accent: BRAND_COLORS.ink,
      accent2: BRAND_COLORS.mutedDark,
      radius: 4,
      strokeWidth: 1.2,
    },
    soft_pastel: {
      bg: exp.inkFriendly ? BRAND_COLORS.surface : BRAND_COLORS.orange,
      surface: BRAND_COLORS.surface,
      ink: BRAND_COLORS.ink,
      muted: BRAND_COLORS.muted,
      border: BRAND_COLORS.orange,
      accent: BRAND_COLORS.lilac,
      accent2: BRAND_COLORS.lilac,
      radius: 18,
      strokeWidth: 1.5,
    },
    editorial_bold: {
      bg: exp.inkFriendly ? BRAND_COLORS.surface : BRAND_COLORS.orange,
      surface: BRAND_COLORS.surface,
      ink: BRAND_COLORS.ink,
      muted: BRAND_COLORS.muted,
      border: BRAND_COLORS.ink,
      accent: baseAccent,
      accent2: BRAND_COLORS.green,
      radius: 0,
      strokeWidth: 2.2,
    },
    retro_grid: {
      bg: exp.inkFriendly ? BRAND_COLORS.surface : BRAND_COLORS.orange,
      surface: BRAND_COLORS.surface,
      ink: BRAND_COLORS.ink,
      muted: BRAND_COLORS.muted,
      border: BRAND_COLORS.ink,
      accent: BRAND_COLORS.green,
      accent2: BRAND_COLORS.orange,
      radius: 8,
      strokeWidth: 1.8,
    },
    clean_academic: {
      bg: BRAND_COLORS.surface,
      surface: BRAND_COLORS.surface,
      ink: BRAND_COLORS.ink,
      muted: BRAND_COLORS.muted,
      border: BRAND_COLORS.mutedDark,
      accent: BRAND_COLORS.lilac,
      accent2: BRAND_COLORS.lilac,
      radius: 8,
      strokeWidth: 1.2,
    },
  };

  const t = themes[exp.style] ?? themes.geometric_pop;
  return {
    bg: t.bg ?? BRAND_COLORS.orange,
    surface: t.surface ?? BRAND_COLORS.surface,
    ink: t.ink ?? BRAND_COLORS.ink,
    muted: t.muted ?? BRAND_COLORS.muted,
    border: t.border ?? BRAND_COLORS.ink,
    accent: exp.inkFriendly ? BRAND_COLORS.ink : (t.accent ?? baseAccent),
    accent2: exp.inkFriendly ? BRAND_COLORS.mutedDark : (t.accent2 ?? BRAND_COLORS.lime),
    fontHeading: "Manrope, system-ui, -apple-system, sans-serif",
    fontBody: "Manrope, system-ui, -apple-system, sans-serif",
    radius: t.radius ?? 12,
    strokeWidth: t.strokeWidth ?? 1.5,
  };
}

/**
 * Renders a crisp, print-ready SVG for the Planner Studio live preview and PNG/PDF export.
 */
export function renderPlannerStudioSvg(
  data: PlannerWorkspaceData,
  exp: ExportPreferences,
  anchorDate: string,
  locale: "en" | "id",
  copy: PlannerMessages
): string {
  const { width, height } = studioDimensions(exp.pageSize, exp.orientation);
  const theme = resolveStyleTheme(exp);
  const pad = 48;
  const headerH = 112;
  const contentTop = pad + headerH + 16;
  const contentH = height - contentTop - pad - 28;
  const contentW = width - pad * 2;

  const isBlank = exp.layout === "blank";
  const tasksById = new Map(data.tasks.map((t) => [t.id, t]));
  const visibleCats = new Set(data.categories.filter((c) => c.visible).map((c) => c.id));

  const filterOccs = (occs: BlockOccurrence[]) =>
    occs.filter((o) => {
      if (!visibleCats.has(o.categoryId)) return false;
      if (!exp.includeCompleted && o.isCompleted) return false;
      return true;
    });

  const parts: string[] = [];
  parts.push(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">`
  );
  parts.push(
    `<rect x="0" y="0" width="${width}" height="${height}" fill="${theme.bg}" />`
  );

  // Optional geometric decorations
  if (exp.includeDecorations && !exp.inkFriendly) {
    parts.push(
      `<circle cx="${width - 90}" cy="74" r="36" fill="${theme.accent2}" stroke="${theme.border}" stroke-width="${theme.strokeWidth}" />`
    );
    parts.push(
      `<rect x="${width - 148}" y="52" width="28" height="28" rx="6" fill="${theme.accent}" stroke="${theme.border}" stroke-width="${theme.strokeWidth}" />`
    );
  }

  // Header
  const subtitle = formatDateLabel(anchorDate, locale, {
    month: "long",
    year: "numeric",
    ...(exp.layout === "daily" ? { weekday: "long", day: "numeric" } : {}),
  });
  const titleText = exp.title.trim() || copy.dailyWeeklyPlanner;

  parts.push(
    `<rect x="${pad}" y="${pad}" width="12" height="68" rx="4" fill="${theme.accent}" />`
  );
  parts.push(
    `<text x="${pad + 26}" y="${pad + 34}" font-family="${theme.fontHeading}" font-size="34" font-weight="800" fill="${theme.ink}">${escapeXml(truncateText(titleText, 42))}</text>`
  );
  parts.push(
    `<text x="${pad + 26}" y="${pad + 66}" font-family="${theme.fontBody}" font-size="18" font-weight="600" fill="${theme.muted}">${escapeXml(subtitle)}</text>`
  );
  parts.push(
    `<line x1="${pad}" y1="${pad + headerH - 12}" x2="${width - pad}" y2="${pad + headerH - 12}" stroke="${theme.border}" stroke-width="${theme.strokeWidth}" />`
  );

  // Body by layout
  if (exp.layout === "weekly" || exp.layout === "blank") {
    const days = weekDates(
      anchorDate,
      data.preferences.weekStartsOn,
      data.preferences.showWeekends
    );
    const colGap = 14;
    const colW = (contentW - colGap * (days.length - 1)) / days.length;
    const weekStart = days[0];
    const weekEnd = days[days.length - 1];
    const occs = isBlank
      ? []
      : filterOccs(
          expandBlocksInRange(data.blocks, data.exceptions, tasksById, weekStart, weekEnd)
        );

    days.forEach((d, idx) => {
      const x = pad + idx * (colW + colGap);
      const dayH = exp.includeNotes ? contentH - 130 : contentH;
      parts.push(
        `<rect x="${x}" y="${contentTop}" width="${colW}" height="${dayH}" rx="${theme.radius}" fill="${theme.surface}" stroke="${theme.border}" stroke-width="${theme.strokeWidth}" />`
      );
      const dayLabel = formatDateLabel(d, locale, { weekday: "short", day: "numeric" });
      parts.push(
        `<rect x="${x}" y="${contentTop}" width="${colW}" height="42" rx="${theme.radius}" fill="${d === anchorDate && !exp.inkFriendly ? theme.accent2 : theme.surface}" />`
      );
      parts.push(
        `<line x1="${x}" y1="${contentTop + 42}" x2="${x + colW}" y2="${contentTop + 42}" stroke="${theme.border}" stroke-width="1" />`
      );
      parts.push(
        `<text x="${x + 12}" y="${contentTop + 27}" font-family="${theme.fontHeading}" font-size="15" font-weight="700" fill="${theme.ink}">${escapeXml(dayLabel)}</text>`
      );

      if (!isBlank) {
        const dayOccs = occs.filter((o) => o.date === d);
        let yCursor = contentTop + 56;
        const maxItems = Math.floor((dayH - 72) / 48);
        dayOccs.slice(0, maxItems).forEach((o) => {
          const color = exp.inkFriendly
            ? BRAND_COLORS.mutedDark
            : categoryColor(data.categories, o.categoryId, o.customColor);
          const timeStr = o.allDay
            ? copy.allDay
            : formatMinutes(o.startMinutes ?? 0, data.preferences.timeFormat);
          parts.push(
            `<rect x="${x + 10}" y="${yCursor}" width="${colW - 20}" height="40" rx="8" fill="${color}" fill-opacity="${exp.inkFriendly ? "1" : "0.24"}" stroke="${theme.border}" stroke-width="1" />`
          );
          parts.push(
            `<text x="${x + 18}" y="${yCursor + 16}" font-family="${theme.fontBody}" font-size="11" font-weight="700" fill="${theme.muted}">${escapeXml(timeStr)}</text>`
          );
          parts.push(
            `<text x="${x + 18}" y="${yCursor + 32}" font-family="${theme.fontBody}" font-size="12" font-weight="600" fill="${theme.ink}">${escapeXml(truncateText(o.title, Math.floor((colW - 36) / 7)))}</text>`
          );
          yCursor += 46;
        });

        if (exp.includeTasks) {
          const dayTasks = data.tasks.filter(
            (t) =>
              !t.archived &&
              t.dueDate === d &&
              visibleCats.has(t.categoryId) &&
              (exp.includeCompleted || t.status !== "completed")
          );
          dayTasks.slice(0, 4).forEach((t) => {
            if (yCursor + 24 > contentTop + dayH - 10) return;
            const mark = t.status === "completed" ? "☑" : "☐";
            parts.push(
              `<text x="${x + 12}" y="${yCursor + 16}" font-family="${theme.fontBody}" font-size="12" fill="${theme.ink}">${mark} ${escapeXml(truncateText(t.title, Math.floor((colW - 32) / 6.5)))}</text>`
            );
            yCursor += 24;
          });
        }
      } else {
        // Ruled lines for blank printable
        for (let ly = contentTop + 76; ly < contentTop + dayH - 20; ly += 32) {
          parts.push(
            `<line x1="${x + 12}" y1="${ly}" x2="${x + colW - 12}" y2="${ly}" stroke="${theme.border}" stroke-opacity="0.25" stroke-width="1" />`
          );
        }
      }
    });

    if (exp.includeNotes) {
      const ny = contentTop + contentH - 114;
      parts.push(
        `<rect x="${pad}" y="${ny}" width="${contentW}" height="114" rx="${theme.radius}" fill="${theme.surface}" stroke="${theme.border}" stroke-width="${theme.strokeWidth}" />`
      );
      parts.push(
        `<text x="${pad + 16}" y="${ny + 26}" font-family="${theme.fontHeading}" font-size="14" font-weight="700" fill="${theme.ink}">${escapeXml(copy.weeklyNotes)}</text>`
      );
    }
  } else if (
    exp.layout === "daily" ||
    exp.layout === "timeblock" ||
    exp.layout === "priorities"
  ) {
    const leftW = Math.round(contentW * 0.58);
    const rightW = contentW - leftW - 20;
    const rightX = pad + leftW + 20;

    // Left: Hourly timeline
    parts.push(
      `<rect x="${pad}" y="${contentTop}" width="${leftW}" height="${contentH}" rx="${theme.radius}" fill="${theme.surface}" stroke="${theme.border}" stroke-width="${theme.strokeWidth}" />`
    );
    const startH = data.preferences.workStartHour;
    const endH = data.preferences.workEndHour;
    const hours = Math.max(4, endH - startH);
    const rowH = Math.min(68, (contentH - 48) / hours);
    const occs = filterOccs(
      expandBlocksInRange(data.blocks, data.exceptions, tasksById, anchorDate, anchorDate)
    ).filter((o) => !o.allDay && o.startMinutes !== null && o.endMinutes !== null);

    for (let i = 0; i <= hours; i++) {
      const y = contentTop + 28 + i * rowH;
      const h = startH + i;
      parts.push(
        `<text x="${pad + 14}" y="${y + 4}" font-family="${theme.fontBody}" font-size="11" font-weight="600" fill="${theme.muted}">${escapeXml(formatMinutes(h * 60, data.preferences.timeFormat))}</text>`
      );
      parts.push(
        `<line x1="${pad + 76}" y1="${y}" x2="${pad + leftW - 14}" y2="${y}" stroke="${theme.border}" stroke-opacity="0.2" stroke-width="1" />`
      );
    }

    occs.forEach((o) => {
      const s = Math.max(startH * 60, o.startMinutes ?? startH * 60);
      const e = Math.min(endH * 60, o.endMinutes ?? s + 60);
      if (e <= s) return;
      const top = contentTop + 28 + ((s - startH * 60) / 60) * rowH;
      const h = Math.max(22, ((e - s) / 60) * rowH);
      const color = exp.inkFriendly
        ? BRAND_COLORS.mutedDark
        : categoryColor(data.categories, o.categoryId, o.customColor);
      parts.push(
        `<rect x="${pad + 82}" y="${top}" width="${leftW - 100}" height="${h}" rx="8" fill="${color}" fill-opacity="${exp.inkFriendly ? "1" : "0.28"}" stroke="${theme.border}" stroke-width="1.2" />`
      );
      parts.push(
        `<text x="${pad + 94}" y="${top + 18}" font-family="${theme.fontBody}" font-size="13" font-weight="700" fill="${theme.ink}">${escapeXml(truncateText(o.title, 36))}</text>`
      );
    });

    // Right: Top 3 Priorities + Tasks + Optional Notes
    const prioH = 210;
    parts.push(
      `<rect x="${rightX}" y="${contentTop}" width="${rightW}" height="${prioH}" rx="${theme.radius}" fill="${theme.surface}" stroke="${theme.border}" stroke-width="${theme.strokeWidth}" />`
    );
    parts.push(
      `<text x="${rightX + 18}" y="${contentTop + 30}" font-family="${theme.fontHeading}" font-size="16" font-weight="800" fill="${theme.ink}">${escapeXml(copy.topThreePriorities)}</text>`
    );
    const prioIds = data.dailyPriorities[anchorDate] ?? [];
    for (let i = 0; i < 3; i++) {
      const py = contentTop + 52 + i * 48;
      const task = prioIds[i] ? tasksById.get(prioIds[i]) : undefined;
      parts.push(
        `<rect x="${rightX + 16}" y="${py}" width="${rightW - 32}" height="38" rx="8" fill="${theme.accent2}" fill-opacity="${exp.inkFriendly ? "0.25" : "0.45"}" stroke="${theme.border}" stroke-width="1" />`
      );
      const label = task
        ? `${i + 1}. ${truncateText(task.title, 32)}`
        : `${i + 1}. ________________________`;
      parts.push(
        `<text x="${rightX + 28}" y="${py + 24}" font-family="${theme.fontBody}" font-size="13" font-weight="600" fill="${theme.ink}">${escapeXml(label)}</text>`
      );
    }

    const tasksTop = contentTop + prioH + 16;
    const tasksH = contentH - prioH - 16;
    parts.push(
      `<rect x="${rightX}" y="${tasksTop}" width="${rightW}" height="${tasksH}" rx="${theme.radius}" fill="${theme.surface}" stroke="${theme.border}" stroke-width="${theme.strokeWidth}" />`
    );
    parts.push(
      `<text x="${rightX + 18}" y="${tasksTop + 30}" font-family="${theme.fontHeading}" font-size="16" font-weight="800" fill="${theme.ink}">${escapeXml(copy.printTasks)}</text>`
    );
    if (exp.includeTasks) {
      const dayTasks = data.tasks.filter(
        (t) =>
          !t.archived &&
          (t.dueDate === anchorDate || t.dueDate === null) &&
          visibleCats.has(t.categoryId) &&
          (exp.includeCompleted || t.status !== "completed")
      );
      dayTasks.slice(0, 10).forEach((t, idx) => {
        const ty = tasksTop + 56 + idx * 30;
        if (ty > tasksTop + tasksH - 20) return;
        const mark = t.status === "completed" ? "☑" : "☐";
        parts.push(
          `<text x="${rightX + 18}" y="${ty}" font-family="${theme.fontBody}" font-size="13" fill="${theme.ink}">${mark} ${escapeXml(truncateText(t.title, 34))}</text>`
        );
      });
    }
  } else if (exp.layout === "monthly") {
    const [yStr, mStr] = anchorDate.split("-");
    const year = parseInt(yStr, 10);
    const month = parseInt(mStr, 10);
    const cells = monthGridDates(year, month, data.preferences.weekStartsOn);
    const colW = contentW / 7;
    const rowH = (contentH - 36) / 6;
    const weekStart = cells[0].date;
    const weekEnd = cells[cells.length - 1].date;
    const occs = filterOccs(
      expandBlocksInRange(data.blocks, data.exceptions, tasksById, weekStart, weekEnd)
    );

    const dayHeaders = cells
      .slice(0, 7)
      .map((c) => formatDateLabel(c.date, locale, { weekday: "short" }));
    dayHeaders.forEach((lbl, idx) => {
      parts.push(
        `<text x="${pad + idx * colW + 10}" y="${contentTop + 20}" font-family="${theme.fontHeading}" font-size="13" font-weight="700" fill="${theme.muted}">${escapeXml(lbl)}</text>`
      );
    });

    cells.forEach((cell, idx) => {
      const col = idx % 7;
      const row = Math.floor(idx / 7);
      const x = pad + col * colW;
      const y = contentTop + 32 + row * rowH;
      parts.push(
        `<rect x="${x}" y="${y}" width="${colW}" height="${rowH}" fill="${cell.inCurrentMonth ? theme.surface : theme.bg}" stroke="${theme.border}" stroke-opacity="0.4" stroke-width="1" />`
      );
      parts.push(
        `<text x="${x + 8}" y="${y + 20}" font-family="${theme.fontHeading}" font-size="13" font-weight="700" fill="${cell.inCurrentMonth ? theme.ink : theme.muted}">${cell.day}</text>`
      );
      const dayOccs = occs.filter((o) => o.date === cell.date);
      dayOccs.slice(0, 3).forEach((o, i) => {
        parts.push(
          `<text x="${x + 8}" y="${y + 38 + i * 16}" font-family="${theme.fontBody}" font-size="10.5" fill="${theme.ink}">• ${escapeXml(truncateText(o.title, 14))}</text>`
        );
      });
    });
  }

  // Footer
  parts.push(
    `<text x="${pad}" y="${height - 18}" font-family="${theme.fontBody}" font-size="11" fill="${theme.muted}">Ramupod ${escapeXml(copy.dailyWeeklyPlanner)}</text>`
  );
  parts.push(`</svg>`);
  return parts.join("\n");
}

export async function svgToPngBlob(
  svgMarkup: string,
  width: number,
  height: number,
  scale = 2
): Promise<Blob> {
  const svgBlob = new Blob([svgMarkup], { type: "image/svg+xml;charset=utf-8" });
  const url = URL.createObjectURL(svgBlob);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Failed to render SVG image"));
      el.src = url;
    });
    const canvas = document.createElement("canvas");
    canvas.width = width * scale;
    canvas.height = height * scale;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas 2D context unavailable");
    ctx.scale(scale, scale);
    ctx.drawImage(img, 0, 0, width, height);
    return await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((blob) => {
        if (blob) resolve(blob);
        else reject(new Error("PNG encoding failed"));
      }, "image/png");
    });
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function svgToPdfBlob(
  svgMarkup: string,
  exp: ExportPreferences
): Promise<Blob> {
  const dims = studioDimensions(exp.pageSize, exp.orientation);
  const pngBlob = await svgToPngBlob(svgMarkup, dims.width, dims.height, 2);
  const pngBytes = new Uint8Array(await pngBlob.arrayBuffer());
  const pdf = await PDFDocument.create();
  const page = pdf.addPage([dims.pdfWidthPt, dims.pdfHeightPt]);
  const embedded = await pdf.embedPng(pngBytes);
  page.drawImage(embedded, {
    x: 0,
    y: 0,
    width: dims.pdfWidthPt,
    height: dims.pdfHeightPt,
  });
  const pdfBytes = await pdf.save();
  return new Blob([pdfBytes.buffer as ArrayBuffer], { type: "application/pdf" });
}
