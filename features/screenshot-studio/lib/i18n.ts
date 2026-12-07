import type { Locale } from "@/lib/i18n/config";

export type StudioCopy = {
  title: string;
  dropTitle: string;
  dropDescription: string;
  dropHint: string;
  chooseImage: string;
  pasteButton: string;
  replaceImage: string;
  clearSession: string;
  exportPng: string;
  exporting: string;
  toolsLabel: string;
  toolSelect: string;
  toolArrow: string;
  toolHighlight: string;
  toolCensor: string;
  undo: string;
  redo: string;
  deleteSelected: string;
  colorLabel: string;
  strokeLabel: string;
  settingsHeading: string;
  presetQa: string;
  presetDecorative: string;
  paddingLabel: string;
  radiusLabel: string;
  shadowLabel: string;
  shadowNone: string;
  shadowSubtle: string;
  shadowMedium: string;
  shadowDeep: string;
  backgroundLabel: string;
  bgTransparent: string;
  bgCustom: string;
  browserFrameLabel: string;
  frameThemeLabel: string;
  frameLight: string;
  frameDark: string;
  frameTitleLabel: string;
  frameTitlePlaceholder: string;
  censorNote: string;
  privacyNote: string;
  dimensionsLabel: string;
  exportSizeLabel: string;
  loadedToast: string;
  handoffToast: string;
  pastedToast: string;
  exportedToast: string;
  clipboardEmptyError: string;
  clipboardDeniedError: string;
  multiFileError: string;
  invalidFileError: string;
  tooLargeError: string;
  decodeError: string;
  pixelLimitError: string;
};

const EN: StudioCopy = {
  title: "Screenshot Studio",
  dropTitle: "Drop a screenshot, choose a file, or paste with Ctrl/Cmd+V",
  dropDescription: "Supports one PNG, JPG, or WebP up to 30 MB and 40 megapixels.",
  dropHint: "Processed 100% locally in your browser. Nothing is uploaded or saved.",
  chooseImage: "Choose image",
  pasteButton: "Paste from clipboard",
  replaceImage: "Replace image",
  clearSession: "Clear",
  exportPng: "Export PNG",
  exporting: "Exporting…",
  toolsLabel: "Annotation tools",
  toolSelect: "Select",
  toolArrow: "Arrow",
  toolHighlight: "Highlight",
  toolCensor: "Solid Censor",
  undo: "Undo",
  redo: "Redo",
  deleteSelected: "Delete",
  colorLabel: "Color",
  strokeLabel: "Stroke",
  settingsHeading: "Frame & Canvas",
  presetQa: "QA Clean",
  presetDecorative: "Decorative",
  paddingLabel: "Padding",
  radiusLabel: "Rounded corners",
  shadowLabel: "Shadow",
  shadowNone: "None",
  shadowSubtle: "Subtle",
  shadowMedium: "Medium",
  shadowDeep: "Deep",
  backgroundLabel: "Background",
  bgTransparent: "Transparent",
  bgCustom: "Custom",
  browserFrameLabel: "Simple browser frame",
  frameThemeLabel: "Frame style",
  frameLight: "Light",
  frameDark: "Dark",
  frameTitleLabel: "Frame label",
  frameTitlePlaceholder: "e.g. app.ramupod.com/checkout",
  censorNote: "Solid censor boxes overwrite underlying pixels in the exported PNG.",
  privacyNote: "Source image stays in memory for undo/redo and clears when you leave.",
  dimensionsLabel: "Source",
  exportSizeLabel: "Export PNG",
  loadedToast: "Screenshot loaded locally.",
  handoffToast: "Screenshot loaded from QA Bug Report. Source in gallery is unchanged.",
  pastedToast: "Screenshot pasted from clipboard.",
  exportedToast: "PNG exported at full resolution.",
  clipboardEmptyError: "No image found in your clipboard. Copy a screenshot and try again.",
  clipboardDeniedError: "Clipboard access was denied. Try pasting directly with Ctrl/Cmd+V.",
  multiFileError: "Choose one screenshot at a time.",
  invalidFileError: "Unsupported file. Choose a valid PNG, JPG, or WebP image.",
  tooLargeError: "File exceeds the 30 MB project limit. Choose a smaller screenshot.",
  decodeError: "Could not read this image. The file may be corrupted or unsupported.",
  pixelLimitError: "Image exceeds the 40 megapixel project limit.",
};

const ID: StudioCopy = {
  title: "Studio Tangkapan Layar",
  dropTitle: "Seret atau pilih tangkapan layar, atau tempel dengan Ctrl/Cmd+V",
  dropDescription: "Mendukung satu gambar PNG, JPG, atau WebP hingga 30 MB dan 40 megapiksel.",
  dropHint: "Gambar diproses di browser tanpa diunggah.",
  chooseImage: "Pilih gambar",
  pasteButton: "Tempel gambar",
  replaceImage: "Ganti gambar",
  clearSession: "Hapus gambar",
  exportPng: "Unduh PNG",
  exporting: "Menyiapkan PNG…",
  toolsLabel: "Alat anotasi",
  toolSelect: "Pilih",
  toolArrow: "Panah",
  toolHighlight: "Sorot",
  toolCensor: "Samarkan",
  undo: "Urungkan",
  redo: "Ulangi",
  deleteSelected: "Hapus",
  colorLabel: "Warna",
  strokeLabel: "Ketebalan",
  settingsHeading: "Bingkai dan kanvas",
  presetQa: "Untuk laporan bug",
  presetDecorative: "Dekoratif",
  paddingLabel: "Jarak tepi",
  radiusLabel: "Sudut membulat",
  shadowLabel: "Bayangan",
  shadowNone: "Tanpa",
  shadowSubtle: "Halus",
  shadowMedium: "Sedang",
  shadowDeep: "Tebal",
  backgroundLabel: "Warna latar",
  bgTransparent: "Transparan",
  bgCustom: "Kustom",
  browserFrameLabel: "Bingkai browser",
  frameThemeLabel: "Gaya bingkai",
  frameLight: "Terang",
  frameDark: "Gelap",
  frameTitleLabel: "Judul bingkai",
  frameTitlePlaceholder: "mis. app.ramupod.com/checkout",
  censorNote: "Kotak penutup menimpa bagian gambar pada PNG yang diunduh.",
  privacyNote: "Gambar asli tersimpan sementara selama halaman terbuka agar edit bisa diurungkan.",
  dimensionsLabel: "Asli",
  exportSizeLabel: "Unduh PNG",
  loadedToast: "Tangkapan layar sudah dibuka.",
  handoffToast: "Tangkapan layar dari laporan bug sudah dibuka. File asli tetap ada di galeri.",
  pastedToast: "Tangkapan layar sudah ditempel.",
  exportedToast: "PNG sudah diunduh dengan resolusi asli.",
  clipboardEmptyError: "Salin gambar terlebih dahulu, lalu coba tempel lagi.",
  clipboardDeniedError: "Akses clipboard ditolak. Coba tempel langsung dengan Ctrl/Cmd+V.",
  multiFileError: "Pilih satu tangkapan layar saja.",
  invalidFileError: "Format tidak didukung. Pilih gambar PNG, JPG, atau WebP yang valid.",
  tooLargeError: "Pilih gambar dengan ukuran maksimal 30 MB.",
  decodeError: "Gagal membaca gambar. File mungkin rusak atau tidak didukung.",
  pixelLimitError: "Pilih gambar dengan resolusi maksimal 40 megapiksel.",
};

export function getStudioCopy(locale: Locale): StudioCopy {
  return locale === "id" ? ID : EN;
}
