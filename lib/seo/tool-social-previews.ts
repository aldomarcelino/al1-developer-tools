import type { Locale } from "../i18n/config.ts";

type PreviewCopy = { headline: [string, string]; caption: string };

export const toolSocialPreviews = {
  "image-compressor": {
    en: { headline: ["Image", "Compressor"], caption: "Compress JPG, PNG and WebP" },
    id: { headline: ["Kompres", "Gambar"], caption: "Kecilkan JPG, PNG, dan WebP" },
    idMetadata: {
      title: "Kompres Gambar Online – JPG, PNG & WebP",
      description:
        "Kompres JPG, PNG, WebP, dan GIF langsung di browser. Atur kualitas, bandingkan ukuran, lalu unduh satu per satu atau sebagai ZIP tanpa unggah.",
    },
  },
  "pdf-to-word": {
    en: {
      headline: ["PDF to Word", "with OCR"],
      caption: "Turn scans into editable text",
    },
    id: {
      headline: ["PDF ke Word", "dengan OCR"],
      caption: "Ubah hasil scan jadi teks yang bisa diedit",
    },
    idMetadata: {
      title: "PDF ke Word dengan OCR – Konversi ke DOCX",
      description:
        "Ubah PDF ke Word (DOCX) atau RTF yang bisa diedit. Gunakan OCR untuk membaca hasil scan dalam Bahasa Indonesia atau Inggris langsung di browser.",
    },
  },
  "watermark-ktp-kk": {
    en: { headline: ["Watermark", "KTP & KK"], caption: "Mark documents before sharing" },
    id: {
      headline: ["Watermark", "KTP & KK"],
      caption: "Beri tanda sebelum dokumen dibagikan",
    },
    idMetadata: {
      title: "Watermark KTP & KK Online – Tanpa Unggah",
      description:
        "Tambahkan watermark permanen pada KTP, KK, atau PDF. Tutup bagian sensitif dengan blok solid dan unduh hasilnya langsung dari browser tanpa unggah.",
    },
  },
  "json-formatter": {
    en: { headline: ["JSON", "Formatter"], caption: "Format, validate and minify" },
    id: { headline: ["JSON", "Formatter"], caption: "Rapikan, validasi, dan minify" },
    idMetadata: {
      title: "JSON Formatter Online – Validasi & Minify JSON",
      description:
        "Rapikan, validasi, dan minify JSON langsung di browser. Tempel teks atau buka file JSON, pilih indentasi, lalu salin atau unduh hasilnya.",
    },
  },
  pomodoro: {
    en: {
      headline: ["Pomodoro", "Timer"],
      caption: "Set your focus and break intervals",
    },
    id: { headline: ["Timer", "Pomodoro"], caption: "Atur durasi fokus dan istirahat" },
    idMetadata: {
      title: "Timer Pomodoro Online – Fokus & Istirahat",
      description:
        "Jalankan sesi fokus dengan timer Pomodoro gratis. Pilih preset, atur durasi fokus dan istirahat, lalu ikuti alarm langsung di browser.",
    },
  },
} satisfies Record<
  string,
  Record<Locale, PreviewCopy> & { idMetadata: { title: string; description: string } }
>;

export function getToolSocialPreview(slug: string, locale: Locale) {
  if (!Object.hasOwn(toolSocialPreviews, slug)) return;
  const copy = toolSocialPreviews[slug as keyof typeof toolSocialPreviews][locale];
  return {
    path: `/previews/social/${slug}-${locale}.jpg`,
    width: 1200,
    height: 630,
    alt: `${copy.headline.join(" ")} · Ramupod`,
  };
}

export function getIndonesianToolMetadata(slug: string) {
  if (!Object.hasOwn(toolSocialPreviews, slug)) return;
  return toolSocialPreviews[slug as keyof typeof toolSocialPreviews].idMetadata;
}
