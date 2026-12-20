import { BRAND_COLORS } from "../../../lib/brand-colors.ts";
import {
  contrastTextColor,
  computeAcademicInsights,
  computeDayOverlapLanes,
} from "./engine.ts";
import {
  formatDuration,
  formatMinutes,
  getOrderedWeekdays,
  WEEKDAY_NAMES_EN,
  WEEKDAY_SHORT_EN,
} from "./time.ts";
import type { Course, ScheduleDocument, Weekday } from "./types.ts";

export type WallpaperPresetId =
  | "mobile-1080x1920"
  | "mobile-1080x2400"
  | "mobile-1170x2532"
  | "mobile-1440x3200"
  | "desktop-1920x1080"
  | "desktop-2560x1440"
  | "desktop-3840x2160"
  | "tablet-2048x2732"
  | "social-story"
  | "social-square"
  | "social-portrait"
  | "custom";

export type WallpaperLayoutMode =
  "vertical-agenda" | "compact-grid" | "stacked-cards" | "minimal-text" | "bento";

export interface WallpaperPreset {
  id: WallpaperPresetId;
  label: string;
  category: "Mobile" | "Desktop" | "Tablet" | "Social";
  width: number;
  height: number;
}

export const WALLPAPER_PRESETS: readonly WallpaperPreset[] = [
  {
    id: "mobile-1080x1920",
    label: "Phone HD (1080 × 1920)",
    category: "Mobile",
    width: 1080,
    height: 1920,
  },
  {
    id: "mobile-1080x2400",
    label: "Android Tall (1080 × 2400)",
    category: "Mobile",
    width: 1080,
    height: 2400,
  },
  {
    id: "mobile-1170x2532",
    label: "iPhone Pro (1170 × 2532)",
    category: "Mobile",
    width: 1170,
    height: 2532,
  },
  {
    id: "mobile-1440x3200",
    label: "QHD+ Phone (1440 × 3200)",
    category: "Mobile",
    width: 1440,
    height: 3200,
  },
  {
    id: "desktop-1920x1080",
    label: "Desktop FHD (1920 × 1080)",
    category: "Desktop",
    width: 1920,
    height: 1080,
  },
  {
    id: "desktop-2560x1440",
    label: "Desktop QHD (2560 × 1440)",
    category: "Desktop",
    width: 2560,
    height: 1440,
  },
  {
    id: "desktop-3840x2160",
    label: "Desktop 4K (3840 × 2160)",
    category: "Desktop",
    width: 3840,
    height: 2160,
  },
  {
    id: "tablet-2048x2732",
    label: "iPad Pro (2048 × 2732)",
    category: "Tablet",
    width: 2048,
    height: 2732,
  },
  {
    id: "social-story",
    label: "Instagram Story (1080 × 1920)",
    category: "Social",
    width: 1080,
    height: 1920,
  },
  {
    id: "social-square",
    label: "Square Post (1080 × 1080)",
    category: "Social",
    width: 1080,
    height: 1080,
  },
  {
    id: "social-portrait",
    label: "Portrait Post (1080 × 1350)",
    category: "Social",
    width: 1080,
    height: 1350,
  },
  {
    id: "custom",
    label: "Custom Dimensions",
    category: "Mobile",
    width: 1080,
    height: 1920,
  },
] as const;

export interface WallpaperConfig {
  presetId: WallpaperPresetId;
  width: number;
  height: number;
  layout: WallpaperLayoutMode;
  topSafePx: number;
  bottomSafePx: number;
  customTitle: string;
  semesterLabel: string;
  quote: string;
  personalName: string;
  bgImageDataUrl?: string;
  textOverlayOpacity: number; // 0..0.85
}

export const DEFAULT_WALLPAPER_CONFIG: WallpaperConfig = {
  presetId: "mobile-1170x2532",
  width: 1170,
  height: 2532,
  layout: "stacked-cards",
  topSafePx: 420,
  bottomSafePx: 180,
  customTitle: "",
  semesterLabel: "",
  quote: "Stay focused, stay consistent.",
  personalName: "",
  textOverlayOpacity: 0.25,
};

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawPattern(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  pattern: ScheduleDocument["design"]["pattern"],
  inkColor: string
) {
  if (pattern === "none") return;
  ctx.save();
  ctx.globalAlpha = 0.08;
  ctx.fillStyle = inkColor;
  ctx.strokeStyle = inkColor;
  ctx.lineWidth = 1.5;
  const step = Math.round(Math.min(w, h) / 28);

  if (pattern === "dots") {
    for (let x = step; x < w; x += step) {
      for (let y = step; y < h; y += step) {
        ctx.beginPath();
        ctx.arc(x, y, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (pattern === "grid") {
    for (let x = 0; x < w; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = 0; y < h; y += step) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
  } else if (pattern === "diagonal") {
    for (let x = -h; x < w + h; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + h, h);
      ctx.stroke();
    }
  }
  ctx.restore();
}

type ScheduleCanvasCopy = {
  weekdays: {
    full: Readonly<Record<number, string>>;
    short: Readonly<Record<number, string>>;
  };
  summaryLine: string;
  classFallback: string;
  freeDay: string;
  durationUnits: { hour: string; minute: string };
};

const defaultCanvasCopy: ScheduleCanvasCopy = {
  weekdays: { full: WEEKDAY_NAMES_EN, short: WEEKDAY_SHORT_EN },
  summaryLine: "{subjects} Subjects  •  {credits} Credits  •  {duration}/wk",
  classFallback: "Class",
  freeDay: "Free day",
  durationUnits: { hour: "h", minute: "m" },
};

/**
 * Renders the schedule onto an offscreen HTMLCanvasElement at exact pixel dimensions
 * (without device frames or safe-area guides) for PNG/JPG/WebP/PDF export.
 */
export async function renderScheduleToCanvas(
  schedule: ScheduleDocument,
  wallpaper: WallpaperConfig,
  options: { transparentBg?: boolean; scale?: number; copy?: ScheduleCanvasCopy } = {}
): Promise<HTMLCanvasElement> {
  const copy = options.copy ?? defaultCanvasCopy;
  const scale = options.scale ?? 1;
  const w = Math.max(320, Math.round(wallpaper.width * scale));
  const h = Math.max(320, Math.round(wallpaper.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D context unavailable.");

  ctx.save();
  ctx.scale(scale, scale);
  const W = wallpaper.width;
  const H = wallpaper.height;
  const { design, settings } = schedule;
  const courseMap = new Map<string, Course>(schedule.courses.map((c) => [c.id, c]));

  // Background
  if (!options.transparentBg) {
    ctx.fillStyle = design.bgColor;
    ctx.fillRect(0, 0, W, H);
  }

  if (wallpaper.bgImageDataUrl) {
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = reject;
        el.src = wallpaper.bgImageDataUrl!;
      });
      const imgRatio = img.width / Math.max(1, img.height);
      const canvasRatio = W / H;
      let dw = W;
      let dh = H;
      let dx = 0;
      let dy = 0;
      if (imgRatio > canvasRatio) {
        dw = H * imgRatio;
        dx = (W - dw) / 2;
      } else {
        dh = W / imgRatio;
        dy = (H - dh) / 2;
      }
      ctx.drawImage(img, dx, dy, dw, dh);
      if (wallpaper.textOverlayOpacity > 0) {
        ctx.fillStyle = design.bgColor;
        ctx.globalAlpha = wallpaper.textOverlayOpacity;
        ctx.fillRect(0, 0, W, H);
        ctx.globalAlpha = 1;
      }
    } catch {
      // Ignore failed custom bg image
    }
  }

  drawPattern(ctx, W, H, design.pattern, design.textColor);

  // Geometric Playful Accents
  if (design.showShapes) {
    ctx.save();
    ctx.fillStyle = design.accentColor;
    ctx.globalAlpha = 0.22;
    ctx.beginPath();
    ctx.arc(W * 0.9, H * 0.08, Math.min(W, H) * 0.12, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(W * 0.08, H * 0.92, Math.min(W, H) * 0.09, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  const isPortrait = H >= W;
  const padX = Math.round(W * 0.055);
  const topY = isPortrait ? Math.max(48, wallpaper.topSafePx) : Math.round(H * 0.06);
  const bottomLimit = isPortrait
    ? H - Math.max(40, wallpaper.bottomSafePx)
    : H - Math.round(H * 0.06);
  const fontStack =
    design.fontFamily === "mono"
      ? '"JetBrains Mono", monospace'
      : design.fontFamily === "serif"
        ? 'Georgia, "Times New Roman", serif'
        : '"Manrope", system-ui, sans-serif';

  // Header
  const titleText = wallpaper.customTitle || design.titleOverride || settings.name;
  const subParts = [
    wallpaper.semesterLabel || settings.semester,
    wallpaper.personalName || (design.showStudentName ? settings.studentName : ""),
  ].filter(Boolean);

  const titleSize = Math.round(Math.min(W, H) * (isPortrait ? 0.046 : 0.042));
  ctx.fillStyle = design.textColor;
  ctx.font = `800 ${titleSize}px ${fontStack}`;
  ctx.textBaseline = "top";
  ctx.textAlign = design.headerAlign === "center" ? "center" : "left";
  const headerX = design.headerAlign === "center" ? W / 2 : padX;
  ctx.fillText(titleText, headerX, topY, W - padX * 2);

  let cursorY = topY + titleSize * 1.25;
  if (subParts.length > 0) {
    const subSize = Math.round(titleSize * 0.52);
    ctx.font = `600 ${subSize}px ${fontStack}`;
    ctx.globalAlpha = 0.75;
    ctx.fillText(subParts.join("  •  "), headerX, cursorY, W - padX * 2);
    ctx.globalAlpha = 1;
    cursorY += subSize * 1.5;
  }

  if (design.showSummary) {
    const insights = computeAcademicInsights(schedule);
    const badgeSize = Math.round(titleSize * 0.44);
    ctx.font = `700 ${badgeSize}px ${fontStack}`;
    const summaryText = copy.summaryLine
      .replace("{subjects}", String(insights.totalSubjects))
      .replace("{credits}", String(insights.totalCredits))
      .replace(
        "{duration}",
        formatDuration(insights.totalScheduledMinutes, copy.durationUnits)
      );
    ctx.fillStyle = design.accentColor;
    ctx.fillText(summaryText, headerX, cursorY, W - padX * 2);
    cursorY += badgeSize * 1.9;
  } else {
    cursorY += 16;
  }

  const orderedDays = getOrderedWeekdays(
    settings.firstDayOfWeek,
    design.showWeekends
      ? settings.visibleDays
      : settings.visibleDays.filter((d) => d !== 0 && d !== 6)
  );
  const contentW = W - padX * 2;
  const contentH = Math.max(200, bottomLimit - cursorY - (wallpaper.quote ? 48 : 10));

  if (isPortrait && wallpaper.layout !== "compact-grid") {
    // Reflowed Portrait Stacked Cards / Agenda / Bento
    const activeDays = orderedDays.filter((d) =>
      schedule.sessions.some((s) => s.day === d)
    );
    const daysToRender = activeDays.length > 0 ? activeDays : orderedDays;
    const gap = Math.max(10, Math.round(H * 0.012));
    const totalSessions = daysToRender.reduce<number>(
      (sum, d) => sum + Math.max(1, schedule.sessions.filter((s) => s.day === d).length),
      0
    );
    const rowH = Math.min(
      88,
      Math.max(
        40,
        Math.floor((contentH - daysToRender.length * 42) / Math.max(1, totalSessions))
      )
    );
    const dayHeadSize = Math.round(Math.min(28, Math.max(18, rowH * 0.38)));

    let y = cursorY;
    for (const day of daysToRender) {
      if (y + dayHeadSize + rowH > bottomLimit) break;
      const daySessions = schedule.sessions
        .filter((s) => s.day === day)
        .sort((a, b) => a.startMin - b.startMin);

      ctx.fillStyle = design.textColor;
      ctx.textAlign = "left";
      ctx.font = `800 ${dayHeadSize}px ${fontStack}`;
      ctx.fillText(copy.weekdays.full[day].toUpperCase(), padX, y);
      y += dayHeadSize + 8;

      if (daySessions.length === 0) {
        ctx.globalAlpha = 0.5;
        ctx.font = `500 ${Math.round(dayHeadSize * 0.85)}px ${fontStack}`;
        ctx.fillText(copy.freeDay, padX + 8, y);
        ctx.globalAlpha = 1;
        y += rowH * 0.7;
        continue;
      }

      for (const s of daySessions) {
        if (y + rowH > bottomLimit) break;
        const c = courseMap.get(s.courseId);
        const bg = c?.color ?? design.accentColor;
        const fg = contrastTextColor(bg);

        drawRoundedRect(ctx, padX, y, contentW, rowH - 6, design.borderRadius);
        ctx.fillStyle = bg;
        ctx.fill();
        if (design.borderWidth > 0) {
          ctx.lineWidth = design.borderWidth;
          ctx.strokeStyle = design.textColor;
          ctx.stroke();
        }

        const innerPad = 14;
        const cardTitleSize = Math.round(Math.min(26, Math.max(15, rowH * 0.34)));
        const metaSize = Math.round(cardTitleSize * 0.76);
        ctx.fillStyle = fg;
        ctx.font = `700 ${cardTitleSize}px ${fontStack}`;
        const label =
          design.showCode && c?.code
            ? `${c.code} · ${c.name}`
            : (c?.name ?? copy.classFallback);
        ctx.fillText(label, padX + innerPad, y + 10, contentW - innerPad * 2);

        const timeStr = design.showTime
          ? `${formatMinutes(s.startMin, settings.timeFormat)} - ${formatMinutes(
              s.endMin,
              settings.timeFormat
            )}`
          : "";
        const roomStr = design.showRoom ? (s.room ?? c?.defaultRoom ?? "") : "";
        const meta = [timeStr, roomStr].filter(Boolean).join("   |   ");
        if (meta) {
          ctx.globalAlpha = 0.85;
          ctx.font = `600 ${metaSize}px ${fontStack}`;
          ctx.fillText(
            meta,
            padX + innerPad,
            y + 14 + cardTitleSize,
            contentW - innerPad * 2
          );
          ctx.globalAlpha = 1;
        }
        y += rowH;
      }
      y += gap;
    }
  } else {
    // Landscape or Compact Grid Weekly Timetable
    const timeAxisW = Math.round(W * 0.065);
    const gridX = padX + timeAxisW;
    const gridW = contentW - timeAxisW;
    const colW = gridW / Math.max(1, orderedDays.length);
    const headerH = 38;
    const gridY = cursorY + headerH;
    const gridH = Math.max(160, contentH - headerH);

    const startMin = settings.startMin;
    const endMin = Math.max(startMin + 60, settings.endMin);
    const spanMin = endMin - startMin;

    // Day Headers
    ctx.font = `800 ${Math.round(Math.min(24, colW * 0.14))}px ${fontStack}`;
    ctx.textAlign = "center";
    ctx.fillStyle = design.textColor;
    orderedDays.forEach((day, idx) => {
      const cx = gridX + idx * colW + colW / 2;
      ctx.fillText(copy.weekdays.short[day].toUpperCase(), cx, cursorY + 8);
    });

    // Hour lines
    ctx.font = `600 ${Math.round(Math.min(18, timeAxisW * 0.24))}px ${fontStack}`;
    ctx.textAlign = "right";
    for (let m = Math.ceil(startMin / 60) * 60; m <= endMin; m += 60) {
      const ratio = (m - startMin) / spanMin;
      const ly = gridY + ratio * gridH;
      ctx.save();
      ctx.globalAlpha = 0.18;
      ctx.strokeStyle = design.textColor;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(gridX, ly);
      ctx.lineTo(gridX + gridW, ly);
      ctx.stroke();
      ctx.restore();

      ctx.fillStyle = design.textColor;
      ctx.globalAlpha = 0.65;
      ctx.fillText(formatMinutes(m, settings.timeFormat), gridX - 10, ly - 7);
      ctx.globalAlpha = 1;
    }

    // Class blocks
    orderedDays.forEach((day: Weekday, dayIdx: number) => {
      const daySessions = schedule.sessions.filter((s) => s.day === day);
      const positioned = computeDayOverlapLanes(daySessions);
      for (const item of positioned) {
        const clampedStart = Math.max(startMin, item.startMin);
        const clampedEnd = Math.min(endMin, item.endMin);
        if (clampedEnd <= clampedStart) continue;
        const c = courseMap.get(item.session.courseId);
        const bg = c?.color ?? design.accentColor;
        const fg = contrastTextColor(bg);

        const laneW = (colW - 6) / item.laneCount;
        const bx = gridX + dayIdx * colW + 3 + item.lane * laneW;
        const by = gridY + ((clampedStart - startMin) / spanMin) * gridH;
        const bw = laneW - 2;
        const bh = Math.max(22, ((clampedEnd - clampedStart) / spanMin) * gridH - 2);

        drawRoundedRect(ctx, bx, by, bw, bh, design.borderRadius);
        ctx.fillStyle = bg;
        ctx.fill();
        if (design.borderWidth > 0) {
          ctx.lineWidth = design.borderWidth;
          ctx.strokeStyle = design.textColor;
          ctx.stroke();
        }

        ctx.save();
        ctx.beginPath();
        ctx.rect(bx + 6, by + 4, Math.max(10, bw - 12), Math.max(10, bh - 8));
        ctx.clip();

        ctx.fillStyle = fg;
        ctx.textAlign = "left";
        const fSize = Math.round(Math.min(20, Math.max(11, bw * 0.095)));
        ctx.font = `700 ${fSize}px ${fontStack}`;
        ctx.fillText(c?.name ?? copy.classFallback, bx + 8, by + 6, bw - 16);

        if (bh > 42 && design.showTime) {
          ctx.globalAlpha = 0.85;
          ctx.font = `600 ${Math.round(fSize * 0.78)}px ${fontStack}`;
          ctx.fillText(
            `${formatMinutes(item.session.startMin, settings.timeFormat)}-${formatMinutes(
              item.session.endMin,
              settings.timeFormat
            )}`,
            bx + 8,
            by + 10 + fSize,
            bw - 16
          );
        }
        if (bh > 64 && design.showRoom) {
          const room = item.session.room ?? c?.defaultRoom;
          if (room) {
            ctx.fillText(room, bx + 8, by + 14 + fSize * 1.85, bw - 16);
          }
        }
        ctx.restore();
      }
    });
  }

  // Motivational Quote footer
  if (wallpaper.quote.trim()) {
    const qSize = Math.round(Math.min(W, H) * 0.02);
    ctx.fillStyle = design.textColor;
    ctx.globalAlpha = 0.65;
    ctx.font = `600 italic ${qSize}px ${fontStack}`;
    ctx.textAlign = "center";
    ctx.fillText(
      `"${wallpaper.quote.trim()}"`,
      W / 2,
      bottomLimit - qSize * 1.4,
      contentW
    );
    ctx.globalAlpha = 1;
  }

  ctx.restore();
  return canvas;
}

export async function exportScheduleImageBlob(
  schedule: ScheduleDocument,
  wallpaper: WallpaperConfig,
  format: "png" | "jpeg" | "webp",
  transparentBg = false,
  copy?: ScheduleCanvasCopy
): Promise<Blob> {
  const canvas = await renderScheduleToCanvas(schedule, wallpaper, {
    transparentBg: format === "png" || format === "webp" ? transparentBg : false,
    copy,
  });
  const mime =
    format === "png" ? "image/png" : format === "webp" ? "image/webp" : "image/jpeg";
  return await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error(`Failed to encode ${format.toUpperCase()} image.`));
      },
      mime,
      format === "png" ? undefined : 0.94
    );
  });
}

export type PrintPaperId = "a4" | "a5" | "a3" | "letter";

export const PRINT_PAPERS: Record<
  PrintPaperId,
  { name: string; wMm: number; hMm: number }
> = {
  a4: { name: "A4 (210 × 297 mm)", wMm: 210, hMm: 297 },
  a5: { name: "A5 (148 × 210 mm)", wMm: 148, hMm: 210 },
  a3: { name: "A3 (297 × 420 mm)", wMm: 297, hMm: 420 },
  letter: { name: "US Letter (215.9 × 279.4 mm)", wMm: 215.9, hMm: 279.4 },
};

const MM_TO_PT = 72 / 25.4;

export async function exportSchedulePdfBlob(
  schedule: ScheduleDocument,
  paper: PrintPaperId,
  orientation: "portrait" | "landscape",
  grayscale = false,
  copy?: ScheduleCanvasCopy
): Promise<Blob> {
  const spec = PRINT_PAPERS[paper];
  const pageWMm = orientation === "landscape" ? spec.hMm : spec.wMm;
  const pageHMm = orientation === "landscape" ? spec.wMm : spec.hMm;

  const targetSchedule: ScheduleDocument = grayscale
    ? {
        ...schedule,
        design: {
          ...schedule.design,
          templateId: "monochrome",
          bgColor: BRAND_COLORS.surface,
          textColor: BRAND_COLORS.ink,
          accentColor: BRAND_COLORS.ink,
          pattern: "none",
          showShapes: false,
        },
        courses: schedule.courses.map((c) => ({ ...c, color: BRAND_COLORS.mutedDark })),
      }
    : schedule;

  const renderW = orientation === "landscape" ? 1920 : 1240;
  const renderH = Math.round((renderW * pageHMm) / pageWMm);

  const [{ PDFDocument }, pngBlob] = await Promise.all([
    import("pdf-lib"),
    exportScheduleImageBlob(
      targetSchedule,
      {
        ...DEFAULT_WALLPAPER_CONFIG,
        width: renderW,
        height: renderH,
        layout: orientation === "landscape" ? "compact-grid" : "stacked-cards",
        topSafePx: 48,
        bottomSafePx: 48,
        quote: "",
      },
      "png",
      false,
      copy
    ),
  ]);

  const doc = await PDFDocument.create();
  const page = doc.addPage([pageWMm * MM_TO_PT, pageHMm * MM_TO_PT]);
  const pngBytes = new Uint8Array(await pngBlob.arrayBuffer());
  const embedded = await doc.embedPng(pngBytes);
  page.drawImage(embedded, {
    x: 0,
    y: 0,
    width: pageWMm * MM_TO_PT,
    height: pageHMm * MM_TO_PT,
  });

  const pdfBytes = await doc.save();
  return new Blob([pdfBytes.buffer as ArrayBuffer], { type: "application/pdf" });
}
