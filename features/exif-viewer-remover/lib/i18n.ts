import type { Locale } from "@/lib/i18n/config";

export type ExifCopy = {
  title: string;
  dropTitle: string;
  dropDescription: string;
  dropHint: string;
  chooseFile: string;
  pasteButton: string;
  replaceFile: string;
  clear: string;
  downloadClean: string;
  cleaning: string;
  dimensionsLabel: string;
  fileSizeLabel: string;
  iccLabel: string;
  iccPresent: (desc?: string) => string;
  iccMissing: string;
  gpsAlertTitle: string;
  gpsAlertBody: string;
  noMetadataTitle: string;
  noMetadataBody: string;
  parseErrorTitle: string;
  parseErrorBody: string;
  orientationReencodeNotice: string;
  metadataSectionTitle: string;
  cameraMake: string;
  cameraModel: string;
  captureTime: string;
  orientation: string;
  gpsCoords: string;
  gpsAltitude: string;
  software: string;
  comment: string;
  detectedBlocks: string;
  notAvailable: string;
  cleanSummaryTitle: string;
  cleanRemovedPrefix: string;
  cleanNoneRemoved: string;
  cleanIccKept: string;
  cleanReencodedNote: string;
  cleanLosslessNote: string;
  cleanVerifiedNote: string;
  invalidExtensionError: string;
  invalidJpegError: string;
  tooLargeError: string;
  pixelLimitError: string;
  multiFileError: string;
  clipboardEmptyError: string;
  clipboardDeniedError: string;
  loadedToast: string;
  cleanSuccessToast: string;
};

const EN: ExifCopy = {
  title: "EXIF Viewer & Remover",
  dropTitle: "Drop a JPEG photo (.jpg or .jpeg), choose a file, or paste with Ctrl/Cmd+V",
  dropDescription: "Supports one JPEG up to 30 MB and 40 megapixels.",
  dropHint: "Processed 100% locally in your browser. Photos, filenames, and coordinates are never uploaded or logged.",
  chooseFile: "Choose JPEG",
  pasteButton: "Paste from clipboard",
  replaceFile: "Choose another JPEG",
  clear: "Clear",
  downloadClean: "Download clean copy",
  cleaning: "Cleaning & verifying…",
  dimensionsLabel: "Dimensions",
  fileSizeLabel: "File size",
  iccLabel: "Color profile",
  iccPresent: (desc) => `ICC Profile (${desc || "embedded"})`,
  iccMissing: "None",
  gpsAlertTitle: "GPS location detected",
  gpsAlertBody: "This photo contains embedded GPS coordinates that can reveal where it was taken.",
  noMetadataTitle: "No private metadata found",
  noMetadataBody: "No EXIF, XMP, IPTC, JPEG comment, or embedded thumbnail was found in this JPEG.",
  parseErrorTitle: "Metadata could not be fully read",
  parseErrorBody: "The JPEG image is readable, but part of its EXIF block is malformed. You can still download a clean copy.",
  orientationReencodeNotice: "This photo uses an EXIF orientation tag. Exporting will normalize pixels to preserve visual orientation (JPEG re-encoded).",
  metadataSectionTitle: "Detected Metadata",
  cameraMake: "Camera make",
  cameraModel: "Camera model",
  captureTime: "Capture time",
  orientation: "Orientation",
  gpsCoords: "GPS coordinates",
  gpsAltitude: "GPS altitude",
  software: "Software",
  comment: "JPEG comment",
  detectedBlocks: "Metadata blocks",
  notAvailable: "Not present",
  cleanSummaryTitle: "Clean copy verified & downloaded",
  cleanRemovedPrefix: "Removed",
  cleanNoneRemoved: "No metadata blocks needed removal.",
  cleanIccKept: "ICC color profile preserved.",
  cleanReencodedNote: "Orientation normalized and JPEG re-encoded.",
  cleanLosslessNote: "Image pixels copied losslessly without re-encoding.",
  cleanVerifiedNote: "Verified output contains no EXIF, GPS, XMP, IPTC, comments, or thumbnails.",
  invalidExtensionError: "MVP supports JPEG (.jpg or .jpeg) only.",
  invalidJpegError: "This file does not contain a valid JPEG image.",
  tooLargeError: "File exceeds the 30 MB project limit.",
  pixelLimitError: "Image exceeds the 40 megapixel project limit.",
  multiFileError: "Choose one JPEG photo at a time.",
  clipboardEmptyError: "No JPEG image found in your clipboard.",
  clipboardDeniedError: "Clipboard access was denied. Try pasting directly with Ctrl/Cmd+V.",
  loadedToast: "JPEG loaded locally.",
  cleanSuccessToast: "Clean copy verified and downloaded.",
};

const ID: ExifCopy = {
  title: "Cek dan Hapus EXIF",
  dropTitle: "Seret atau pilih foto JPEG, atau tempel dengan Ctrl/Cmd+V",
  dropDescription: "Mendukung satu foto JPEG hingga 30 MB dan 40 megapiksel.",
  dropHint: "Foto, nama file, dan koordinat diproses di browser tanpa dikirim ke server atau layanan analitik.",
  chooseFile: "Pilih JPEG",
  pasteButton: "Tempel foto",
  replaceFile: "Ganti foto JPEG",
  clear: "Bersihkan",
  downloadClean: "Unduh salinan tanpa metadata pribadi",
  cleaning: "Menghapus dan memeriksa metadata…",
  dimensionsLabel: "Dimensi",
  fileSizeLabel: "Ukuran file",
  iccLabel: "Profil warna",
  iccPresent: (desc) => `Profil ICC (${desc || "tersemat"})`,
  iccMissing: "Tidak ada",
  gpsAlertTitle: "Koordinat GPS terdeteksi",
  gpsAlertBody: "Lokasi pengambilan foto ini bisa diketahui dari koordinat GPS yang tersimpan.",
  noMetadataTitle: "Tidak ada metadata pribadi",
  noMetadataBody: "Tidak ditemukan EXIF, XMP, IPTC, komentar JPEG, maupun thumbnail tersemat pada foto ini.",
  parseErrorTitle: "Sebagian metadata gagal dibaca",
  parseErrorBody: "Sebagian EXIF di foto ini rusak. Foto tetap bisa dilihat dan salinan tanpa metadata tetap bisa diunduh.",
  orientationReencodeNotice: "Orientasi foto diatur lewat EXIF. JPEG akan disimpan ulang agar foto tetap menghadap ke arah yang sama setelah metadata dihapus.",
  metadataSectionTitle: "Metadata yang ditemukan",
  cameraMake: "Merek kamera",
  cameraModel: "Model kamera",
  captureTime: "Waktu pengambilan",
  orientation: "Orientasi",
  gpsCoords: "Koordinat GPS",
  gpsAltitude: "Ketinggian GPS",
  software: "Perangkat lunak",
  comment: "Komentar JPEG",
  detectedBlocks: "Blok metadata",
  notAvailable: "Tidak ada",
  cleanSummaryTitle: "Salinan sudah diperiksa dan diunduh",
  cleanRemovedPrefix: "Dihapus",
  cleanNoneRemoved: "Tidak ada blok metadata yang perlu dihapus.",
  cleanIccKept: "Profil warna ICC tetap tersimpan.",
  cleanReencodedNote: "JPEG disimpan ulang agar arah foto tetap sama.",
  cleanLosslessNote: "Data gambar disalin tanpa kompresi ulang.",
  cleanVerifiedNote: "Salinan sudah diperiksa dan bebas dari EXIF, GPS, XMP, IPTC, komentar, dan gambar mini.",
  invalidExtensionError: "Pilih foto dalam format JPEG (.jpg atau .jpeg).",
  invalidJpegError: "File ini bukan gambar JPEG yang valid.",
  tooLargeError: "Pilih foto dengan ukuran maksimal 30 MB.",
  pixelLimitError: "Pilih foto dengan resolusi maksimal 40 megapiksel.",
  multiFileError: "Pilih satu foto JPEG saja.",
  clipboardEmptyError: "Tidak ada gambar JPEG di clipboard.",
  clipboardDeniedError: "Akses clipboard ditolak. Coba tempel langsung dengan Ctrl/Cmd+V.",
  loadedToast: "Foto JPEG sudah dibuka.",
  cleanSuccessToast: "Salinan sudah diperiksa dan diunduh.",
};

export function getExifCopy(locale: Locale): ExifCopy {
  return locale === "id" ? ID : EN;
}
