import { BRAND_COLORS } from "../../../lib/brand-colors.ts";
import { formatCurrency } from "./currency.ts";
import type { CalculationResult, CostScenario } from "./types.ts";

export type ShareCardPreset = "1:1" | "4:5" | "9:16" | "16:9";

export const SHARE_CARD_DIMENSIONS: Record<
  ShareCardPreset,
  { w: number; h: number; label: string }
> = {
  "1:1": { w: 1080, h: 1080, label: "Square (1080 × 1080)" },
  "4:5": { w: 1080, h: 1350, label: "Portrait (1080 × 1350)" },
  "9:16": { w: 1080, h: 1920, label: "Story (1080 × 1920)" },
  "16:9": { w: 1920, h: 1080, label: "Landscape (1920 × 1080)" },
};

export interface ShareCardOptions {
  preset: ShareCardPreset;
  theme: "light" | "dark";
  cardTitle: string;
  includeWorkHours: boolean; // Off by default for privacy
  includeAttribution: boolean;
}

export function renderShareCardToCanvas(
  scenario: CostScenario,
  result: CalculationResult,
  options: ShareCardOptions
): HTMLCanvasElement {
  const { w, h } = SHARE_CARD_DIMENSIONS[options.preset];
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D unavailable.");

  const isDark = options.theme === "dark";
  const bg = isDark ? BRAND_COLORS.ink : BRAND_COLORS.surface;
  const surface = isDark ? BRAND_COLORS.ink : BRAND_COLORS.mutedDark;
  const ink = isDark ? BRAND_COLORS.surface : BRAND_COLORS.ink;
  const muted = isDark ? BRAND_COLORS.mutedDark : BRAND_COLORS.muted;

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Geometric Playful Accents
  ctx.save();
  ctx.fillStyle = BRAND_COLORS.lime;
  ctx.beginPath();
  ctx.arc(w * 0.88, h * 0.12, Math.min(w, h) * 0.12, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = BRAND_COLORS.orange;
  ctx.globalAlpha = 0.85;
  ctx.beginPath();
  ctx.arc(w * 0.1, h * 0.88, Math.min(w, h) * 0.08, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  const pad = Math.round(w * 0.08);
  const font = '"Manrope", system-ui, sans-serif';
  let y = Math.round(h * 0.1);

  ctx.fillStyle = muted;
  ctx.font = `700 ${Math.round(w * 0.028)}px ${font}`;
  ctx.textBaseline = "top";
  ctx.fillText(options.cardTitle.toUpperCase(), pad, y);
  y += Math.round(w * 0.045);

  ctx.fillStyle = ink;
  ctx.font = `800 ${Math.round(w * 0.052)}px ${font}`;
  ctx.fillText(scenario.name || "Purchase Analysis", pad, y, w - pad * 2);
  y += Math.round(w * 0.085);

  // Big Price Tag Card
  const boxH = Math.round(h * 0.28);
  ctx.fillStyle = surface;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(pad, y, w - pad * 2, boxH, 24);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = muted;
  ctx.font = `700 ${Math.round(w * 0.025)}px ${font}`;
  ctx.fillText("ESTIMATED REAL OWNERSHIP COST", pad + 32, y + 28);

  ctx.fillStyle = isDark ? BRAND_COLORS.lime : BRAND_COLORS.ink;
  ctx.font = `800 ${Math.round(w * 0.072)}px ${font}`;
  ctx.fillText(
    formatCurrency(result.netOwnershipCost, scenario.currency),
    pad + 32,
    y + 72,
    w - pad * 2 - 64
  );

  ctx.fillStyle = muted;
  ctx.font = `600 ${Math.round(w * 0.028)}px ${font}`;
  ctx.fillText(
    `Sticker Price: ${formatCurrency(result.purchasePrice, scenario.currency)}  •  Duration: ${scenario.durationMonths} mo`,
    pad + 32,
    y + boxH - 54,
    w - pad * 2 - 64
  );

  y += boxH + 36;

  // Supporting rows
  const rows: Array<[string, string]> = [
    ["Monthly Equivalent", formatCurrency(result.monthlyEquivalent, scenario.currency)],
    [
      "Additional Expenses",
      formatCurrency(result.totalAdditionalExpenses, scenario.currency),
    ],
    ["Resale Recovery", `-${formatCurrency(result.resaleRecovery, scenario.currency)}`],
  ];
  if (result.costPerUse !== null) {
    rows.push(["Cost Per Use", formatCurrency(result.costPerUse, scenario.currency)]);
  }
  if (options.includeWorkHours && result.workHoursRequired !== null) {
    rows.push(["Work Time Equivalent", `${result.workHoursRequired.toFixed(1)} hours`]);
  }

  for (const [label, val] of rows) {
    ctx.fillStyle = muted;
    ctx.font = `600 ${Math.round(w * 0.028)}px ${font}`;
    ctx.textAlign = "left";
    ctx.fillText(label, pad, y);

    ctx.fillStyle = ink;
    ctx.font = `800 ${Math.round(w * 0.03)}px ${font}`;
    ctx.textAlign = "right";
    ctx.fillText(val, w - pad, y);
    ctx.textAlign = "left";
    y += Math.round(w * 0.058);
  }

  if (options.includeAttribution) {
    ctx.fillStyle = muted;
    ctx.font = `600 ${Math.round(w * 0.022)}px ${font}`;
    ctx.fillText("ramupod.com/tools/real-cost-calculator", pad, h - pad);
  }

  return canvas;
}

export async function exportShareCardPngBlob(
  scenario: CostScenario,
  result: CalculationResult,
  options: ShareCardOptions
): Promise<Blob> {
  const canvas = renderShareCardToCanvas(scenario, result, options);
  return await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error("PNG export failed."))),
      "image/png"
    );
  });
}

export function exportRealCostCsv(
  scenario: CostScenario,
  result: CalculationResult,
  includeIncome = false
): string {
  const esc = (v: string | number) => {
    const s = String(v);
    return /[",\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
  };
  const lines = [
    "Section,Label,Amount,Currency",
    `Summary,Purchase Price,${result.purchasePrice},${scenario.currency}`,
    `Summary,Total Additional Expenses,${result.totalAdditionalExpenses.toFixed(2)},${scenario.currency}`,
    `Summary,Resale Recovery,-${result.resaleRecovery.toFixed(2)},${scenario.currency}`,
    `Summary,Net Ownership Cost,${result.netOwnershipCost.toFixed(2)},${scenario.currency}`,
    `Summary,Monthly Equivalent,${result.monthlyEquivalent.toFixed(2)},${scenario.currency}`,
    ...(includeIncome && result.workHoursRequired !== null
      ? [`Summary,Work Hours Required,${result.workHoursRequired.toFixed(2)},hours`]
      : []),
    "",
    "Month,Cumulative Gross,Cumulative Net",
    ...result.cumulativeTimeline.map(
      (pt) =>
        `${pt.month},${pt.cumulativeGross.toFixed(2)},${pt.cumulativeNet.toFixed(2)}`
    ),
  ];
  return lines.map((l) => (l.includes(",") ? l : esc(l))).join("\n");
}

export async function exportRealCostPdfBlob(
  scenario: CostScenario,
  result: CalculationResult,
  insights: string[],
  includeIncome = false
): Promise<Blob> {
  const [{ PDFDocument, StandardFonts, rgb }] = await Promise.all([import("pdf-lib")]);
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);

  const page = doc.addPage([595.28, 841.89]);
  let y = 785;
  const draw = (text: string, size = 11, isBold = false) => {
    page.drawText(text, {
      x: 52,
      y,
      size,
      font: isBold ? bold : font,
      color: rgb(0.1, 0.1, 0.08),
    });
    y -= size + 8;
  };

  draw(`Real Cost Report: ${scenario.name}`, 18, true);
  draw(
    `Category: ${scenario.category}   |   Duration: ${scenario.durationMonths} months   |   Currency: ${scenario.currency}`,
    10
  );
  y -= 8;

  draw(`Purchase Price: ${formatCurrency(result.purchasePrice, scenario.currency)}`, 12);
  draw(
    `Additional Expenses: ${formatCurrency(result.totalAdditionalExpenses, scenario.currency)}`,
    12
  );
  draw(
    `Resale Recovery: -${formatCurrency(result.resaleRecovery, scenario.currency)}`,
    12
  );
  draw(
    `Net Ownership Cost: ${formatCurrency(result.netOwnershipCost, scenario.currency)}`,
    14,
    true
  );
  draw(
    `Monthly Equivalent: ${formatCurrency(result.monthlyEquivalent, scenario.currency)}`,
    12
  );
  if (result.costPerUse !== null) {
    draw(
      `Cost Per Use: ${formatCurrency(result.costPerUse, scenario.currency)} (${Math.round(result.totalExpectedUses)} uses)`,
      12
    );
  }
  if (includeIncome && result.workHoursRequired !== null) {
    draw(
      `Work Time Equivalent: ${result.workHoursRequired.toFixed(1)} hours (${result.workDaysRequired?.toFixed(1)} days)`,
      12
    );
  }

  y -= 10;
  draw("Insights & Formula", 13, true);
  draw(
    "Net Ownership Cost = Purchase Price + One-Time + Recurring + Maintenance + Financing - Resale Value",
    9.5
  );
  for (const ins of insights) {
    draw(`- ${ins.slice(0, 95)}`, 10);
  }

  const bytes = await doc.save();
  return new Blob([bytes.buffer as ArrayBuffer], { type: "application/pdf" });
}
