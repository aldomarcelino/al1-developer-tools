import type { DocumentRequirement } from "./types.ts";

export interface SubmissionTemplateDef {
  id: string;
  name: string;
  nameId: string;
  category: string;
  description: string;
  descriptionId: string;
  buildRequirements: () => DocumentRequirement[];
}

export function makeReqId(prefix = "req"): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}_${crypto.randomUUID().slice(0, 10)}`;
  }
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

function req(
  partial: Partial<DocumentRequirement> & { name: string }
): DocumentRequirement {
  return {
    id: partial.id ?? makeReqId(),
    name: partial.name,
    nameId: partial.nameId,
    description: partial.description ?? "",
    required: partial.required ?? true,
    acceptedFormats: partial.acceptedFormats ?? ["pdf"],
    maxSizeBytes: partial.maxSizeBytes ?? 2 * 1024 * 1024,
    minSizeBytes: partial.minSizeBytes ?? null,
    minPages: partial.minPages ?? null,
    maxPages: partial.maxPages ?? null,
    exactPages: partial.exactPages ?? null,
    filenamePattern: partial.filenamePattern ?? "{document_type}_{full_name}",
    aspectRatio: partial.aspectRatio ?? null,
    minWidth: partial.minWidth ?? null,
    minHeight: partial.minHeight ?? null,
    backgroundNote: partial.backgroundNote ?? "",
    requireWatermark: partial.requireWatermark ?? false,
    manualChecklist: partial.manualChecklist ?? [],
    aliases: partial.aliases ?? [partial.name.toLowerCase()],
  };
}

export const SUBMISSION_TEMPLATES: SubmissionTemplateDef[] = [
  {
    id: "job_application",
    name: "Job Application (Suggested Starter)",
    nameId: "Lamaran Kerja (Template Awal)",
    category: "Career",
    description:
      "Suggested documents for corporate or startup applications. Verify actual limits with the employer.",
    descriptionId:
      "Contoh berkas lamaran kerja. Pastikan syarat ukuran dan format sesuai ketentuan perusahaan.",
    buildRequirements: () => [
      req({
        name: "CV / Resume",
        nameId: "CV / Daftar Riwayat Hidup",
        acceptedFormats: ["pdf"],
        maxSizeBytes: 2 * 1024 * 1024,
        maxPages: 2,
        filenamePattern: "CV_{full_name}",
        aliases: ["cv", "resume", "daftar riwayat hidup", "curriculum vitae"],
      }),
      req({
        name: "Cover Letter",
        nameId: "Surat Lamaran",
        required: false,
        acceptedFormats: ["pdf"],
        maxSizeBytes: 1 * 1024 * 1024,
        maxPages: 1,
        filenamePattern: "CoverLetter_{full_name}",
        aliases: ["cover letter", "surat lamaran", "application letter"],
      }),
      req({
        name: "Academic Transcript",
        nameId: "Transkrip Nilai",
        required: false,
        acceptedFormats: ["pdf"],
        maxSizeBytes: 2 * 1024 * 1024,
        filenamePattern: "Transkrip_{full_name}",
        aliases: ["transcript", "transkrip", "academic record"],
      }),
      req({
        name: "Portfolio",
        nameId: "Portofolio",
        required: false,
        acceptedFormats: ["pdf"],
        maxSizeBytes: 5 * 1024 * 1024,
        filenamePattern: "Portfolio_{full_name}",
        aliases: ["portfolio", "portofolio"],
      }),
    ],
  },
  {
    id: "scholarship",
    name: "Scholarship Application (Suggested Starter)",
    nameId: "Pendaftaran Beasiswa (Template Awal)",
    category: "Education",
    description:
      "Commonly requested scholarship documents. Confirm official requirements on the provider's portal.",
    descriptionId:
      "Contoh berkas pendaftaran beasiswa. Selalu periksa ketentuan resmi penyelenggara beasiswa.",
    buildRequirements: () => [
      req({
        name: "Academic Transcript",
        nameId: "Transkrip Nilai",
        acceptedFormats: ["pdf"],
        maxSizeBytes: 2 * 1024 * 1024,
        filenamePattern: "Transkrip_{full_name}",
        manualChecklist: ["Official stamp/signature is clearly legible"],
        aliases: ["transcript", "transkrip"],
      }),
      req({
        name: "Diploma / Graduation Certificate",
        nameId: "Ijazah / SKL",
        acceptedFormats: ["pdf"],
        maxSizeBytes: 2 * 1024 * 1024,
        filenamePattern: "Ijazah_{full_name}",
        aliases: ["ijazah", "diploma", "certificate", "skl"],
      }),
      req({
        name: "Motivation Letter / Essay",
        nameId: "Motivation Letter / Esai",
        acceptedFormats: ["pdf"],
        maxSizeBytes: 1 * 1024 * 1024,
        filenamePattern: "MotivationLetter_{full_name}",
        aliases: ["motivation", "essay", "esai", "personal statement"],
      }),
      req({
        name: "Language Proficiency Certificate",
        nameId: "Sertifikat Bahasa (IELTS/TOEFL)",
        required: false,
        acceptedFormats: ["pdf"],
        maxSizeBytes: 1 * 1024 * 1024,
        filenamePattern: "LanguageCert_{full_name}",
        manualChecklist: ["Certificate is still within validity period"],
        aliases: ["toefl", "ielts", "language", "sertifikat bahasa"],
      }),
    ],
  },
  {
    id: "cpns",
    name: "CPNS / Government Recruitment (Suggested Starter)",
    nameId: "Pendaftaran CPNS / Instansi (Template Awal)",
    category: "Government",
    description:
      "Editable starter checklist for Indonesian public-sector recruitment. Always verify current SSCASN/agency rules.",
    descriptionId:
      "Daftar periksa awal yang dapat diedit. Selalu verifikasi ketentuan terbaru instansi tujuan.",
    buildRequirements: () => [
      req({
        name: "KTP (Identity Card)",
        nameId: "KTP",
        acceptedFormats: ["jpg", "pdf"],
        maxSizeBytes: 500 * 1024,
        requireWatermark: true,
        filenamePattern: "KTP_{full_name}",
        manualChecklist: [
          "Text and NIK are clearly readable",
          "Watermark matches recipient and purpose",
        ],
        aliases: ["ktp", "identity", "id card", "nik"],
      }),
      req({
        name: "Diploma (Ijazah)",
        nameId: "Ijazah Asli",
        acceptedFormats: ["pdf"],
        maxSizeBytes: 1 * 1024 * 1024,
        filenamePattern: "Ijazah_{full_name}",
        aliases: ["ijazah", "diploma"],
      }),
      req({
        name: "Academic Transcript",
        nameId: "Transkrip Nilai",
        acceptedFormats: ["pdf"],
        maxSizeBytes: 1 * 1024 * 1024,
        filenamePattern: "Transkrip_{full_name}",
        aliases: ["transkrip", "transcript"],
      }),
      req({
        name: "Application Letter",
        nameId: "Surat Lamaran",
        acceptedFormats: ["pdf"],
        maxSizeBytes: 1 * 1024 * 1024,
        filenamePattern: "SuratLamaran_{full_name}",
        manualChecklist: ["Signed and stamped as required"],
        aliases: ["surat lamaran", "lamaran", "application letter"],
      }),
      req({
        name: "Passport Photo (3:4)",
        nameId: "Pas Foto (3:4)",
        acceptedFormats: ["jpg"],
        maxSizeBytes: 500 * 1024,
        aspectRatio: "3:4",
        backgroundNote: "Red background (if specified by agency)",
        filenamePattern: "PasFoto_{full_name}",
        manualChecklist: ["Background color and attire match agency guidelines"],
        aliases: ["pas foto", "pasfoto", "photo", "foto"],
      }),
    ],
  },
  {
    id: "university_admission",
    name: "University Admission (Suggested Starter)",
    nameId: "Pendaftaran Kuliah (Template Awal)",
    category: "Education",
    description: "Starter checklist for university admission portals.",
    descriptionId: "Template awal untuk berkas pendaftaran mahasiswa baru.",
    buildRequirements: () => [
      req({
        name: "Previous Education Certificate",
        nameId: "Ijazah / Surat Keterangan Lulus",
        acceptedFormats: ["pdf"],
        maxSizeBytes: 2 * 1024 * 1024,
        filenamePattern: "Ijazah_{full_name}",
        aliases: ["ijazah", "diploma", "skl"],
      }),
      req({
        name: "Academic Transcript / Report Card",
        nameId: "Transkrip / Rapor",
        acceptedFormats: ["pdf"],
        maxSizeBytes: 2 * 1024 * 1024,
        filenamePattern: "Transkrip_{full_name}",
        aliases: ["transkrip", "rapor", "transcript"],
      }),
      req({
        name: "Passport Photo",
        nameId: "Pas Foto",
        acceptedFormats: ["jpg", "png"],
        maxSizeBytes: 500 * 1024,
        aspectRatio: "3:4",
        filenamePattern: "PasFoto_{full_name}",
        aliases: ["pas foto", "foto", "photo"],
      }),
    ],
  },
  {
    id: "internship",
    name: "Internship Application (Suggested Starter)",
    nameId: "Lamaran Magang (Template Awal)",
    category: "Career",
    description: "Starter checklist for student and fresh-graduate internships.",
    descriptionId: "Template awal untuk lamaran program magang.",
    buildRequirements: () => [
      req({
        name: "Resume / CV",
        nameId: "CV / Resume",
        acceptedFormats: ["pdf"],
        maxSizeBytes: 2 * 1024 * 1024,
        maxPages: 2,
        filenamePattern: "CV_{full_name}",
        aliases: ["cv", "resume"],
      }),
      req({
        name: "University Recommendation Letter",
        nameId: "Surat Pengantar Kampus",
        required: false,
        acceptedFormats: ["pdf"],
        maxSizeBytes: 1 * 1024 * 1024,
        filenamePattern: "SuratPengantar_{full_name}",
        aliases: ["recommendation", "pengantar", "kampus"],
      }),
      req({
        name: "Academic Transcript",
        nameId: "Transkrip Sementara",
        acceptedFormats: ["pdf"],
        maxSizeBytes: 2 * 1024 * 1024,
        filenamePattern: "Transkrip_{full_name}",
        aliases: ["transkrip", "transcript"],
      }),
    ],
  },
  {
    id: "custom",
    name: "Custom Submission (Blank)",
    nameId: "Pengajuan Kustom (Kosong)",
    category: "Custom",
    description: "Start from an empty list and define your own requirements.",
    descriptionId: "Mulai dari daftar kosong dan tentukan persyaratan sendiri.",
    buildRequirements: () => [],
  },
];
