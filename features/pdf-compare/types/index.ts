export type CompareMode =
  | "side-by-side"
  | "overlay"
  | "swipe"
  | "blink"
  | "visual-diff"
  | "text-diff";

export type MatchStatus =
  | "unchanged"
  | "modified"
  | "added"
  | "removed"
  | "reordered";

export type ChangeCategory =
  | "added"
  | "removed"
  | "modified"
  | "visual"
  | "page-added"
  | "page-removed";

export type DiffGranularity = "word" | "line";
export type VisualSensitivity = "low" | "balanced" | "high";
export type RenderQuality = "fast" | "balanced" | "high";
export type MatchingMode = "smart" | "sequential";

export interface TextCompareSettings {
  granularity: DiffGranularity;
  ignoreExtraWhitespace: boolean;
  ignoreCase: boolean;
  ignorePunctuation: boolean;
  ignoreRepeatedHeadersFooters: boolean;
  normalizeLineBreaks: boolean;
  normalizeUnicode: boolean;
}

export interface VisualCompareSettings {
  sensitivity: VisualSensitivity;
  renderQuality: RenderQuality;
  highlightOpacity: number;
  antialiasingTolerance: boolean;
  showBackground: boolean;
  showMask: boolean;
}

export interface PageCompareSettings {
  matchingMode: MatchingMode;
  pageRangeA: string;
  pageRangeB: string;
}

export interface CompareSettings {
  text: TextCompareSettings;
  visual: VisualCompareSettings;
  pages: PageCompareSettings;
}

export const DEFAULT_COMPARE_SETTINGS: CompareSettings = {
  text: {
    granularity: "word",
    ignoreExtraWhitespace: false,
    ignoreCase: false,
    ignorePunctuation: false,
    ignoreRepeatedHeadersFooters: false,
    normalizeLineBreaks: true,
    normalizeUnicode: true,
  },
  visual: {
    sensitivity: "balanced",
    renderQuality: "balanced",
    highlightOpacity: 0.72,
    antialiasingTolerance: true,
    showBackground: true,
    showMask: true,
  },
  pages: {
    matchingMode: "smart",
    pageRangeA: "",
    pageRangeB: "",
  },
};

export interface TextRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface ExtractedToken {
  text: string;
  rect: TextRect;
}

export interface PageTextData {
  pageNumber: number;
  width: number;
  height: number;
  rawText: string;
  lines: string[];
  hasTextLayer: boolean;
  tokens: ExtractedToken[];
}

export interface DiffSpan {
  kind: "equal" | "added" | "removed";
  value: string;
}

export interface DetectedChange {
  id: string;
  pairId: string;
  originalPage: number | null;
  revisedPage: number | null;
  category: ChangeCategory;
  beforeText: string;
  afterText: string;
  context: string;
  boundsA?: TextRect;
  boundsB?: TextRect;
}

export interface VisualDiffMetrics {
  width: number;
  height: number;
  changedPixels: number;
  evaluatedPixels: number;
  changePercent: number;
  similarityPercent: number;
  regions: TextRect[];
}

export interface PagePair {
  pairId: string;
  originalPage: number | null;
  revisedPage: number | null;
  status: MatchStatus;
  confidence: number;
  textSimilarity: number;
  textChanges: DetectedChange[];
  diffSpans: DiffSpan[];
  hasTextLayerA: boolean;
  hasTextLayerB: boolean;
  visualDiff?: VisualDiffMetrics;
  manualPair?: boolean;
}

export interface ComparisonSummary {
  totalPagesA: number;
  totalPagesB: number;
  matchedPages: number;
  changedMatchedPages: number;
  totalTextChanges: number;
  addedPages: number;
  removedPages: number;
  reorderedPages: number;
  averageVisualSimilarity: number | null;
  evaluatedVisualPages: number;
  byteIdentical: boolean;
  scannedPagesCount: number;
}

export type ProcessingStage =
  | "idle"
  | "reading"
  | "extracting"
  | "matching"
  | "diffing-text"
  | "diffing-visual"
  | "preparing"
  | "ready"
  | "cancelled"
  | "error";

export interface ProcessingProgress {
  stage: ProcessingStage;
  current: number;
  total: number;
  indeterminate?: boolean;
}

export interface PdfFileMeta {
  file: File;
  name: string;
  size: number;
  pageCount: number;
  sha256: string;
  thumbnailUrl?: string;
}
