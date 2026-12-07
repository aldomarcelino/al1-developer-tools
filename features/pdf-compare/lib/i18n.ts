import type { Locale } from "@/lib/i18n/config";
import type { CompareMode, MatchStatus, ProcessingStage } from "../types/index.ts";

export type PdfCompareCopy = {
  title: string;
  subtitle: string;
  privacyNote: string;
  originalLabel: string;
  originalDesc: string;
  revisedLabel: string;
  revisedDesc: string;
  browseFile: string;
  replaceFile: string;
  removeFile: string;
  swapDocs: string;
  trySample: string;
  dropHint: string;
  pagesUnit: (n: number) => string;
  cancel: string;
  startOver: string;
  settings: string;
  focusMode: string;
  exitFocus: string;
  exportBtn: string;
  stages: Record<ProcessingStage, string>;
  modes: Record<CompareMode, string>;
  statuses: Record<MatchStatus, string>;
  summaryMatchedChanged: (changed: number, matched: number) => string;
  summaryTextChanges: (n: number) => string;
  summaryAddedPages: (n: number) => string;
  summaryRemovedPages: (n: number) => string;
  summaryVisualSim: (pct: number) => string;
  identicalBanner: string;
  scannedNotice: string;
  navigatorTitle: string;
  changesTitle: string;
  filterAll: string;
  filterChanged: string;
  filterUnchanged: string;
  filterAdded: string;
  filterRemoved: string;
  searchChangesPlaceholder: string;
  prevPage: string;
  nextPage: string;
  prevChange: string;
  nextChange: string;
  syncScroll: string;
  overlayOpacity: string;
  swipeReset: string;
  blinkPlay: string;
  blinkPause: string;
  blinkInterval: string;
  visualSensitivity: string;
  visualNotice: string;
  textSideBySide: string;
  textInline: string;
  textChangesOnly: string;
  textFullContext: string;
  noChangesFound: string;
  passwordTitle: string;
  passwordPlaceholder: string;
  passwordSubmit: string;
  exportPdf: string;
  exportCsv: string;
  exportPng: string;
  copySummary: string;
  copied: string;
};

const EN: PdfCompareCopy = {
  title: "Compare PDFs",
  subtitle: "Find text and visual differences between two PDF documents in seconds.",
  privacyNote: "Processed on your device. Your files stay private.",
  originalLabel: "Original PDF",
  originalDesc: "The original version of your document.",
  revisedLabel: "Revised PDF",
  revisedDesc: "The updated version you want to compare.",
  browseFile: "Browse PDF",
  replaceFile: "Replace",
  removeFile: "Remove",
  swapDocs: "Swap A ↔ B",
  trySample: "Try with sample PDFs",
  dropHint: "Drop two PDFs at once to fill Original and Revised automatically.",
  pagesUnit: (n) => `${n} ${n === 1 ? "page" : "pages"}`,
  cancel: "Cancel",
  startOver: "Start over",
  settings: "Settings",
  focusMode: "Focus mode",
  exitFocus: "Exit focus",
  exportBtn: "Export",
  stages: {
    idle: "Ready",
    reading: "Reading documents…",
    extracting: "Extracting text layers…",
    matching: "Matching pages…",
    "diffing-text": "Detecting text changes…",
    "diffing-visual": "Analyzing visual differences…",
    preparing: "Preparing comparison workspace…",
    ready: "Comparison ready",
    cancelled: "Comparison cancelled",
    error: "Comparison failed",
  },
  modes: {
    "side-by-side": "Side-by-Side",
    overlay: "Overlay",
    swipe: "Swipe",
    blink: "Blink",
    "visual-diff": "Visual Diff",
    "text-diff": "Text Diff",
  },
  statuses: {
    unchanged: "Unchanged",
    modified: "Modified",
    added: "Added",
    removed: "Removed",
    reordered: "Reordered",
  },
  summaryMatchedChanged: (changed, matched) =>
    `${changed} of ${matched} matched pages changed`,
  summaryTextChanges: (n) => `${n} text ${n === 1 ? "change" : "changes"}`,
  summaryAddedPages: (n) => `${n} ${n === 1 ? "page" : "pages"} added`,
  summaryRemovedPages: (n) => `${n} ${n === 1 ? "page" : "pages"} removed`,
  summaryVisualSim: (pct) => `${pct.toFixed(1)}% visual similarity`,
  identicalBanner: "No differences detected.",
  scannedNotice:
    "One or both pages lack an extractable text layer. Visual comparison remains available, while text diff is unavailable.",
  navigatorTitle: "Pages",
  changesTitle: "Detected Changes",
  filterAll: "All",
  filterChanged: "Changed",
  filterUnchanged: "Unchanged",
  filterAdded: "Added",
  filterRemoved: "Removed",
  searchChangesPlaceholder: "Search changes…",
  prevPage: "Prev page",
  nextPage: "Next page",
  prevChange: "Prev change",
  nextChange: "Next change",
  syncScroll: "Sync scroll",
  overlayOpacity: "Revised opacity",
  swipeReset: "Reset divider",
  blinkPlay: "Play",
  blinkPause: "Pause",
  blinkInterval: "Interval",
  visualSensitivity: "Sensitivity",
  visualNotice:
    "Visual differences may include font rendering, antialiasing, compression, and alignment shifts.",
  textSideBySide: "Side-by-Side",
  textInline: "Inline",
  textChangesOnly: "Changes only",
  textFullContext: "Full context",
  noChangesFound: "No text differences detected on this page pair.",
  passwordTitle: "Password required",
  passwordPlaceholder: "Enter PDF password",
  passwordSubmit: "Unlock PDF",
  exportPdf: "Download PDF Report",
  exportCsv: "Download CSV Report",
  exportPng: "Download View PNG",
  copySummary: "Copy Summary",
  copied: "Copied",
};

const ID: PdfCompareCopy = {
  title: "Bandingkan PDF",
  subtitle: "Lihat bagian teks dan tampilan yang berubah antara dua versi PDF.",
  privacyNote: "Kedua file diproses di browser tanpa diunggah.",
  originalLabel: "PDF awal",
  originalDesc: "Pilih dokumen sebelum diubah.",
  revisedLabel: "PDF revisi",
  revisedDesc: "Pilih dokumen setelah diubah.",
  browseFile: "Pilih PDF",
  replaceFile: "Ganti",
  removeFile: "Hapus",
  swapDocs: "Tukar A ↔ B",
  trySample: "Coba dengan PDF contoh",
  dropHint: "Seret dua PDF sekaligus untuk mengisi kedua pilihan file.",
  pagesUnit: (n) => `${n} halaman`,
  cancel: "Batal",
  startOver: "Mulai ulang",
  settings: "Pengaturan",
  focusMode: "Mode fokus",
  exitFocus: "Tutup mode fokus",
  exportBtn: "Ekspor",
  stages: {
    idle: "Siap",
    reading: "Membaca dokumen…",
    extracting: "Mengambil teks…",
    matching: "Mencocokkan halaman…",
    "diffing-text": "Mendeteksi perubahan teks…",
    "diffing-visual": "Menganalisis perbedaan visual…",
    preparing: "Menyiapkan hasil…",
    ready: "Perbandingan siap",
    cancelled: "Perbandingan dibatalkan",
    error: "Perbandingan gagal",
  },
  modes: {
    "side-by-side": "Berdampingan",
    overlay: "Tumpuk",
    swipe: "Geser pembatas",
    blink: "Tampilkan bergantian",
    "visual-diff": "Perubahan tampilan",
    "text-diff": "Perubahan teks",
  },
  statuses: {
    unchanged: "Sama",
    modified: "Berubah",
    added: "Ditambah",
    removed: "Dihapus",
    reordered: "Dipindah",
  },
  summaryMatchedChanged: (changed, matched) =>
    `${changed} dari ${matched} halaman yang dipasangkan mengalami perubahan`,
  summaryTextChanges: (n) => `${n} perubahan teks`,
  summaryAddedPages: (n) => `${n} halaman ditambah`,
  summaryRemovedPages: (n) => `${n} halaman dihapus`,
  summaryVisualSim: (pct) => `${pct.toLocaleString("id-ID", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}% kemiripan visual`,
  identicalBanner: "Tidak ditemukan perbedaan.",
  scannedNotice:
    "Teks di salah satu atau kedua halaman tidak bisa dibaca, misalnya karena berupa hasil scan. Tampilannya tetap bisa dibandingkan.",
  navigatorTitle: "Halaman",
  changesTitle: "Perubahan yang ditemukan",
  filterAll: "Semua",
  filterChanged: "Berubah",
  filterUnchanged: "Sama",
  filterAdded: "Ditambah",
  filterRemoved: "Dihapus",
  searchChangesPlaceholder: "Cari perubahan…",
  prevPage: "Halaman sebelumnya",
  nextPage: "Halaman berikutnya",
  prevChange: "Perubahan sebelumnya",
  nextChange: "Perubahan berikutnya",
  syncScroll: "Gulir bersamaan",
  overlayOpacity: "Opasitas PDF revisi",
  swipeReset: "Kembalikan pembatas",
  blinkPlay: "Putar",
  blinkPause: "Jeda",
  blinkInterval: "Interval",
  visualSensitivity: "Sensitivitas",
  visualNotice:
    "Perbedaan visual dapat mencakup rendering font, antialiasing, kompresi, dan pergeseran tata letak.",
  textSideBySide: "Berdampingan",
  textInline: "Sebaris",
  textChangesOnly: "Hanya perubahan",
  textFullContext: "Tampilkan seluruh teks",
  noChangesFound: "Tidak ada perbedaan teks pada pasangan halaman ini.",
  passwordTitle: "Kata sandi diperlukan",
  passwordPlaceholder: "Masukkan kata sandi PDF",
  passwordSubmit: "Buka PDF",
  exportPdf: "Unduh laporan PDF",
  exportCsv: "Unduh laporan CSV",
  exportPng: "Unduh PNG",
  copySummary: "Salin ringkasan",
  copied: "Tersalin",
};

export function getPdfCompareCopy(locale: Locale): PdfCompareCopy {
  return locale === "id" ? ID : EN;
}
