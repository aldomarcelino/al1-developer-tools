import { PDFDocument, StandardFonts, rgb, type RGB } from "pdf-lib";
import { BRAND_COLORS, EXPORT_COLORS, MASCOT_PALETTE } from "@/lib/brand-colors";
import { downloadBlob } from "@/lib/browser/download";
import type { Locale } from "@/lib/i18n/config";
import {
  JOURNAL_SCHEMA_VERSION,
  MOOD_IDS,
  type EncryptionMetadata,
  type ExportMetadataOptions,
  type JournalBackup,
  type JournalCollection,
  type JournalEntry,
  type JournalWorkspaceData,
  type MoodId,
  type PixelGridStyle,
  type YearPixelAspect,
  type YearPixelBackground,
  type YearPixelExportConfig,
} from "../types";
import type { DaySummary, YearPixelsData } from "./analytics";
import { encryptJsonPayload } from "./crypto";
import {
  buildMonthGrid,
  formatLongDate,
  formatMonthYear,
  formatShortMonth,
  formatWeekdayHeaders,
} from "./dates";
import { RAMU_MOOD_BASE, RAMU_MOOD_EXPRESSIONS, RAMU_MOOD_FRAME } from "./mood-artwork";
import { richDocumentToMarkdown } from "./rich-text";

export const MOOD_CANVAS_COLORS: Record<
  MoodId,
  { fill: string; tintAlpha?: number; ink: string; accent: string }
> = {
  amazing: {
    fill: BRAND_COLORS.lime,
    ink: BRAND_COLORS.ink,
    accent: BRAND_COLORS.orange,
  },
  happy: { fill: BRAND_COLORS.orange, ink: BRAND_COLORS.ink, accent: BRAND_COLORS.lime },
  calm: { fill: BRAND_COLORS.green, ink: BRAND_COLORS.ink, accent: BRAND_COLORS.white },
  neutral: {
    fill: EXPORT_COLORS.surfaceSubtle,
    ink: BRAND_COLORS.ink,
    accent: BRAND_COLORS.muted,
  },
  sad: {
    fill: MASCOT_PALETTE.creatorPurple,
    tintAlpha: 0.28,
    ink: BRAND_COLORS.ink,
    accent: MASCOT_PALETTE.spaceBlue,
  },
  anxious: {
    fill: MASCOT_PALETTE.spaceBlue,
    tintAlpha: 0.34,
    ink: BRAND_COLORS.ink,
    accent: MASCOT_PALETTE.creatorPurple,
  },
  frustrated: {
    fill: MASCOT_PALETTE.coralAccent,
    tintAlpha: 0.32,
    ink: BRAND_COLORS.ink,
    accent: BRAND_COLORS.orange,
  },
};

function hexToRgb(hex: string, tintOverWhiteAlpha = 1): RGB {
  const clean = hex.replace("#", "");
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const a = Math.max(0, Math.min(1, tintOverWhiteAlpha));
  return rgb(1 - a + r * a, 1 - a + g * a, 1 - a + b * a);
}

function fillMoodTileBackground(
  ctx: CanvasRenderingContext2D,
  mood: MoodId,
  drawPath: () => void
) {
  const spec = MOOD_CANVAS_COLORS[mood];
  if (spec.tintAlpha !== undefined && spec.tintAlpha < 1) {
    ctx.fillStyle = BRAND_COLORS.white;
    drawPath();
    ctx.fill();
    ctx.save();
    ctx.globalAlpha = spec.tintAlpha;
    ctx.fillStyle = spec.fill;
    drawPath();
    ctx.fill();
    ctx.restore();
    return;
  }
  ctx.fillStyle = spec.fill;
  drawPath();
  ctx.fill();
}

function safePdfText(input: string): string {
  // Standard PDF Helvetica supports WinAnsi; normalize common punctuation cleanly
  return input
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\u2014/g, "--")
    .replace(/\u2013/g, "-")
    .replace(/\u2026/g, "...")
    .replace(/[^\x20-\x7E\xA0-\xFF\n]/g, " ");
}

function slugFilename(base: string, fallback: string): string {
  const cleaned = base
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  return cleaned || fallback;
}

export async function exportJournalBackupJson(params: {
  data: JournalWorkspaceData;
  vaultKey?: CryptoKey | null;
  encryptionMeta?: EncryptionMetadata | null;
  encryptBackup?: boolean;
}): Promise<void> {
  const { data, vaultKey, encryptionMeta, encryptBackup = false } = params;
  const exportedAt = new Date().toISOString();
  let envelope: JournalBackup;

  if (encryptBackup && vaultKey && encryptionMeta) {
    const encrypted = await encryptJsonPayload(data, vaultKey);
    envelope = {
      format: "ramupod-journal-backup",
      schemaVersion: JOURNAL_SCHEMA_VERSION,
      exportedAt,
      encrypted: true,
      encryption: encryptionMeta,
      iv: encrypted.iv,
      ciphertext: encrypted.ciphertext,
    };
  } else {
    envelope = {
      format: "ramupod-journal-backup",
      schemaVersion: JOURNAL_SCHEMA_VERSION,
      exportedAt,
      encrypted: false,
      data,
    };
  }

  const stamp = exportedAt.slice(0, 10);
  const suffix = envelope.encrypted ? "-encrypted" : "";
  downloadBlob(
    new Blob([JSON.stringify(envelope, null, 2)], { type: "application/json" }),
    `ramupod-journal-backup-${stamp}${suffix}.json`
  );
}

export function formatEntryAsMarkdown(params: {
  entry: JournalEntry;
  locale: Locale;
  options: ExportMetadataOptions;
  moodLabels: Record<MoodId, string>;
  emotionLabels: Record<string, string>;
  collections: readonly JournalCollection[];
  untitledLabel: string;
}): string {
  const {
    entry,
    locale,
    options,
    moodLabels,
    emotionLabels,
    collections,
    untitledLabel,
  } = params;
  const lines: string[] = [];
  const title = entry.title.trim() || `${untitledLabel} (${entry.journalDate})`;
  lines.push(`# ${title}`);
  lines.push("");

  const metaLines: string[] = [];
  if (options.includeDate) {
    metaLines.push(
      `- **Date:** ${formatLongDate(entry.journalDate, locale)} · ${entry.journalTime}`
    );
  }
  if (options.includeMood && entry.mood) {
    metaLines.push(`- **Mood:** ${moodLabels[entry.mood]}`);
  }
  if (options.includeSecondaryEmotions && entry.secondaryEmotions.length > 0) {
    const labels = entry.secondaryEmotions
      .map((em) => emotionLabels[em] ?? em)
      .join(", ");
    metaLines.push(`- **Emotions:** ${labels}`);
  }
  if (options.includeCollection && entry.collectionId) {
    const col = collections.find((c) => c.id === entry.collectionId);
    if (col) metaLines.push(`- **Collection:** ${col.name}`);
  }
  if (options.includeTags && entry.tags.length > 0) {
    metaLines.push(`- **Tags:** ${entry.tags.map((tag) => `#${tag}`).join(" ")}`);
  }

  if (metaLines.length > 0) {
    lines.push(...metaLines, "", "---", "");
  }

  lines.push(richDocumentToMarkdown(entry.content));
  return `${lines.join("\n").trim()}\n`;
}

export function downloadEntryMarkdown(
  params: Parameters<typeof formatEntryAsMarkdown>[0]
): void {
  const md = formatEntryAsMarkdown(params);
  const name = slugFilename(params.entry.title, `journal-${params.entry.journalDate}`);
  downloadBlob(new Blob([md], { type: "text/markdown;charset=utf-8" }), `${name}.md`);
}

export function downloadEntryPlainText(
  params: Parameters<typeof formatEntryAsMarkdown>[0]
): void {
  const {
    entry,
    locale,
    options,
    moodLabels,
    emotionLabels,
    collections,
    untitledLabel,
  } = params;
  const lines: string[] = [];
  const title = entry.title.trim() || `${untitledLabel} (${entry.journalDate})`;
  lines.push(title);
  lines.push("=".repeat(Math.min(60, title.length)));

  if (options.includeDate) {
    lines.push(`${formatLongDate(entry.journalDate, locale)} · ${entry.journalTime}`);
  }
  if (options.includeMood && entry.mood) {
    lines.push(`Mood: ${moodLabels[entry.mood]}`);
  }
  if (options.includeSecondaryEmotions && entry.secondaryEmotions.length > 0) {
    lines.push(
      `Emotions: ${entry.secondaryEmotions.map((em) => emotionLabels[em] ?? em).join(", ")}`
    );
  }
  if (options.includeCollection && entry.collectionId) {
    const col = collections.find((c) => c.id === entry.collectionId);
    if (col) lines.push(`Collection: ${col.name}`);
  }
  if (options.includeTags && entry.tags.length > 0) {
    lines.push(`Tags: ${entry.tags.map((t) => `#${t}`).join(" ")}`);
  }

  lines.push("", entry.plainText, "");
  const name = slugFilename(entry.title, `journal-${entry.journalDate}`);
  downloadBlob(
    new Blob([lines.join("\n")], { type: "text/plain;charset=utf-8" }),
    `${name}.txt`
  );
}

export async function downloadEntriesPdf(params: {
  entries: readonly JournalEntry[];
  locale: Locale;
  options: ExportMetadataOptions;
  moodLabels: Record<MoodId, string>;
  emotionLabels: Record<string, string>;
  collections: readonly JournalCollection[];
  untitledLabel: string;
  documentTitle: string;
}): Promise<void> {
  const {
    entries,
    locale,
    options,
    moodLabels,
    emotionLabels,
    collections,
    untitledLabel,
    documentTitle,
  } = params;

  if (entries.length === 0) return;

  const pdfDoc = await PDFDocument.create();
  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const pageWidth = 595.28; // A4
  const pageHeight = 841.89;
  const marginX = 52;
  const contentWidth = pageWidth - marginX * 2;
  const bottomMargin = 56;

  const inkColor = hexToRgb(BRAND_COLORS.ink);
  const mutedColor = hexToRgb(BRAND_COLORS.muted);
  const orangeColor = hexToRgb(BRAND_COLORS.orange);
  const borderColor = hexToRgb(EXPORT_COLORS.borderSoft);
  const subtleSurface = hexToRgb(EXPORT_COLORS.surfaceSubtle);

  let page = pdfDoc.addPage([pageWidth, pageHeight]);
  let cursorY = pageHeight - 54;

  const drawHeaderBar = (p: typeof page) => {
    p.drawRectangle({
      x: 0,
      y: pageHeight - 8,
      width: pageWidth,
      height: 8,
      color: orangeColor,
    });
    p.drawText(safePdfText("Ramupod Personal Journal Studio"), {
      x: marginX,
      y: 26,
      size: 8.5,
      font: fontRegular,
      color: mutedColor,
    });
  };

  drawHeaderBar(page);

  const ensureSpace = (needed: number) => {
    if (cursorY - needed < bottomMargin) {
      page = pdfDoc.addPage([pageWidth, pageHeight]);
      drawHeaderBar(page);
      cursorY = pageHeight - 56;
    }
  };

  const wrapLines = (
    text: string,
    font: typeof fontRegular,
    size: number,
    maxWidth: number
  ): string[] => {
    const paragraphs = safePdfText(text).split(/\r?\n/);
    const out: string[] = [];
    for (const para of paragraphs) {
      const trimmed = para.trimEnd();
      if (!trimmed) {
        out.push("");
        continue;
      }
      const words = trimmed.split(/\s+/);
      let line = "";
      for (const word of words) {
        const candidate = line ? `${line} ${word}` : word;
        if (font.widthOfTextAtSize(candidate, size) <= maxWidth) {
          line = candidate;
        } else {
          if (line) out.push(line);
          line = word;
        }
      }
      if (line) out.push(line);
    }
    return out;
  };

  if (entries.length > 1) {
    page.drawText(safePdfText(documentTitle), {
      x: marginX,
      y: cursorY,
      size: 20,
      font: fontBold,
      color: inkColor,
    });
    cursorY -= 26;
    page.drawLine({
      start: { x: marginX, y: cursorY },
      end: { x: pageWidth - marginX, y: cursorY },
      thickness: 1,
      color: borderColor,
    });
    cursorY -= 24;
  }

  for (let idx = 0; idx < entries.length; idx++) {
    const entry = entries[idx];
    if (idx > 0) {
      ensureSpace(90);
      page.drawLine({
        start: { x: marginX, y: cursorY + 8 },
        end: { x: pageWidth - marginX, y: cursorY + 8 },
        thickness: 0.75,
        color: borderColor,
      });
      cursorY -= 16;
    }

    const title = entry.title.trim() || `${untitledLabel} (${entry.journalDate})`;
    const titleLines = wrapLines(title, fontBold, 16, contentWidth);
    for (const line of titleLines) {
      ensureSpace(22);
      page.drawText(line, {
        x: marginX,
        y: cursorY,
        size: 16,
        font: fontBold,
        color: inkColor,
      });
      cursorY -= 21;
    }

    const metaParts: string[] = [];
    if (options.includeDate) {
      metaParts.push(
        `${formatLongDate(entry.journalDate, locale)} · ${entry.journalTime}`
      );
    }
    if (options.includeMood && entry.mood) {
      metaParts.push(moodLabels[entry.mood]);
    }
    if (options.includeCollection && entry.collectionId) {
      const col = collections.find((c) => c.id === entry.collectionId);
      if (col) metaParts.push(col.name);
    }

    if (metaParts.length > 0) {
      ensureSpace(24);
      const pillText = safePdfText(metaParts.join("  |  "));
      page.drawRectangle({
        x: marginX,
        y: cursorY - 5,
        width: contentWidth,
        height: 20,
        color: subtleSurface,
      });
      let textStartX = marginX + 8;
      if (options.includeMood && entry.mood) {
        page.drawCircle({
          x: marginX + 12,
          y: cursorY + 5,
          size: 4.5,
          color: hexToRgb(
            MOOD_CANVAS_COLORS[entry.mood].fill,
            MOOD_CANVAS_COLORS[entry.mood].tintAlpha ?? 1
          ),
          borderColor: inkColor,
          borderWidth: 0.75,
        });
        textStartX = marginX + 22;
      }
      page.drawText(pillText, {
        x: textStartX,
        y: cursorY + 1,
        size: 9.5,
        font: fontRegular,
        color: mutedColor,
      });
      cursorY -= 26;
    }

    if (options.includeSecondaryEmotions && entry.secondaryEmotions.length > 0) {
      ensureSpace(16);
      const emText = entry.secondaryEmotions
        .map((em) => emotionLabels[em] ?? em)
        .join(", ");
      page.drawText(safePdfText(`Emotions: ${emText}`), {
        x: marginX,
        y: cursorY,
        size: 9.5,
        font: fontRegular,
        color: mutedColor,
      });
      cursorY -= 16;
    }

    if (options.includeTags && entry.tags.length > 0) {
      ensureSpace(16);
      page.drawText(safePdfText(entry.tags.map((t) => `#${t}`).join("  ")), {
        x: marginX,
        y: cursorY,
        size: 9.5,
        font: fontBold,
        color: orangeColor,
      });
      cursorY -= 18;
    }

    cursorY -= 4;

    const bodyLines = wrapLines(entry.plainText || " ", fontRegular, 11, contentWidth);
    for (const line of bodyLines) {
      ensureSpace(17);
      if (line === "") {
        cursorY -= 9;
        continue;
      }
      page.drawText(line, {
        x: marginX,
        y: cursorY,
        size: 11,
        font: fontRegular,
        color: inkColor,
      });
      cursorY -= 16;
    }
    cursorY -= 14;
  }

  const allPages = pdfDoc.getPages();
  allPages.forEach((p, pageIdx) => {
    const label = `${pageIdx + 1} / ${allPages.length}`;
    const labelWidth = fontRegular.widthOfTextAtSize(label, 8.5);
    p.drawText(label, {
      x: pageWidth - marginX - labelWidth,
      y: 26,
      size: 8.5,
      font: fontRegular,
      color: mutedColor,
    });
  });

  const bytes = await pdfDoc.save();
  const safeBytes = new Uint8Array(bytes.byteLength);
  safeBytes.set(bytes);
  const filename =
    entries.length === 1
      ? `${slugFilename(entries[0].title, `journal-${entries[0].journalDate}`)}.pdf`
      : `ramupod-journal-collection-${entries.length}-entries.pdf`;
  downloadBlob(new Blob([safeBytes.buffer], { type: "application/pdf" }), filename);
}

export const YEAR_PIXEL_DIMENSIONS: Record<
  YearPixelAspect,
  { width: number; height: number }
> = {
  square: { width: 1080, height: 1080 },
  portrait: { width: 1080, height: 1350 },
  story: { width: 1080, height: 1920 },
};

function getBackgroundTheme(bg: YearPixelBackground): {
  canvasBg: string;
  cardBg: string;
  text: string;
  muted: string;
  emptyCell: string;
  border: string;
} {
  switch (bg) {
    case "ink":
      return {
        canvasBg: BRAND_COLORS.ink,
        cardBg: BRAND_COLORS.gray700,
        text: BRAND_COLORS.white,
        muted: BRAND_COLORS.mutedDark,
        emptyCell: BRAND_COLORS.gray700,
        border: BRAND_COLORS.muted,
      };
    case "soft":
      return {
        canvasBg: EXPORT_COLORS.surfaceSubtle,
        cardBg: BRAND_COLORS.white,
        text: BRAND_COLORS.ink,
        muted: BRAND_COLORS.muted,
        emptyCell: EXPORT_COLORS.borderSoft,
        border: EXPORT_COLORS.borderTable,
      };
    case "limeTint":
      return {
        canvasBg: BRAND_COLORS.lime,
        cardBg: BRAND_COLORS.white,
        text: BRAND_COLORS.ink,
        muted: BRAND_COLORS.ink,
        emptyCell: EXPORT_COLORS.surfaceSubtle,
        border: BRAND_COLORS.ink,
      };
    case "surface":
    default:
      return {
        canvasBg: BRAND_COLORS.white,
        cardBg: EXPORT_COLORS.surfaceSubtle,
        text: BRAND_COLORS.ink,
        muted: BRAND_COLORS.muted,
        emptyCell: EXPORT_COLORS.surfaceCode,
        border: BRAND_COLORS.ink,
      };
  }
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function drawCanvasOtterMoodFace(
  ctx: CanvasRenderingContext2D,
  mood: MoodId,
  x: number,
  y: number,
  size: number
) {
  const scale = size / RAMU_MOOD_FRAME.size;
  ctx.save();
  ctx.translate(x - RAMU_MOOD_FRAME.x * scale, y);
  ctx.scale(scale, scale);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  for (const shape of [...RAMU_MOOD_BASE, ...RAMU_MOOD_EXPRESSIONS[mood]]) {
    const path = new Path2D(shape.d);
    if (shape.fill) {
      ctx.fillStyle = shape.fill;
      ctx.fill(path);
    }
    if (shape.stroke) {
      ctx.strokeStyle = shape.stroke;
      ctx.lineWidth = shape.strokeWidth ?? 1;
      ctx.stroke(path);
    }
  }

  ctx.restore();
}

export function renderYearInPixelsCanvas(params: {
  canvas: HTMLCanvasElement;
  data: YearPixelsData;
  config: YearPixelExportConfig;
  locale: Locale;
  moodLabels: Record<MoodId, string>;
  trackedLabel: string;
}): void {
  const { canvas, data, config, locale, moodLabels, trackedLabel } = params;
  const dims = YEAR_PIXEL_DIMENSIONS[config.aspect];
  canvas.width = dims.width;
  canvas.height = dims.height;

  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const theme = getBackgroundTheme(config.background);
  ctx.fillStyle = theme.canvasBg;
  ctx.fillRect(0, 0, dims.width, dims.height);

  // Subtle geometric corner accents (approved brand colors only)
  ctx.fillStyle = BRAND_COLORS.orange;
  ctx.beginPath();
  ctx.arc(dims.width - 76, 76, 26, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = BRAND_COLORS.green;
  drawRoundedRectPath(ctx, dims.width - 134, 58, 36, 36, 10);
  ctx.fill();

  const padX = 76;
  const headerTop = config.aspect === "story" ? 130 : 72;

  // Eyebrow pill
  ctx.fillStyle = BRAND_COLORS.ink;
  drawRoundedRectPath(ctx, padX, headerTop, 162, 34, 17);
  ctx.fill();
  ctx.fillStyle = BRAND_COLORS.lime;
  ctx.font = '700 15px "Manrope", system-ui, sans-serif';
  ctx.textBaseline = "middle";
  ctx.fillText(String(config.year), padX + 22, headerTop + 17);
  ctx.fillStyle = BRAND_COLORS.white;
  ctx.font = '600 13px "Manrope", system-ui, sans-serif';
  ctx.fillText("YEAR IN PIXELS", padX + 64, headerTop + 17);

  // Title
  ctx.fillStyle = theme.text;
  ctx.font = '800 44px "Manrope", system-ui, sans-serif';
  ctx.textBaseline = "top";
  const displayTitle = config.title.trim() || `${config.year} Year in Pixels`;
  ctx.fillText(displayTitle.slice(0, 34), padX, headerTop + 50);

  // Subtitle (tracked count only: zero private notes or identifiers)
  ctx.fillStyle = theme.muted;
  ctx.font = '600 19px "Manrope", system-ui, sans-serif';
  ctx.fillText(trackedLabel, padX, headerTop + 106);

  // Grid Card container
  const gridCardTop = headerTop + 154;
  const legendReserve = config.showLegend ? 136 : 24;
  const footerReserve = config.showBranding ? 74 : 44;
  const availableGridHeight = dims.height - gridCardTop - legendReserve - footerReserve;
  const gridCardWidth = dims.width - padX * 2;

  ctx.fillStyle = theme.cardBg;
  drawRoundedRectPath(ctx, padX, gridCardTop, gridCardWidth, availableGridHeight, 28);
  ctx.fill();
  ctx.strokeStyle = theme.border;
  ctx.lineWidth = 2;
  ctx.stroke();

  // Matrix layout: 12 month columns × 31 day rows for portrait/story, or 12 month rows × 31 day cols for square
  const isHorizontal = config.aspect === "square";
  const innerPadX = 34;
  const innerPadY = 30;

  if (isHorizontal) {
    // 12 rows (months) x 31 columns (days)
    const labelColW = 54;
    const headerRowH = 26;
    const usableW = gridCardWidth - innerPadX * 2 - labelColW;
    const usableH = availableGridHeight - innerPadY * 2 - headerRowH;
    const cellGap = 4;
    const cellW = Math.floor((usableW - cellGap * 30) / 31);
    const cellH = Math.floor((usableH - cellGap * 11) / 12);
    const cellSize = Math.max(12, Math.min(cellW, cellH));
    const totalMatrixW = cellSize * 31 + cellGap * 30;
    const totalMatrixH = cellSize * 12 + cellGap * 11;
    const startX =
      padX + innerPadX + labelColW + Math.floor((usableW - totalMatrixW) / 2);
    const startY =
      gridCardTop + innerPadY + headerRowH + Math.floor((usableH - totalMatrixH) / 2);

    // Day numbers header (1, 5, 10, 15, 20, 25, 31)
    ctx.fillStyle = theme.muted;
    ctx.font = '700 12px "Manrope", system-ui, sans-serif';
    ctx.textAlign = "center";
    ctx.textBaseline = "bottom";
    for (const dayMark of [1, 5, 10, 15, 20, 25, 31]) {
      const cx = startX + (dayMark - 1) * (cellSize + cellGap) + cellSize / 2;
      ctx.fillText(String(dayMark), cx, startY - 8);
    }

    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    for (let m = 0; m < 12; m++) {
      const y = startY + m * (cellSize + cellGap);
      ctx.fillStyle = theme.text;
      ctx.font = '700 13px "Manrope", system-ui, sans-serif';
      ctx.fillText(
        formatShortMonth(m + 1, locale).toUpperCase(),
        padX + innerPadX,
        y + cellSize / 2
      );

      for (let d = 0; d < 31; d++) {
        const cell = data.months[m][d];
        if (!cell.valid) continue;
        const x = startX + d * (cellSize + cellGap);
        drawPixelCell(
          ctx,
          cell.mood,
          cell.hasJournalWithoutMood,
          x,
          y,
          cellSize,
          config.gridStyle,
          theme.emptyCell,
          theme.border
        );
      }
    }
  } else {
    // Portrait / Story: 12 columns (months) x 31 rows (days)
    const dayColW = 36;
    const monthHeaderH = 34;
    const usableW = gridCardWidth - innerPadX * 2 - dayColW;
    const usableH = availableGridHeight - innerPadY * 2 - monthHeaderH;
    const cellGap = config.aspect === "story" ? 7 : 5;
    const cellW = Math.floor((usableW - cellGap * 11) / 12);
    const cellH = Math.floor((usableH - cellGap * 30) / 31);
    const cellSize = Math.max(14, Math.min(cellW, cellH));
    const totalMatrixW = cellSize * 12 + cellGap * 11;
    const totalMatrixH = cellSize * 31 + cellGap * 30;
    const startX = padX + innerPadX + dayColW + Math.floor((usableW - totalMatrixW) / 2);
    const startY =
      gridCardTop + innerPadY + monthHeaderH + Math.floor((usableH - totalMatrixH) / 2);

    ctx.textAlign = "center";
    ctx.textBaseline = "bottom";
    ctx.fillStyle = theme.text;
    ctx.font = '700 12px "Manrope", system-ui, sans-serif';
    for (let m = 0; m < 12; m++) {
      const cx = startX + m * (cellSize + cellGap) + cellSize / 2;
      ctx.fillText(
        formatShortMonth(m + 1, locale)
          .slice(0, 3)
          .toUpperCase(),
        cx,
        startY - 10
      );
    }

    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    for (let d = 0; d < 31; d++) {
      const y = startY + d * (cellSize + cellGap);
      if ((d + 1) % 5 === 0 || d === 0 || d === 30) {
        ctx.fillStyle = theme.muted;
        ctx.font = '700 12px "Manrope", system-ui, sans-serif';
        ctx.fillText(String(d + 1), startX - 12, y + cellSize / 2);
      }
      for (let m = 0; m < 12; m++) {
        const cell = data.months[m][d];
        if (!cell.valid) continue;
        const x = startX + m * (cellSize + cellGap);
        drawPixelCell(
          ctx,
          cell.mood,
          cell.hasJournalWithoutMood,
          x,
          y,
          cellSize,
          config.gridStyle,
          theme.emptyCell,
          theme.border
        );
      }
    }
  }

  ctx.textAlign = "left";
  ctx.textBaseline = "middle";

  // Legend
  if (config.showLegend) {
    const legendTop = gridCardTop + availableGridHeight + 24;
    const perRow = 4;
    const colWidth = gridCardWidth / perRow;
    MOOD_IDS.forEach((mood, idx) => {
      const row = Math.floor(idx / perRow);
      const col = idx % perRow;
      const lx = padX + col * colWidth;
      const ly = legendTop + row * 44;
      const tileSize = 30;
      const radius = config.gridStyle === "classic" ? 4 : 9;

      fillMoodTileBackground(ctx, mood, () =>
        drawRoundedRectPath(ctx, lx, ly, tileSize, tileSize, radius)
      );
      ctx.strokeStyle = theme.border;
      ctx.lineWidth = 1.4;
      ctx.stroke();

      if (config.gridStyle === "mosaic") {
        drawCanvasOtterMoodFace(ctx, mood, lx + 2, ly + 2, tileSize - 4);
      }

      ctx.fillStyle = theme.text;
      ctx.font = '700 16px "Manrope", system-ui, sans-serif';
      ctx.fillText(moodLabels[mood], lx + tileSize + 10, ly + tileSize / 2);
    });
  }

  // Branding footer
  if (config.showBranding) {
    const footerY = dims.height - 42;
    ctx.fillStyle = theme.muted;
    ctx.font = '700 15px "Manrope", system-ui, sans-serif';
    ctx.fillText("ramupod.com · Personal Journal Studio", padX, footerY);
  }
}

function drawPixelCell(
  ctx: CanvasRenderingContext2D,
  mood: MoodId | null,
  hasJournalWithoutMood: boolean,
  x: number,
  y: number,
  size: number,
  style: PixelGridStyle,
  emptyColor: string,
  borderColor: string
) {
  if (!mood) {
    ctx.fillStyle = emptyColor;
    const radius =
      style === "classic" ? 2 : style === "rounded" ? size * 0.28 : size * 0.26;
    drawRoundedRectPath(ctx, x, y, size, size, radius);
    ctx.fill();
    if (hasJournalWithoutMood) {
      ctx.fillStyle = borderColor;
      ctx.beginPath();
      ctx.arc(x + size / 2, y + size / 2, Math.max(2, size * 0.15), 0, Math.PI * 2);
      ctx.fill();
    }
    return;
  }

  const radius = style === "classic" ? 2 : style === "rounded" ? size * 0.3 : size * 0.28;
  fillMoodTileBackground(ctx, mood, () =>
    drawRoundedRectPath(ctx, x, y, size, size, radius)
  );
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 1;
  ctx.stroke();

  if (style === "mosaic") {
    const pad = Math.max(1, size * 0.06);
    drawCanvasOtterMoodFace(ctx, mood, x + pad, y + pad, size - pad * 2);
  }
}

export function downloadCanvasAsPng(
  canvas: HTMLCanvasElement,
  filename: string
): Promise<void> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob) {
        reject(new Error("Could not generate PNG image."));
        return;
      }
      downloadBlob(blob, filename);
      resolve();
    }, "image/png");
  });
}

export async function exportMoodCalendarPng(params: {
  year: number;
  month: number;
  weekStartsOn: 0 | 1;
  dayMap: Map<string, DaySummary>;
  locale: Locale;
  moodLabels: Record<MoodId, string>;
}): Promise<void> {
  const { year, month, weekStartsOn, dayMap, locale, moodLabels } = params;
  const canvas = document.createElement("canvas");
  canvas.width = 1200;
  canvas.height = 960;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  ctx.fillStyle = BRAND_COLORS.white;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Header
  ctx.fillStyle = BRAND_COLORS.ink;
  ctx.font = '800 38px "Manrope", system-ui, sans-serif';
  ctx.textBaseline = "top";
  ctx.fillText(formatMonthYear(year, month, locale), 60, 52);

  ctx.fillStyle = BRAND_COLORS.muted;
  ctx.font = '600 16px "Manrope", system-ui, sans-serif';
  ctx.fillText("Ramupod Personal Journal Studio · Mood Calendar", 60, 102);

  const weekdays = formatWeekdayHeaders(locale, weekStartsOn);
  const gridX = 60;
  const gridY = 160;
  const gridW = 1080;
  const colW = gridW / 7;
  const cells = buildMonthGrid(year, month, weekStartsOn);
  const rows = cells.length / 7;
  const rowH = Math.floor(620 / rows);

  ctx.font = '700 14px "Manrope", system-ui, sans-serif';
  ctx.fillStyle = BRAND_COLORS.muted;
  weekdays.forEach((day, idx) => {
    ctx.fillText(day.toUpperCase(), gridX + idx * colW + 10, gridY - 26);
  });

  cells.forEach((cell, idx) => {
    const col = idx % 7;
    const row = Math.floor(idx / 7);
    const x = gridX + col * colW + 4;
    const y = gridY + row * rowH + 4;
    const w = colW - 8;
    const h = rowH - 8;
    const summary = dayMap.get(cell.dateKey);

    if (!cell.inCurrentMonth) {
      ctx.fillStyle = EXPORT_COLORS.surfaceSubtle;
      drawRoundedRectPath(ctx, x, y, w, h, 14);
      ctx.fill();
    } else if (summary?.primaryMood) {
      fillMoodTileBackground(ctx, summary.primaryMood, () =>
        drawRoundedRectPath(ctx, x, y, w, h, 14)
      );
    } else {
      ctx.fillStyle = BRAND_COLORS.white;
      drawRoundedRectPath(ctx, x, y, w, h, 14);
      ctx.fill();
    }
    ctx.strokeStyle = cell.inCurrentMonth ? BRAND_COLORS.ink : EXPORT_COLORS.borderSoft;
    ctx.lineWidth = cell.inCurrentMonth ? 1.5 : 1;
    ctx.stroke();

    const textInk =
      cell.inCurrentMonth && summary?.primaryMood
        ? MOOD_CANVAS_COLORS[summary.primaryMood].ink
        : cell.inCurrentMonth
          ? BRAND_COLORS.ink
          : BRAND_COLORS.mutedDark;

    ctx.fillStyle = textInk;
    ctx.font = '700 16px "Manrope", system-ui, sans-serif';
    ctx.fillText(String(cell.day), x + 12, y + 10);

    if (cell.inCurrentMonth && summary?.primaryMood) {
      const faceSize = Math.min(46, Math.max(30, h - 42));
      drawCanvasOtterMoodFace(
        ctx,
        summary.primaryMood,
        x + (w - faceSize) / 2,
        y + (h - faceSize) / 2 - 2,
        faceSize
      );
      ctx.fillStyle = BRAND_COLORS.ink;
      ctx.font = '700 11.5px "Manrope", system-ui, sans-serif';
      ctx.fillText(moodLabels[summary.primaryMood], x + 12, y + h - 20);
    } else if (cell.inCurrentMonth && summary?.hasJournalWithoutMood) {
      ctx.fillStyle = BRAND_COLORS.ink;
      ctx.beginPath();
      ctx.arc(x + 18, y + h - 18, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
  });

  // Compact Legend
  const legendY = 824;
  MOOD_IDS.forEach((mood, idx) => {
    const lx = 60 + idx * 156;
    fillMoodTileBackground(ctx, mood, () =>
      drawRoundedRectPath(ctx, lx, legendY, 26, 26, 8)
    );
    ctx.strokeStyle = BRAND_COLORS.ink;
    ctx.lineWidth = 1.2;
    ctx.stroke();
    drawCanvasOtterMoodFace(ctx, mood, lx + 2, legendY + 2, 22);
    ctx.fillStyle = BRAND_COLORS.ink;
    ctx.font = '700 14px "Manrope", system-ui, sans-serif';
    ctx.fillText(moodLabels[mood], lx + 34, legendY + 6);
  });

  const stamp = `${year}-${String(month).padStart(2, "0")}`;
  await downloadCanvasAsPng(canvas, `ramupod-mood-calendar-${stamp}.png`);
}
