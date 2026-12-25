import type { Locale } from "../i18n/config.ts";

export type SocialAccent = "lime" | "orange" | "lilac" | "green";

export type PreviewCopy = { headline: [string, string]; caption: string };

export type SocialPreviewAsset = {
  path: string;
  width: 1200;
  height: 630;
  alt: string;
};

type ToolPreviewDefinition = Record<Locale, PreviewCopy> & {
  idMetadata: { title: string; description: string };
};

type HubPreviewDefinition = Record<Locale, PreviewCopy> & {
  accent: SocialAccent;
};

export const toolSocialPreviews = {
  // ── 5 existing bespoke previews ───────────────────────────────────────────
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

  // ── 15 flagship tools (Opsi A expansion) ──────────────────────────────────
  "pdf-editor": {
    en: { headline: ["PDF", "Editor"], caption: "Add text, highlight and sign PDFs" },
    id: {
      headline: ["Edit", "PDF Online"],
      caption: "Tambah teks, sorot, dan tanda tangan",
    },
    idMetadata: {
      title: "Edit PDF Online Gratis – Teks, Sorotan & Tanda Tangan",
      description:
        "Edit dan beri anotasi file PDF langsung di browser. Tambahkan teks, stabilo, kotak penutup, bentuk, dan tanda tangan tanpa unggah ke server.",
    },
  },
  "pdf-merge-split": {
    en: {
      headline: ["Merge &", "Split PDF"],
      caption: "Reorder, combine and extract pages",
    },
    id: {
      headline: ["Gabung &", "Pisah PDF"],
      caption: "Susun ulang dan ekstrak halaman PDF",
    },
    idMetadata: {
      title: "Gabung & Pisah PDF Online – Susun Halaman Gratis",
      description:
        "Gabungkan beberapa file PDF, pisahkan halaman tertentu, susun ulang urutan, atau selipkan hasil scan bolak-balik langsung di browser tanpa unggah.",
    },
  },
  "pdf-compressor": {
    en: { headline: ["Compress", "PDF"], caption: "Shrink PDF size for portal uploads" },
    id: {
      headline: ["Kompres", "PDF Online"],
      caption: "Kecilkan ukuran PDF di browser",
    },
    idMetadata: {
      title: "Kompres PDF Online Gratis – Perkecil Ukuran File",
      description:
        "Kecilkan ukuran file PDF hingga 50 MB langsung di browser. Pilih level kompresi, bandingkan ukuran hasil, dan cek batas unggah tanpa kirim file.",
    },
  },
  "cv-builder": {
    en: { headline: ["CV", "Studio"], caption: "12 templates with DOCX & PDF export" },
    id: { headline: ["CV", "Studio"], caption: "12 template siap ekspor Word & PDF" },
    idMetadata: {
      title: "Buat CV Online Gratis – 12 Template Word & PDF",
      description:
        "Pilih dari 12 template CV profesional, edit langsung di halaman, dan ekspor ke Word (DOCX) yang bisa diedit atau cetak ke PDF langsung di browser.",
    },
  },
  "pas-foto-studio": {
    en: {
      headline: ["ID Photo", "Studio"],
      caption: "2x3, 3x4, 4x6 and 4R/A4 print sheets",
    },
    id: { headline: ["Pas Foto", "Studio"], caption: "2x3, 3x4, 4x6 & ganti latar foto" },
    idMetadata: {
      title: "Pas Foto Studio Online – 2x3, 3x4, 4x6 & Ganti Latar",
      description:
        "Ubah foto biasa jadi pas foto 2x3, 3x4, atau 4x6 cm. Ganti warna latar, atur DPI dan batas KB, lalu susun lembar cetak 4R atau A4 tanpa unggah.",
    },
  },
  "background-remover": {
    en: {
      headline: ["Background", "Remover"],
      caption: "Cut out subjects to transparent PNG",
    },
    id: {
      headline: ["Hapus", "Background"],
      caption: "Potong latar foto jadi PNG transparan",
    },
    idMetadata: {
      title: "Hapus Background Foto Online – PNG Transparan",
      description:
        "Hapus latar belakang foto JPG, PNG, dan WebP langsung di browser. Bandingkan hasil, pilih warna latar baru, lalu unduh PNG transparan tanpa unggah.",
    },
  },
  "latex-editor": {
    en: { headline: ["LaTeX", "Editor"], caption: "Compile equations & reports to PDF" },
    id: { headline: ["Editor", "LaTeX"], caption: "Kompilasi rumus & laporan ke PDF" },
    idMetadata: {
      title: "Editor LaTeX Online – Kompilasi Laporan ke PDF",
      description:
        "Tulis rumus dan laporan praktikum dalam LaTeX atau buka file .tex. Kompilasi lokal dengan pdfLaTeX, pratinjau tiap halaman, dan unduh PDF gratis.",
    },
  },
  "qr-code-generator": {
    en: {
      headline: ["QR Code", "Generator"],
      caption: "Create PNG & SVG codes for links & Wi-Fi",
    },
    id: { headline: ["Buat", "Kode QR"], caption: "QR untuk tautan, teks, dan Wi-Fi" },
    idMetadata: {
      title: "Buat Kode QR Online Gratis – Link, Teks & Wi-Fi",
      description:
        "Buat kode QR untuk URL, teks, dan jaringan Wi-Fi langsung di browser. Pratinjau hasilnya lalu unduh dalam format PNG atau SVG gratis tanpa akun.",
    },
  },
  "screenshot-studio": {
    en: {
      headline: ["Screenshot", "Studio"],
      caption: "Annotate, redact & frame screenshots",
    },
    id: {
      headline: ["Screenshot", "Studio"],
      caption: "Anotasi, sensor & bingkai tangkapan",
    },
    idMetadata: {
      title: "Studio Screenshot Online – Anotasi, Sensor & Bingkai",
      description:
        "Beri panah, sorotan, sensor blok permanen, bayangan, dan bingkai browser pada screenshot PNG, JPG, atau WebP langsung di browser tanpa unggah.",
    },
  },
  "regex-tester": {
    en: {
      headline: ["Regex", "Tester"],
      caption: "Test patterns, groups & replacements",
    },
    id: { headline: ["Uji", "Regex"], caption: "Tes pola, grup tangkapan & replace" },
    idMetadata: {
      title: "Uji Regex Online – Preview Match & Replacement",
      description:
        "Uji ekspresi reguler JavaScript langsung di browser. Lihat kecocokan pola, grup tangkapan, ubah flag, dan pratinjau hasil penggantian tanpa akun.",
    },
  },
  "jwt-decoder": {
    en: { headline: ["JWT", "Decoder"], caption: "Inspect headers, claims & expiry" },
    id: { headline: ["JWT", "Decoder"], caption: "Periksa header, klaim & masa berlaku" },
    idMetadata: {
      title: "JWT Decoder Online – Periksa Header & Klaim Token",
      description:
        "Dekode header dan payload JSON Web Token langsung di browser. Periksa isi klaim dan waktu kedaluwarsa secara lokal tanpa mengirim token ke server.",
    },
  },
  "heic-to-jpg": {
    en: {
      headline: ["HEIC to", "JPG & PNG"],
      caption: "Convert iPhone photos locally in batch",
    },
    id: {
      headline: ["HEIC ke", "JPG & PNG"],
      caption: "Konversi foto iPhone massal di browser",
    },
    idMetadata: {
      title: "Konversi HEIC ke JPG & PNG Online – Tanpa Unggah",
      description:
        "Ubah foto HEIC dan HEIF dari iPhone menjadi JPG atau PNG langsung di browser. Atur kualitas, konversi banyak file, lalu unduh satu per satu atau ZIP.",
    },
  },
  "image-to-text": {
    en: {
      headline: ["Image to", "Text (OCR)"],
      caption: "Extract editable text from photos",
    },
    id: {
      headline: ["Gambar ke", "Teks (OCR)"],
      caption: "Ekstrak teks dari foto & hasil scan",
    },
    idMetadata: {
      title: "Gambar ke Teks (OCR) Online – Indonesia & Inggris",
      description:
        "Ekstrak teks dari foto JPG, PNG, dan WebP langsung di browser. Mendukung OCR Bahasa Indonesia dan Inggris, crop, rotasi, serta ekspor TXT atau DOCX.",
    },
  },
  "citation-generator": {
    en: {
      headline: ["Citation", "Generator"],
      caption: "APA 7, MLA 9, IEEE & BibTeX exports",
    },
    id: {
      headline: ["Generator", "Sitasi"],
      caption: "APA 7, MLA 9, IEEE & daftar pustaka",
    },
    idMetadata: {
      title: "Generator Sitasi Online – APA 7, MLA 9 & IEEE",
      description:
        "Buat sitasi APA 7, MLA 9, Chicago, Harvard, dan IEEE akurat dari DOI, ISBN, PMID, atau URL. Kelola daftar pustaka dan ekspor DOCX, PDF, atau BibTeX.",
    },
  },
  "invoice-generator": {
    en: {
      headline: ["Invoice &", "Receipt"],
      caption: "Create PDF invoices in IDR, USD & EUR",
    },
    id: {
      headline: ["Invoice &", "Kuitansi"],
      caption: "Buat PDF invoice dalam IDR, USD & EUR",
    },
    idMetadata: {
      title: "Buat Invoice & Kuitansi PDF Online Gratis",
      description:
        "Buat invoice atau kuitansi lengkap dengan daftar item, pajak, dan diskon. Unduh PDF rapi dalam mata uang IDR, USD, atau EUR gratis tanpa akun.",
    },
  },
} satisfies Record<string, ToolPreviewDefinition>;

export const audienceSocialPreviews = {
  students: {
    accent: "lime",
    en: {
      headline: ["Student", "Toolkit"],
      caption: "LaTeX, citations, schedules & thesis tools",
    },
    id: {
      headline: ["Paket Alat", "Mahasiswa"],
      caption: "LaTeX, sitasi, jadwal kuliah & skripsi",
    },
  },
  "job-seekers": {
    accent: "orange",
    en: {
      headline: ["Job Seeker", "Toolkit"],
      caption: "CV Studio, ID photos, PDF & job tracker",
    },
    id: {
      headline: ["Paket", "Pencari Kerja"],
      caption: "CV Studio, pas foto, kompres PDF & lamaran",
    },
  },
  creators: {
    accent: "lilac",
    en: {
      headline: ["Creator", "Toolkit"],
      caption: "Carousels, screenshots, video & audio",
    },
    id: {
      headline: ["Paket Alat", "Kreator"],
      caption: "Carousel, screenshot, kompres gambar & video",
    },
  },
  developers: {
    accent: "green",
    en: {
      headline: ["Developer", "Toolkit"],
      caption: "JSON, JWT, Regex, SQL & bug reports",
    },
    id: {
      headline: ["Paket Alat", "Developer"],
      caption: "JSON, JWT, Regex, SQL & laporan bug",
    },
  },
} satisfies Record<string, HubPreviewDefinition>;

export const categorySocialPreviews = {
  image: {
    accent: "lime",
    en: {
      headline: ["Image", "Tools"],
      caption: "Compress, resize, remove background & OCR",
    },
    id: {
      headline: ["Alat", "Gambar"],
      caption: "Kompres, ubah ukuran, hapus latar & OCR",
    },
  },
  documents: {
    accent: "orange",
    en: {
      headline: ["PDF &", "Documents"],
      caption: "Edit, merge, compress & convert PDFs",
    },
    id: {
      headline: ["PDF &", "Dokumen"],
      caption: "Edit, gabung, kompres & konversi PDF",
    },
  },
  data: {
    accent: "green",
    en: {
      headline: ["JSON, SQL", "& Data"],
      caption: "Format JSON/SQL, convert YAML & CSV",
    },
    id: {
      headline: ["JSON, SQL", "& Data"],
      caption: "Rapikan JSON/SQL, konversi YAML & CSV",
    },
  },
  developer: {
    accent: "green",
    en: {
      headline: ["Developer", "Tools"],
      caption: "Regex, diff, cURL, API client & types",
    },
    id: {
      headline: ["Alat", "Developer"],
      caption: "Regex, diff, cURL, API client & tipe TS",
    },
  },
  text: {
    accent: "green",
    en: {
      headline: ["Text &", "Writing"],
      caption: "Markdown, cleaner, word count & notes",
    },
    id: {
      headline: ["Teks &", "Tulisan"],
      caption: "Markdown, rapikan teks, hitung kata & catatan",
    },
  },
  design: {
    accent: "lilac",
    en: {
      headline: ["Design &", "Visuals"],
      caption: "SVG optimizer, palettes, contrast & OG",
    },
    id: {
      headline: ["Desain &", "Visual"],
      caption: "Optimasi SVG, palet warna, kontras & OG",
    },
  },
  career: {
    accent: "orange",
    en: {
      headline: ["Career", "Tools"],
      caption: "CV Studio, ATS check, cover letter & jobs",
    },
    id: {
      headline: ["Alat", "Karier"],
      caption: "CV Studio, cek ATS, surat lamaran & tracker",
    },
  },
  files: {
    accent: "lime",
    en: {
      headline: ["File & ZIP", "Tools"],
      caption: "Create ZIP, extract archives & bulk rename",
    },
    id: {
      headline: ["Alat File", "& ZIP"],
      caption: "Buat ZIP, ekstrak arsip & rename massal",
    },
  },
  utilities: {
    accent: "lime",
    en: {
      headline: ["Everyday", "Utilities"],
      caption: "Calculators, units, dates, QR & timers",
    },
    id: {
      headline: ["Kebutuhan", "Harian"],
      caption: "Kalkulator, konversi, tanggal, QR & timer",
    },
  },
  business: {
    accent: "orange",
    en: {
      headline: ["Business", "Tools"],
      caption: "Invoices, receipts, barcodes & cost tools",
    },
    id: {
      headline: ["Alat", "Bisnis"],
      caption: "Invoice, kuitansi, barcode & kalkulator biaya",
    },
  },
  social: {
    accent: "lilac",
    en: {
      headline: ["Social", "Tools"],
      caption: "Content planner, captions & UTM links",
    },
    id: {
      headline: ["Media", "Sosial"],
      caption: "Content planner, caption & link UTM",
    },
  },
  security: {
    accent: "green",
    en: {
      headline: ["Security", "& Tokens"],
      caption: "JWT, keys, TOTP 2FA & SHA checksums",
    },
    id: {
      headline: ["Keamanan", "& Token"],
      caption: "JWT, kunci SSH, TOTP 2FA & hash SHA",
    },
  },
  media: {
    accent: "lilac",
    en: {
      headline: ["Audio &", "Video Tools"],
      caption: "Record, trim, compress, subtitle & voice",
    },
    id: {
      headline: ["Audio &", "Video"],
      caption: "Rekam layar, potong, kompres, subtitle & suara",
    },
  },
} satisfies Record<string, HubPreviewDefinition>;

export const pageSocialPreviews = {
  "student-dashboard": {
    accent: "lime",
    en: {
      headline: ["Student", "Dashboard"],
      caption: "Classes, deadlines, exams & GPA progress",
    },
    id: {
      headline: ["Dashboard", "Mahasiswa"],
      caption: "Jadwal kuliah, tugas, ujian & progres IPK",
    },
  },
} satisfies Record<string, HubPreviewDefinition>;

export function getToolSocialPreview(
  slug: string,
  locale: Locale
): SocialPreviewAsset | undefined {
  if (!Object.hasOwn(toolSocialPreviews, slug)) return;
  const copy = toolSocialPreviews[slug as keyof typeof toolSocialPreviews][locale];
  return {
    path: `/previews/social/${slug}-${locale}.jpg`,
    width: 1200,
    height: 630,
    alt: `${copy.headline.join(" ")} · Ramupod`,
  };
}

export function getAudienceSocialPreview(
  slug: string,
  locale: Locale
): SocialPreviewAsset | undefined {
  if (!Object.hasOwn(audienceSocialPreviews, slug)) return;
  const copy =
    audienceSocialPreviews[slug as keyof typeof audienceSocialPreviews][locale];
  return {
    path: `/previews/social/for-${slug}-${locale}.jpg`,
    width: 1200,
    height: 630,
    alt: `${copy.headline.join(" ")} · Ramupod`,
  };
}

export function getCategorySocialPreview(
  slug: string,
  locale: Locale
): SocialPreviewAsset | undefined {
  if (!Object.hasOwn(categorySocialPreviews, slug)) return;
  const copy =
    categorySocialPreviews[slug as keyof typeof categorySocialPreviews][locale];
  return {
    path: `/previews/social/cat-${slug}-${locale}.jpg`,
    width: 1200,
    height: 630,
    alt: `${copy.headline.join(" ")} · Ramupod`,
  };
}

export function getPageSocialPreview(
  slug: string,
  locale: Locale
): SocialPreviewAsset | undefined {
  if (!Object.hasOwn(pageSocialPreviews, slug)) return;
  const copy = pageSocialPreviews[slug as keyof typeof pageSocialPreviews][locale];
  return {
    path: `/previews/social/page-${slug}-${locale}.jpg`,
    width: 1200,
    height: 630,
    alt: `${copy.headline.join(" ")} · Ramupod`,
  };
}

export function getIndonesianToolMetadata(slug: string) {
  if (!Object.hasOwn(toolSocialPreviews, slug)) return;
  return toolSocialPreviews[slug as keyof typeof toolSocialPreviews].idMetadata;
}
