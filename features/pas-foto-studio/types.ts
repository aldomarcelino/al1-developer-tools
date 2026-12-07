export type StudioStage = "upload" | "edit" | "export";

export type EditorTool =
  | "size"
  | "background"
  | "position"
  | "adjust"
  | "refine"
  | "print";

export type SizeUnit = "cm" | "mm" | "in" | "px";

export type PhotoSizePresetId =
  | "2x3"
  | "3x4"
  | "4x6"
  | "3x3"
  | "4x4"
  | "5x5"
  | "35x45mm"
  | "2x2in"
  | "600x600px"
  | "300x400px"
  | "custom";

export interface PhotoSizePreset {
  id: PhotoSizePresetId;
  label: string;
  width: number;
  height: number;
  unit: SizeUnit;
  isPhysical: boolean;
  category: "indonesia" | "international" | "custom";
  useCase: string;
}

export type BackgroundPresetId =
  | "original"
  | "red"
  | "blue"
  | "white"
  | "light-gray"
  | "dark-gray"
  | "transparent"
  | "custom";

export interface CropTransform {
  x: number;
  y: number;
  zoom: number;
  baseRotation: number; // 0, 90, 180, 270
  straighten: number; // -45..45
  flipX: boolean;
}

export interface PhotoAdjustments {
  brightness: number; // -100..100
  contrast: number; // -100..100
  exposure: number; // -100..100
  saturation: number; // -100..100
  warmth: number; // -100..100
  sharpness: number; // 0..100
  highlights: number; // -100..100
  shadows: number; // -100..100
}

export interface CompositionGuides {
  centerLine: boolean;
  ruleOfThirds: boolean;
  eyeLevel: boolean;
  headBoundary: boolean;
  shoulderLine: boolean;
  safeArea: boolean;
}

export type PaperPresetId =
  | "4r"
  | "3r"
  | "5r"
  | "a4"
  | "a5"
  | "letter"
  | "custom";

export interface PrintPhotoItem {
  presetId: PhotoSizePresetId;
  quantity: number;
}

export interface PrintSheetConfig {
  paper: PaperPresetId;
  customWidthCm: number;
  customHeightCm: number;
  orientation: "portrait" | "landscape";
  marginMm: number;
  spacingXMm: number;
  spacingYMm: number;
  cutGuides: boolean;
  cropMarks: boolean;
  borderMm: number;
  allowRotatePacking: boolean;
  items: PrintPhotoItem[];
}

export type DigitalExportFormat = "jpg" | "png" | "webp" | "pdf";

export interface LoadedPortrait {
  id: string;
  name: string;
  width: number;
  height: number;
  sourceCanvas: HTMLCanvasElement;
  maskCanvas: HTMLCanvasElement | null;
  maskHistory: ImageData[];
  maskFuture: ImageData[];
  transform: CropTransform;
  transformHistory: CropTransform[];
  transformFuture: CropTransform[];
  adjustments: PhotoAdjustments;
  bgPreset: BackgroundPresetId;
  customBgHex: string;
  recentBgColors: string[];
  isSample?: boolean;
}

export interface QualityCheckItem {
  id: string;
  kind: "deterministic" | "approximate";
  status: "ok" | "warning";
  message: string;
}
