import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { getDocument, OPS, PasswordException } from "pdfjs-dist/legacy/build/pdf.mjs";
import {
  extractMarkdownFromPdf,
  PDF_MD_LIMITS,
} from "../features/pdf-to-markdown/lib/pdf-to-markdown.ts";

const FIXTURES_DIR = path.resolve("scripts/fixtures/pdf-to-markdown");
const TRUTH = JSON.parse(
  fs.readFileSync(path.join(FIXTURES_DIR, "ground-truth.json"), "utf8")
);
const MODE = process.argv[2] || "baseline";
const WITH_OCR = process.argv.includes("--ocr");
const REPORT_OUT = path.join(FIXTURES_DIR, `benchmark-${MODE}.json`);
const SAMPLES_DIR = path.join(FIXTURES_DIR, `outputs-${MODE}`);
fs.mkdirSync(SAMPLES_DIR, { recursive: true });

// Minimal pure-Node PNG encoder for RGB/RGBA/Gray raw PDF image bytes (for --ocr benchmark).
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0);
  }
  return (c ^ 0xffffffff) >>> 0;
}
function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, "ascii");
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crc]);
}
function encodeRawImageToPng(img) {
  const { width, height, data } = img;
  const bpp = Math.round(data.length / (width * height));
  const colorType = bpp === 4 ? 6 : bpp === 3 ? 2 : 0;
  const rowLen = width * bpp;
  const raw = Buffer.alloc((rowLen + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (rowLen + 1)] = 0;
    Buffer.from(data.buffer, data.byteOffset + y * rowLen, rowLen).copy(
      raw,
      y * (rowLen + 1) + 1
    );
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = colorType;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  return Buffer.concat([
    sig,
    pngChunk("IHDR", ihdr),
    pngChunk("IDAT", zlib.deflateSync(raw, { level: 3 })),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
}
async function extractLargestImagePng(page) {
  const ol = await page.getOperatorList();
  let best = null;
  for (let i = 0; i < ol.fnArray.length; i++) {
    if (ol.fnArray[i] === OPS.paintImageXObject) {
      const name = ol.argsArray[i][0];
      const obj = await new Promise((resolve) => {
        page.objs.get(name, (val) => resolve(val));
      });
      if (obj?.data && obj.width && obj.height) {
        if (!best || obj.width * obj.height > best.width * best.height) {
          best = obj;
        }
      }
    }
  }
  return best ? encodeRawImageToPng(best) : null;
}

function normalizeText(str) {
  return String(str || "")
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/[`*_#|>~\[\]]+/g, " ")
    .replace(/^\s*[-+]\s+/gm, " ")
    .replace(/^\s*-{3,}\s*$/gm, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

function editDistance(a, b) {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  let prev = new Array(n + 1);
  let curr = new Array(n + 1);
  for (let j = 0; j <= n; j++) prev[j] = j;
  for (let i = 1; i <= m; i++) {
    curr[0] = i;
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
    }
    [prev, curr] = [curr, prev];
  }
  return prev[n];
}

function computeCer(expected, actual) {
  const e = normalizeText(expected);
  const a = normalizeText(actual);
  if (!e) return 0;
  // Cap for very long strings to keep benchmark fast.
  const eSlice = e.slice(0, 1200);
  const aSlice = a.slice(0, 1200);
  return Math.min(1, editDistance(eSlice, aSlice) / eSlice.length);
}

function computeWer(expected, actual) {
  const e = normalizeText(expected).split(" ").filter(Boolean);
  const a = normalizeText(actual).split(" ").filter(Boolean);
  if (!e.length) return 0;
  return Math.min(1, editDistance(e, a) / e.length);
}

function countMarkdownTables(md) {
  return (md.match(/^\|.+\|\s*\n\|[\s:|\-]+\|/gm) ?? []).length;
}

function countHtmlTables(md) {
  return (md.match(/<table[\s>][\s\S]*?<\/table>/gi) ?? []).length;
}

function countImages(md) {
  return (md.match(/!\[[^\]]*\]\([^)]+\)/g) ?? []).length;
}

async function run() {
  let ocrWorker = null;
  if (WITH_OCR) {
    const { createWorker, OEM } = await import("tesseract.js");
    ocrWorker = await createWorker("ind+eng", OEM.LSTM_ONLY, {
      langPath: path.resolve("public/vendor/pdf-to-word-ocr-7.0.0"),
      gzip: true,
      cacheMethod: "none",
    });
    await ocrWorker.setParameters({ user_defined_dpi: "300" });
  }

  const ocrPageHook = ocrWorker
    ? async ({ page }) => {
        const png = await extractLargestImagePng(page);
        if (!png) return { text: "", confidence: null, lowConfidence: false };
        const res = await ocrWorker.recognize(png, { rotateAuto: true });
        const text = (res.data.text ?? "")
          .replace(/\r\n?/g, "\n")
          .split("\n")
          .map((l) => l.replace(/[ \t]+$/g, ""))
          .join("\n")
          .replace(/\n{3,}/g, "\n\n")
          .trim();
        const confidence = Math.round(res.data.confidence ?? 0);
        return { text, confidence, lowConfidence: confidence < 62 };
      }
    : undefined;

  const results = [];
  console.log(`\nRunning PDF→Markdown benchmark [${MODE}]${WITH_OCR ? " (+OCR)" : ""} across ${TRUTH.length} fixtures...\n`);
  console.log(
    "Fixture".padEnd(30) +
      "CER".padEnd(8) +
      "WER".padEnd(8) +
      "Ord".padEnd(7) +
      "Hdg".padEnd(7) +
      "Num".padEnd(7) +
      "Tbl".padEnd(10) +
      "Img".padEnd(6) +
      "HF".padEnd(5) +
      "Time"
  );
  console.log("-".repeat(98));

  for (const spec of TRUTH) {
    const filePath = path.join(FIXTURES_DIR, spec.filename);
    const bytes = new Uint8Array(fs.readFileSync(filePath));
    const t0 = performance.now();
    const mem0 = process.memoryUsage().heapUsed;

    let md = "";
    let errorKind = null;
    let extractedResult = null;
    let task = null;

    try {
      task = getDocument({ data: bytes, verbosity: 0 });
      const pdfDoc = await task.promise;
      extractedResult = await extractMarkdownFromPdf(
        pdfDoc,
        {
          ...PDF_MD_LIMITS.defaultOptions,
          includePageDividers: true,
          enableOcr: WITH_OCR,
        },
        { opsEnum: OPS, ocrPage: ocrPageHook }
      );
      md = extractedResult.markdown;
    } catch (err) {
      if (err instanceof PasswordException || err?.code === "password") {
        errorKind = "password";
      } else {
        errorKind = "parseError";
      }
    } finally {
      await task?.destroy?.().catch(() => {});
    }

    const elapsedMs = Math.round(performance.now() - t0);
    const memDeltaMb = Number(
      ((process.memoryUsage().heapUsed - mem0) / (1024 * 1024)).toFixed(2)
    );

    fs.writeFileSync(path.join(SAMPLES_DIR, `${spec.id}.md`), md || `<!-- ERROR: ${errorKind} -->\n`);

    const entry = {
      id: spec.id,
      category: spec.category,
      bytes: spec.bytes,
      elapsedMs,
      memDeltaMb,
      errorKind,
      hasScannedPages: extractedResult?.hasScannedPages ?? false,
      totalWords: extractedResult?.totalWords ?? 0,
      mdTables: countMarkdownTables(md),
      htmlTables: countHtmlTables(md),
      images: countImages(md),
      cer: null,
      wer: null,
      orderPass: null,
      headingsPass: null,
      numbersPass: null,
      tableCellsPass: null,
      captionsPass: null,
      headersClean: null,
      errorMatch: null,
    };

    if (spec.expectError) {
      entry.errorMatch = errorKind === spec.expectError;
      console.log(
        spec.id.padEnd(30) +
          (entry.errorMatch ? `ERR_OK (${errorKind})` : `ERR_FAIL (${errorKind} != ${spec.expectError})`).padEnd(58) +
          `${elapsedMs}ms`
      );
      results.push(entry);
      continue;
    }

    if (spec.expectedText) {
      entry.cer = Number((computeCer(spec.expectedText, md) * 100).toFixed(1));
      entry.wer = Number((computeWer(spec.expectedText, md) * 100).toFixed(1));
    }

    if (spec.expectedOrder?.length) {
      const lower = md.toLowerCase();
      let passed = 0;
      for (const [a, b] of spec.expectedOrder) {
        const ia = lower.indexOf(a.toLowerCase());
        const ib = lower.indexOf(b.toLowerCase());
        if (ia >= 0 && ib >= 0 && ia < ib) passed++;
      }
      entry.orderPass = `${passed}/${spec.expectedOrder.length}`;
    }

    if (spec.expectedHeadings?.length) {
      const headingLines = md
        .split("\n")
        .filter((l) => /^#{1,6}\s+/.test(l.trim()))
        .map((l) => l.toLowerCase());
      let passed = 0;
      for (const h of spec.expectedHeadings) {
        if (headingLines.some((line) => line.includes(h.toLowerCase()))) passed++;
      }
      entry.headingsPass = `${passed}/${spec.expectedHeadings.length}`;
    }

    if (spec.expectedNumbers?.length) {
      const passed = spec.expectedNumbers.filter((n) => md.includes(n)).length;
      entry.numbersPass = `${passed}/${spec.expectedNumbers.length}`;
    }

    if (spec.expectedTableCells?.length) {
      const lower = md.toLowerCase();
      const passed = spec.expectedTableCells.filter((c) => lower.includes(c.toLowerCase())).length;
      entry.tableCellsPass = `${passed}/${spec.expectedTableCells.length}`;
    }

    if (spec.expectedCaptions?.length) {
      const lower = md.toLowerCase();
      const passed = spec.expectedCaptions.filter((c) => lower.includes(c.toLowerCase())).length;
      entry.captionsPass = `${passed}/${spec.expectedCaptions.length}`;
    }

    if (spec.forbiddenSubstrings?.length) {
      entry.headersClean = spec.forbiddenSubstrings.every((s) => !md.includes(s));
    }

    const tblStr = spec.expectMarkdownTable
      ? `md:${entry.mdTables}`
      : spec.expectHtmlTable
        ? `html:${entry.htmlTables}`
        : `${entry.mdTables + entry.htmlTables}`;

    console.log(
      spec.id.padEnd(30) +
        (entry.cer !== null ? `${entry.cer}%` : "-").padEnd(8) +
        (entry.wer !== null ? `${entry.wer}%` : "-").padEnd(8) +
        (entry.orderPass ?? "-").padEnd(7) +
        (entry.headingsPass ?? "-").padEnd(7) +
        (entry.numbersPass ?? "-").padEnd(7) +
        tblStr.padEnd(10) +
        String(entry.images).padEnd(6) +
        (entry.headersClean === null ? "-" : entry.headersClean ? "OK" : "DIRTY").padEnd(5) +
        `${elapsedMs}ms`
    );

    results.push(entry);
  }

  await ocrWorker?.terminate?.().catch(() => {});

  const textDocs = results.filter((r) => r.cer !== null);
  const avgCer = Number(
    (textDocs.reduce((s, r) => s + r.cer, 0) / Math.max(1, textDocs.length)).toFixed(1)
  );
  const avgWer = Number(
    (textDocs.reduce((s, r) => s + r.wer, 0) / Math.max(1, textDocs.length)).toFixed(1)
  );
  const totalTimeMs = results.reduce((s, r) => s + r.elapsedMs, 0);

  console.log("-".repeat(98));
  console.log(`Summary [${MODE}]: Avg CER=${avgCer}% | Avg WER=${avgWer}% | Total Time=${totalTimeMs}ms | Docs=${results.length}`);

  fs.writeFileSync(
    REPORT_OUT,
    JSON.stringify({ mode: MODE, avgCer, avgWer, totalTimeMs, results }, null, 2)
  );
  console.log(`Saved report to ${REPORT_OUT}`);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
