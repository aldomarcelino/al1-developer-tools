import type { AudienceToolkit } from "@/config/audiences";
import type { Locale } from "@/lib/i18n/config";

type AudienceCopy = Pick<
  AudienceToolkit,
  "name" | "shortLabel" | "headline" | "description"
> & {
  workflows: readonly { title: string; description: string; labels: readonly string[] }[];
};

const indonesianAudiences: Record<AudienceToolkit["slug"], AudienceCopy> = {
  students: {
    name: "Tugas dan kuliah",
    shortLabel: "Pelajar dan mahasiswa",
    headline: "Dari tugas sampai skripsi.",
    description:
      "Siapkan PDF untuk dikumpulkan, tulis laporan praktikum, dan susun rencana kuliah sampai lulus, langsung di browser.",
    workflows: [
      {
        title: "Siapkan satu PDF untuk dikumpulkan",
        description:
          "Ubah hasil scan jadi PDF, gabungkan, lalu kecilkan ukurannya agar bisa diunggah.",
        labels: ["Gambar ke PDF", "Gabung PDF", "Kompres PDF"],
      },
      {
        title: "Simpan catatan kuliah sebagai PDF",
        description:
          "Tulis catatan dalam Markdown, lalu buat PDF dan tambahkan catatan atau tanda tangan jika perlu.",
        labels: ["Tulis Markdown", "Markdown ke PDF", "Edit PDF"],
      },
    ],
  },
  "job-seekers": {
    name: "Berkas lamaran",
    shortLabel: "Pencari kerja",
    headline: "Siapkan CV, pasfoto, dan dokumen pendukung",
    description:
      "Sesuaikan ukuran pasfoto, gabungkan sertifikat, atau ubah CV Word ke PDF yang siap diunggah.",
    workflows: [
      {
        title: "Satukan berkas lamaran",
        description:
          "Ubah CV ke PDF, gabungkan dengan dokumen pendukung, lalu cek batas ukuran file.",
        labels: ["Word ke PDF", "Gabung PDF", "Kompres PDF"],
      },
      {
        title: "Sesuaikan pasfoto dengan syarat unggahan",
        description: "Ubah foto iPhone ke JPG, atur dimensi, lalu kecilkan ukuran file.",
        labels: ["HEIC ke JPG", "Ubah ukuran foto", "Kompres gambar"],
      },
    ],
  },
  creators: {
    name: "Konten dan rekaman",
    shortLabel: "Kreator",
    headline: "Siapkan gambar, rekaman, dan materi untuk dibagikan",
    description:
      "Kecilkan ukuran gambar, rapikan SVG, buat gambar dari kode, atau rekam layar langsung di browser.",
    workflows: [
      {
        title: "Siapkan gambar untuk web",
        description: "Atur dimensi dan kecilkan ukuran file sebelum dipublikasikan.",
        labels: ["Ubah ukuran gambar", "Kompres gambar", "Optimalkan SVG"],
      },
      {
        title: "Rekam dan tulis transkrip demo",
        description: "Rekam langkah-langkah di layar, lalu ubah narasi menjadi teks.",
        labels: ["Rekam layar", "Ubah suara ke teks"],
      },
    ],
  },
  developers: {
    name: "Coding dan debugging",
    shortLabel: "Developer",
    headline: "Periksa data, kode, dan laporan bug di browser",
    description:
      "Rapikan JSON dan SQL, cek isi JWT, uji regex, bandingkan teks, atau siapkan bukti bug.",
    workflows: [
      {
        title: "Cek token atau payload API",
        description: "Baca data URL atau Base64, periksa klaim JWT, dan rapikan JSON.",
        labels: ["Base64 dan URL", "Baca isi JWT", "Rapikan JSON"],
      },
      {
        title: "Dokumentasikan bug agar mudah diulang",
        description:
          "Rekam langkah yang memicu bug dan sertakan catatan jaringan serta konsol.",
        labels: ["Rekam layar", "Buat laporan bug"],
      },
    ],
  },
};

export function audienceCopy<T extends AudienceToolkit>(audience: T, locale: Locale): T {
  if (locale === "en") return audience;
  const { workflows, ...copy } = indonesianAudiences[audience.slug];
  return {
    ...audience,
    ...copy,
    workflows: audience.workflows.map((workflow, index) => {
      const translation = workflows[index];
      if (!translation) return workflow;
      return {
        title: translation.title,
        description: translation.description,
        steps: workflow.steps.map((step, stepIndex) => ({
          ...step,
          label: translation.labels[stepIndex] ?? step.label,
        })),
      };
    }),
  };
}
