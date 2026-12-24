import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { PDFDocument, StandardFonts, degrees, rgb } from "pdf-lib";

const OUT_DIR = path.resolve("scripts/fixtures/pdf-to-markdown");
const TMP_DIR = path.join(OUT_DIR, ".tmp");
fs.mkdirSync(OUT_DIR, { recursive: true });
fs.mkdirSync(TMP_DIR, { recursive: true });

// Render crisp anti-aliased raster PNGs using macOS CoreGraphics via Swift.
function renderRasterPng(filename, width, height, lines, opts = {}) {
  const outPath = path.join(TMP_DIR, filename);
  const bg = opts.bg ?? [1, 1, 1];
  const fg = opts.fg ?? [0.08, 0.08, 0.08];
  const rotationDeg = opts.rotationDeg ?? 0;
  const specPath = path.join(TMP_DIR, `${filename}.json`);
  fs.writeFileSync(specPath, JSON.stringify({ width, height, bg, fg, rotationDeg, lines }));

  const swiftCode = `
import AppKit
import Foundation

struct LineSpec: Decodable {
  let text: String
  let x: CGFloat
  let y: CGFloat
  let size: CGFloat
  let bold: Bool?
}
struct Spec: Decodable {
  let width: Int
  let height: Int
  let bg: [CGFloat]
  let fg: [CGFloat]
  let rotationDeg: CGFloat
  let lines: [LineSpec]
}

let args = CommandLine.arguments
let data = try Data(contentsOf: URL(fileURLWithPath: args[1]))
let spec = try JSONDecoder().decode(Spec.self, from: data)

let rep = NSBitmapImageRep(
  bitmapDataPlanes: nil,
  pixelsWide: spec.width,
  pixelsHigh: spec.height,
  bitsPerSample: 8,
  samplesPerPixel: 4,
  hasAlpha: true,
  isPlanar: false,
  colorSpaceName: .deviceRGB,
  bytesPerRow: 0,
  bitsPerPixel: 0
)!
let ctx = NSGraphicsContext(bitmapImageRep: rep)!
NSGraphicsContext.saveGraphicsState()
NSGraphicsContext.current = ctx
let cg = ctx.cgContext

cg.setFillColor(red: spec.bg[0], green: spec.bg[1], blue: spec.bg[2], alpha: 1.0)
cg.fill(CGRect(x: 0, y: 0, width: spec.width, height: spec.height))

if spec.rotationDeg != 0 {
  cg.translateBy(x: CGFloat(spec.width) / 2, y: CGFloat(spec.height) / 2)
  cg.rotate(by: spec.rotationDeg * .pi / 180.0)
  cg.translateBy(x: -CGFloat(spec.height) / 2, y: -CGFloat(spec.width) / 2)
}

for line in spec.lines {
  let font = (line.bold == true)
    ? NSFont.boldSystemFont(ofSize: line.size)
    : NSFont.systemFont(ofSize: line.size)
  let attrs: [NSAttributedString.Key: Any] = [
    .font: font,
    .foregroundColor: NSColor(red: spec.fg[0], green: spec.fg[1], blue: spec.fg[2], alpha: 1.0)
  ]
  let str = NSAttributedString(string: line.text, attributes: attrs)
  str.draw(at: NSPoint(x: line.x, y: line.y))
}

NSGraphicsContext.restoreGraphicsState()
let png = rep.representation(using: .png, properties: [:])!
try png.write(to: URL(fileURLWithPath: args[2]))
`;
  const swiftScript = path.join(TMP_DIR, "render.swift");
  if (!fs.existsSync(swiftScript)) fs.writeFileSync(swiftScript, swiftCode);
  execFileSync("swift", [swiftScript, specPath, outPath]);
  return fs.readFileSync(outPath);
}

// Helper to draw a simple grid table on a pdf-lib page.
function drawBorderedTable(page, font, boldFont, x, topY, colWidths, rowHeight, rows, opts = {}) {
  const totalW = colWidths.reduce((a, b) => a + b, 0);
  const totalH = rows.length * rowHeight;
  const lineColor = rgb(0.25, 0.25, 0.25);

  // Horizontal lines
  for (let r = 0; r <= rows.length; r++) {
    const y = topY - r * rowHeight;
    page.drawRectangle({ x, y, width: totalW, height: 0.8, color: lineColor });
  }
  // Vertical lines
  let cx = x;
  for (let c = 0; c <= colWidths.length; c++) {
    page.drawRectangle({ x: cx, y: topY - totalH, width: 0.8, height: totalH, color: lineColor });
    if (c < colWidths.length) cx += colWidths[c];
  }

  for (let r = 0; r < rows.length; r++) {
    let cellX = x;
    const isHeader = r === 0 && opts.header !== false;
    const baselineY = topY - (r + 1) * rowHeight + (rowHeight - 9) / 2;
    for (let c = 0; c < rows[r].length; c++) {
      const cellText = String(rows[r][c] ?? "");
      const usedFont = isHeader ? boldFont : font;
      const size = opts.fontSize ?? 10;
      const isRight = opts.rightCols?.includes(c);
      const textWidth = usedFont.widthOfTextAtSize(cellText, size);
      const tx = isRight ? cellX + colWidths[c] - textWidth - 8 : cellX + 8;
      if (cellText) {
        page.drawText(cellText, { x: tx, y: baselineY, size, font: usedFont, color: rgb(0.1, 0.1, 0.1) });
      }
      cellX += colWidths[c];
    }
  }
}

function addHeaderFooter(page, font, headerText, footerText, pageNum, totalPages) {
  const { width, height } = page.getSize();
  page.drawText(headerText, { x: 50, y: height - 30, size: 8.5, font, color: rgb(0.4, 0.4, 0.4) });
  page.drawText(footerText, { x: 50, y: 26, size: 8.5, font, color: rgb(0.4, 0.4, 0.4) });
  const pgLabel = `Page ${pageNum} of ${totalPages}`;
  const tw = font.widthOfTextAtSize(pgLabel, 8.5);
  page.drawText(pgLabel, { x: width - 50 - tw, y: 26, size: 8.5, font, color: rgb(0.4, 0.4, 0.4) });
}

const groundTruth = [];

async function savePdf(id, category, doc, truth) {
  const filename = `${id}.pdf`;
  const bytes = await doc.save();
  fs.writeFileSync(path.join(OUT_DIR, filename), bytes);
  groundTruth.push({ id, filename, category, bytes: bytes.length, ...truth });
  console.log(`Generated ${filename} (${bytes.length} bytes)`);
}

// Helper: solid PNG banner/logo for embedded image tests
function makeSampleLogoPng() {
  return renderRasterPng("logo.png", 320, 120, [
    { text: "RAMUPOD LABS", x: 34, y: 58, size: 28, bold: true },
    { text: "System Architecture 2026", x: 38, y: 28, size: 16, bold: false },
  ], { bg: [0.93, 0.96, 0.94], fg: [0.1, 0.15, 0.12] });
}

async function main() {
  // 01 Simple text
  {
    const doc = await PDFDocument.create();
    const f = await doc.embedFont(StandardFonts.Helvetica);
    const b = await doc.embedFont(StandardFonts.HelveticaBold);
    const it = await doc.embedFont(StandardFonts.HelveticaOblique);
    const p = doc.addPage([612, 792]);
    p.drawText("Project Overview", { x: 50, y: 720, size: 22, font: b });
    p.drawText("Introduction", { x: 50, y: 678, size: 16, font: b });
    p.drawText("This document provides a clear summary of our local-first PDF conversion", { x: 50, y: 650, size: 11, font: f });
    p.drawText("engine designed for accuracy and privacy across modern browsers.", { x: 50, y: 634, size: 11, font: f });
    p.drawText("Key Highlights", { x: 50, y: 598, size: 14, font: b });
    p.drawText("- Fast browser-based processing", { x: 60, y: 572, size: 11, font: f });
    p.drawText("- Clean Markdown output structure", { x: 60, y: 554, size: 11, font: f });
    p.drawText("All notes remain strictly on the user device.", { x: 50, y: 522, size: 11, font: it });
    await savePdf("01-simple-text", "simple-text", doc, {
      expectedText: "Project Overview\n\nIntroduction\n\nThis document provides a clear summary of our local-first PDF conversion engine designed for accuracy and privacy across modern browsers.\n\nKey Highlights\n\n- Fast browser-based processing\n- Clean Markdown output structure\n\nAll notes remain strictly on the user device.",
      expectedHeadings: ["Project Overview", "Introduction", "Key Highlights"],
      expectedLists: 2,
      expectedNumbers: [],
      expectedOrder: [["Project Overview", "Introduction"], ["Introduction", "Key Highlights"], ["Key Highlights", "Fast browser-based"]],
    });
  }

  // 02 Academic research paper (Title + Abstract + 2 columns + Citations + References)
  {
    const doc = await PDFDocument.create();
    const f = await doc.embedFont(StandardFonts.TimesRoman);
    const b = await doc.embedFont(StandardFonts.TimesRomanBold);
    const p = doc.addPage([612, 792]);
    p.drawText("Hybrid Layout Reconstruction for Browser PDFs", { x: 80, y: 730, size: 20, font: b });
    p.drawText("A. Pratama, B. Santoso — Ramupod Research Group", { x: 160, y: 706, size: 10.5, font: f });
    p.drawText("Abstract", { x: 50, y: 672, size: 13, font: b });
    p.drawText("We present a lightweight hybrid pipeline that combines native vector extraction with", { x: 50, y: 652, size: 10, font: f });
    p.drawText("selective optical character recognition to recover accurate reading order [1].", { x: 50, y: 638, size: 10, font: f });

    // Left column (x=50..280)
    const leftLines = [
      ["1. Introduction", true, 12],
      ["Academic papers frequently arrange prose into", false, 10],
      ["two balanced columns separated by a gutter.", false, 10],
      ["Naive line sorting interleaves both columns", false, 10],
      ["and corrupts sentence continuity [1].", false, 10],
      ["Our method detects vertical gutters reliably", false, 10],
      ["before assembling paragraphs cleanly.", false, 10],
    ];
    let ly = 600;
    for (const [txt, bold, sz] of leftLines) {
      p.drawText(txt, { x: 50, y: ly, size: sz, font: bold ? b : f });
      ly -= 16;
    }

    // Right column (x=320..560)
    const rightLines = [
      ["2. Methodology", true, 12],
      ["First, we classify each page into native text,", false, 10],
      ["scanned image, or mixed content layers [2].", false, 10],
      ["Next, vector rules define table boundaries,", false, 10],
      ["while whitespace analysis discovers gutters.", false, 10],
      ["Finally, structured blocks serialize into", false, 10],
      ["valid Markdown and HTML table fallbacks.", false, 10],
    ];
    let ry = 600;
    for (const [txt, bold, sz] of rightLines) {
      p.drawText(txt, { x: 320, y: ry, size: sz, font: bold ? b : f });
      ry -= 16;
    }

    p.drawText("References", { x: 50, y: 452, size: 12, font: b });
    p.drawText("[1] Smith, J. (2024). Document Understanding in WebAssembly.", { x: 50, y: 432, size: 9.5, font: f });
    p.drawText("[2] Wibowo, R. (2025). Hybrid OCR for Bilingual Archives.", { x: 50, y: 418, size: 9.5, font: f });

    await savePdf("02-academic-paper", "academic-paper", doc, {
      expectedText: "Hybrid Layout Reconstruction for Browser PDFs A. Pratama, B. Santoso Abstract We present a lightweight hybrid pipeline that combines native vector extraction with selective optical character recognition to recover accurate reading order [1]. 1. Introduction Academic papers frequently arrange prose into two balanced columns separated by a gutter. Naive line sorting interleaves both columns and corrupts sentence continuity [1]. Our method detects vertical gutters reliably before assembling paragraphs cleanly. 2. Methodology First, we classify each page into native text, scanned image, or mixed content layers [2]. Next, vector rules define table boundaries, while whitespace analysis discovers gutters. Finally, structured blocks serialize into valid Markdown and HTML table fallbacks. References [1] Smith, J. (2024). Document Understanding in WebAssembly. [2] Wibowo, R. (2025). Hybrid OCR for Bilingual Archives.",
      expectedHeadings: ["Hybrid Layout Reconstruction", "Abstract", "1. Introduction", "2. Methodology", "References"],
      expectedNumbers: ["2024", "2025"],
      expectedOrder: [
        ["1. Introduction", "Naive line sorting"],
        ["before assembling paragraphs cleanly", "2. Methodology"],
        ["valid Markdown and HTML table fallbacks", "References"],
      ],
    });
  }

  // 03 Multi-column newsletter
  {
    const doc = await PDFDocument.create();
    const f = await doc.embedFont(StandardFonts.Helvetica);
    const b = await doc.embedFont(StandardFonts.HelveticaBold);
    const p = doc.addPage([612, 792]);
    p.drawText("Monthly Engineering Digest", { x: 50, y: 730, size: 22, font: b });
    const left = [
      "Left story begins here with careful",
      "explanation of browser memory limits.",
      "Canvas buffers are always released",
      "after each rendered page completes.",
      "This keeps mobile tabs responsive",
      "even on thirty-page reports.",
    ];
    const right = [
      "Right story continues after the left",
      "column finishes completely.",
      "Workers stay warm across consecutive",
      "pages for optimal OCR throughput.",
      "All processing happens locally with",
      "zero external file uploads.",
    ];
    p.drawText("Alpha Column", { x: 50, y: 690, size: 13, font: b });
    p.drawText("Beta Column", { x: 325, y: 690, size: 13, font: b });
    left.forEach((l, i) => p.drawText(l, { x: 50, y: 668 - i * 16, size: 10.5, font: f }));
    right.forEach((r, i) => p.drawText(r, { x: 325, y: 668 - i * 16, size: 10.5, font: f }));
    await savePdf("03-multi-column", "multi-column", doc, {
      expectedText: "Monthly Engineering Digest Alpha Column Left story begins here with careful explanation of browser memory limits. Canvas buffers are always released after each rendered page completes. This keeps mobile tabs responsive even on thirty-page reports. Beta Column Right story continues after the left column finishes completely. Workers stay warm across consecutive pages for optimal OCR throughput. All processing happens locally with zero external file uploads.",
      expectedHeadings: ["Monthly Engineering Digest"],
      expectedOrder: [
        ["Alpha Column", "even on thirty-page reports"],
        ["even on thirty-page reports", "Beta Column"],
        ["Beta Column", "zero external file uploads"],
      ],
    });
  }

  // 04 Simple bordered table
  {
    const doc = await PDFDocument.create();
    const f = await doc.embedFont(StandardFonts.Helvetica);
    const b = await doc.embedFont(StandardFonts.HelveticaBold);
    const p = doc.addPage([612, 792]);
    p.drawText("Product Inventory", { x: 50, y: 720, size: 20, font: b });
    const rows = [
      ["SKU", "Product Name", "Qty", "Unit Price"],
      ["A-101", "Mechanical Keyboard", "15", "850000"],
      ["A-102", "USB-C Hub 7-in-1", "42", "320000"],
      ["A-103", "Laptop Stand Alu", "28", "245000"],
    ];
    drawBorderedTable(p, f, b, 50, 680, [80, 210, 70, 120], 28, rows, { rightCols: [2, 3] });
    await savePdf("04-simple-table", "simple-table", doc, {
      expectedText: "Product Inventory\n\n| SKU | Product Name | Qty | Unit Price |\n| --- | --- | ---: | ---: |\n| A-101 | Mechanical Keyboard | 15 | 850000 |\n| A-102 | USB-C Hub 7-in-1 | 42 | 320000 |\n| A-103 | Laptop Stand Alu | 28 | 245000 |",
      expectedHeadings: ["Product Inventory"],
      expectedTableCells: ["SKU", "Product Name", "Qty", "Unit Price", "A-101", "Mechanical Keyboard", "15", "850000", "A-102", "USB-C Hub 7-in-1", "42", "320000", "A-103", "Laptop Stand Alu", "28", "245000"],
      expectedNumbers: ["15", "850000", "42", "320000", "28", "245000"],
      expectMarkdownTable: true,
    });
  }

  // 05 Complex borderless table with empty cells
  {
    const doc = await PDFDocument.create();
    const f = await doc.embedFont(StandardFonts.Helvetica);
    const b = await doc.embedFont(StandardFonts.HelveticaBold);
    const p = doc.addPage([612, 792]);
    p.drawText("Regional Server Metrics", { x: 50, y: 720, size: 19, font: b });
    const cols = [50, 175, 295, 410, 500];
    const rows = [
      ["Region", "Latency", "Uptime", "Notes"],
      ["Jakarta", "12 ms", "99.98%", "Primary"],
      ["Singapore", "24 ms", "99.99%", ""],
      ["Tokyo", "58 ms", "99.95%", "Backup"],
      ["Frankfurt", "145 ms", "99.91%", "EU edge"],
    ];
    rows.forEach((row, r) => {
      const y = 678 - r * 24;
      row.forEach((cell, c) => {
        if (cell) p.drawText(cell, { x: cols[c], y, size: 10.5, font: r === 0 ? b : f });
      });
    });
    await savePdf("05-complex-borderless-table", "borderless-table", doc, {
      expectedText: "Regional Server Metrics Region Latency Uptime Notes Jakarta 12 ms 99.98% Primary Singapore 24 ms 99.99% Tokyo 58 ms 99.95% Backup Frankfurt 145 ms 99.91% EU edge",
      expectedHeadings: ["Regional Server Metrics"],
      expectedTableCells: ["Region", "Latency", "Uptime", "Notes", "Jakarta", "12 ms", "99.98%", "Primary", "Singapore", "24 ms", "99.99%", "Tokyo", "58 ms", "99.95%", "Backup", "Frankfurt", "145 ms", "99.91%", "EU edge"],
      expectedNumbers: ["12", "99.98", "24", "99.99", "58", "99.95", "145", "99.91"],
      expectMarkdownTable: true,
    });
  }

  // 06 Table spanning multiple pages
  {
    const doc = await PDFDocument.create();
    const f = await doc.embedFont(StandardFonts.Helvetica);
    const b = await doc.embedFont(StandardFonts.HelveticaBold);
    const p1 = doc.addPage([612, 792]);
    p1.drawText("Annual Equipment Ledger", { x: 50, y: 720, size: 20, font: b });
    const rows1 = [
      ["Item", "Department", "Cost"],
      ["Server Rack A", "Infra", "12000"],
      ["Network Switch", "Infra", "3400"],
      ["UPS Backup", "Infra", "4500"],
    ];
    drawBorderedTable(p1, f, b, 50, 200, [200, 140, 120], 30, rows1, { rightCols: [2] });

    const p2 = doc.addPage([612, 792]);
    const rows2 = [
      ["Item", "Department", "Cost"],
      ["Workstation 1", "Design", "2800"],
      ["Display 4K", "Design", "950"],
      ["Color Calibrator", "Design", "420"],
    ];
    drawBorderedTable(p2, f, b, 50, 720, [200, 140, 120], 30, rows2, { rightCols: [2] });
    await savePdf("06-multipage-table", "multipage-table", doc, {
      expectedText: "Annual Equipment Ledger Item Department Cost Server Rack A Infra 12000 Network Switch Infra 3400 UPS Backup Infra 4500 Workstation 1 Design 2800 Display 4K Design 950 Color Calibrator Design 420",
      expectedTableCells: ["Item", "Department", "Cost", "Server Rack A", "12000", "Network Switch", "3400", "UPS Backup", "4500", "Workstation 1", "2800", "Display 4K", "950", "Color Calibrator", "420"],
      expectedNumbers: ["12000", "3400", "4500", "2800", "950", "420"],
      expectMarkdownTable: true,
    });
  }

  // 07 Merged-cell table (HTML table fallback expected)
  {
    const doc = await PDFDocument.create();
    const f = await doc.embedFont(StandardFonts.Helvetica);
    const b = await doc.embedFont(StandardFonts.HelveticaBold);
    const p = doc.addPage([612, 792]);
    p.drawText("Quarterly Revenue Summary", { x: 50, y: 720, size: 20, font: b });
    const x0 = 50, top = 670, w = [160, 110, 110, 110], h = 28;
    const totalW = 490;
    const c = rgb(0.2, 0.2, 0.2);
    // Horizontal lines (partial between rows 2 and 3 for rowspan on col 0)
    p.drawRectangle({ x: x0, y: top, width: totalW, height: 0.8, color: c });
    p.drawRectangle({ x: x0, y: top - h, width: totalW, height: 0.8, color: c });
    p.drawRectangle({ x: x0, y: top - 2 * h, width: totalW, height: 0.8, color: c });
    p.drawRectangle({ x: x0 + w[0], y: top - 3 * h, width: totalW - w[0], height: 0.8, color: c });
    p.drawRectangle({ x: x0, y: top - 4 * h, width: totalW, height: 0.8, color: c });
    // Vertical lines (col 2 divider starts below row 1 for colspan header)
    p.drawRectangle({ x: x0, y: top - 4 * h, width: 0.8, height: 4 * h, color: c });
    p.drawRectangle({ x: x0 + w[0], y: top - 4 * h, width: 0.8, height: 4 * h, color: c });
    p.drawRectangle({ x: x0 + w[0] + w[1], y: top - 4 * h, width: 0.8, height: 3 * h, color: c });
    p.drawRectangle({ x: x0 + w[0] + w[1] + w[2], y: top - 4 * h, width: 0.8, height: 4 * h, color: c });
    p.drawRectangle({ x: x0 + totalW, y: top - 4 * h, width: 0.8, height: 4 * h, color: c });

    // Labels
    p.drawText("Region", { x: x0 + 8, y: top - 19, size: 10.5, font: b });
    p.drawText("H1 Sales", { x: x0 + w[0] + 82, y: top - 19, size: 10.5, font: b });
    p.drawText("Total", { x: x0 + w[0] + w[1] + w[2] + 35, y: top - 19, size: 10.5, font: b });

    p.drawText("Channel", { x: x0 + 8, y: top - h - 19, size: 10, font: b });
    p.drawText("Q1", { x: x0 + w[0] + 44, y: top - h - 19, size: 10, font: b });
    p.drawText("Q2", { x: x0 + w[0] + w[1] + 44, y: top - h - 19, size: 10, font: b });
    p.drawText("H1", { x: x0 + w[0] + w[1] + w[2] + 44, y: top - h - 19, size: 10, font: b });

    p.drawText("APAC", { x: x0 + 8, y: top - 2 * h - 32, size: 10.5, font: b });
    p.drawText("100", { x: x0 + w[0] + 72, y: top - 2 * h - 19, size: 10, font: f });
    p.drawText("120", { x: x0 + w[0] + w[1] + 72, y: top - 2 * h - 19, size: 10, font: f });
    p.drawText("220", { x: x0 + w[0] + w[1] + w[2] + 72, y: top - 2 * h - 19, size: 10, font: f });

    p.drawText("140", { x: x0 + w[0] + 72, y: top - 3 * h - 19, size: 10, font: f });
    p.drawText("160", { x: x0 + w[0] + w[1] + 72, y: top - 3 * h - 19, size: 10, font: f });
    p.drawText("300", { x: x0 + w[0] + w[1] + w[2] + 72, y: top - 3 * h - 19, size: 10, font: f });

    await savePdf("07-merged-cell-table", "merged-cell-table", doc, {
      expectedText: "Quarterly Revenue Summary Region H1 Sales Total Channel Q1 Q2 H1 APAC 100 120 220 140 160 300",
      expectedTableCells: ["Region", "H1 Sales", "Total", "Q1", "Q2", "APAC", "100", "120", "220", "140", "160", "300"],
      expectedNumbers: ["100", "120", "220", "140", "160", "300"],
      expectHtmlTable: true,
    });
  }

  // 08 Scanned English PDF (image-only, crisp anti-aliased raster)
  {
    const png = renderRasterPng("scan-en.png", 1240, 820, [
      { text: "Internal Engineering Memo", x: 70, y: 690, size: 42, bold: true },
      { text: "Date: January 15, 2026", x: 70, y: 620, size: 28 },
      { text: "Subject: Quarterly Backup Verification", x: 70, y: 570, size: 28, bold: true },
      { text: "All production snapshots passed integrity checks", x: 70, y: 495, size: 26 },
      { text: "with zero corrupted blocks detected across", x: 70, y: 455, size: 26 },
      { text: "three regional storage clusters.", x: 70, y: 415, size: 26 },
      { text: "Approved by Operations Team.", x: 70, y: 335, size: 26 },
    ]);
    const doc = await PDFDocument.create();
    const img = await doc.embedPng(png);
    const p = doc.addPage([612, 405]);
    p.drawImage(img, { x: 0, y: 0, width: 612, height: 405 });
    await savePdf("08-scanned-english", "scanned-english", doc, {
      expectedText: "Internal Engineering Memo Date: January 15, 2026 Subject: Quarterly Backup Verification All production snapshots passed integrity checks with zero corrupted blocks detected across three regional storage clusters. Approved by Operations Team.",
      expectedNumbers: ["15", "2026"],
      requiresOcr: true,
    });
  }

  // 09 Image-only Indonesian PDF
  {
    const png = renderRasterPng("scan-id.png", 1240, 820, [
      { text: "Surat Pemberitahuan Resmi", x: 70, y: 690, size: 42, bold: true },
      { text: "Tanggal: 20 Januari 2026", x: 70, y: 620, size: 28 },
      { text: "Perihal: Pemeliharaan Sistem Bulanan", x: 70, y: 570, size: 28, bold: true },
      { text: "Layanan arsip dokumen akan mengalami pemeliharaan", x: 70, y: 495, size: 26 },
      { text: "terjadwal pada hari Sabtu pukul 22.00 WIB.", x: 70, y: 455, size: 26 },
      { text: "Seluruh data pengguna tetap aman di perangkat.", x: 70, y: 415, size: 26 },
      { text: "Terima kasih atas pengertian Anda.", x: 70, y: 335, size: 26 },
    ]);
    const doc = await PDFDocument.create();
    const img = await doc.embedPng(png);
    const p = doc.addPage([612, 405]);
    p.drawImage(img, { x: 0, y: 0, width: 612, height: 405 });
    await savePdf("09-image-only-indonesian", "image-only-indonesian", doc, {
      expectedText: "Surat Pemberitahuan Resmi Tanggal: 20 Januari 2026 Perihal: Pemeliharaan Sistem Bulanan Layanan arsip dokumen akan mengalami pemeliharaan terjadwal pada hari Sabtu pukul 22.00 WIB. Seluruh data pengguna tetap aman di perangkat. Terima kasih atas pengertian Anda.",
      expectedNumbers: ["20", "2026", "22.00"],
      requiresOcr: true,
    });
  }

  // 10 Mixed native text + scanned page + native text
  {
    const doc = await PDFDocument.create();
    const f = await doc.embedFont(StandardFonts.Helvetica);
    const b = await doc.embedFont(StandardFonts.HelveticaBold);
    const p1 = doc.addPage([612, 792]);
    p1.drawText("Section One: Native Text", { x: 50, y: 720, size: 20, font: b });
    p1.drawText("This opening page uses clean selectable vector typography.", { x: 50, y: 682, size: 12, font: f });

    const png = renderRasterPng("mixed-scan.png", 1240, 640, [
      { text: "Scanned Attachment Page", x: 70, y: 510, size: 40, bold: true },
      { text: "Receipt Total: Rp 275000", x: 70, y: 430, size: 32 },
      { text: "Verified on January 2026", x: 70, y: 370, size: 28 },
    ]);
    const p2 = doc.addPage([612, 316]);
    p2.drawImage(await doc.embedPng(png), { x: 0, y: 0, width: 612, height: 316 });

    const p3 = doc.addPage([612, 792]);
    p3.drawText("Section Three: Closing Summary", { x: 50, y: 720, size: 20, font: b });
    p3.drawText("Hybrid extraction keeps native pages crisp and runs OCR only on page two.", { x: 50, y: 682, size: 12, font: f });

    await savePdf("10-mixed-text-and-scan", "mixed-pdf", doc, {
      expectedText: "Section One: Native Text This opening page uses clean selectable vector typography. Scanned Attachment Page Receipt Total: Rp 275000 Verified on January 2026 Section Three: Closing Summary Hybrid extraction keeps native pages crisp and runs OCR only on page two.",
      expectedHeadings: ["Section One: Native Text", "Section Three: Closing Summary"],
      expectedNumbers: ["275000", "2026"],
      requiresOcr: true,
    });
  }

  // 11 Document containing embedded image + caption
  {
    const doc = await PDFDocument.create();
    const f = await doc.embedFont(StandardFonts.Helvetica);
    const b = await doc.embedFont(StandardFonts.HelveticaBold);
    const it = await doc.embedFont(StandardFonts.HelveticaOblique);
    const p = doc.addPage([612, 792]);
    p.drawText("Brand Asset Guide", { x: 50, y: 720, size: 22, font: b });
    p.drawText("Below is our official emblem rendered locally inside the PDF.", { x: 50, y: 686, size: 11, font: f });
    const logoPng = makeSampleLogoPng();
    p.drawImage(await doc.embedPng(logoPng), { x: 50, y: 540, width: 320, height: 120 });
    p.drawText("Figure 1: Ramupod Labs official banner graphic.", { x: 50, y: 520, size: 10, font: it });
    p.drawText("Use sufficient padding around the emblem on dark backgrounds.", { x: 50, y: 486, size: 11, font: f });
    await savePdf("11-images-and-captions", "images-captions", doc, {
      expectedText: "Brand Asset Guide Below is our official emblem rendered locally inside the PDF. Figure 1: Ramupod Labs official banner graphic. Use sufficient padding around the emblem on dark backgrounds.",
      expectedHeadings: ["Brand Asset Guide"],
      expectedImageCount: 1,
      expectedCaptions: ["Figure 1:"],
    });
  }

  // 12 Charts and diagrams (vector bar chart + caption)
  {
    const doc = await PDFDocument.create();
    const f = await doc.embedFont(StandardFonts.Helvetica);
    const b = await doc.embedFont(StandardFonts.HelveticaBold);
    const p = doc.addPage([612, 792]);
    p.drawText("Performance Benchmark Chart", { x: 50, y: 720, size: 20, font: b });
    // Simple vector bar chart
    p.drawRectangle({ x: 80, y: 500, width: 60, height: 90, color: rgb(0.2, 0.7, 0.5) });
    p.drawRectangle({ x: 170, y: 500, width: 60, height: 140, color: rgb(0.95, 0.55, 0.2) });
    p.drawRectangle({ x: 260, y: 500, width: 60, height: 180, color: rgb(0.6, 0.4, 0.8) });
    p.drawRectangle({ x: 70, y: 499, width: 280, height: 1.5, color: rgb(0.15, 0.15, 0.15) });
    p.drawText("Q1", { x: 100, y: 484, size: 10, font: f });
    p.drawText("Q2", { x: 190, y: 484, size: 10, font: f });
    p.drawText("Q3", { x: 280, y: 484, size: 10, font: f });
    p.drawText("Figure 2: Monthly throughput growth across Q1 to Q3.", { x: 50, y: 454, size: 10.5, font: b });
    p.drawText("Throughput increased steadily after enabling worker reuse.", { x: 50, y: 424, size: 11, font: f });
    await savePdf("12-charts-and-diagrams", "charts-diagrams", doc, {
      expectedText: "Performance Benchmark Chart Figure 2: Monthly throughput growth across Q1 to Q3. Throughput increased steadily after enabling worker reuse.",
      expectedHeadings: ["Performance Benchmark Chart"],
      expectedImageCount: 1,
      expectedCaptions: ["Figure 2:"],
    });
  }

  // 13 Mathematical document (Unicode symbols + standard fonts + superscript/subscript)
  {
    const doc = await PDFDocument.create();
    const f = await doc.embedFont(StandardFonts.TimesRoman);
    const b = await doc.embedFont(StandardFonts.TimesRomanBold);
    const it = await doc.embedFont(StandardFonts.TimesRomanItalic);
    const p = doc.addPage([612, 792]);
    p.drawText("Linear Algebra & Physics Notes", { x: 50, y: 720, size: 20, font: b });
    p.drawText("1. Mass-Energy Equivalence", { x: 50, y: 680, size: 14, font: b });
    p.drawText("E = mc", { x: 60, y: 650, size: 13, font: it });
    p.drawText("2", { x: 101, y: 656, size: 8.5, font: it });
    p.drawText("2. Quadratic Formula", { x: 50, y: 616, size: 14, font: b });
    p.drawText("x = (-b +/- sqrt(b^2 - 4ac)) / (2a)", { x: 60, y: 586, size: 12, font: f });
    p.drawText("3. Summation Example", { x: 50, y: 552, size: 14, font: b });
    p.drawText("Sum(i=1..n) of i = n(n + 1) / 2", { x: 60, y: 522, size: 12, font: f });
    p.drawText("Where x_1 and x_2 represent real roots.", { x: 50, y: 488, size: 11, font: f });
    await savePdf("13-math-document", "math", doc, {
      expectedText: "Linear Algebra & Physics Notes 1. Mass-Energy Equivalence E = mc2 2. Quadratic Formula x = (-b +/- sqrt(b^2 - 4ac)) / (2a) 3. Summation Example Sum(i=1..n) of i = n(n + 1) / 2 Where x_1 and x_2 represent real roots.",
      expectedHeadings: ["Linear Algebra & Physics Notes", "1. Mass-Energy Equivalence", "2. Quadratic Formula", "3. Summation Example"],
      expectedNumbers: ["4", "2", "1"],
    });
  }

  // 14 Financial report
  {
    const doc = await PDFDocument.create();
    const f = await doc.embedFont(StandardFonts.Helvetica);
    const b = await doc.embedFont(StandardFonts.HelveticaBold);
    const p = doc.addPage([612, 792]);
    p.drawText("Consolidated Financial Statement", { x: 50, y: 724, size: 20, font: b });
    p.drawText("Fiscal Year 2026 (in USD thousands)", { x: 50, y: 700, size: 10.5, font: f });
    const rows = [
      ["Account", "FY 2025", "FY 2026", "Change"],
      ["Gross Revenue", "12,450.00", "15,890.50", "+27.6%"],
      ["Operating Expense", "(4,120.25)", "(4,850.75)", "+17.7%"],
      ["Net Income", "8,329.75", "11,039.75", "+32.5%"],
      ["Cash Reserve", "3,200.00", "5,410.20", "+69.1%"],
    ];
    drawBorderedTable(p, f, b, 50, 668, [200, 100, 100, 90], 26, rows, { rightCols: [1, 2, 3] });
    p.drawText("Note: Figures in parentheses indicate deductions or outflows.", { x: 50, y: 508, size: 9.5, font: f });
    await savePdf("14-financial-report", "financial-report", doc, {
      expectedText: "Consolidated Financial Statement Fiscal Year 2026 Gross Revenue 12,450.00 15,890.50 +27.6% Operating Expense (4,120.25) (4,850.75) +17.7% Net Income 8,329.75 11,039.75 +32.5% Cash Reserve 3,200.00 5,410.20 +69.1%",
      expectedTableCells: ["Account", "FY 2025", "FY 2026", "Change", "12,450.00", "15,890.50", "+27.6%", "(4,120.25)", "(4,850.75)", "8,329.75", "11,039.75", "5,410.20"],
      expectedNumbers: ["12,450.00", "15,890.50", "4,120.25", "4,850.75", "8,329.75", "11,039.75", "3,200.00", "5,410.20", "27.6%", "32.5%"],
      expectMarkdownTable: true,
    });
  }

  // 15 Indonesian document
  {
    const doc = await PDFDocument.create();
    const f = await doc.embedFont(StandardFonts.Helvetica);
    const b = await doc.embedFont(StandardFonts.HelveticaBold);
    const p = doc.addPage([612, 792]);
    p.drawText("Laporan Kegiatan Triwulan I", { x: 50, y: 720, size: 22, font: b });
    p.drawText("Ringkasan Eksekutif", { x: 50, y: 678, size: 15, font: b });
    p.drawText("Sepanjang kuartal pertama tahun 2026, tim berhasil meningkatkan efisiensi", { x: 50, y: 652, size: 11, font: f });
    p.drawText("pengolahan dokumen digital sebesar 35% tanpa biaya server tambahan.", { x: 50, y: 636, size: 11, font: f });
    p.drawText("Daftar Capaian Utama", { x: 50, y: 602, size: 14, font: b });
    p.drawText("1. Peluncuran fitur OCR Bahasa Indonesia dan Inggris.", { x: 56, y: 576, size: 11, font: f });
    p.drawText("2. Peningkatan akurasi tabel laporan keuangan.", { x: 56, y: 558, size: 11, font: f });
    p.drawText("3. Penghematan anggaran operasional Rp 12.500.000.", { x: 56, y: 540, size: 11, font: f });
    const rows = [
      ["Divisi", "Target", "Realisasi"],
      ["Produk", "100%", "108%"],
      ["Teknologi", "95%", "98%"],
    ];
    drawBorderedTable(p, f, b, 50, 508, [180, 110, 110], 26, rows, { rightCols: [1, 2] });
    p.drawText("Tabel 1: Pencapaian target per divisi.", { x: 50, y: 408, size: 10, font: f });
    await savePdf("15-indonesian-document", "indonesian", doc, {
      expectedText: "Laporan Kegiatan Triwulan I Ringkasan Eksekutif Sepanjang kuartal pertama tahun 2026, tim berhasil meningkatkan efisiensi pengolahan dokumen digital sebesar 35% tanpa biaya server tambahan. Daftar Capaian Utama 1. Peluncuran fitur OCR Bahasa Indonesia dan Inggris. 2. Peningkatan akurasi tabel laporan keuangan. 3. Penghematan anggaran operasional Rp 12.500.000. Divisi Target Realisasi Produk 100% 108% Teknologi 95% 98% Tabel 1: Pencapaian target per divisi.",
      expectedHeadings: ["Laporan Kegiatan Triwulan I", "Ringkasan Eksekutif", "Daftar Capaian Utama"],
      expectedLists: 3,
      expectedNumbers: ["2026", "35%", "12.500.000", "108%", "98%"],
      expectMarkdownTable: true,
    });
  }

  // 16 English document (nested lists, de-hyphenation, inline bold/italic, code block)
  {
    const doc = await PDFDocument.create();
    const f = await doc.embedFont(StandardFonts.Helvetica);
    const b = await doc.embedFont(StandardFonts.HelveticaBold);
    const mono = await doc.embedFont(StandardFonts.Courier);
    const p = doc.addPage([612, 792]);
    p.drawText("Developer Quickstart Guide", { x: 50, y: 720, size: 22, font: b });
    p.drawText("This guide explains how client-side document conver-", { x: 50, y: 682, size: 11, font: f });
    p.drawText("sion preserves semantic formatting without uploading files.", { x: 50, y: 666, size: 11, font: f });
    p.drawText("Important Note:", { x: 50, y: 636, size: 11, font: b });
    p.drawText("-12.5 degrees is a negative number, not a bullet list.", { x: 145, y: 636, size: 11, font: f });
    p.drawText("Checklist", { x: 50, y: 604, size: 15, font: b });
    p.drawText("• Top level item one", { x: 56, y: 580, size: 11, font: f });
    p.drawText("• Nested child detail", { x: 82, y: 562, size: 11, font: f });
    p.drawText("• Top level item two", { x: 56, y: 544, size: 11, font: f });
    p.drawText("Example Snippet", { x: 50, y: 510, size: 15, font: b });
    p.drawText("const mode = \"local-first\";", { x: 56, y: 484, size: 10, font: mono });
    p.drawText("console.log(mode);", { x: 56, y: 468, size: 10, font: mono });
    await savePdf("16-english-document", "english", doc, {
      expectedText: "Developer Quickstart Guide This guide explains how client-side document conversion preserves semantic formatting without uploading files. Important Note: -12.5 degrees is a negative number, not a bullet list. Checklist - Top level item one - Nested child detail - Top level item two Example Snippet const mode = \"local-first\"; console.log(mode);",
      expectedHeadings: ["Developer Quickstart Guide", "Checklist", "Example Snippet"],
      expectedLists: 3,
      expectedNumbers: ["-12.5"],
    });
  }

  // 17 Repeating headers and footers (4 pages)
  {
    const doc = await PDFDocument.create();
    const f = await doc.embedFont(StandardFonts.Helvetica);
    const b = await doc.embedFont(StandardFonts.HelveticaBold);
    for (let i = 1; i <= 4; i++) {
      const p = doc.addPage([612, 792]);
      addHeaderFooter(p, f, "ACME ANNUAL REPORT 2026", "Confidential — Internal Use Only", i, 4);
      p.drawText(`Chapter ${i}: Operational Highlights`, { x: 50, y: 710, size: 18, font: b });
      p.drawText(`During phase ${i}, our engineering group completed milestone ${i * 10} on schedule.`, { x: 50, y: 676, size: 11.5, font: f });
      p.drawText("Customer satisfaction remained high throughout the reporting quarter.", { x: 50, y: 658, size: 11.5, font: f });
    }
    await savePdf("17-headers-footers", "headers-footers", doc, {
      expectedText: "Chapter 1: Operational Highlights During phase 1, our engineering group completed milestone 10 on schedule. Chapter 2: Operational Highlights During phase 2, our engineering group completed milestone 20 on schedule. Chapter 3: Operational Highlights During phase 3, our engineering group completed milestone 30 on schedule. Chapter 4: Operational Highlights During phase 4, our engineering group completed milestone 40 on schedule.",
      forbiddenSubstrings: ["ACME ANNUAL REPORT 2026", "Confidential — Internal Use Only"],
      expectedHeadings: ["Chapter 1:", "Chapter 2:", "Chapter 3:", "Chapter 4:"],
      expectedNumbers: ["10", "20", "30", "40"],
    });
  }

  // 18 Rotated low-contrast scan
  {
    const png = renderRasterPng("scan-rotated.png", 900, 900, [
      { text: "Rotated Scan Notice", x: 180, y: 540, size: 38, bold: true },
      { text: "Reference Code: INV-9942", x: 180, y: 465, size: 30 },
      { text: "Amount Due: 450000", x: 180, y: 405, size: 30 },
    ], { bg: [0.92, 0.92, 0.92], fg: [0.28, 0.28, 0.28], rotationDeg: 90 });
    const doc = await PDFDocument.create();
    const p = doc.addPage([612, 612]);
    p.drawImage(await doc.embedPng(png), { x: 0, y: 0, width: 612, height: 612 });
    await savePdf("18-rotated-lowres-scan", "rotated-scan", doc, {
      expectedText: "Rotated Scan Notice Reference Code: INV-9942 Amount Due: 450000",
      expectedNumbers: ["9942", "450000"],
      requiresOcr: true,
    });
  }

  // 19 Large 30-page PDF
  {
    const doc = await PDFDocument.create();
    const f = await doc.embedFont(StandardFonts.Helvetica);
    const b = await doc.embedFont(StandardFonts.HelveticaBold);
    for (let i = 1; i <= 30; i++) {
      const p = doc.addPage([612, 792]);
      addHeaderFooter(p, f, "ENTERPRISE SPECIFICATION v2.0", "Internal Engineering Archive", i, 30);
      p.drawText(`Section ${i}: Module Details`, { x: 50, y: 716, size: 17, font: b });
      for (let line = 0; line < 14; line++) {
        p.drawText(`Paragraph ${line + 1} on page ${i} documents throughput metrics and memory bounds cleanly.`, { x: 50, y: 682 - line * 18, size: 10.5, font: f });
      }
      if (i % 5 === 0) {
        drawBorderedTable(p, f, b, 50, 410, [160, 140, 120], 24, [
          ["Metric", "Target", "Measured"],
          [`Latency P95 (p${i})`, "50 ms", `${20 + i} ms`],
          [`Memory (p${i})`, "250 MB", `${80 + i} MB`],
        ], { rightCols: [1, 2] });
      }
    }
    await savePdf("19-large-30-pages", "large-pdf", doc, {
      expectedPageCount: 30,
      forbiddenSubstrings: ["ENTERPRISE SPECIFICATION v2.0", "Internal Engineering Archive"],
      expectedNumbers: ["50", "85", "110"],
    });
  }

  // 20 Corrupted PDF
  {
    const bad = Buffer.from("%PDF-1.7\n1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\nTRUNCATED_CORRUPT_DATA", "utf8");
    fs.writeFileSync(path.join(OUT_DIR, "20-corrupted.pdf"), bad);
    groundTruth.push({ id: "20-corrupted", filename: "20-corrupted.pdf", category: "corrupted", bytes: bad.length, expectError: "parseError" });
    console.log(`Generated 20-corrupted.pdf (${bad.length} bytes)`);
  }

  // 21 Encrypted PDF stub (standard /Encrypt trailer triggers PasswordException in PDF.js)
  {
    const enc = Buffer.from(
      "%PDF-1.4\n" +
      "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n" +
      "2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n" +
      "3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] >>\nendobj\n" +
      "4 0 obj\n<< /Filter /Standard /V 1 /R 2 /O <" + "AA".repeat(32) + "> /U <" + "BB".repeat(32) + "> /P -4 >>\nendobj\n" +
      "xref\n0 5\n0000000000 65535 f \n0000000009 00000 n \n0000000058 00000 n \n0000000115 00000 n \n0000000183 00000 n \n" +
      "trailer\n<< /Size 5 /Root 1 0 R /Encrypt 4 0 R /ID [<" + "11".repeat(16) + "> <" + "22".repeat(16) + ">] >>\n" +
      "startxref\n320\n%%EOF\n",
      "ascii"
    );
    fs.writeFileSync(path.join(OUT_DIR, "21-encrypted.pdf"), enc);
    groundTruth.push({ id: "21-encrypted", filename: "21-encrypted.pdf", category: "encrypted", bytes: enc.length, expectError: "password" });
    console.log(`Generated 21-encrypted.pdf (${enc.length} bytes)`);
  }

  fs.writeFileSync(path.join(OUT_DIR, "ground-truth.json"), JSON.stringify(groundTruth, null, 2));
  fs.rmSync(TMP_DIR, { recursive: true, force: true });
  console.log(`\nDone! Generated ${groundTruth.length} fixtures in ${OUT_DIR}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
