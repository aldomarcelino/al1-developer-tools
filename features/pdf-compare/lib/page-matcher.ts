import type { MatchingMode } from "../types/index.ts";

export interface PageMatchInput {
  pageNumber: number;
  normalizedText: string;
  width: number;
  height: number;
  hasTextLayer: boolean;
}

export interface PageMatchResult {
  originalPage: number | null;
  revisedPage: number | null;
  kind: "matched" | "added" | "removed" | "reordered";
  confidence: number;
}

function wordSet(text: string): Set<string> {
  const words = text.toLowerCase().match(/\p{L}[\p{L}\p{N}]*|\p{N}+/gu) ?? [];
  return new Set(words);
}

export function computePageSimilarity(a: PageMatchInput, b: PageMatchInput): number {
  const aspectA = a.width / Math.max(1, a.height);
  const aspectB = b.width / Math.max(1, b.height);
  const aspectDiff = Math.abs(aspectA - aspectB);
  const aspectScore = Math.max(0, 1 - aspectDiff * 2);

  if (!a.hasTextLayer && !b.hasTextLayer) {
    return 0.55 + aspectScore * 0.35;
  }
  if (a.hasTextLayer !== b.hasTextLayer) {
    return 0.25 + aspectScore * 0.2;
  }

  if (a.normalizedText === b.normalizedText) {
    return 1.0;
  }

  const setA = wordSet(a.normalizedText);
  const setB = wordSet(b.normalizedText);
  if (setA.size === 0 && setB.size === 0) {
    return 0.85 * aspectScore;
  }
  if (setA.size === 0 || setB.size === 0) {
    return 0.1 * aspectScore;
  }

  let intersection = 0;
  const [smaller, larger] = setA.size <= setB.size ? [setA, setB] : [setB, setA];
  for (const w of smaller) {
    if (larger.has(w)) intersection++;
  }
  const union = setA.size + setB.size - intersection;
  const jaccard = union === 0 ? 0 : intersection / union;

  return jaccard * 0.9 + aspectScore * 0.1;
}

export function matchDocumentPages(
  pagesA: PageMatchInput[],
  pagesB: PageMatchInput[],
  mode: MatchingMode
): PageMatchResult[] {
  if (mode === "sequential") {
    const count = Math.max(pagesA.length, pagesB.length);
    const results: PageMatchResult[] = [];
    for (let i = 0; i < count; i++) {
      const a = pagesA[i];
      const b = pagesB[i];
      if (a && b) {
        results.push({
          originalPage: a.pageNumber,
          revisedPage: b.pageNumber,
          kind: "matched",
          confidence: computePageSimilarity(a, b),
        });
      } else if (a) {
        results.push({
          originalPage: a.pageNumber,
          revisedPage: null,
          kind: "removed",
          confidence: 1,
        });
      } else if (b) {
        results.push({
          originalPage: null,
          revisedPage: b.pageNumber,
          kind: "added",
          confidence: 1,
        });
      }
    }
    return results;
  }

  const n = pagesA.length;
  const m = pagesB.length;
  if (n === 0) {
    return pagesB.map((b) => ({
      originalPage: null,
      revisedPage: b.pageNumber,
      kind: "added",
      confidence: 1,
    }));
  }
  if (m === 0) {
    return pagesA.map((a) => ({
      originalPage: a.pageNumber,
      revisedPage: null,
      kind: "removed",
      confidence: 1,
    }));
  }

  // Guard against huge O(N*M) all-pairs for >150 pages
  if (n * m > 22500) {
    return matchDocumentPages(pagesA, pagesB, "sequential");
  }

  // Sequence alignment (Needleman-Wunsch) with gap penalty
  const gapPenalty = -0.35;
  const stride = m + 1;
  const dp = new Float64Array((n + 1) * stride);
  const simMatrix = new Float64Array(n * m);

  for (let i = 0; i < n; i++) {
    for (let j = 0; j < m; j++) {
      simMatrix[i * m + j] = computePageSimilarity(pagesA[i], pagesB[j]);
    }
  }

  for (let i = 1; i <= n; i++) dp[i * stride] = i * gapPenalty;
  for (let j = 1; j <= m; j++) dp[j] = j * gapPenalty;

  for (let i = 1; i <= n; i++) {
    for (let j = 1; j <= m; j++) {
      const sim = simMatrix[(i - 1) * m + (j - 1)];
      // Match score rewards similarity >= 0.35, penalizes completely unrelated pages
      const matchScore = sim >= 0.35 ? sim : sim - 0.5;
      const diag = dp[(i - 1) * stride + (j - 1)] + matchScore;
      const up = dp[(i - 1) * stride + j] + gapPenalty;
      const left = dp[i * stride + (j - 1)] + gapPenalty;
      dp[i * stride + j] = Math.max(diag, up, left);
    }
  }

  const aligned: PageMatchResult[] = [];
  let i = n;
  let j = m;
  while (i > 0 || j > 0) {
    if (i > 0 && j > 0) {
      const sim = simMatrix[(i - 1) * m + (j - 1)];
      const matchScore = sim >= 0.35 ? sim : sim - 0.5;
      if (
        Math.abs(dp[i * stride + j] - (dp[(i - 1) * stride + (j - 1)] + matchScore)) <
        1e-6
      ) {
        aligned.push({
          originalPage: pagesA[i - 1].pageNumber,
          revisedPage: pagesB[j - 1].pageNumber,
          kind: "matched",
          confidence: sim,
        });
        i--;
        j--;
        continue;
      }
    }
    if (
      i > 0 &&
      Math.abs(dp[i * stride + j] - (dp[(i - 1) * stride + j] + gapPenalty)) < 1e-6
    ) {
      aligned.push({
        originalPage: pagesA[i - 1].pageNumber,
        revisedPage: null,
        kind: "removed",
        confidence: 1,
      });
      i--;
    } else {
      aligned.push({
        originalPage: null,
        revisedPage: pagesB[j - 1].pageNumber,
        kind: "added",
        confidence: 1,
      });
      j--;
    }
  }

  aligned.reverse();

  // Detect reordered pages among unmatched removed/added pairs with high similarity
  const removedIndices = aligned
    .map((r, idx) => (r.kind === "removed" ? idx : -1))
    .filter((idx) => idx !== -1);
  const addedIndices = aligned
    .map((r, idx) => (r.kind === "added" ? idx : -1))
    .filter((idx) => idx !== -1);

  const usedAdded = new Set<number>();
  const toRemove = new Set<number>();

  for (const rIdx of removedIndices) {
    const origPage = aligned[rIdx].originalPage!;
    let bestAIdx = -1;
    let bestSim = 0.78;
    for (const aIdx of addedIndices) {
      if (usedAdded.has(aIdx)) continue;
      const revPage = aligned[aIdx].revisedPage!;
      const sim = simMatrix[(origPage - 1) * m + (revPage - 1)];
      if (sim > bestSim) {
        bestSim = sim;
        bestAIdx = aIdx;
      }
    }
    if (bestAIdx !== -1) {
      usedAdded.add(bestAIdx);
      toRemove.add(bestAIdx);
      aligned[rIdx] = {
        originalPage: origPage,
        revisedPage: aligned[bestAIdx].revisedPage,
        kind: "reordered",
        confidence: bestSim,
      };
    }
  }

  return aligned.filter((_, idx) => !toRemove.has(idx));
}
