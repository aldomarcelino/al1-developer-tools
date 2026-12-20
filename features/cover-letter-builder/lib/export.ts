import { BRAND_COLORS } from "../../../lib/brand-colors.ts";
import type { CoverLetterDocument } from "./types.ts";
import { formatDocumentDate } from "./writing-engine.ts";

function sanitizeFilenameSegment(value: string): string {
  return value
    .trim()
    .replace(/[^a-zA-Z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .slice(0, 36);
}

export function buildExportFilename(
  doc: CoverLetterDocument,
  ext: "pdf" | "docx" | "txt" | "json"
): string {
  const parts = [
    "Cover-Letter",
    sanitizeFilenameSegment(doc.applicant.fullName),
    sanitizeFilenameSegment(doc.job.targetJobTitle),
    sanitizeFilenameSegment(doc.job.companyName),
  ].filter(Boolean);
  return `${parts.join("-")}.${ext}`;
}

export function getContactLineItems(doc: CoverLetterDocument): string[] {
  const a = doc.applicant;
  const items: string[] = [];
  if (a.email.trim()) items.push(a.email.trim());
  if (a.showPhone && a.phone.trim()) items.push(a.phone.trim());
  if (a.location.trim()) items.push(a.location.trim());
  if (a.showLinkedin && a.linkedin.trim()) items.push(a.linkedin.trim());
  if (a.showPortfolio && a.portfolio.trim()) items.push(a.portfolio.trim());
  if (a.showAddress && a.address.trim()) items.push(a.address.trim());
  return items;
}

export function exportToPlainText(doc: CoverLetterDocument): string {
  const lines: string[] = [];
  if (doc.applicant.fullName.trim()) lines.push(doc.applicant.fullName.trim());
  if (doc.applicant.professionalTitle.trim()) {
    lines.push(doc.applicant.professionalTitle.trim());
  }
  const contacts = getContactLineItems(doc);
  if (contacts.length > 0) lines.push(contacts.join(" | "));
  lines.push("");
  lines.push(formatDocumentDate(doc.language, doc.styling.dateFormat));
  lines.push("");

  if (doc.job.hiringManagerName.trim()) lines.push(doc.job.hiringManagerName.trim());
  if (doc.job.companyName.trim()) lines.push(doc.job.companyName.trim());
  if (doc.job.companyLocation.trim()) lines.push(doc.job.companyLocation.trim());
  if (doc.job.hiringManagerName.trim() || doc.job.companyName.trim()) lines.push("");

  lines.push(doc.greeting.trim());
  lines.push("");
  for (const sec of doc.sections) {
    if (sec.enabled && sec.body.trim()) {
      lines.push(sec.body.trim());
      lines.push("");
    }
  }
  lines.push(doc.signOff.trim());
  if (doc.styling.showSignature && doc.applicant.fullName.trim()) {
    lines.push(doc.applicant.fullName.trim());
  }
  return lines.join("\n");
}

function sanitizePdfText(text: string): string {
  return text
    .replaceAll("\u2014", "-")
    .replaceAll("\u2013", "-")
    .replaceAll("\u2018", "'")
    .replaceAll("\u2019", "'")
    .replaceAll("\u201C", '"')
    .replaceAll("\u201D", '"')
    .replaceAll("\u2022", "*");
}

function resolveAccentHex(token: CoverLetterDocument["styling"]["accentToken"]): string {
  switch (token) {
    case "orange":
      return BRAND_COLORS.orange;
    case "green":
      return BRAND_COLORS.green;
    case "lilac":
      return BRAND_COLORS.lilac;
    default:
      return BRAND_COLORS.ink;
  }
}

/**
 * Lazy-loaded selectable & searchable PDF export using pdf-lib.
 */
export async function exportToPdfBytes(doc: CoverLetterDocument): Promise<Uint8Array> {
  const { PDFDocument, StandardFonts, rgb } = await import("pdf-lib");
  const hexToRgb = (hex: string) => {
    const clean = hex.replace("#", "");
    return rgb(
      parseInt(clean.slice(0, 2), 16) / 255,
      parseInt(clean.slice(2, 4), 16) / 255,
      parseInt(clean.slice(4, 6), 16) / 255
    );
  };

  const pageDims: [number, number] =
    doc.styling.paperSize === "letter" ? [612, 792] : [595.28, 841.89];
  const marginPt = Math.max(36, Math.min(85, doc.styling.marginMm * 2.83465));
  const contentWidth = pageDims[0] - marginPt * 2;

  const pdf = await PDFDocument.create();
  const fontRegular = await pdf.embedFont(
    doc.styling.fontFamily === "serif"
      ? StandardFonts.TimesRoman
      : doc.styling.fontFamily === "mono"
        ? StandardFonts.Courier
        : StandardFonts.Helvetica
  );
  const fontBold = await pdf.embedFont(
    doc.styling.fontFamily === "serif"
      ? StandardFonts.TimesRomanBold
      : doc.styling.fontFamily === "mono"
        ? StandardFonts.CourierBold
        : StandardFonts.HelveticaBold
  );

  const ink = hexToRgb(BRAND_COLORS.ink);
  const muted = hexToRgb(BRAND_COLORS.muted);
  const accent = hexToRgb(resolveAccentHex(doc.styling.accentToken));
  const surface = hexToRgb(BRAND_COLORS.surface);

  let page = pdf.addPage(pageDims);
  page.drawRectangle({
    x: 0,
    y: 0,
    width: pageDims[0],
    height: pageDims[1],
    color: surface,
  });
  let y = pageDims[1] - marginPt;

  const fontSize = doc.styling.fontSizePt;
  const lineHeightPt = fontSize * doc.styling.lineHeight;

  const ensureSpace = (needed: number) => {
    if (y - needed < marginPt) {
      page = pdf.addPage(pageDims);
      page.drawRectangle({
        x: 0,
        y: 0,
        width: pageDims[0],
        height: pageDims[1],
        color: surface,
      });
      y = pageDims[1] - marginPt;
    }
  };

  const drawWrapped = (
    text: string,
    font: typeof fontRegular,
    size: number,
    color: ReturnType<typeof rgb>,
    align: "left" | "center" = "left"
  ) => {
    const clean = sanitizePdfText(text);
    const words = clean.split(/\s+/).filter(Boolean);
    const lines: string[] = [];
    let current = "";
    for (const w of words) {
      const probe = current ? `${current} ${w}` : w;
      if (font.widthOfTextAtSize(probe, size) <= contentWidth) {
        current = probe;
      } else {
        if (current) lines.push(current);
        current = w;
      }
    }
    if (current) lines.push(current);

    for (const line of lines) {
      ensureSpace(lineHeightPt);
      const textWidth = font.widthOfTextAtSize(line, size);
      const x = align === "center" ? marginPt + (contentWidth - textWidth) / 2 : marginPt;
      page.drawText(line, { x, y, size, font, color });
      y -= size * doc.styling.lineHeight;
    }
  };

  // Header
  if (doc.applicant.fullName.trim()) {
    drawWrapped(
      doc.applicant.fullName.trim(),
      fontBold,
      fontSize + 6,
      ink,
      doc.styling.headerAlign
    );
  }
  if (doc.applicant.professionalTitle.trim()) {
    drawWrapped(
      doc.applicant.professionalTitle.trim(),
      fontRegular,
      fontSize + 1,
      muted,
      doc.styling.headerAlign
    );
  }
  const contacts = getContactLineItems(doc);
  if (contacts.length > 0) {
    if (doc.styling.contactLayout === "stacked") {
      for (const c of contacts) {
        drawWrapped(c, fontRegular, fontSize - 1.5, muted, doc.styling.headerAlign);
      }
    } else {
      drawWrapped(
        contacts.join("  |  "),
        fontRegular,
        fontSize - 1.5,
        muted,
        doc.styling.headerAlign
      );
    }
  }

  y -= 6;
  page.drawRectangle({ x: marginPt, y, width: contentWidth, height: 1.5, color: accent });
  y -= 18;

  // Date & Recipient
  drawWrapped(
    formatDocumentDate(doc.language, doc.styling.dateFormat),
    fontRegular,
    fontSize,
    muted
  );
  y -= 8;

  if (doc.job.hiringManagerName.trim()) {
    drawWrapped(doc.job.hiringManagerName.trim(), fontBold, fontSize, ink);
  }
  if (doc.job.companyName.trim()) {
    drawWrapped(doc.job.companyName.trim(), fontRegular, fontSize, ink);
  }
  if (doc.job.companyLocation.trim()) {
    drawWrapped(doc.job.companyLocation.trim(), fontRegular, fontSize, muted);
  }
  y -= 12;

  // Greeting
  drawWrapped(doc.greeting.trim(), fontBold, fontSize, ink);
  y -= doc.styling.paragraphSpacingPx * 0.75;

  // Body sections
  for (const sec of doc.sections) {
    if (!sec.enabled || !sec.body.trim()) continue;
    drawWrapped(sec.body.trim(), fontRegular, fontSize, ink);
    y -= doc.styling.paragraphSpacingPx * 0.75;
  }

  // Sign-off
  y -= 6;
  drawWrapped(doc.signOff.trim(), fontRegular, fontSize, ink);
  if (doc.styling.showSignature && doc.applicant.fullName.trim()) {
    y -= 16;
    drawWrapped(doc.applicant.fullName.trim(), fontBold, fontSize, ink);
  }

  return pdf.save();
}

/**
 * Lazy-loaded editable Word (.docx) export using docx.
 */
export async function exportToDocxBlob(doc: CoverLetterDocument): Promise<Blob> {
  const { AlignmentType, Document, Packer, Paragraph, TextRun } = await import("docx");
  const align =
    doc.styling.headerAlign === "center" ? AlignmentType.CENTER : AlignmentType.LEFT;
  const sizeHalfPt = Math.round(doc.styling.fontSizePt * 2);
  const marginTwips = Math.round(doc.styling.marginMm * 56.6929);

  const children: InstanceType<typeof Paragraph>[] = [];

  if (doc.applicant.fullName.trim()) {
    children.push(
      new Paragraph({
        alignment: align,
        children: [
          new TextRun({
            text: doc.applicant.fullName.trim(),
            bold: true,
            size: sizeHalfPt + 8,
          }),
        ],
      })
    );
  }
  if (doc.applicant.professionalTitle.trim()) {
    children.push(
      new Paragraph({
        alignment: align,
        children: [
          new TextRun({
            text: doc.applicant.professionalTitle.trim(),
            size: sizeHalfPt,
          }),
        ],
      })
    );
  }
  const contacts = getContactLineItems(doc);
  if (contacts.length > 0) {
    children.push(
      new Paragraph({
        alignment: align,
        spacing: { after: 240 },
        children: [new TextRun({ text: contacts.join(" | "), size: sizeHalfPt - 2 })],
      })
    );
  }

  children.push(
    new Paragraph({
      spacing: { after: 180 },
      children: [
        new TextRun({
          text: formatDocumentDate(doc.language, doc.styling.dateFormat),
          size: sizeHalfPt,
        }),
      ],
    })
  );

  if (doc.job.hiringManagerName.trim() || doc.job.companyName.trim()) {
    const recLines = [
      doc.job.hiringManagerName.trim(),
      doc.job.companyName.trim(),
      doc.job.companyLocation.trim(),
    ].filter(Boolean);
    for (const line of recLines) {
      children.push(
        new Paragraph({
          children: [new TextRun({ text: line, size: sizeHalfPt })],
        })
      );
    }
    children.push(new Paragraph({ text: "" }));
  }

  children.push(
    new Paragraph({
      spacing: { after: 180 },
      children: [
        new TextRun({ text: doc.greeting.trim(), bold: true, size: sizeHalfPt }),
      ],
    })
  );

  for (const sec of doc.sections) {
    if (!sec.enabled || !sec.body.trim()) continue;
    children.push(
      new Paragraph({
        spacing: { after: 180, line: Math.round(doc.styling.lineHeight * 240) },
        children: [new TextRun({ text: sec.body.trim(), size: sizeHalfPt })],
      })
    );
  }

  children.push(
    new Paragraph({
      spacing: { before: 120, after: 240 },
      children: [new TextRun({ text: doc.signOff.trim(), size: sizeHalfPt })],
    })
  );

  if (doc.styling.showSignature && doc.applicant.fullName.trim()) {
    children.push(
      new Paragraph({
        children: [
          new TextRun({
            text: doc.applicant.fullName.trim(),
            bold: true,
            size: sizeHalfPt,
          }),
        ],
      })
    );
  }

  const wordDoc = new Document({
    sections: [
      {
        properties: {
          page: {
            margin: {
              top: marginTwips,
              bottom: marginTwips,
              left: marginTwips,
              right: marginTwips,
            },
          },
        },
        children,
      },
    ],
  });

  return Packer.toBlob(wordDoc);
}

export function validateImportedCoverLetterJson(raw: string): CoverLetterDocument {
  const parsed = JSON.parse(raw);
  if (
    !parsed ||
    typeof parsed.id !== "string" ||
    !parsed.applicant ||
    !parsed.job ||
    !Array.isArray(parsed.sections)
  ) {
    throw new Error("Invalid cover letter backup JSON.");
  }
  return parsed as CoverLetterDocument;
}
