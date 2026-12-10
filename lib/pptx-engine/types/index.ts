export type PptxProcessingStage =
  | "reading"
  | "analyzing"
  | "resolving-dependencies"
  | "building"
  | "validating"
  | "preparing-download";

export interface PptxDimensions {
  cx: number; // EMU (English Metric Units)
  cy: number; // EMU
  widthInches: number;
  heightInches: number;
  aspectLabel: string;
}

export interface PptxSlideInfo {
  index: number; // 1-based slide index in source presentation
  partPath: string; // e.g. "ppt/slides/slide1.xml"
  slideId: string;
  relId: string;
  title: string;
  excerpt: string;
  hasNotes: boolean;
  hasMedia: boolean;
  hasCharts: boolean;
  hasAnimations: boolean;
  hasHyperlinks: boolean;
}

export interface PptxCompatibilityFeatureFlags {
  hasCharts: boolean;
  hasMedia: boolean;
  hasAnimations: boolean;
  hasEmbeddedObjects: boolean;
  hasCustomXml: boolean;
  hasMultipleMasters: boolean;
  masterCount: number;
}

export interface PptxInspectionResult {
  fileName: string;
  fileSize: number;
  slideCount: number;
  dimensions: PptxDimensions;
  slides: PptxSlideInfo[];
  features: PptxCompatibilityFeatureFlags;
  warnings: string[];
}

export interface PptxLoadedSource {
  id: string;
  fileName: string;
  fileSize: number;
  buffer: ArrayBuffer;
  inspection: PptxInspectionResult;
  accentColor: string;
}

export type SplitMode = "extract" | "ranges" | "every-n" | "all";

export interface SlideRangeSpec {
  id: string;
  label: string;
  start: number; // 1-based inclusive
  end: number; // 1-based inclusive
}

export interface SplitOutputArtifact {
  fileName: string;
  slideNumbers: number[];
  slideCount: number;
  blob: Blob;
  size: number;
}

export interface SplitResult {
  artifacts: SplitOutputArtifact[];
  zipBlob?: Blob;
  zipFileName?: string;
  originalSlideCount: number;
  totalOutputSlides: number;
  warnings: string[];
}

export type MergeMode = "whole" | "custom";

export interface MergeSlideSelection {
  sourceId: string;
  slideIndex: number; // 1-based
}

export interface MergeResult {
  fileName: string;
  blob: Blob;
  size: number;
  totalSlides: number;
  sourceCount: number;
  warnings: string[];
}

export interface CompatibilityCheckResult {
  compatible: boolean;
  blockingReason?: string;
  warnings: string[];
}

export interface PackageValidationResult {
  valid: boolean;
  slideCount: number;
  errors: string[];
  warnings: string[];
}
