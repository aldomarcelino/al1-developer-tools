import { archiveLimits } from "../../zip-tool/lib/limits.ts";
import type { Locale } from "../../../lib/i18n/config.ts";
import type { FileRouteAction } from "../../../lib/browser/tool-file-handoff.ts";

type Names = readonly [english: string, indonesian: string];
type Handoff = FileRouteAction extends infer Action
  ? Action extends FileRouteAction
    ? Omit<Action, "label">
    : never
  : never;
type Suggestion = { names: Names; maxBytes?: number; handoff: Handoff };

export type FileSuggestion = {
  tool: string;
  action: FileRouteAction;
  label: string;
  showToolName?: boolean;
};

const mb = 1024 ** 2;
const direct = (handoff: Handoff, names: Names, maxBytes?: number): Suggestion => ({
  handoff,
  names,
  maxBytes,
});

const checksum = direct(
  { tool: "hash-generator" },
  ["Generate checksum", "Buat checksum"],
  50 * mb
);
const createZip = direct(
  { tool: "zip-tool", mode: "create" },
  ["Pack into a ZIP", "Masukkan ke ZIP"],
  archiveLimits.inputBytes
);
const compressImage = direct(
  { tool: "image-compressor" },
  ["Compress or convert image", "Kompres atau konversi gambar"],
  30 * mb
);
const extractImageText = direct(
  { tool: "image-to-text" },
  ["Extract text (OCR)", "Ekstrak teks (OCR)"],
  25 * mb
);
const pickColors = direct(
  { tool: "image-color-picker" },
  ["Pick image colors", "Ambil warna dari gambar"],
  50 * mb
);
const checkResume = direct(
  { tool: "ats-resume-checker" },
  ["Check résumé for ATS", "Cek CV untuk ATS"],
  20 * mb
);
const watermark = direct({ tool: "watermark-ktp-kk" }, [
  "Watermark a personal document",
  "Beri watermark dokumen pribadi",
]);
const portrait = direct(
  { tool: "pas-foto-studio" },
  ["Make an ID photo", "Buat pas foto"],
  30 * mb
);
const favicon = direct({ tool: "favicon-generator" }, [
  "Create a favicon",
  "Buat favicon",
]);
const submission = direct({ tool: "document-submission-assistant" }, [
  "Check submission documents",
  "Cek dokumen pengumpulan",
]);
const captionMedia = direct({ tool: "subtitle-studio", mode: "media" }, [
  "Add captions to media",
  "Tambahkan subtitle ke media",
]);
const subtitleFile = direct({ tool: "subtitle-studio", mode: "subtitles" }, [
  "Edit or convert subtitles",
  "Edit atau konversi subtitle",
]);
const diffText = direct({ tool: "diff-viewer" }, ["Compare text", "Bandingkan teks"], mb);
const codeImage = direct(
  { tool: "code-to-image" },
  ["Turn text or code into an image", "Ubah teks atau kode jadi gambar"],
  mb
);
const markdownEditor = direct(
  { tool: "markdown-editor" },
  ["Edit Markdown", "Edit Markdown"],
  2 * mb
);
const markdownPdf = direct(
  { tool: "markdown-to-pdf" },
  ["Convert text or Markdown to PDF", "Ubah teks atau Markdown ke PDF"],
  10 * mb
);
const teleprompter = direct({ tool: "teleprompter", mode: "text" }, [
  "Read as a teleprompter script",
  "Baca sebagai naskah teleprompter",
]);
const schema = direct({ tool: "database-schema-designer" }, [
  "Import a database schema",
  "Impor skema database",
]);
const jsonToCsv = direct({ tool: "csv-json-converter", mode: "json-to-csv" }, [
  "Convert JSON to CSV",
  "Ubah JSON ke CSV",
]);
const xmlFormatter = direct({ tool: "xml-formatter" }, ["Format XML", "Rapikan XML"]);
const curlConverter = direct({ tool: "curl-to-code" }, [
  "Convert a cURL command to code",
  "Ubah perintah cURL jadi kode",
]);

const photo = [
  compressImage,
  extractImageText,
  direct({ tool: "image-resizer" }, [
    "Resize or crop image",
    "Potong atau ubah ukuran gambar",
  ]),
  pickColors,
  direct(
    { tool: "background-remover" },
    ["Remove background", "Hapus background"],
    30 * mb
  ),
  direct({ tool: "screenshot-studio" }, [
    "Style or annotate a screenshot",
    "Hias atau beri anotasi tangkapan layar",
  ]),
  favicon,
  watermark,
  portrait,
  submission,
  direct({ tool: "cv-builder", mode: "photo" }, [
    "Use as a CV photo",
    "Pakai sebagai foto CV",
  ]),
  direct({ tool: "linkedin-carousel-maker", mode: "image" }, [
    "Use in a LinkedIn carousel",
    "Pakai di carousel LinkedIn",
  ]),
];

const video = [
  direct({ tool: "video-studio" }, ["Edit in Video Studio", "Edit di Video Studio"]),
  direct({ tool: "video-trimmer" }, ["Trim video", "Pangkas video"]),
  direct({ tool: "video-compressor" }, ["Compress video", "Kompres video"]),
  direct({ tool: "video-converter" }, ["Convert video", "Konversi video"]),
  direct({ tool: "video-to-gif" }, ["Convert video to GIF", "Ubah video ke GIF"]),
  direct({ tool: "video-splitter" }, ["Split video", "Pisah video"]),
  direct({ tool: "video-merger" }, ["Merge videos", "Gabung video"]),
  direct({ tool: "video-resizer" }, ["Resize video", "Ubah ukuran video"]),
  direct({ tool: "video-cropper" }, ["Crop video", "Potong bingkai video"]),
  direct({ tool: "extract-audio" }, ["Extract audio", "Ekstrak audio"]),
  direct({ tool: "extract-video-frames" }, [
    "Extract video frames",
    "Ekstrak bingkai video",
  ]),
  direct({ tool: "remove-audio" }, ["Mute video", "Bisukan video"]),
  direct({ tool: "video-speed-controller" }, [
    "Change video speed",
    "Ubah kecepatan video",
  ]),
  direct({ tool: "video-watermark" }, ["Watermark video", "Beri watermark video"]),
  direct({ tool: "subtitle-editor" }, [
    "Edit subtitles in Video Studio",
    "Edit subtitle di Video Studio",
  ]),
];

const textActions = [
  direct({ tool: "text-cleaner" }, ["Clean up text", "Bersihkan teks"], mb),
  direct(
    { tool: "character-counter" },
    ["Count characters and words", "Hitung karakter dan kata"],
    mb
  ),
  diffText,
  codeImage,
  direct(
    { tool: "base64-url" },
    ["Encode or decode text", "Enkode atau dekode teks"],
    mb
  ),
];

const formats = {
  pdf: [
    direct({ tool: "pdf-editor" }, ["Edit PDF", "Edit PDF"]),
    direct({ tool: "pdf-compressor" }, ["Compress PDF", "Kompres PDF"]),
    direct({ tool: "pdf-merge-split" }, ["Merge or split PDF", "Gabung atau pisah PDF"]),
    direct({ tool: "pdf-to-image" }, ["Convert PDF to images", "Ubah PDF ke gambar"]),
    direct({ tool: "pdf-to-word" }, ["Convert PDF to Word", "Ubah PDF ke Word"], 50 * mb),
    direct(
      { tool: "pdf-to-markdown" },
      ["Convert PDF to Markdown", "Ubah PDF ke Markdown"],
      50 * mb
    ),
    direct({ tool: "pdf-compare" }, [
      "Compare with another PDF",
      "Bandingkan dengan PDF lain",
    ]),
    watermark,
    checkResume,
    submission,
    direct({ tool: "research-citation-manager", mode: "pdf" }, [
      "Attach PDF to a reference",
      "Lampirkan PDF ke referensi",
    ]),
  ],
  docx: [
    direct({ tool: "word-to-pdf" }, ["Convert Word to PDF", "Ubah Word ke PDF"], 25 * mb),
    checkResume,
    submission,
  ],
  doc: [
    direct({ tool: "word-to-pdf" }, ["Convert Word to PDF", "Ubah Word ke PDF"], 25 * mb),
  ],
  pptx: [
    direct({ tool: "split-pptx" }, ["Split PowerPoint slides", "Pisah slide PowerPoint"]),
    direct({ tool: "merge-pptx" }, ["Merge PowerPoint files", "Gabung file PowerPoint"]),
  ],
  jpeg: [
    ...photo.slice(0, 3),
    direct({ tool: "exif-viewer-remover" }, [
      "Inspect or remove EXIF",
      "Cek atau hapus EXIF",
    ]),
    direct({ tool: "image-to-pdf" }, ["Convert image to PDF", "Ubah gambar ke PDF"]),
    ...photo.slice(3),
  ],
  png: [
    ...photo.slice(0, 3),
    direct({ tool: "image-to-pdf" }, ["Convert image to PDF", "Ubah gambar ke PDF"]),
    ...photo.slice(3),
  ],
  webp: photo,
  gif: [
    direct(
      { tool: "image-compressor" },
      ["Compress or resize GIF", "Kompres atau ubah ukuran GIF"],
      30 * mb
    ),
    pickColors,
  ],
  avif: [compressImage, pickColors],
  bitmap: [compressImage],
  heic: [
    direct({ tool: "heic-to-jpg" }, [
      "Convert HEIC or HEIF to JPG or PNG",
      "Ubah HEIC atau HEIF ke JPG atau PNG",
    ]),
    portrait,
  ],
  svg: [
    direct({ tool: "svg-optimizer" }, ["Optimize SVG", "Optimalkan SVG"]),
    favicon,
    compressImage,
    xmlFormatter,
    codeImage,
  ],
  json: [
    direct({ tool: "json-formatter" }, ["Format JSON", "Rapikan JSON"]),
    direct({ tool: "json-path" }, [
      "Query JSON with JSONPath",
      "Cari data dengan JSONPath",
    ]),
    jsonToCsv,
    direct({ tool: "json-yaml-converter", mode: "json-to-yaml" }, [
      "Convert JSON to YAML",
      "Ubah JSON ke YAML",
    ]),
    direct({ tool: "json-to-typescript" }, [
      "Generate TypeScript types",
      "Buat tipe TypeScript",
    ]),
  ],
  yaml: [
    direct({ tool: "json-yaml-converter", mode: "yaml-to-json" }, [
      "Convert YAML to JSON",
      "Ubah YAML ke JSON",
    ]),
    codeImage,
    diffText,
  ],
  env: [
    direct({ tool: "json-yaml-converter", mode: "env-to-json" }, [
      "Convert .env to JSON",
      "Ubah .env ke JSON",
    ]),
    diffText,
  ],
  csv: [
    direct({ tool: "csv-json-converter", mode: "csv-to-json" }, [
      "Convert CSV to JSON",
      "Ubah CSV ke JSON",
    ]),
    direct({ tool: "barcode-generator" }, [
      "Generate barcodes from CSV",
      "Buat barcode dari CSV",
    ]),
    direct({ tool: "flashcard-maker", mode: "text" }, [
      "Import CSV as flashcards",
      "Impor CSV sebagai kartu belajar",
    ]),
    direct({ tool: "class-schedule-maker", mode: "csv" }, [
      "Import a class schedule CSV",
      "Impor CSV jadwal kuliah",
    ]),
    direct({ tool: "job-application-tracker", mode: "csv" }, [
      "Import job applications from CSV",
      "Impor lamaran kerja dari CSV",
    ]),
  ],
  tsv: [
    direct({ tool: "csv-json-converter", mode: "tsv-to-json" }, [
      "Convert TSV to JSON",
      "Ubah TSV ke JSON",
    ]),
    direct({ tool: "flashcard-maker", mode: "text" }, [
      "Import TSV as flashcards",
      "Impor TSV sebagai kartu belajar",
    ]),
  ],
  xml: [xmlFormatter, codeImage, diffText],
  csl: [
    direct({ tool: "citation-generator", mode: "style" }, [
      "Import a citation style",
      "Impor gaya sitasi",
    ]),
    xmlFormatter,
  ],
  bibliography: [
    direct({ tool: "citation-generator", mode: "bibliography" }, [
      "Import citations",
      "Impor sitasi",
    ]),
    direct({ tool: "research-citation-manager", mode: "bibliography" }, [
      "Import research references",
      "Impor referensi riset",
    ]),
  ],
  sql: [
    direct({ tool: "sql-formatter" }, ["Format SQL", "Rapikan SQL"]),
    schema,
    codeImage,
    diffText,
  ],
  dbml: [schema, codeImage, diffText],
  markdown: [
    markdownEditor,
    markdownPdf,
    direct({ tool: "linkedin-carousel-maker", mode: "text" }, [
      "Turn Markdown into a LinkedIn carousel",
      "Ubah Markdown jadi carousel LinkedIn",
    ]),
    teleprompter,
    ...textActions,
  ],
  text: [
    markdownEditor,
    markdownPdf,
    ...textActions,
    teleprompter,
    checkResume,
    direct({ tool: "text-to-speech" }, ["Read text aloud", "Bacakan teks"]),
    direct({ tool: "cover-letter-builder", mode: "resume" }, [
      "Import a text cover letter",
      "Impor surat lamaran teks",
    ]),
    direct({ tool: "linkedin-carousel-maker", mode: "text" }, [
      "Turn text into a LinkedIn carousel",
      "Ubah teks jadi carousel LinkedIn",
    ]),
  ],
  code: [codeImage, diffText, ...textActions],
  html: [
    direct({ tool: "html-playground" }, ["Open HTML playground", "Buka playground HTML"]),
    codeImage,
    diffText,
  ],
  tex: [
    direct({ tool: "latex-editor" }, ["Edit LaTeX", "Edit LaTeX"]),
    codeImage,
    diffText,
  ],
  curl: [curlConverter, codeImage, diffText],
  calendar: [
    direct({ tool: "planner", mode: "calendar" }, [
      "Import calendar into Planner",
      "Impor kalender ke Planner",
    ]),
  ],
  har: [
    direct({ tool: "qa-bug-report" }, [
      "Attach HAR to a bug report",
      "Lampirkan HAR ke laporan bug",
    ]),
    diffText,
  ],
  captions: [subtitleFile, teleprompter],
  subtitles: [subtitleFile],
  webvideo: [
    ...video.slice(0, 5),
    captionMedia,
    direct({ tool: "screen-recorder" }, ["Preview recording", "Lihat pratinjau rekaman"]),
    ...video.slice(5),
  ],
  mov: [...video.slice(0, 5), captionMedia, ...video.slice(5)],
  video,
  audio: [
    captionMedia,
    direct({ tool: "video-studio" }, [
      "Use audio in Video Studio",
      "Pakai audio di Video Studio",
    ]),
  ],
  zip: [direct({ tool: "unzip" }, ["Open ZIP", "Buka ZIP"], archiveLimits.inputBytes)],
} satisfies Record<string, readonly Suggestion[]>;

type FileKind = keyof typeof formats;

const extensions: Readonly<Record<string, FileKind>> = {
  pdf: "pdf",
  docx: "docx",
  doc: "doc",
  pptx: "pptx",
  jpg: "jpeg",
  jpeg: "jpeg",
  jfif: "jpeg",
  png: "png",
  webp: "webp",
  gif: "gif",
  avif: "avif",
  bmp: "bitmap",
  ico: "bitmap",
  jxl: "bitmap",
  apng: "bitmap",
  heic: "heic",
  heif: "heic",
  svg: "svg",
  json: "json",
  yaml: "yaml",
  yml: "yaml",
  env: "env",
  csv: "csv",
  tsv: "tsv",
  xml: "xml",
  xhtml: "xml",
  plist: "xml",
  rss: "xml",
  atom: "xml",
  csl: "csl",
  bib: "bibliography",
  ris: "bibliography",
  jsonld: "json",
  rdf: "xml",
  sql: "sql",
  dbml: "dbml",
  md: "markdown",
  markdown: "markdown",
  mdx: "code",
  txt: "text",
  text: "text",
  log: "code",
  ini: "code",
  toml: "code",
  conf: "code",
  js: "code",
  jsx: "code",
  mjs: "code",
  cjs: "code",
  ts: "code",
  tsx: "code",
  css: "code",
  scss: "code",
  py: "code",
  rb: "code",
  go: "code",
  rs: "code",
  java: "code",
  kt: "code",
  swift: "code",
  c: "code",
  h: "code",
  cpp: "code",
  cs: "code",
  php: "code",
  sh: "code",
  bash: "code",
  vue: "code",
  svelte: "code",
  ps1: "code",
  patch: "code",
  diff: "code",
  html: "html",
  htm: "html",
  tex: "tex",
  curl: "curl",
  ics: "calendar",
  har: "har",
  srt: "captions",
  vtt: "captions",
  ass: "subtitles",
  ssa: "subtitles",
  mp4: "webvideo",
  webm: "webvideo",
  mov: "mov",
  m4v: "video",
  mkv: "video",
  avi: "video",
  mp3: "audio",
  wav: "audio",
  m4a: "audio",
  ogg: "audio",
  aac: "audio",
  flac: "audio",
  zip: "zip",
};

const mimeTypes: Readonly<Record<string, FileKind>> = {
  "application/pdf": "pdf",
  "application/msword": "doc",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "docx",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation": "pptx",
  "image/jpeg": "jpeg",
  "image/jpg": "jpeg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
  "image/avif": "avif",
  "image/bmp": "bitmap",
  "image/x-icon": "bitmap",
  "image/vnd.microsoft.icon": "bitmap",
  "image/jxl": "bitmap",
  "image/apng": "bitmap",
  "image/heic": "heic",
  "image/heif": "heic",
  "image/svg+xml": "svg",
  "application/json": "json",
  "text/json": "json",
  "application/yaml": "yaml",
  "text/yaml": "yaml",
  "application/x-yaml": "yaml",
  "text/x-yaml": "yaml",
  "text/csv": "csv",
  "text/tab-separated-values": "tsv",
  "application/sql": "sql",
  "application/csv": "csv",
  "text/x-csv": "csv",
  "application/x-bibtex": "bibliography",
  "application/x-research-info-systems": "bibliography",
  "text/x-sql": "sql",
  "application/xml": "xml",
  "text/xml": "xml",
  "application/xhtml+xml": "xml",
  "text/plain": "text",
  "text/markdown": "markdown",
  "text/html": "html",
  "text/x-tex": "tex",
  "text/calendar": "calendar",
  "text/vtt": "captions",
  "application/x-subrip": "captions",
  "video/mp4": "webvideo",
  "video/webm": "webvideo",
  "video/quicktime": "mov",
  "video/x-msvideo": "video",
  "video/x-matroska": "video",
  "video/x-m4v": "video",
  "audio/mpeg": "audio",
  "audio/wav": "audio",
  "audio/x-wav": "audio",
  "audio/mp4": "audio",
  "audio/aac": "audio",
  "audio/ogg": "audio",
  "audio/flac": "audio",
  "audio/x-flac": "audio",
  "application/zip": "zip",
  "application/x-zip-compressed": "zip",
};

const backupTargets = {
  notes: { tool: "notes" },
  "habit-tracker": { tool: "habit-tracker" },
  "class-schedule-maker": { tool: "class-schedule-maker", mode: "backup" },
  "research-citation-manager": { tool: "research-citation-manager", mode: "backup" },
  "job-application-tracker": { tool: "job-application-tracker", mode: "backup" },
  planner: { tool: "planner", mode: "backup" },
  "linkedin-carousel-maker": { tool: "linkedin-carousel-maker", mode: "backup" },
  "flashcard-maker": { tool: "flashcard-maker", mode: "backup" },
  "gpa-ipk-simulator": { tool: "gpa-ipk-simulator" },
  teleprompter: { tool: "teleprompter", mode: "backup" },
  "salary-offer-comparator": { tool: "salary-offer-comparator" },
  "subtitle-studio": { tool: "subtitle-studio", mode: "backup" },
  "cover-letter-builder": { tool: "cover-letter-builder", mode: "backup" },
  "cv-builder": { tool: "cv-builder", mode: "backup" },
  "interview-preparation-studio": { tool: "interview-preparation-studio" },
} satisfies Record<string, Handoff>;
type BackupTarget = keyof typeof backupTargets;

const backupRoutes: readonly [RegExp, BackupTarget][] = [
  [/^ramupod-notes-/, "notes"],
  [/^ramupod-habits(?:-|\.json)/, "habit-tracker"],
  [/^ramupod-schedules-backup/, "class-schedule-maker"],
  [/^ramupod-research-backup/, "research-citation-manager"],
  [/^ramupod-job-tracker-backup/, "job-application-tracker"],
  [/^ramupod-planner-backup/, "planner"],
  [/\.ramupod-carousel\.json$/, "linkedin-carousel-maker"],
  [/^ramupod-flashcards-backup/, "flashcard-maker"],
  [/^ramupod-gpa-backup/, "gpa-ipk-simulator"],
  [/^ramupod-teleprompter-backup/, "teleprompter"],
  [/^salary-offer-comparison\.json$/, "salary-offer-comparator"],
];

export const fileSampleBytes = 32 * 1024;

function detectAppBackup(value: object): BackupTarget | undefined {
  if ("schemaVersion" in value && value.schemaVersion === 1) {
    if ("activeTrackId" in value && "tracks" in value && Array.isArray(value.tracks))
      return "subtitle-studio";
    if ("applicant" in value && "job" in value && "contentTemplate" in value)
      return "cover-letter-builder";
  }
  if (
    "version" in value &&
    value.version === 2 &&
    "profile" in value &&
    "design" in value &&
    "sections" in value &&
    Array.isArray(value.sections)
  )
    return "cv-builder";
  if ("comparisonCurrency" in value && "offers" in value && Array.isArray(value.offers))
    return "salary-offer-comparator";
  if (
    "project" in value &&
    value.project &&
    typeof value.project === "object" &&
    "companyName" in value.project &&
    "jobDescription" in value.project &&
    "mockSessions" in value.project &&
    Array.isArray(value.project.mockSessions)
  )
    return "interview-preparation-studio";
  return undefined;
}

function detectSample(sample: Uint8Array): {
  kind?: FileKind;
  mime?: string;
  curl?: boolean;
  har?: boolean;
  backup?: BackupTarget;
} {
  const prefix = String.fromCharCode(...sample.subarray(0, 16));
  if (/^GIF8[79]a/.test(prefix)) return { kind: "gif", mime: "image/gif" };
  if (prefix.startsWith("%PDF-")) return { kind: "pdf", mime: "application/pdf" };
  if (prefix.startsWith("\x89PNG\r\n\x1a\n")) return { kind: "png", mime: "image/png" };
  if (prefix.startsWith("\xff\xd8\xff")) return { kind: "jpeg", mime: "image/jpeg" };
  if (prefix.startsWith("RIFF") && prefix.slice(8, 12) === "WEBP")
    return { kind: "webp", mime: "image/webp" };
  if (prefix.startsWith("PK\x03\x04") || prefix.startsWith("PK\x05\x06"))
    return { kind: "zip", mime: "application/zip" };
  if (sample.some((byte) => byte < 9 || (byte > 13 && byte < 32))) return {};
  const text = new TextDecoder().decode(sample, { stream: true }).trimStart();
  if (!text || text.includes("\ufffd")) return {};
  if (/^WEBVTT(?:\s|$)|^\d+\r?\n\d\d:\d\d:\d\d[,\.]\d+\s+-->/.test(text))
    return { kind: "captions" };
  if (/^BEGIN:VCALENDAR\b/i.test(text)) return { kind: "calendar" };
  if (/^TY\s+-\s+\w+|^@(article|book|inproceedings|misc)\s*[({]/i.test(text))
    return { kind: "bibliography" };
  if (/^(?:<\?xml[^>]*>\s*)?<svg[\s>]/i.test(text))
    return { kind: "svg", mime: "image/svg+xml" };
  if (/^<\?xml\b/.test(text)) return { kind: "xml" };
  if (/^(?:<!doctype html|<html[\s>])/i.test(text)) return { kind: "html" };
  if (text.startsWith("{") || text.startsWith("[")) {
    try {
      const parsed: unknown = JSON.parse(text);
      if (typeof parsed === "object" && parsed !== null) {
        const log = "log" in parsed ? parsed.log : null;
        return {
          kind: "json",
          backup: detectAppBackup(parsed),
          har: Boolean(
            log &&
            typeof log === "object" &&
            "entries" in log &&
            Array.isArray(log.entries) &&
            "version" in log
          ),
        };
      }
    } catch {
      // A partial sample is insufficient to confirm JSON.
    }
  }
  if (/^(?:#![^\n]+\n\s*)?curl(?:\.exe)?\s/i.test(text))
    return { kind: "curl", curl: true };
  return { kind: "text" };
}

export function getFileRoute(
  file: Pick<File, "name" | "type"> & Partial<Pick<File, "size">>,
  locale: Locale = "en",
  sample?: Uint8Array
): {
  kind: FileKind | undefined;
  detectedMime?: string;
  handoffName?: string;
  actions: readonly FileSuggestion[];
} {
  const name = file.name.toLowerCase();
  const extension = name.match(/\.([a-z\d]+)$/)?.[1] ?? "";
  const mime = file.type.toLowerCase().split(";")[0].trim();
  const inferred = sample ? detectSample(sample) : undefined;
  const declared = /^\.env(?:\.|$)/.test(name)
    ? "env"
    : Object.hasOwn(extensions, extension)
      ? extensions[extension]
      : undefined;
  const mimeKind = Object.hasOwn(mimeTypes, mime)
    ? mimeTypes[mime]
    : mime.endsWith("+json")
      ? "json"
      : mime.endsWith("+xml")
        ? "xml"
        : mime.startsWith("text/")
          ? "text"
          : undefined;
  const signature =
    inferred?.mime &&
    inferred.kind !== "zip" &&
    (inferred.kind !== "svg" || !declared || declared === "text")
      ? inferred.kind
      : undefined;
  const kind =
    signature ??
    (declared && declared !== "text"
      ? declared
      : mimeKind && mimeKind !== "text"
        ? mimeKind
        : (inferred?.kind ?? declared ?? mimeKind));
  const detectedMime =
    inferred?.kind === kind && inferred?.mime !== mime ? inferred?.mime : undefined;
  // A few importers validate the suffix even when the browser supplies an exact MIME type.
  const nameSuffix =
    kind === "text"
      ? "txt"
      : kind === "markdown"
        ? "md"
        : kind === "pdf" ||
            kind === "doc" ||
            kind === "docx" ||
            kind === "pptx" ||
            kind === "tex"
          ? kind
          : undefined;
  const handoffName =
    nameSuffix && !(extension && declared === kind && extension !== "text")
      ? `${file.name || "file"}.${nameSuffix}`
      : undefined;
  const extras: Suggestion[] = [];
  const backup =
    kind === "json" &&
    (inferred?.backup ?? backupRoutes.find(([pattern]) => pattern.test(name))?.[1]);
  if (backup)
    extras.push(
      direct(backupTargets[backup], ["Restore app backup", "Pulihkan cadangan aplikasi"])
    );
  if (kind === "json" && inferred?.har) extras.push(formats.har[0]);
  if (kind === "code" && inferred?.curl) extras.push(curlConverter);
  const suggestions =
    file.size === 0
      ? [createZip, checksum]
      : [
          ...extras,
          ...(kind ? formats[kind] : []),
          ...(kind === "zip" ? [] : [createZip]),
          checksum,
        ];
  const seen = new Set<string>();
  const actions: FileSuggestion[] = [];
  for (const suggestion of suggestions) {
    if (suggestion.maxBytes && file.size !== undefined && file.size > suggestion.maxBytes)
      continue;
    const { tool } = suggestion.handoff;
    if (seen.has(tool)) continue;
    seen.add(tool);
    const label = suggestion.names[locale === "id" ? 1 : 0];
    actions.push({
      tool,
      label,
      action: { ...suggestion.handoff, label },
      showToolName: tool === backup,
    });
  }
  return { kind, detectedMime, handoffName, actions };
}
