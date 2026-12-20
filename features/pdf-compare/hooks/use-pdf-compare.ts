"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { validatePdfFile } from "@/lib/pdf/validate-file";
import { matchDocumentPages } from "../lib/page-matcher";
import {
  extractPageTextData,
  getScaleForQuality,
  loadPdfDocument,
  renderPageToCanvas,
  renderThumbnailDataUrl,
  type PdfJsDoc,
} from "../lib/pdf-loader";
import { computeTextDiff } from "../lib/text-diff";
import { detectRepeatedEdgeLines, normalizePageText } from "../lib/text-normalizer";
import { computePixelDiff } from "../lib/visual-diff";
import {
  DEFAULT_COMPARE_SETTINGS,
  type CompareSettings,
  type ComparisonSummary,
  type DetectedChange,
  type PagePair,
  type PageTextData,
  type PdfFileMeta,
  type ProcessingProgress,
} from "../types";

export type DocumentSide = "A" | "B";

const MAX_RENDER_CACHE = 16;

function parsePageRange(spec: string, totalPages: number): Set<number> | null {
  const trimmed = spec.trim();
  if (!trimmed) return null;
  const set = new Set<number>();
  for (const part of trimmed.split(",")) {
    const p = part.trim();
    if (!p) continue;
    const range = p.match(/^(\d+)\s*-\s*(\d+)$/);
    if (range) {
      const start = Math.max(1, Number(range[1]));
      const end = Math.min(totalPages, Number(range[2]));
      for (let i = start; i <= end; i++) set.add(i);
    } else if (/^\d+$/.test(p)) {
      const n = Number(p);
      if (n >= 1 && n <= totalPages) set.add(n);
    }
  }
  return set.size ? set : null;
}

function destroyPdfDoc(doc: PdfJsDoc | null | undefined) {
  if (doc && typeof (doc as { destroy?: unknown }).destroy === "function") {
    void doc.destroy();
  }
}

export function usePdfCompare() {
  const [metaA, setMetaA] = useState<PdfFileMeta | null>(null);
  const [metaB, setMetaB] = useState<PdfFileMeta | null>(null);
  const [settings, setSettings] = useState<CompareSettings>(DEFAULT_COMPARE_SETTINGS);
  const [progress, setProgress] = useState<ProcessingProgress>({
    stage: "idle",
    current: 0,
    total: 0,
  });
  const [error, setError] = useState("");
  const [passwordNeeded, setPasswordNeeded] = useState<{
    side: DocumentSide;
    file: File;
  } | null>(null);

  const [pairs, setPairs] = useState<PagePair[]>([]);
  const [changes, setChanges] = useState<DetectedChange[]>([]);
  const [summary, setSummary] = useState<ComparisonSummary | null>(null);

  const docARef = useRef<PdfJsDoc | null>(null);
  const docBRef = useRef<PdfJsDoc | null>(null);
  const pagesARef = useRef<PageTextData[]>([]);
  const pagesBRef = useRef<PageTextData[]>([]);
  const runIdRef = useRef(0);
  const renderCacheRef = useRef<Map<string, HTMLCanvasElement>>(new Map());

  const clearRenderCache = useCallback(() => {
    renderCacheRef.current.clear();
  }, []);

  useEffect(() => {
    const activeRunId = runIdRef;
    return () => {
      activeRunId.current++;
      destroyPdfDoc(docARef.current);
      destroyPdfDoc(docBRef.current);
      clearRenderCache();
    };
  }, [clearRenderCache]);

  const getCachedPageCanvas = useCallback(
    async (
      side: DocumentSide,
      pageNumber: number,
      scale: number
    ): Promise<HTMLCanvasElement | null> => {
      const doc = side === "A" ? docARef.current : docBRef.current;
      if (!doc || pageNumber < 1 || pageNumber > doc.numPages) return null;

      const key = `${side}-${pageNumber}-${scale.toFixed(2)}`;
      const cache = renderCacheRef.current;
      const existing = cache.get(key);
      if (existing) {
        // Refresh LRU order
        cache.delete(key);
        cache.set(key, existing);
        return existing;
      }

      const canvas = await renderPageToCanvas(doc, pageNumber, scale);
      if (cache.size >= MAX_RENDER_CACHE) {
        const oldest = cache.keys().next().value;
        if (oldest) cache.delete(oldest);
      }
      cache.set(key, canvas);
      return canvas;
    },
    []
  );

  const buildComparisonFromExtracted = useCallback(
    async (
      runId: number,
      currentSettings: CompareSettings,
      docMetaA: PdfFileMeta,
      docMetaB: PdfFileMeta,
      manualOverrides?: Map<string, { orig: number | null; rev: number | null }>
    ) => {
      const rawA = pagesARef.current;
      const rawB = pagesBRef.current;
      if (runIdRef.current !== runId) return;

      const rangeA = parsePageRange(currentSettings.pages.pageRangeA, rawA.length);
      const rangeB = parsePageRange(currentSettings.pages.pageRangeB, rawB.length);
      const filteredA = rangeA ? rawA.filter((p) => rangeA.has(p.pageNumber)) : rawA;
      const filteredB = rangeB ? rawB.filter((p) => rangeB.has(p.pageNumber)) : rawB;

      setProgress({ stage: "matching", current: 0, total: 1, indeterminate: true });
      await new Promise((r) => setTimeout(r, 0));
      if (runIdRef.current !== runId) return;

      const repeatedA = detectRepeatedEdgeLines(filteredA.map((p) => p.lines));
      const repeatedB = detectRepeatedEdgeLines(filteredB.map((p) => p.lines));

      const normA = new Map<number, string>();
      const normB = new Map<number, string>();

      for (const p of filteredA) {
        normA.set(
          p.pageNumber,
          normalizePageText(p.lines, currentSettings.text, repeatedA)
        );
      }
      for (const p of filteredB) {
        normB.set(
          p.pageNumber,
          normalizePageText(p.lines, currentSettings.text, repeatedB)
        );
      }

      const matched = matchDocumentPages(
        filteredA.map((p) => ({
          pageNumber: p.pageNumber,
          normalizedText: normA.get(p.pageNumber) ?? "",
          width: p.width,
          height: p.height,
          hasTextLayer: p.hasTextLayer,
        })),
        filteredB.map((p) => ({
          pageNumber: p.pageNumber,
          normalizedText: normB.get(p.pageNumber) ?? "",
          width: p.width,
          height: p.height,
          hasTextLayer: p.hasTextLayer,
        })),
        currentSettings.pages.matchingMode
      );

      setProgress({
        stage: "diffing-text",
        current: 0,
        total: matched.length,
      });

      const nextPairs: PagePair[] = [];
      const nextChanges: DetectedChange[] = [];
      let scannedPagesCount = 0;

      for (let i = 0; i < matched.length; i++) {
        if (runIdRef.current !== runId) return;
        const m = matched[i];
        const pairId = `pair-${i + 1}`;
        const override = manualOverrides?.get(pairId);
        const origNum = override ? override.orig : m.originalPage;
        const revNum = override ? override.rev : m.revisedPage;

        const pageA = origNum ? rawA[origNum - 1] : undefined;
        const pageB = revNum ? rawB[revNum - 1] : undefined;

        const hasTextA = pageA?.hasTextLayer ?? false;
        const hasTextB = pageB?.hasTextLayer ?? false;
        if ((pageA && !hasTextA) || (pageB && !hasTextB)) {
          scannedPagesCount++;
        }

        if (origNum && revNum) {
          const textA = normA.get(origNum) ?? "";
          const textB = normB.get(revNum) ?? "";
          const diff = computeTextDiff(
            textA,
            textB,
            pairId,
            origNum,
            revNum,
            currentSettings.text.granularity
          );

          const status =
            m.kind === "reordered"
              ? "reordered"
              : diff.changes.length > 0
                ? "modified"
                : "unchanged";

          nextPairs.push({
            pairId,
            originalPage: origNum,
            revisedPage: revNum,
            status,
            confidence: m.confidence,
            textSimilarity: diff.similarity,
            textChanges: diff.changes,
            diffSpans: diff.spans,
            hasTextLayerA: hasTextA,
            hasTextLayerB: hasTextB,
            manualPair: Boolean(override),
          });
          nextChanges.push(...diff.changes);
        } else if (revNum && !origNum) {
          const chg: DetectedChange = {
            id: `${pairId}-page-added`,
            pairId,
            originalPage: null,
            revisedPage: revNum,
            category: "page-added",
            beforeText: "",
            afterText: (normB.get(revNum) ?? "").slice(0, 160),
            context: "",
          };
          nextPairs.push({
            pairId,
            originalPage: null,
            revisedPage: revNum,
            status: "added",
            confidence: 1,
            textSimilarity: 0,
            textChanges: [chg],
            diffSpans: [],
            hasTextLayerA: false,
            hasTextLayerB: hasTextB,
          });
          nextChanges.push(chg);
        } else if (origNum && !revNum) {
          const chg: DetectedChange = {
            id: `${pairId}-page-removed`,
            pairId,
            originalPage: origNum,
            revisedPage: null,
            category: "page-removed",
            beforeText: (normA.get(origNum) ?? "").slice(0, 160),
            afterText: "",
            context: "",
          };
          nextPairs.push({
            pairId,
            originalPage: origNum,
            revisedPage: null,
            status: "removed",
            confidence: 1,
            textSimilarity: 0,
            textChanges: [chg],
            diffSpans: [],
            hasTextLayerA: hasTextA,
            hasTextLayerB: false,
          });
          nextChanges.push(chg);
        }

        if (i % 5 === 0) {
          setProgress({ stage: "diffing-text", current: i + 1, total: matched.length });
          await new Promise((r) => setTimeout(r, 0));
        }
      }

      // Visual comparison for matched pages (progressive, bounded scale)
      const matchedPairs = nextPairs.filter(
        (p) => p.originalPage !== null && p.revisedPage !== null
      );
      const scale = Math.min(
        1.0,
        getScaleForQuality(currentSettings.visual.renderQuality)
      );
      let simSum = 0;
      let evalCount = 0;

      setProgress({
        stage: "diffing-visual",
        current: 0,
        total: matchedPairs.length,
      });

      for (let i = 0; i < matchedPairs.length; i++) {
        if (runIdRef.current !== runId) return;
        const pair = matchedPairs[i];
        try {
          const cA = await getCachedPageCanvas("A", pair.originalPage!, scale);
          const cB = await getCachedPageCanvas("B", pair.revisedPage!, scale);
          if (cA && cB) {
            const compW = Math.min(cA.width, cB.width);
            const compH = Math.min(cA.height, cB.height);
            const ctxA = cA.getContext("2d");
            const ctxB = cB.getContext("2d");
            if (ctxA && ctxB && compW > 0 && compH > 0) {
              const imgA = ctxA.getImageData(0, 0, compW, compH);
              const imgB = ctxB.getImageData(0, 0, compW, compH);
              const vdiff = computePixelDiff(
                imgA.data,
                imgB.data,
                compW,
                compH,
                currentSettings.visual.sensitivity,
                currentSettings.visual.antialiasingTolerance
              );
              pair.visualDiff = vdiff.metrics;
              simSum += vdiff.metrics.similarityPercent;
              evalCount++;

              if (pair.status === "unchanged" && vdiff.metrics.changePercent > 0.15) {
                pair.status = "modified";
                const visChg: DetectedChange = {
                  id: `${pair.pairId}-visual`,
                  pairId: pair.pairId,
                  originalPage: pair.originalPage,
                  revisedPage: pair.revisedPage,
                  category: "visual",
                  beforeText: "",
                  afterText: `${vdiff.metrics.changePercent.toFixed(2)}% visual change`,
                  context: "",
                  boundsB: vdiff.metrics.regions[0],
                };
                pair.textChanges.push(visChg);
                nextChanges.push(visChg);
              }
            }
          }
        } catch {
          // Skip visual diff on individual page render failure without breaking comparison
        }

        setProgress({
          stage: "diffing-visual",
          current: i + 1,
          total: matchedPairs.length,
        });
        await new Promise((r) => setTimeout(r, 0));
      }

      if (runIdRef.current !== runId) return;

      const changedMatchedPages = matchedPairs.filter(
        (p) => p.status === "modified" || p.status === "reordered"
      ).length;
      const addedPages = nextPairs.filter((p) => p.status === "added").length;
      const removedPages = nextPairs.filter((p) => p.status === "removed").length;
      const reorderedPages = nextPairs.filter((p) => p.status === "reordered").length;

      setPairs(nextPairs);
      setChanges(nextChanges);
      setSummary({
        totalPagesA: docMetaA.pageCount,
        totalPagesB: docMetaB.pageCount,
        matchedPages: matchedPairs.length,
        changedMatchedPages,
        totalTextChanges: nextChanges.filter(
          (c) =>
            c.category === "added" ||
            c.category === "removed" ||
            c.category === "modified"
        ).length,
        addedPages,
        removedPages,
        reorderedPages,
        averageVisualSimilarity:
          evalCount > 0 ? Math.round((simSum / evalCount) * 10) / 10 : null,
        evaluatedVisualPages: evalCount,
        byteIdentical: docMetaA.sha256 === docMetaB.sha256,
        scannedPagesCount,
      });
      setProgress({ stage: "ready", current: 1, total: 1 });
    },
    [getCachedPageCanvas]
  );

  const runFullComparison = useCallback(
    async (
      docMetaA: PdfFileMeta,
      docMetaB: PdfFileMeta,
      activeSettings: CompareSettings
    ) => {
      const runId = ++runIdRef.current;
      const docA = docARef.current;
      const docB = docBRef.current;
      if (!docA || !docB) return;

      setError("");
      setProgress({
        stage: "extracting",
        current: 0,
        total: docA.numPages + docB.numPages,
      });

      try {
        const listA: PageTextData[] = [];
        const listB: PageTextData[] = [];
        for (let i = 1; i <= docA.numPages; i++) {
          if (runIdRef.current !== runId) return;
          listA.push(await extractPageTextData(docA, i));
          setProgress({
            stage: "extracting",
            current: i,
            total: docA.numPages + docB.numPages,
          });
        }
        for (let i = 1; i <= docB.numPages; i++) {
          if (runIdRef.current !== runId) return;
          listB.push(await extractPageTextData(docB, i));
          setProgress({
            stage: "extracting",
            current: docA.numPages + i,
            total: docA.numPages + docB.numPages,
          });
        }

        pagesARef.current = listA;
        pagesBRef.current = listB;

        await buildComparisonFromExtracted(runId, activeSettings, docMetaA, docMetaB);
      } catch (err) {
        if (runIdRef.current !== runId) return;
        setError(err instanceof Error ? err.message : "Comparison failed.");
        setProgress({ stage: "error", current: 0, total: 0 });
      }
    },
    [buildComparisonFromExtracted]
  );

  const setDocument = useCallback(
    async (side: DocumentSide, file: File, password?: string) => {
      const check = validatePdfFile(file);
      if (!check.valid) {
        setError(check.error ?? "Invalid PDF file.");
        return false;
      }

      setError("");
      setPasswordNeeded(null);
      setProgress({ stage: "reading", current: 0, total: 1, indeterminate: true });

      try {
        const { doc, sha256 } = await loadPdfDocument(file, password);
        const thumbUrl = await renderThumbnailDataUrl(doc, 1);
        const nextMeta: PdfFileMeta = {
          file,
          name: file.name,
          size: file.size,
          pageCount: doc.numPages,
          sha256,
          thumbnailUrl: thumbUrl,
        };

        clearRenderCache();
        if (side === "A") {
          destroyPdfDoc(docARef.current);
          docARef.current = doc;
          setMetaA(nextMeta);
          if (metaB && docBRef.current) {
            await runFullComparison(nextMeta, metaB, settings);
          } else {
            setProgress({ stage: "idle", current: 0, total: 0 });
          }
        } else {
          destroyPdfDoc(docBRef.current);
          docBRef.current = doc;
          setMetaB(nextMeta);
          if (metaA && docARef.current) {
            await runFullComparison(metaA, nextMeta, settings);
          } else {
            setProgress({ stage: "idle", current: 0, total: 0 });
          }
        }
        return true;
      } catch (err) {
        const name = err instanceof Error ? err.name : "";
        const msg = err instanceof Error ? err.message : "";
        if (name === "PasswordException" || /password/i.test(msg)) {
          setPasswordNeeded({ side, file });
          setProgress({ stage: "idle", current: 0, total: 0 });
          return false;
        }
        setError(msg || "Could not read this PDF file.");
        setProgress({ stage: "error", current: 0, total: 0 });
        return false;
      }
    },
    [clearRenderCache, metaA, metaB, runFullComparison, settings]
  );

  const removeDocument = useCallback(
    (side: DocumentSide) => {
      runIdRef.current++;
      clearRenderCache();
      setPairs([]);
      setChanges([]);
      setSummary(null);
      setProgress({ stage: "idle", current: 0, total: 0 });
      if (side === "A") {
        destroyPdfDoc(docARef.current);
        docARef.current = null;
        pagesARef.current = [];
        setMetaA(null);
      } else {
        destroyPdfDoc(docBRef.current);
        docBRef.current = null;
        pagesBRef.current = [];
        setMetaB(null);
      }
    },
    [clearRenderCache]
  );

  const swapDocuments = useCallback(() => {
    const tmpDoc = docARef.current;
    docARef.current = docBRef.current;
    docBRef.current = tmpDoc;

    const tmpPages = pagesARef.current;
    pagesARef.current = pagesBRef.current;
    pagesBRef.current = tmpPages;

    const prevA = metaA;
    const prevB = metaB;
    setMetaA(prevB);
    setMetaB(prevA);
    clearRenderCache();

    if (prevA && prevB) {
      const runId = ++runIdRef.current;
      void buildComparisonFromExtracted(runId, settings, prevB, prevA);
    }
  }, [buildComparisonFromExtracted, clearRenderCache, metaA, metaB, settings]);

  const updateSettings = useCallback(
    (next: CompareSettings) => {
      setSettings(next);
      if (metaA && metaB && pagesARef.current.length && pagesBRef.current.length) {
        const runId = ++runIdRef.current;
        void buildComparisonFromExtracted(runId, next, metaA, metaB);
      }
    },
    [buildComparisonFromExtracted, metaA, metaB]
  );

  const cancelComparison = useCallback(() => {
    runIdRef.current++;
    setProgress({ stage: "cancelled", current: 0, total: 0 });
  }, []);

  const resetAll = useCallback(() => {
    runIdRef.current++;
    clearRenderCache();
    destroyPdfDoc(docARef.current);
    destroyPdfDoc(docBRef.current);
    docARef.current = null;
    docBRef.current = null;
    pagesARef.current = [];
    pagesBRef.current = [];
    setMetaA(null);
    setMetaB(null);
    setPairs([]);
    setChanges([]);
    setSummary(null);
    setError("");
    setPasswordNeeded(null);
    setProgress({ stage: "idle", current: 0, total: 0 });
  }, [clearRenderCache]);

  return {
    metaA,
    metaB,
    settings,
    progress,
    error,
    passwordNeeded,
    pairs,
    changes,
    summary,
    setDocument,
    removeDocument,
    swapDocuments,
    updateSettings,
    cancelComparison,
    resetAll,
    getCachedPageCanvas,
    clearPasswordPrompt: () => setPasswordNeeded(null),
  };
}
