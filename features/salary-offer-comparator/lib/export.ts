import { BRAND_COLORS } from "../../../lib/brand-colors.ts";
import { formatCurrency, type CurrencyCode } from "../../../lib/format/currency.ts";
import type { SmartInsight } from "./insights.ts";
import type { JobOffer, OfferMetrics } from "./types.ts";

export interface ExportPrivacyOptions {
  hideSensitiveDetails: boolean;
}

const OFFER_BRAND_HEX = [
  BRAND_COLORS.orange,
  BRAND_COLORS.green,
  BRAND_COLORS.lilac,
  BRAND_COLORS.lime,
  BRAND_COLORS.ink,
] as const;

function displayOfferLabel(
  offer: JobOffer,
  index: number,
  privacy: ExportPrivacyOptions
): string {
  const letter = String.fromCharCode(65 + index);
  if (privacy.hideSensitiveDetails) {
    return `Offer ${letter}`;
  }
  return offer.companyName || `Offer ${letter}`;
}

function displayMoney(
  amount: number,
  currency: CurrencyCode,
  privacy: ExportPrivacyOptions
): string {
  if (privacy.hideSensitiveDetails) return "[Masked]";
  return formatCurrency(Math.round(amount), currency);
}

export function generateComparisonCsv(
  offers: JobOffer[],
  metrics: OfferMetrics[],
  comparisonCurrency: CurrencyCode,
  privacy: ExportPrivacyOptions
): string {
  const headers = [
    "Offer",
    "Role",
    "Arrangement",
    "Currency",
    "Annual Expected Cash",
    "Annual Deductions",
    "Estimated Monthly Take-Home",
    "Monthly Work Expenses",
    "Real Monthly Income",
    "Real Annual Income",
    "First-Year Real Income",
    "Effective Hourly Income",
    "Annual Work Hours",
    "Annual Commute Hours",
    "Weighted Score",
  ];

  const rows = offers.map((offer, i) => {
    const m = metrics[i];
    const row = [
      displayOfferLabel(offer, i, privacy),
      privacy.hideSensitiveDetails ? "[Masked]" : offer.jobTitle || "-",
      offer.workArrangement,
      comparisonCurrency,
      privacy.hideSensitiveDetails ? "MASKED" : Math.round(m.annualExpectedCash),
      privacy.hideSensitiveDetails ? "MASKED" : Math.round(m.annualTaxesAndDeductions),
      privacy.hideSensitiveDetails ? "MASKED" : Math.round(m.estimatedMonthlyTakeHome),
      privacy.hideSensitiveDetails ? "MASKED" : Math.round(m.monthlyRecurringExpenses),
      privacy.hideSensitiveDetails ? "MASKED" : Math.round(m.realMonthlyIncome),
      privacy.hideSensitiveDetails ? "MASKED" : Math.round(m.realAnnualIncome),
      privacy.hideSensitiveDetails ? "MASKED" : Math.round(m.firstYearRealIncome),
      privacy.hideSensitiveDetails
        ? "MASKED"
        : m.effectiveHourlyIncome !== null
          ? Math.round(m.effectiveHourlyIncome)
          : "",
      Math.round(m.annualWorkingHours),
      Math.round(m.annualCommutingHours),
      m.weightedScore !== null ? m.weightedScore.toFixed(1) : "",
    ];
    return row.map((cell) => `"${String(cell).replaceAll('"', '""')}"`).join(",");
  });

  return [headers.join(","), ...rows].join("\n");
}

export function generateTextSummary(
  offers: JobOffer[],
  metrics: OfferMetrics[],
  insights: SmartInsight[],
  comparisonCurrency: CurrencyCode,
  privacy: ExportPrivacyOptions
): string {
  const lines: string[] = [
    `Salary & Job Offer Comparison (${comparisonCurrency})`,
    `Date: ${new Date().toISOString().slice(0, 10)}`,
    "",
  ];

  offers.forEach((offer, i) => {
    const m = metrics[i];
    lines.push(
      `${displayOfferLabel(offer, i, privacy)} (${offer.workArrangement})`,
      `  Real Monthly Income: ${displayMoney(m.realMonthlyIncome, comparisonCurrency, privacy)}`,
      `  Take-Home Monthly:   ${displayMoney(m.estimatedMonthlyTakeHome, comparisonCurrency, privacy)}`,
      `  Work Expenses / Mo:  ${displayMoney(m.monthlyRecurringExpenses, comparisonCurrency, privacy)}`,
      `  Effective Hourly:    ${m.effectiveHourlyIncome !== null ? displayMoney(m.effectiveHourlyIncome, comparisonCurrency, privacy) : "-"}/hr`,
      `  Commute / Year:      ${Math.round(m.annualCommutingHours)} hrs`,
      `  Priority Score:      ${m.weightedScore !== null ? `${m.weightedScore.toFixed(1)}/100` : "Incomplete"}`,
      ""
    );
  });

  if (insights.length > 0 && !privacy.hideSensitiveDetails) {
    lines.push("Key Insights:");
    insights.forEach((ins) => lines.push(`- ${ins.text}`));
  }

  return lines.join("\n");
}

export function validateImportedSessionJson(raw: string): {
  offers: JobOffer[];
  comparisonCurrency?: CurrencyCode;
} {
  const parsed = JSON.parse(raw);
  const offers = Array.isArray(parsed) ? parsed : parsed?.offers;
  if (!Array.isArray(offers) || offers.length < 1 || offers.length > 5) {
    throw new Error("Invalid JSON: expected 1 to 5 job offers.");
  }
  for (const item of offers) {
    if (!item || typeof item.id !== "string" || typeof item.baseSalary !== "number") {
      throw new Error("Invalid offer structure in JSON.");
    }
  }
  return {
    offers,
    comparisonCurrency: parsed?.comparisonCurrency,
  };
}

/**
 * Render a clean, shareable PNG summary card using strictly BRAND_COLORS.
 */
export async function renderSummaryPngBlob(
  offers: JobOffer[],
  metrics: OfferMetrics[],
  comparisonCurrency: CurrencyCode,
  privacy: ExportPrivacyOptions
): Promise<Blob> {
  const scale = 2;
  const pad = 32;
  const colWidth = 220;
  const gap = 14;
  const width = Math.max(
    580,
    pad * 2 + offers.length * colWidth + (offers.length - 1) * gap
  );
  const height = 390;

  const canvas = document.createElement("canvas");
  canvas.width = width * scale;
  canvas.height = height * scale;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas unavailable");
  ctx.scale(scale, scale);

  ctx.fillStyle = BRAND_COLORS.surface;
  ctx.beginPath();
  ctx.roundRect(0, 0, width, height, 24);
  ctx.fill();
  ctx.strokeStyle = BRAND_COLORS.ink;
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = BRAND_COLORS.ink;
  ctx.font = "800 18px Manrope, system-ui, sans-serif";
  ctx.fillText("Salary & Job Offer Comparison", pad, pad + 18);

  ctx.fillStyle = BRAND_COLORS.muted;
  ctx.font = "600 12px Manrope, system-ui, sans-serif";
  ctx.fillText(
    `Currency: ${comparisonCurrency} • ${new Date().toISOString().slice(0, 10)}`,
    pad,
    pad + 38
  );

  const cardY = pad + 58;
  const cardH = height - cardY - pad;

  offers.forEach((offer, i) => {
    const m = metrics[i];
    const x = pad + i * (colWidth + gap);
    const accent = OFFER_BRAND_HEX[i % OFFER_BRAND_HEX.length];

    ctx.fillStyle = BRAND_COLORS.surface;
    ctx.beginPath();
    ctx.roundRect(x, cardY, colWidth, cardH, 16);
    ctx.fill();
    ctx.strokeStyle = BRAND_COLORS.ink;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Top color bar
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.roundRect(x + 12, cardY + 12, colWidth - 24, 8, 4);
    ctx.fill();

    ctx.fillStyle = BRAND_COLORS.ink;
    ctx.font = "800 14px Manrope, system-ui, sans-serif";
    ctx.fillText(displayOfferLabel(offer, i, privacy).slice(0, 22), x + 14, cardY + 42);

    ctx.fillStyle = BRAND_COLORS.muted;
    ctx.font = "600 11px Manrope, system-ui, sans-serif";
    ctx.fillText(offer.workArrangement.toUpperCase(), x + 14, cardY + 58);

    const rows = [
      ["Real / Month", displayMoney(m.realMonthlyIncome, comparisonCurrency, privacy)],
      [
        "Take-Home / Mo",
        displayMoney(m.estimatedMonthlyTakeHome, comparisonCurrency, privacy),
      ],
      [
        "Expenses / Mo",
        displayMoney(m.monthlyRecurringExpenses, comparisonCurrency, privacy),
      ],
      [
        "Hourly (Eff.)",
        m.effectiveHourlyIncome !== null
          ? displayMoney(m.effectiveHourlyIncome, comparisonCurrency, privacy)
          : "-",
      ],
      ["Commute / Yr", `${Math.round(m.annualCommutingHours)} hrs`],
      [
        "Priority Score",
        m.weightedScore !== null ? `${m.weightedScore.toFixed(1)} / 100` : "Incomplete",
      ],
    ];

    rows.forEach(([label, val], rIdx) => {
      const ry = cardY + 92 + rIdx * 34;
      ctx.fillStyle = BRAND_COLORS.muted;
      ctx.font = "600 11px Manrope, system-ui, sans-serif";
      ctx.fillText(label, x + 14, ry);

      ctx.fillStyle = BRAND_COLORS.ink;
      ctx.font = '700 12px "JetBrains Mono", ui-monospace, monospace';
      ctx.fillText(val, x + 14, ry + 14);
    });
  });

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("PNG export failed"))),
      "image/png"
    );
  });
}

/**
 * Lazy-loaded PDF comparison report using pdf-lib and strictly BRAND_COLORS.
 */
export async function renderComparisonPdfBytes(
  offers: JobOffer[],
  metrics: OfferMetrics[],
  insights: SmartInsight[],
  comparisonCurrency: CurrencyCode,
  privacy: ExportPrivacyOptions
): Promise<Uint8Array> {
  const { PDFDocument, StandardFonts, rgb } = await import("pdf-lib");
  const hexToRgb = (hex: string) => {
    const clean = hex.replace("#", "");
    const r = parseInt(clean.slice(0, 2), 16) / 255;
    const g = parseInt(clean.slice(2, 4), 16) / 255;
    const b = parseInt(clean.slice(4, 6), 16) / 255;
    return rgb(r, g, b);
  };

  const ink = hexToRgb(BRAND_COLORS.ink);
  const muted = hexToRgb(BRAND_COLORS.muted);
  const orange = hexToRgb(BRAND_COLORS.orange);

  const doc = await PDFDocument.create();
  const page = doc.addPage([595, 842]);
  const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);
  const fontReg = await doc.embedFont(StandardFonts.Helvetica);

  let y = 795;
  page.drawText("Salary & Job Offer Comparison Report", {
    x: 44,
    y,
    size: 18,
    font: fontBold,
    color: ink,
  });
  y -= 20;
  page.drawText(
    `Generated: ${new Date().toISOString().slice(0, 10)} | Comparison Currency: ${comparisonCurrency}`,
    { x: 44, y, size: 10, font: fontReg, color: muted }
  );
  y -= 14;
  page.drawRectangle({ x: 44, y, width: 507, height: 2, color: orange });
  y -= 26;

  offers.forEach((offer, i) => {
    const m = metrics[i];
    if (y < 140) return;
    page.drawText(
      `${displayOfferLabel(offer, i, privacy)} - ${offer.workArrangement.toUpperCase()}`,
      { x: 44, y, size: 13, font: fontBold, color: ink }
    );
    y -= 18;
    const lines = [
      `Real Monthly Income: ${displayMoney(m.realMonthlyIncome, comparisonCurrency, privacy)}   |   Take-Home / Mo: ${displayMoney(m.estimatedMonthlyTakeHome, comparisonCurrency, privacy)}`,
      `Work Expenses / Mo: ${displayMoney(m.monthlyRecurringExpenses, comparisonCurrency, privacy)}   |   Effective Hourly: ${m.effectiveHourlyIncome !== null ? displayMoney(m.effectiveHourlyIncome, comparisonCurrency, privacy) : "-"}/hr`,
      `Annual Hours: ${Math.round(m.annualWorkingHours)} hrs   |   Commute: ${Math.round(m.annualCommutingHours)} hrs   |   Priority Score: ${m.weightedScore !== null ? `${m.weightedScore.toFixed(1)}/100` : "Incomplete"}`,
    ];
    for (const line of lines) {
      page.drawText(line, { x: 52, y, size: 10, font: fontReg, color: ink });
      y -= 15;
    }
    y -= 12;
  });

  if (insights.length > 0 && !privacy.hideSensitiveDetails && y > 100) {
    page.drawText("Key Insights", { x: 44, y, size: 13, font: fontBold, color: ink });
    y -= 18;
    for (const ins of insights.slice(0, 6)) {
      if (y < 60) break;
      page.drawText(`• ${ins.text.slice(0, 92)}`, {
        x: 52,
        y,
        size: 9.5,
        font: fontReg,
        color: muted,
      });
      y -= 15;
    }
  }

  return doc.save();
}
