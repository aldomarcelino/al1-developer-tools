export const DOCUMENT_CATEGORIES = [
  "ktp",
  "kk",
  "sim",
  "npwp",
  "paspor",
  "ijazah",
  "other",
] as const;

export type DocumentCategory = (typeof DOCUMENT_CATEGORIES)[number];

export const PURPOSE_PRESETS = [
  "lamaran-kerja",
  "verifikasi-akun",
  "pembukaan-rekening",
  "pengajuan-kredit",
  "administrasi-kampus",
  "pendaftaran-sekolah",
  "administrasi-pernikahan",
  "sewa-properti",
  "administrasi-pemerintahan",
  "verifikasi-pelanggan",
  "lainnya",
] as const;

export type PurposePresetKey = (typeof PURPOSE_PRESETS)[number];

export const WATERMARK_LAYOUTS = [
  "diagonal",
  "repeated",
  "centered",
  "horizontal",
  "border",
] as const;

export type WatermarkLayout = (typeof WATERMARK_LAYOUTS)[number];

export type WatermarkFontFamily = "sans" | "mono" | "serif";
export type WatermarkFontWeight = 500 | 600 | 700 | 800;
export type WatermarkTextAlign = "left" | "center" | "right";
export type ExportFormat = "jpg" | "png" | "pdf";

export interface WatermarkConfig {
  mode: "quick" | "custom";
  purpose: PurposePresetKey;
  recipient: string;
  date: string;
  includeDate: boolean;
  notes: string;
  customText: string;
  uppercase: boolean;
  layout: WatermarkLayout;
  color: string;
  opacity: number;
  fontSizeScale: number;
  fontWeight: WatermarkFontWeight;
  rotation: number;
  textAlign: WatermarkTextAlign;
  position: { x: number; y: number };
  horizontalSpacing: number;
  verticalSpacing: number;
  patternDensity: 1 | 2 | 3;
  lineHeight: number;
  letterSpacing: number;
  textOutline: boolean;
  textBackground: boolean;
  fontFamily: WatermarkFontFamily;
}

export interface RedactionBox {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  color: string;
}

export interface DocumentPage {
  pageIndex: number;
  width: number;
  height: number;
  sourceCanvas: HTMLCanvasElement;
  redactions: RedactionBox[];
  redactionHistory: RedactionBox[][];
  redactionFuture: RedactionBox[][];
  customPosition?: { x: number; y: number };
}

export interface LoadedDocument {
  id: string;
  name: string;
  kind: "image" | "pdf";
  category: DocumentCategory;
  pages: DocumentPage[];
  rotation: number;
  isSample?: boolean;
  useCustomConfig?: boolean;
  customConfig?: WatermarkConfig;
}

export interface WatermarkWarning {
  code:
    | "empty-text"
    | "too-faint"
    | "too-opaque"
    | "outside-bounds"
    | "border-croppable";
  severity: "warning" | "info";
}
