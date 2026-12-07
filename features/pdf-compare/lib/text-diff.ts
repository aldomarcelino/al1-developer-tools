import type {
  DetectedChange,
  DiffSpan,
  TextCompareSettings,
} from "../types/index.ts";
import { tokenizeForDiff } from "./text-normalizer.ts";

const MAX_DP_CELLS = 1_800_000;

function lcsDiff(a: string[], b: string[]): DiffSpan[] {
  const n = a.length;
  const m = b.length;
  if (n === 0 && m === 0) return [];
  if (n === 0) return [{ kind: "added", value: b.join("") }];
  if (m === 0) return [{ kind: "removed", value: a.join("") }];

  // Trim common prefix and suffix for speed
  let start = 0;
  while (start < n && start < m && a[start] === b[start]) start++;

  let endA = n - 1;
  let endB = m - 1;
  while (endA >= start && endB >= start && a[endA] === b[endB]) {
    endA--;
    endB--;
  }

  const midA = a.slice(start, endA + 1);
  const midB = b.slice(start, endB + 1);
  const rows = midA.length;
  const cols = midB.length;

  const spans: DiffSpan[] = [];
  if (start > 0) {
    spans.push({ kind: "equal", value: a.slice(0, start).join("") });
  }

  if (rows === 0 && cols === 0) {
    // identical
  } else if (rows === 0) {
    spans.push({ kind: "added", value: midB.join("") });
  } else if (cols === 0) {
    spans.push({ kind: "removed", value: midA.join("") });
  } else if ((rows + 1) * (cols + 1) > MAX_DP_CELLS) {
    // Fallback for huge pages: emit coarse removed + added block to prevent memory/CPU freeze
    spans.push({ kind: "removed", value: midA.join("") });
    spans.push({ kind: "added", value: midB.join("") });
  } else {
    const dp = new Uint32Array((rows + 1) * (cols + 1));
    const stride = cols + 1;
    for (let i = rows - 1; i >= 0; i--) {
      for (let j = cols - 1; j >= 0; j--) {
        if (midA[i] === midB[j]) {
          dp[i * stride + j] = dp[(i + 1) * stride + (j + 1)] + 1;
        } else {
          const down = dp[(i + 1) * stride + j];
          const right = dp[i * stride + (j + 1)];
          dp[i * stride + j] = down >= right ? down : right;
        }
      }
    }

    let i = 0;
    let j = 0;
    while (i < rows && j < cols) {
      if (midA[i] === midB[j]) {
        spans.push({ kind: "equal", value: midA[i] });
        i++;
        j++;
      } else if (dp[(i + 1) * stride + j] >= dp[i * stride + (j + 1)]) {
        spans.push({ kind: "removed", value: midA[i] });
        i++;
      } else {
        spans.push({ kind: "added", value: midB[j] });
        j++;
      }
    }
    while (i < rows) spans.push({ kind: "removed", value: midA[i++] });
    while (j < cols) spans.push({ kind: "added", value: midB[j++] });
  }

  if (endA + 1 < n) {
    spans.push({ kind: "equal", value: a.slice(endA + 1).join("") });
  }

  return mergeAdjacentSpans(spans);
}

function mergeAdjacentSpans(spans: DiffSpan[]): DiffSpan[] {
  const merged: DiffSpan[] = [];
  for (const span of spans) {
    if (!span.value) continue;
    const prev = merged[merged.length - 1];
    if (prev && prev.kind === span.kind) {
      prev.value += span.value;
    } else {
      merged.push({ ...span });
    }
  }
  return merged;
}

export function computeTextDiff(
  textA: string,
  textB: string,
  pairId: string,
  originalPage: number | null,
  revisedPage: number | null,
  granularity: TextCompareSettings["granularity"]
): {
  spans: DiffSpan[];
  changes: DetectedChange[];
  similarity: number;
} {
  const tokensA = tokenizeForDiff(textA, granularity);
  const tokensB = tokenizeForDiff(textB, granularity);
  const joiner = granularity === "line" ? "\n" : "";

  const spans =
    granularity === "line"
      ? mergeAdjacentSpans(
          lcsDiff(
            tokensA.map((l) => `${l}\n`),
            tokensB.map((l) => `${l}\n`)
          )
        )
      : lcsDiff(tokensA, tokensB);

  let equalChars = 0;
  let totalChars = 0;
  for (const s of spans) {
    const len = s.value.trim().length;
    totalChars += len;
    if (s.kind === "equal") equalChars += len;
  }
  const similarity =
    totalChars === 0 ? 100 : Math.round((equalChars / totalChars) * 1000) / 10;

  const changes: DetectedChange[] = [];
  let idx = 0;
  while (idx < spans.length) {
    const curr = spans[idx];
    if (curr.kind === "equal") {
      idx++;
      continue;
    }

    const prevContext =
      idx > 0 && spans[idx - 1].kind === "equal"
        ? spans[idx - 1].value.slice(-60).trim()
        : "";

    let beforeText = "";
    let afterText = "";

    while (idx < spans.length && spans[idx].kind !== "equal") {
      if (spans[idx].kind === "removed") beforeText += spans[idx].value;
      else afterText += spans[idx].value;
      idx++;
    }

    const nextContext =
      idx < spans.length && spans[idx].kind === "equal"
        ? spans[idx].value.slice(0, 60).trim()
        : "";

    const cleanBefore = beforeText.trim();
    const cleanAfter = afterText.trim();
    if (!cleanBefore && !cleanAfter) continue;

    const category =
      cleanBefore && cleanAfter ? "modified" : cleanAfter ? "added" : "removed";
    const context = [prevContext, nextContext].filter(Boolean).join(" … ");

    changes.push({
      id: `${pairId}-chg-${changes.length + 1}`,
      pairId,
      originalPage,
      revisedPage,
      category,
      beforeText: cleanBefore.slice(0, 240),
      afterText: cleanAfter.slice(0, 240),
      context: context || (joiner ? "" : ""),
    });
  }

  return { spans, changes, similarity };
}
