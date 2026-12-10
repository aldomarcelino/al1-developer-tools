import { renderClozeAnswer, renderClozePrompt } from "./formatting.ts";
import type { Deck, Flashcard } from "./types.ts";

export type PrintPaperPresetId = "a4" | "a5" | "letter" | "custom";
export type PrintCardSizeId = "3x5in" | "4x6in" | "5x7cm" | "7x10cm" | "custom";
export type PrintLayoutMode = "same-page" | "duplex-long-edge" | "duplex-short-edge";

export interface PrintFlashcardConfig {
  paperPreset: PrintPaperPresetId;
  paperWidthMm: number;
  paperHeightMm: number;
  orientation: "portrait" | "landscape";
  cardSizePreset: PrintCardSizeId;
  cardWidthMm: number;
  cardHeightMm: number;
  layoutMode: PrintLayoutMode;
  marginMm: number;
  gapMm: number;
  showCutLines: boolean;
  showDeckTitle: boolean;
  showCardNumbers: boolean;
  fontSizePt: number;
}

export const PAPER_DIMENSIONS_MM: Record<Exclude<PrintPaperPresetId, "custom">, { w: number; h: number; label: string }> = {
  a4: { w: 210, h: 297, label: "A4 (210 × 297 mm)" },
  a5: { w: 148, h: 210, label: "A5 (148 × 210 mm)" },
  letter: { w: 215.9, h: 279.4, label: "US Letter (215.9 × 279.4 mm)" },
};

export const CARD_DIMENSIONS_MM: Record<Exclude<PrintCardSizeId, "custom">, { w: number; h: number; label: string }> = {
  "3x5in": { w: 127, h: 76.2, label: "3 × 5 in (Index Card)" },
  "4x6in": { w: 152.4, h: 101.6, label: "4 × 6 in (Large Index)" },
  "5x7cm": { w: 70, h: 50, label: "7 × 5 cm (Compact)" },
  "7x10cm": { w: 100, h: 70, label: "10 × 7 cm (Medium)" },
};

export const DEFAULT_PRINT_CONFIG: PrintFlashcardConfig = {
  paperPreset: "a4",
  paperWidthMm: 210,
  paperHeightMm: 297,
  orientation: "portrait",
  cardSizePreset: "7x10cm",
  cardWidthMm: 85,
  cardHeightMm: 55,
  layoutMode: "duplex-long-edge",
  marginMm: 12,
  gapMm: 6,
  showCutLines: true,
  showDeckTitle: true,
  showCardNumbers: true,
  fontSizePt: 11,
};

export interface PrintLayoutMetrics {
  effectivePaperW: number;
  effectivePaperH: number;
  columns: number;
  rows: number;
  cardsPerPage: number;
  totalPages: number;
  overflowWarning?: string;
}

export function computeFlashcardPrintLayout(
  config: PrintFlashcardConfig,
  cardCount: number
): PrintLayoutMetrics {
  const effectivePaperW =
    config.orientation === "landscape" ? config.paperHeightMm : config.paperWidthMm;
  const effectivePaperH =
    config.orientation === "landscape" ? config.paperWidthMm : config.paperHeightMm;

  const availW = Math.max(10, effectivePaperW - config.marginMm * 2);
  const availH = Math.max(10, effectivePaperH - config.marginMm * 2);

  // In same-page mode, each flashcard takes 2x width (front + back side-by-side)
  const slotW = config.layoutMode === "same-page" ? config.cardWidthMm * 2 : config.cardWidthMm;
  const slotH = config.cardHeightMm;

  const columns = Math.max(1, Math.floor((availW + config.gapMm) / (slotW + config.gapMm)));
  const rows = Math.max(1, Math.floor((availH + config.gapMm) / (slotH + config.gapMm)));
  const cardsPerPage = columns * rows;

  let overflowWarning: string | undefined;
  if (slotW > availW || slotH > availH) {
    overflowWarning = `Card slot (${slotW.toFixed(1)} × ${slotH.toFixed(1)} mm) exceeds printable paper area (${availW.toFixed(1)} × ${availH.toFixed(1)} mm).`;
  }

  const sheetCount = Math.max(1, Math.ceil(Math.max(1, cardCount) / cardsPerPage));
  const totalPages = config.layoutMode === "same-page" ? sheetCount : sheetCount * 2;

  return {
    effectivePaperW,
    effectivePaperH,
    columns,
    rows,
    cardsPerPage,
    totalPages,
    overflowWarning,
  };
}

const MM_TO_PT = 72 / 25.4;

/**
 * Generates an accurate physical-dimension PDF for single-sided foldable or
 * duplex double-sided flashcards using lazy-loaded `pdf-lib`.
 */
export async function exportPrintableFlashcardsPdf(
  deck: Deck,
  cards: Flashcard[],
  config: PrintFlashcardConfig
): Promise<Blob> {
  const [{ PDFDocument, StandardFonts, rgb }] = await Promise.all([import("pdf-lib")]);
  const metrics = computeFlashcardPrintLayout(config, cards.length);
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);

  const pageWPt = metrics.effectivePaperW * MM_TO_PT;
  const pageHPt = metrics.effectivePaperH * MM_TO_PT;
  const cardWPt = config.cardWidthMm * MM_TO_PT;
  const cardHPt = config.cardHeightMm * MM_TO_PT;
  const gapPt = config.gapMm * MM_TO_PT;

  const wrapText = (text: string, maxW: number, size: number) => {
    const words = text.replace(/\s+/g, " ").trim().split(" ");
    const lines: string[] = [];
    let cur = "";
    for (const w of words) {
      const cand = cur ? `${cur} ${w}` : w;
      if (font.widthOfTextAtSize(cand, size) > maxW && cur) {
        lines.push(cur);
        cur = w;
      } else {
        cur = cand;
      }
    }
    if (cur) lines.push(cur);
    return lines.slice(0, 6);
  };

  const drawCardBox = (
    page: ReturnType<typeof doc.addPage>,
    xPt: number,
    yBottomPt: number,
    text: string,
    sideLabel: string,
    cardNumber: number
  ) => {
    if (config.showCutLines) {
      page.drawRectangle({
        x: xPt,
        y: yBottomPt,
        width: cardWPt,
        height: cardHPt,
        borderColor: rgb(0.75, 0.75, 0.75),
        borderWidth: 0.75,
      });
    }

    const headerText = [
      config.showDeckTitle ? deck.title : "",
      config.showCardNumbers ? `#${cardNumber}` : "",
      sideLabel,
    ]
      .filter(Boolean)
      .join(" · ");

    if (headerText) {
      page.drawText(headerText.slice(0, 40), {
        x: xPt + 10,
        y: yBottomPt + cardHPt - 16,
        size: 7.5,
        font,
        color: rgb(0.45, 0.45, 0.45),
      });
    }

    const lines = wrapText(text, Math.max(20, cardWPt - 24), config.fontSizePt);
    const totalTextH = lines.length * (config.fontSizePt + 3);
    let ty = yBottomPt + cardHPt / 2 + totalTextH / 2 - config.fontSizePt;
    for (const line of lines) {
      const lw = bold.widthOfTextAtSize(line, config.fontSizePt);
      page.drawText(line, {
        x: xPt + Math.max(10, (cardWPt - lw) / 2),
        y: ty,
        size: config.fontSizePt,
        font: sideLabel === "FRONT" ? bold : font,
        color: rgb(0.1, 0.1, 0.08),
      });
      ty -= config.fontSizePt + 3;
    }
  };

  const totalGridW =
    metrics.columns *
      (config.layoutMode === "same-page" ? cardWPt * 2 : cardWPt) +
    Math.max(0, metrics.columns - 1) * gapPt;
  const totalGridH =
    metrics.rows * cardHPt + Math.max(0, metrics.rows - 1) * gapPt;
  const startX = (pageWPt - totalGridW) / 2;
  const startTopY = pageHPt - (pageHPt - totalGridH) / 2;

  for (let offset = 0; offset < cards.length; offset += metrics.cardsPerPage) {
    const chunk = cards.slice(offset, offset + metrics.cardsPerPage);

    if (config.layoutMode === "same-page") {
      const page = doc.addPage([pageWPt, pageHPt]);
      chunk.forEach((card, idx) => {
        const col = idx % metrics.columns;
        const row = Math.floor(idx / metrics.columns);
        const x = startX + col * (cardWPt * 2 + gapPt);
        const yBottom = startTopY - (row + 1) * cardHPt - row * gapPt;
        const frontText = card.type === "cloze" ? renderClozePrompt(card.front) : card.front;
        const backText = card.type === "cloze" ? renderClozeAnswer(card.back || card.front) : card.back;
        drawCardBox(page, x, yBottom, frontText, "FRONT", offset + idx + 1);
        drawCardBox(page, x + cardWPt, yBottom, backText, "BACK", offset + idx + 1);
      });
    } else {
      const frontPage = doc.addPage([pageWPt, pageHPt]);
      const backPage = doc.addPage([pageWPt, pageHPt]);

      chunk.forEach((card, idx) => {
        const col = idx % metrics.columns;
        const row = Math.floor(idx / metrics.columns);
        const fx = startX + col * (cardWPt + gapPt);
        const fyBottom = startTopY - (row + 1) * cardHPt - row * gapPt;
        const frontText = card.type === "cloze" ? renderClozePrompt(card.front) : card.front;
        drawCardBox(frontPage, fx, fyBottom, frontText, "FRONT", offset + idx + 1);

        // Duplex alignment: long-edge mirrors columns; short-edge mirrors rows
        const backCol =
          config.layoutMode === "duplex-long-edge" ? metrics.columns - 1 - col : col;
        const backRow =
          config.layoutMode === "duplex-short-edge" ? metrics.rows - 1 - row : row;
        const bx = startX + backCol * (cardWPt + gapPt);
        const byBottom = startTopY - (backRow + 1) * cardHPt - backRow * gapPt;
        const backText = card.type === "cloze" ? renderClozeAnswer(card.back || card.front) : card.back;
        drawCardBox(backPage, bx, byBottom, backText, "BACK", offset + idx + 1);
      });
    }
  }

  const bytes = await doc.save();
  return new Blob([bytes.buffer as ArrayBuffer], { type: "application/pdf" });
}
