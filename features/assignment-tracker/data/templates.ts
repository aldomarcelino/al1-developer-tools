import type { AssignmentType } from "../types/index.ts";

export interface BreakdownStepTemplate {
  title: { en: string; id: string };
  estimatedMinutes: number;
}

export const DEFAULT_SUBMISSION_CHECKLIST: { en: string[]; id: string[] } = {
  en: [
    "Verify file naming convention",
    "Verify required file format (PDF, DOCX, ZIP)",
    "Check rubric and assignment instructions",
    "Verify all attachments and assets",
    "Check citations and reference formatting",
    "Upload final deliverable",
    "Confirm upload receipt or screenshot",
  ],
  id: [
    "Periksa format penamaan berkas",
    "Pastikan format file sesuai (PDF, DOCX, ZIP)",
    "Cocokkan kembali dengan rubrik dan instruksi",
    "Periksa seluruh lampiran pendukung",
    "Periksa sitasi dan daftar pustaka",
    "Unggah dokumen akhir ke portal",
    "Konfirmasi bukti pengumpulan berhasil",
  ],
};

export const BREAKDOWN_TEMPLATES: Partial<
  Record<AssignmentType, BreakdownStepTemplate[]>
> = {
  essay: [
    {
      title: {
        en: "Understand the assignment instructions and rubric",
        id: "Pahami instruksi dan rubrik penilaian tugas",
      },
      estimatedMinutes: 20,
    },
    {
      title: {
        en: "Research the topic and take structured notes",
        id: "Riset topik dan rangkum catatan awal",
      },
      estimatedMinutes: 60,
    },
    {
      title: {
        en: "Collect credible references and quotes",
        id: "Kumpulkan referensi kredibel dan kutipan",
      },
      estimatedMinutes: 35,
    },
    {
      title: {
        en: "Create section-by-section outline",
        id: "Buat kerangka argumen tiap bagian",
      },
      estimatedMinutes: 30,
    },
    {
      title: {
        en: "Write the first full draft",
        id: "Tulis draf lengkap pertama",
      },
      estimatedMinutes: 90,
    },
    {
      title: {
        en: "Revise arguments, flow, and clarity",
        id: "Revisi alur argumen dan kejelasan tulisan",
      },
      estimatedMinutes: 45,
    },
    {
      title: {
        en: "Verify citations and bibliography style",
        id: "Periksa sitasi dan format daftar pustaka",
      },
      estimatedMinutes: 25,
    },
    {
      title: {
        en: "Proofread grammar and formatting",
        id: "Sunting tata bahasa dan tata letak",
      },
      estimatedMinutes: 20,
    },
    {
      title: {
        en: "Prepare final document for upload",
        id: "Siapkan dokumen final untuk dikumpulkan",
      },
      estimatedMinutes: 15,
    },
  ],
  research_paper: [
    {
      title: {
        en: "Define research question and scope",
        id: "Tentukan rumusan masalah dan batasan riset",
      },
      estimatedMinutes: 40,
    },
    {
      title: {
        en: "Literature scan and source mapping",
        id: "Tinjauan literatur dan pemetaan sumber",
      },
      estimatedMinutes: 90,
    },
    {
      title: {
        en: "Draft methodology and structured outline",
        id: "Susun metodologi dan kerangka penulisan",
      },
      estimatedMinutes: 45,
    },
    {
      title: {
        en: "Write core body sections with evidence",
        id: "Tulis bagian isi beserta bukti pendukung",
      },
      estimatedMinutes: 120,
    },
    {
      title: {
        en: "Synthesize discussion and conclusion",
        id: "Susun pembahasan dan kesimpulan",
      },
      estimatedMinutes: 60,
    },
    {
      title: {
        en: "Check citations, tables, and figures",
        id: "Periksa sitasi, tabel, dan gambar",
      },
      estimatedMinutes: 35,
    },
    {
      title: {
        en: "Final proofread and PDF formatting",
        id: "Finalisasi penyuntingan dan ekspor PDF",
      },
      estimatedMinutes: 30,
    },
  ],
  presentation: [
    {
      title: {
        en: "Review topic and time limit requirements",
        id: "Pahami topik dan batas waktu presentasi",
      },
      estimatedMinutes: 15,
    },
    {
      title: {
        en: "Research supporting points and visuals",
        id: "Riset materi inti dan visual pendukung",
      },
      estimatedMinutes: 45,
    },
    {
      title: {
        en: "Build slide-by-slide outline",
        id: "Susun kerangka slide presentasi",
      },
      estimatedMinutes: 25,
    },
    {
      title: {
        en: "Design clear slides and speaker notes",
        id: "Desain slide dan catatan pembicara",
      },
      estimatedMinutes: 60,
    },
    {
      title: {
        en: "Verify citations and slide readability",
        id: "Periksa sumber rujukan dan keterbacaan slide",
      },
      estimatedMinutes: 15,
    },
    {
      title: {
        en: "Rehearse timing out loud",
        id: "Latihan penyampaian dan cek durasi",
      },
      estimatedMinutes: 30,
    },
    {
      title: {
        en: "Export backup PDF/PPTX and review final slides",
        id: "Ekspor cadangan PDF/PPTX dan tinjau akhir",
      },
      estimatedMinutes: 15,
    },
  ],
  programming: [
    {
      title: {
        en: "Read problem specification and edge cases",
        id: "Pahami spesifikasi soal dan kasus tepi",
      },
      estimatedMinutes: 25,
    },
    {
      title: {
        en: "Plan architecture, data flow, and modules",
        id: "Rancang struktur kode dan alur data",
      },
      estimatedMinutes: 30,
    },
    {
      title: {
        en: "Implement core functionality",
        id: "Implementasikan fitur utama",
      },
      estimatedMinutes: 90,
    },
    {
      title: {
        en: "Write and run test cases",
        id: "Tulis dan jalankan pengujian",
      },
      estimatedMinutes: 45,
    },
    {
      title: {
        en: "Fix bugs and refactor edge cases",
        id: "Perbaiki bug dan rapikan kasus khusus",
      },
      estimatedMinutes: 35,
    },
    {
      title: {
        en: "Write README and usage instructions",
        id: "Tulis dokumentasi README dan cara jalan",
      },
      estimatedMinutes: 20,
    },
    {
      title: {
        en: "Package repository or archive for submission",
        id: "Kemas berkas atau repositori pengumpulan",
      },
      estimatedMinutes: 15,
    },
  ],
  lab_report: [
    {
      title: {
        en: "Review experiment manual and objectives",
        id: "Tinjau modul praktikum dan tujuan percobaan",
      },
      estimatedMinutes: 20,
    },
    {
      title: {
        en: "Organize raw measurements and observations",
        id: "Rapikan data mentah dan catatan pengamatan",
      },
      estimatedMinutes: 35,
    },
    {
      title: {
        en: "Analyze results and calculate error margins",
        id: "Analisis hasil dan hitung galat/perbandingan",
      },
      estimatedMinutes: 45,
    },
    {
      title: {
        en: "Prepare clean tables, charts, and figures",
        id: "Buat tabel, grafik, dan keterangan gambar",
      },
      estimatedMinutes: 30,
    },
    {
      title: {
        en: "Write discussion comparing theory vs data",
        id: "Tulis pembahasan perbandingan teori dan hasil",
      },
      estimatedMinutes: 50,
    },
    {
      title: {
        en: "Write concise conclusion and verify format",
        id: "Tulis kesimpulan ringkas dan cek format laporan",
      },
      estimatedMinutes: 20,
    },
  ],
  group_project: [
    {
      title: {
        en: "Define project scope and deliverable requirements",
        id: "Tentukan ruang lingkup proyek dan daftar luaran",
      },
      estimatedMinutes: 25,
    },
    {
      title: {
        en: "Assign member roles and internal deadlines",
        id: "Bagi peran anggota dan tenggat internal",
      },
      estimatedMinutes: 20,
    },
    {
      title: {
        en: "Complete personal assigned deliverables",
        id: "Selesaikan bagian tugas pribadi",
      },
      estimatedMinutes: 90,
    },
    {
      title: {
        en: "Combine sections and resolve formatting mismatches",
        id: "Gabungkan seluruh bagian dan selaraskan format",
      },
      estimatedMinutes: 40,
    },
    {
      title: {
        en: "Final team review before submission portal closes",
        id: "Tinjauan akhir tim sebelum portal ditutup",
      },
      estimatedMinutes: 25,
    },
  ],
};
