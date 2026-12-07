import type { Locale } from "@/lib/i18n/config";

export type CsvStudioCopy = {
  title: string;
  modeStudio: string;
  modeJsonToCsv: string;
  dropTitle: string;
  dropDescription: string;
  dropHint: string;
  chooseFile: string;
  tryExample: string;
  clear: string;
  pastePlaceholder: string;
  loadFromPaste: string;
  delimiterLabel: string;
  delimComma: string;
  delimSemicolon: string;
  delimTab: string;
  autoDetectedPrefix: string;
  hasHeaderLabel: string;
  spreadsheetSafeLabel: string;
  cleanGroupLabel: string;
  trimAction: string;
  removeEmptyAction: string;
  removeDuplicatesAction: string;
  undoAction: string;
  exportCsv: string;
  exportJson: string;
  copyJson: string;
  copied: string;
  exportNote: string;
  searchPlaceholder: string;
  clearFilters: string;
  filterColumnPlaceholder: string;
  rowsPerPage: string;
  pageOf: (page: number, total: number) => string;
  prevPage: string;
  nextPage: string;
  statsSummary: (shown: number, filtered: number, total: number, cols: number) => string;
  noMatchingRows: string;
  headerAdjustmentNotice: (items: string) => string;
  processing: string;
  fileTooLarge: string;
  loadedFile: (name: string, rows: number, cols: number) => string;
  trimmedToast: (count: number) => string;
  removedEmptyToast: (count: number) => string;
  removedDupesToast: (count: number) => string;
  undoneToast: string;
  exportedCsvToast: (rows: number) => string;
  exportedJsonToast: (rows: number) => string;
  copiedJsonToast: (rows: number) => string;
  jsonInputLabel: string;
  csvOutputLabel: string;
  convertJsonToCsv: string;
  downloadCsv: string;
  copyCsv: string;
};

const EN: CsvStudioCopy = {
  title: "CSV Studio",
  modeStudio: "CSV Studio (Inspect & Clean)",
  modeJsonToCsv: "JSON → CSV",
  dropTitle: "Drop a CSV or TSV file, choose a file, or paste data below",
  dropDescription: "Supports UTF-8 CSV/TSV up to 2 MB (10,000 rows, 200 columns).",
  dropHint: "Processed 100% locally in your browser. Leading zeros like 00123 stay intact.",
  chooseFile: "Open file",
  tryExample: "Try example",
  clear: "Clear",
  pastePlaceholder: "Or paste CSV / TSV text here, then click Load CSV…",
  loadFromPaste: "Load pasted CSV",
  delimiterLabel: "Delimiter",
  delimComma: "Comma (,)",
  delimSemicolon: "Semicolon (;)",
  delimTab: "Tab (TSV)",
  autoDetectedPrefix: "Auto-detected",
  hasHeaderLabel: "First row contains headers",
  spreadsheetSafeLabel: "Prefix formula-like cells (', =, +, -, @) for Excel",
  cleanGroupLabel: "Clean data",
  trimAction: "Trim whitespace",
  removeEmptyAction: "Remove empty rows",
  removeDuplicatesAction: "Remove duplicates",
  undoAction: "Undo",
  exportCsv: "Download CSV",
  exportJson: "Download JSON",
  copyJson: "Copy JSON",
  copied: "Copied",
  exportNote: "Search, column filters, and pagination only affect the preview. Exports include all cleaned rows.",
  searchPlaceholder: "Search all columns…",
  clearFilters: "Reset filters",
  filterColumnPlaceholder: "Filter…",
  rowsPerPage: "Rows",
  pageOf: (page, total) => `Page ${page} of ${total}`,
  prevPage: "Previous",
  nextPage: "Next",
  statsSummary: (shown, filtered, total, cols) =>
    `${shown.toLocaleString()} shown · ${filtered.toLocaleString()} matching · ${total.toLocaleString()} total rows · ${cols} columns`,
  noMatchingRows: "No rows match your current search or column filters.",
  headerAdjustmentNotice: (items) =>
    `Empty or duplicate headers were disambiguated for JSON export: ${items}`,
  processing: "Processing CSV data…",
  fileTooLarge: "File exceeds the 2 MB UTF-8 limit. Choose a smaller CSV file.",
  loadedFile: (name, rows, cols) =>
    `Loaded ${name}: ${rows.toLocaleString()} rows, ${cols} columns.`,
  trimmedToast: (count) =>
    count
      ? `Trimmed whitespace in ${count.toLocaleString()} row(s).`
      : "No leading or trailing whitespace found.",
  removedEmptyToast: (count) =>
    count
      ? `Removed ${count.toLocaleString()} empty row(s).`
      : "No completely empty rows found.",
  removedDupesToast: (count) =>
    count
      ? `Removed ${count.toLocaleString()} exact duplicate row(s).`
      : "No exact duplicate rows found.",
  undoneToast: "Restored previous table state.",
  exportedCsvToast: (rows) => `Exported ${rows.toLocaleString()} rows as CSV.`,
  exportedJsonToast: (rows) => `Exported ${rows.toLocaleString()} rows as JSON.`,
  copiedJsonToast: (rows) => `Copied ${rows.toLocaleString()} rows as JSON.`,
  jsonInputLabel: "JSON input",
  csvOutputLabel: "CSV output",
  convertJsonToCsv: "Convert JSON → CSV",
  downloadCsv: "Download CSV",
  copyCsv: "Copy CSV",
};

const ID: CsvStudioCopy = {
  title: "CSV Studio",
  modeStudio: "Periksa dan rapikan CSV",
  modeJsonToCsv: "JSON → CSV",
  dropTitle: "Seret atau pilih file CSV/TSV, atau tempel datanya di bawah",
  dropDescription: "CSV atau TSV berformat UTF-8, hingga 2 MB, 10.000 baris, dan 200 kolom.",
  dropHint: "Data diproses di browser. Kode seperti 00123 tetap diawali nol.",
  chooseFile: "Buka file",
  tryExample: "Coba contoh",
  clear: "Bersihkan",
  pastePlaceholder: "Tempel teks CSV atau TSV di sini…",
  loadFromPaste: "Buka data dari teks",
  delimiterLabel: "Pemisah kolom",
  delimComma: "Koma (,)",
  delimSemicolon: "Titik koma (;)",
  delimTab: "Tab (TSV)",
  autoDetectedPrefix: "Terdeteksi otomatis",
  hasHeaderLabel: "Pakai baris pertama sebagai judul kolom",
  spreadsheetSafeLabel: "Perlakukan isi yang mirip rumus sebagai teks di Excel",
  cleanGroupLabel: "Bersihkan data",
  trimAction: "Rapikan spasi",
  removeEmptyAction: "Hapus baris kosong",
  removeDuplicatesAction: "Hapus duplikat",
  undoAction: "Urungkan",
  exportCsv: "Unduh CSV",
  exportJson: "Unduh JSON",
  copyJson: "Salin JSON",
  copied: "Tersalin",
  exportNote: "Hasil unduhan berisi semua baris yang sudah dirapikan, termasuk baris yang tersembunyi oleh pencarian atau filter.",
  searchPlaceholder: "Cari di semua kolom…",
  clearFilters: "Hapus filter",
  filterColumnPlaceholder: "Filter…",
  rowsPerPage: "Baris",
  pageOf: (page, total) => `Halaman ${page} dari ${total}`,
  prevPage: "Sebelumnya",
  nextPage: "Berikutnya",
  statsSummary: (shown, filtered, total, cols) =>
    `${shown.toLocaleString("id-ID")} tampil · ${filtered.toLocaleString("id-ID")} cocok · ${total.toLocaleString("id-ID")} total baris · ${cols} kolom`,
  noMatchingRows: "Tidak ada baris yang cocok dengan pencarian atau filter kolom.",
  headerAdjustmentNotice: (items) =>
    `Judul kolom kosong atau ganda sudah disesuaikan untuk JSON: ${items}`,
  processing: "Memproses data CSV…",
  fileTooLarge: "Ukuran file melebihi batas 2 MB UTF-8. Pilih file CSV yang lebih kecil.",
  loadedFile: (name, rows, cols) =>
    `${name} terbuka. Ada ${rows.toLocaleString("id-ID")} baris dan ${cols} kolom.`,
  trimmedToast: (count) =>
    count
      ? `Spasi di awal/akhir dirapikan pada ${count.toLocaleString("id-ID")} baris.`
      : "Tidak ada spasi berlebih di awal/akhir sel.",
  removedEmptyToast: (count) =>
    count
      ? `${count.toLocaleString("id-ID")} baris kosong dihapus.`
      : "Tidak ada baris yang seluruh selnya kosong.",
  removedDupesToast: (count) =>
    count
      ? `${count.toLocaleString("id-ID")} baris yang isinya sama dihapus.`
      : "Tidak ada baris yang isinya sama.",
  undoneToast: "Perubahan terakhir dibatalkan.",
  exportedCsvToast: (rows) => `${rows.toLocaleString("id-ID")} baris diekspor sebagai CSV.`,
  exportedJsonToast: (rows) => `${rows.toLocaleString("id-ID")} baris diekspor sebagai JSON.`,
  copiedJsonToast: (rows) => `${rows.toLocaleString("id-ID")} baris disalin sebagai JSON.`,
  jsonInputLabel: "Masukkan JSON",
  csvOutputLabel: "Hasil CSV",
  convertJsonToCsv: "Ubah ke CSV",
  downloadCsv: "Unduh CSV",
  copyCsv: "Salin CSV",
};

export function getCsvStudioCopy(locale: Locale): CsvStudioCopy {
  return locale === "id" ? ID : EN;
}
