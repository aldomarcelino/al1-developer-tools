import type { PDFDocumentProxy, PDFPageProxy } from "pdfjs-dist";
import type { OcrLanguage, OcrWorkerSession } from "@/lib/ocr/tesseract-ocr";
import {
  computeDocumentBodyFontSize,
  detectRepeatingFurniture,
  buildPageMarkdown,
} from "./layout-analyzer.ts";
import {
  extractPageGeometry,
  renderVisualRegionPng,
  type ExtractedAsset,
  type PageClassification,
  type ParsedPageGeometry,
} from "./pdf-geometry.ts";
import { mergeMultipageTableMarkdown } from "./table-extractor.ts";
import type { PageOcrResult } from "./pdf-ocr-bridge.ts";

export type { ExtractedAsset, PageClassification };

export interface PdfToMarkdownOptions {
  includePageDividers: boolean;
  includePageHeaders: boolean;
  headingDetection: boolean;
  detectLists: boolean;
  detectLinks: boolean;
  detectCodeBlocks: boolean;
  preserveLineBreaks: boolean;
  detectTables?: boolean;
  removeHeadersFooters?: boolean;
  extractImages?: boolean;
  ocrImages?: boolean;
  enableOcr?: boolean;
  ocrLanguage?: OcrLanguage;
}

export const PDF_MD_LIMITS = {
  maxFileSize: 50 * 1024 * 1024, // 50 MB
  maxPagesNotice: 300,
  defaultOptions: {
    includePageDividers: true,
    includePageHeaders: false,
    headingDetection: true,
    detectLists: true,
    detectLinks: true,
    detectCodeBlocks: true,
    preserveLineBreaks: false,
    detectTables: true,
    removeHeadersFooters: true,
    extractImages: true,
    ocrImages: false,
    enableOcr: false,
    ocrLanguage: "ind+eng" as OcrLanguage,
  } satisfies PdfToMarkdownOptions,
} as const;

export interface ConversionProgress {
  status: "idle" | "parsing" | "ocr" | "converting" | "done" | "error";
  message: string;
  percent: number;
  current: number;
  total: number;
}

export interface PageWarning {
  pageNumber: number;
  kind: "scanned" | "lowConfidence" | "ocrFailed";
  confidence?: number;
}

export interface ExtractedPage {
  pageNumber: number;
  markdown: string;
  wordCount: number;
  characterCount: number;
  hasText: boolean;
  classification: PageClassification;
  ocrUsed: boolean;
  ocrConfidence: number | null;
  tablesCount: number;
  htmlTablesCount: number;
  imagesCount: number;
}

export interface PdfMarkdownResult {
  markdown: string;
  totalPages: number;
  totalWords: number;
  totalCharacters: number;
  readingTimeMinutes: number;
  pages: ExtractedPage[];
  hasScannedPages: boolean;
  ocrPagesCount: number;
  tablesCount: number;
  htmlTablesCount: number;
  assets: ExtractedAsset[];
  warnings: PageWarning[];
}

export type OcrPageHook = (params: {
  page: PDFPageProxy;
  pageNumber: number;
  language: OcrLanguage;
  onProgress: (ratio: number) => void;
  signal?: AbortSignal;
}) => Promise<PageOcrResult>;

export type OcrImageHook = (params: {
  bytes: Uint8Array;
  mime: string;
  pageNumber: number;
  language: OcrLanguage;
  onProgress: (ratio: number) => void;
  signal?: AbortSignal;
}) => Promise<PageOcrResult>;

export interface ExtractMarkdownHooks {
  onProgress?: (progress: ConversionProgress) => void;
  signal?: AbortSignal;
  opsEnum?: Record<string, number>;
  ocrPage?: OcrPageHook;
  ocrImage?: OcrImageHook;
}

/**
 * Validates selected PDF file format and size limits.
 */
export function validatePdfFile(file: File): { valid: boolean; error?: string } {
  const isPdfExtension = /\.pdf$/i.test(file.name);
  const isPdfMime = file.type === "application/pdf" || file.type === "";

  if (!isPdfExtension && !isPdfMime) {
    return {
      valid: false,
      error: "Please select a valid PDF file (.pdf).",
    };
  }

  if (file.size <= 0) {
    return {
      valid: false,
      error: "The selected file is empty. Please choose a valid PDF.",
    };
  }

  if (file.size > PDF_MD_LIMITS.maxFileSize) {
    return {
      valid: false,
      error: `File size exceeds the 50 MB limit (${(file.size / (1024 * 1024)).toFixed(1)} MB).`,
    };
  }

  return { valid: true };
}

/**
 * Formats bytes into a readable file size string.
 */
export function formatFileSize(bytes: number): string {
  if (bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  const size = bytes / Math.pow(1024, i);
  return `${size.toFixed(size < 10 && i > 0 ? 1 : 0)} ${units[i]}`;
}

/**
 * Cleans the base name and appends the markdown extension (.md).
 */
export function sanitizeMarkdownFilename(originalName: string): string {
  const stripped = originalName.replace(/\.pdf$/i, "").trim();
  const safeName = stripped.replace(/[^a-zA-Z0-9_\-. ]/g, "_") || "converted_document";
  return `${safeName}.md`;
}

/**
 * Dynamically loads pdfjs-dist on client side and configures the local worker.
 */
export async function getPdfJs() {
  const pdfjs = await import("pdfjs-dist");
  if (typeof window !== "undefined" && !pdfjs.GlobalWorkerOptions.workerSrc) {
    const origin = window.location.origin;
    pdfjs.GlobalWorkerOptions.workerSrc = new URL(
      "/pdf.worker.min.mjs",
      origin
    ).toString();
  }
  return pdfjs;
}

/**
 * Hybrid PDF → Markdown extraction pipeline:
 * 1) Per-page geometry extraction (text + resolved fonts + vector rules + visual regions + annotations)
 * 2) Document-wide analysis (running headers/footers + median body font size)
 * 3) Selective OCR for scanned / image-only pages (lazy-loaded worker reused across pages)
 * 4) Table detection (bordered + merged-cell HTML fallback + borderless) & multi-column reading order
 * 5) Multi-page table continuation merging + embedded asset/caption pairing
 */
export async function extractMarkdownFromPdf(
  pdfDoc: PDFDocumentProxy,
  options: PdfToMarkdownOptions,
  onProgressOrHooks?: ((progress: ConversionProgress) => void) | ExtractMarkdownHooks
): Promise<PdfMarkdownResult> {
  const hooks: ExtractMarkdownHooks =
    typeof onProgressOrHooks === "function"
      ? { onProgress: onProgressOrHooks }
      : (onProgressOrHooks ?? {});
  const { onProgress, signal } = hooks;
  const totalPages = pdfDoc.numPages;

  // Resolve PDF.js OPS constants without forcing top-level import on Node/browser bundles.
  let opsEnum = hooks.opsEnum;
  if (!opsEnum) {
    const pdfjs = await getPdfJs();
    opsEnum = pdfjs.OPS as unknown as Record<string, number>;
  }

  // Pass 1: Extract geometry & classify each page.
  const geometries: ParsedPageGeometry[] = [];
  for (let pageNum = 1; pageNum <= totalPages; pageNum++) {
    signal?.throwIfAborted();
    onProgress?.({
      status: "parsing",
      message: `Analyzing page ${pageNum} of ${totalPages}...`,
      percent: Math.round((pageNum / totalPages) * 35),
      current: pageNum,
      total: totalPages,
    });
    const page = await pdfDoc.getPage(pageNum);
    const geom = await extractPageGeometry(page, opsEnum);
    geometries.push(geom);
    // Keep pages light during analysis pass.
    if (typeof page.cleanup === "function") page.cleanup();
  }

  // Pass 2: Document-wide font & repeating header/footer detection.
  const bodyFontSize = computeDocumentBodyFontSize(geometries);
  const repeatedFurniture =
    options.removeHeadersFooters !== false
      ? detectRepeatingFurniture(geometries)
      : new Set<string>();
  const multiPage = totalPages >= 2;

  // Lazy OCR session (created only if at least one scanned page or image needs OCR).
  let ocrSession: OcrWorkerSession | null = null;
  let ocrBridgeFn: typeof import("./pdf-ocr-bridge").ocrPdfPageBrowser | null = null;
  let ocrImageBridgeFn: typeof import("./pdf-ocr-bridge").ocrImageBytesBrowser | null =
    null;
  const enableOcr = Boolean(options.enableOcr);
  const ocrImages = Boolean(options.ocrImages);
  const ocrLanguage: OcrLanguage = options.ocrLanguage ?? "ind+eng";

  const pages: ExtractedPage[] = [];
  const rawPageMarkdowns: string[] = [];
  const assets: ExtractedAsset[] = [];
  const warnings: PageWarning[] = [];
  let hasScannedPages = false;
  let ocrPagesCount = 0;
  let totalTables = 0;
  let totalHtmlTables = 0;

  try {
    for (let i = 0; i < geometries.length; i++) {
      signal?.throwIfAborted();
      const geom = geometries[i];
      const pageNum = geom.pageNumber;
      const basePercent = 35 + Math.round((i / totalPages) * 60);

      let pageMarkdown = "";
      let ocrUsed = false;
      let ocrConfidence: number | null = null;
      let tablesCount = 0;
      let htmlTablesCount = 0;
      let imagesCount = 0;

      const needsOcr =
        geom.classification === "scanned" ||
        (geom.classification === "mixed" && geom.items.length < 10);

      if (needsOcr) {
        hasScannedPages = true;
      }

      if (needsOcr && (enableOcr || hooks.ocrPage)) {
        onProgress?.({
          status: "ocr",
          message: `Running OCR on page ${pageNum} of ${totalPages}...`,
          percent: basePercent,
          current: pageNum,
          total: totalPages,
        });
        const page = await pdfDoc.getPage(pageNum);
        try {
          let ocrRes: PageOcrResult;
          if (hooks.ocrPage) {
            ocrRes = await hooks.ocrPage({
              page,
              pageNumber: pageNum,
              language: ocrLanguage,
              signal,
              onProgress: (ratio) =>
                onProgress?.({
                  status: "ocr",
                  message: `Running OCR on page ${pageNum} of ${totalPages}...`,
                  percent: Math.min(
                    95,
                    basePercent + Math.round((ratio * 55) / totalPages)
                  ),
                  current: pageNum,
                  total: totalPages,
                }),
            });
          } else {
            if (!ocrSession || !ocrBridgeFn) {
              const [{ OcrWorkerSession: Session }, bridge] = await Promise.all([
                import("@/lib/ocr/tesseract-ocr"),
                import("./pdf-ocr-bridge"),
              ]);
              ocrSession = new Session();
              ocrBridgeFn = bridge.ocrPdfPageBrowser;
            }
            ocrRes = await ocrBridgeFn(
              page,
              ocrSession,
              ocrLanguage,
              (ratio) =>
                onProgress?.({
                  status: "ocr",
                  message: `Running OCR on page ${pageNum} of ${totalPages}...`,
                  percent: Math.min(
                    95,
                    basePercent + Math.round((ratio * 55) / totalPages)
                  ),
                  current: pageNum,
                  total: totalPages,
                }),
              signal
            );
          }
          pageMarkdown = ocrRes.text;
          ocrUsed = true;
          ocrConfidence = ocrRes.confidence;
          if (pageMarkdown.trim()) ocrPagesCount++;
          if (ocrRes.lowConfidence) {
            warnings.push({
              pageNumber: pageNum,
              kind: "lowConfidence",
              confidence: ocrRes.confidence ?? undefined,
            });
          }
        } catch (err) {
          signal?.throwIfAborted();
          warnings.push({ pageNumber: pageNum, kind: "ocrFailed" });
          pageMarkdown = "";
          void err;
        } finally {
          if (typeof page.cleanup === "function") page.cleanup();
        }
      } else {
        onProgress?.({
          status: "converting",
          message: `Converting page ${pageNum} of ${totalPages}...`,
          percent: basePercent,
          current: pageNum,
          total: totalPages,
        });

        // Build asset filenames & optionally render extracted images/charts in browser.
        const assetPathByVisualId = new Map<string, string>();
        const assetOcrByVisualId = new Map<string, string>();
        const significantVisuals = geom.visuals.filter(
          (v) =>
            !(
              v.kind === "image" &&
              v.coverageRatio >= 0.65 &&
              geom.classification === "scanned"
            ) &&
            v.width >= 40 &&
            v.height >= 30
        );

        let pdfPageForAssets: PDFPageProxy | null = null;
        if (
          options.extractImages !== false &&
          significantVisuals.length > 0 &&
          typeof document !== "undefined"
        ) {
          pdfPageForAssets = await pdfDoc.getPage(pageNum);
        }

        try {
          for (let vi = 0; vi < significantVisuals.length; vi++) {
            signal?.throwIfAborted();
            const vis = significantVisuals[vi];
            const filename = `assets/page-${pageNum}-${vis.kind}-${vi + 1}.png`;
            assetPathByVisualId.set(vis.id, filename);
            if (pdfPageForAssets) {
              const rendered = await renderVisualRegionPng(pdfPageForAssets, vis);
              if (rendered) {
                let assetOcrText: string | undefined;
                let assetOcrConf: number | null | undefined;
                if (ocrImages || hooks.ocrImage) {
                  onProgress?.({
                    status: "ocr",
                    message: `Reading text in image ${vi + 1} on page ${pageNum}...`,
                    percent: basePercent,
                    current: pageNum,
                    total: totalPages,
                  });
                  try {
                    let imgRes: PageOcrResult;
                    if (hooks.ocrImage) {
                      imgRes = await hooks.ocrImage({
                        bytes: rendered.bytes,
                        mime: "image/png",
                        pageNumber: pageNum,
                        language: ocrLanguage,
                        signal,
                        onProgress: () => {},
                      });
                    } else {
                      if (!ocrSession || !ocrImageBridgeFn) {
                        const [{ OcrWorkerSession: Session }, bridge] = await Promise.all(
                          [import("@/lib/ocr/tesseract-ocr"), import("./pdf-ocr-bridge")]
                        );
                        ocrSession ??= new Session();
                        ocrImageBridgeFn = bridge.ocrImageBytesBrowser;
                      }
                      imgRes = await ocrImageBridgeFn(
                        rendered.bytes,
                        "image/png",
                        ocrSession,
                        ocrLanguage,
                        () => {},
                        signal
                      );
                    }
                    if (imgRes.text) {
                      assetOcrText = imgRes.text;
                      assetOcrConf = imgRes.confidence;
                      assetOcrByVisualId.set(vis.id, imgRes.text);
                    }
                  } catch {
                    signal?.throwIfAborted();
                  }
                }
                assets.push({
                  id: vis.id,
                  pageNumber: pageNum,
                  filename,
                  alt:
                    vis.kind === "chart"
                      ? `Chart on page ${pageNum}`
                      : `Image on page ${pageNum}`,
                  mime: "image/png",
                  bytes: rendered.bytes,
                  width: rendered.width,
                  height: rendered.height,
                  topY: vis.top,
                  ocrText: assetOcrText,
                  ocrConfidence: assetOcrConf,
                });
              }
            }
          }
        } finally {
          if (pdfPageForAssets && typeof pdfPageForAssets.cleanup === "function") {
            pdfPageForAssets.cleanup();
          }
        }

        const built = buildPageMarkdown(
          geom,
          bodyFontSize,
          repeatedFurniture,
          multiPage,
          options,
          assetPathByVisualId,
          assetOcrByVisualId
        );
        pageMarkdown = built.markdown;
        tablesCount = built.tablesCount;
        htmlTablesCount = built.htmlTablesCount;
        imagesCount = built.imagesCount;

        if (needsOcr && !enableOcr) {
          warnings.push({ pageNumber: pageNum, kind: "scanned" });
        }
      }

      totalTables += tablesCount;
      totalHtmlTables += htmlTablesCount;

      rawPageMarkdowns.push(pageMarkdown);

      const words = pageMarkdown
        .trim()
        .split(/\s+/)
        .filter((w) => w.length > 0).length;

      pages.push({
        pageNumber: pageNum,
        markdown: pageMarkdown,
        wordCount: words,
        characterCount: pageMarkdown.length,
        hasText: words > 0,
        classification: geom.classification,
        ocrUsed,
        ocrConfidence,
        tablesCount,
        htmlTablesCount,
        imagesCount,
      });
    }
  } finally {
    await ocrSession?.dispose().catch(() => {});
  }

  // Merge multi-page table continuations cleanly when enabled.
  const mergedPages =
    options.detectTables !== false
      ? mergeMultipageTableMarkdown(rawPageMarkdowns)
      : rawPageMarkdowns;

  // Update per-page markdown after table merging.
  for (let i = 0; i < pages.length; i++) {
    pages[i].markdown = mergedPages[i];
    pages[i].wordCount = mergedPages[i]
      .trim()
      .split(/\s+/)
      .filter((w) => w.length > 0).length;
    pages[i].characterCount = mergedPages[i].length;
    pages[i].hasText = pages[i].wordCount > 0;
  }

  const pageSegments: string[] = [];
  for (const p of pages) {
    if (!p.markdown.trim()) continue;
    let seg = "";
    if (options.includePageHeaders) {
      seg += `<!-- Page ${p.pageNumber} -->\n\n`;
    }
    seg += p.markdown;
    pageSegments.push(seg);
  }

  const divider = options.includePageDividers ? "\n\n---\n\n" : "\n\n";
  const fullMarkdown = pageSegments.join(divider);
  const totalWords = pages.reduce((s, p) => s + p.wordCount, 0);
  const totalCharacters = fullMarkdown.length;
  const readingTimeMinutes = Math.max(1, Math.round(totalWords / 200));

  onProgress?.({
    status: "done",
    message: "Conversion complete.",
    percent: 100,
    current: totalPages,
    total: totalPages,
  });

  return {
    markdown: fullMarkdown,
    totalPages,
    totalWords,
    totalCharacters,
    readingTimeMinutes,
    pages,
    hasScannedPages,
    ocrPagesCount,
    tablesCount: totalTables,
    htmlTablesCount: totalHtmlTables,
    assets,
    warnings,
  };
}
