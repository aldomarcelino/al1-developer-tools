import { BRAND_COLORS } from "../../../lib/brand-colors.ts";
import type {
  PurposePresetKey,
  WatermarkConfig,
  WatermarkWarning,
} from "../types.ts";

const INDONESIAN_MONTHS = [
  "JANUARI",
  "FEBRUARI",
  "MARET",
  "APRIL",
  "MEI",
  "JUNI",
  "JULI",
  "AGUSTUS",
  "SEPTEMBER",
  "OKTOBER",
  "NOVEMBER",
  "DESEMBER",
];

export const PURPOSE_TEMPLATE_LINES: Record<PurposePresetKey, string> = {
  "lamaran-kerja": "KHUSUS UNTUK LAMARAN KERJA",
  "verifikasi-akun": "HANYA UNTUK VERIFIKASI AKUN",
  "pembukaan-rekening": "KHUSUS UNTUK PEMBUKAAN REKENING",
  "pengajuan-kredit": "KHUSUS UNTUK PENGAJUAN KREDIT",
  "administrasi-kampus": "KHUSUS UNTUK ADMINISTRASI KAMPUS",
  "pendaftaran-sekolah": "KHUSUS UNTUK PENDAFTARAN SEKOLAH",
  "administrasi-pernikahan": "KHUSUS UNTUK ADMINISTRASI PERNIKAHAN",
  "sewa-properti": "KHUSUS UNTUK SEWA PROPERTI",
  "administrasi-pemerintahan": "KHUSUS UNTUK ADMINISTRASI PEMERINTAHAN",
  "verifikasi-pelanggan": "HANYA UNTUK VERIFIKASI PELANGGAN",
  lainnya: "DOKUMEN INI HANYA UNTUK KEPERLUAN TERBATAS",
};

export function todayLocalIso(now = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function createDefaultWatermarkConfig(now = new Date()): WatermarkConfig {
  return {
    mode: "quick",
    purpose: "lamaran-kerja",
    recipient: "",
    date: todayLocalIso(now),
    includeDate: true,
    notes: "",
    customText: "",
    uppercase: true,
    layout: "diagonal",
    color: BRAND_COLORS.ink,
    opacity: 0.25,
    fontSizeScale: 1,
    fontWeight: 600,
    rotation: -30,
    textAlign: "center",
    position: { x: 0.5, y: 0.5 },
    horizontalSpacing: 1.35,
    verticalSpacing: 1.65,
    patternDensity: 2,
    lineHeight: 1.32,
    letterSpacing: 0.04,
    textOutline: false,
    textBackground: false,
    fontFamily: "sans",
  };
}

export function formatIndonesianDate(dateStr: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return dateStr;
  const [y, m, d] = dateStr.split("-").map(Number);
  const monthName = INDONESIAN_MONTHS[m - 1];
  if (!monthName || !d || !y) return dateStr;
  return `${String(d).padStart(2, "0")} ${monthName} ${y}`;
}

export function buildQuickWatermarkLines(config: WatermarkConfig): string[] {
  const lines: string[] = [];
  const headline = PURPOSE_TEMPLATE_LINES[config.purpose];
  const recipient = config.recipient.trim();

  if (recipient) {
    lines.push(headline);
    lines.push(config.uppercase ? recipient.toUpperCase() : recipient);
  } else {
    lines.push(headline);
  }

  if (config.includeDate && config.date) {
    lines.push(formatIndonesianDate(config.date));
  }

  if (config.notes.trim()) {
    const note = config.notes.trim();
    lines.push(config.uppercase ? note.toUpperCase() : note);
  }

  return lines;
}

export function resolveWatermarkLines(config: WatermarkConfig): string[] {
  if (config.mode === "quick") {
    return buildQuickWatermarkLines(config);
  }
  return config.customText
    .split(/\r?\n/)
    .map((line) => (config.uppercase ? line.toUpperCase() : line))
    .map((line) => line.trimEnd())
    .filter((line) => line.length > 0);
}

export function clampNormalizedPosition(pos: { x: number; y: number }): {
  x: number;
  y: number;
} {
  return {
    x: Math.max(0.05, Math.min(0.95, pos.x)),
    y: Math.max(0.05, Math.min(0.95, pos.y)),
  };
}

export function evaluateWatermarkWarnings(config: WatermarkConfig): WatermarkWarning[] {
  const warnings: WatermarkWarning[] = [];
  const lines = resolveWatermarkLines(config);

  if (lines.length === 0) {
    warnings.push({ code: "empty-text", severity: "warning" });
  }
  if (config.opacity < 0.1) {
    warnings.push({ code: "too-faint", severity: "warning" });
  } else if (config.opacity > 0.7) {
    warnings.push({ code: "too-opaque", severity: "warning" });
  }

  if (
    (config.layout === "diagonal" ||
      config.layout === "centered" ||
      config.layout === "horizontal") &&
    (config.position.x < 0.08 ||
      config.position.x > 0.92 ||
      config.position.y < 0.08 ||
      config.position.y > 0.92)
  ) {
    warnings.push({ code: "outside-bounds", severity: "warning" });
  }

  if (config.layout === "border") {
    warnings.push({ code: "border-croppable", severity: "info" });
  }

  return warnings;
}

export function sanitizeExportFilename(
  rawName: string,
  fallbackBase: string,
  ext: string
): string {
  const cleaned = rawName
    .replace(/\.[^.]+$/, "")
    .replace(/[^a-zA-Z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  const base = cleaned || fallbackBase;
  return `${base}.${ext}`;
}
