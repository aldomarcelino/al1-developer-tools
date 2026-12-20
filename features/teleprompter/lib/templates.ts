import { BRAND_COLORS } from "../../../lib/brand-colors.ts";
import type {
  DisplayPresetId,
  TeleprompterDisplaySettings,
  TeleprompterScript,
} from "./types.ts";

export function makeTeleprompterId(prefix = "scr"): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}_${crypto.randomUUID().slice(0, 10)}`;
  }
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

export const DISPLAY_PRESETS: Record<
  Exclude<DisplayPresetId, "custom">,
  { name: string; nameId: string; textColor: string; bgColor: string }
> = {
  classic: {
    name: "Classic",
    nameId: "Klasik",
    textColor: BRAND_COLORS.surface,
    bgColor: BRAND_COLORS.ink,
  },
  paper: {
    name: "Paper",
    nameId: "Kertas Hangat",
    textColor: BRAND_COLORS.ink,
    bgColor: BRAND_COLORS.orange,
  },
  high_contrast: {
    name: "High Contrast",
    nameId: "Kontras Tinggi",
    textColor: BRAND_COLORS.lime,
    bgColor: BRAND_COLORS.ink,
  },
  studio: {
    name: "Studio",
    nameId: "Studio",
    textColor: BRAND_COLORS.mutedDark,
    bgColor: BRAND_COLORS.ink,
  },
};

export function defaultDisplaySettings(): TeleprompterDisplaySettings {
  return {
    fontFamily: "sans",
    fontSize: 42,
    fontWeight: 700,
    lineHeight: 1.45,
    letterSpacing: 0,
    textAlign: "left",
    columnWidth: 78,
    verticalGuidePercent: 32,
    focusMode: false,
    guideStyle: "arrows",
    guideOpacity: 0.85,
    dimSurrounding: false,
    presetId: "classic",
    textColor: BRAND_COLORS.surface,
    bgColor: BRAND_COLORS.ink,
    mirrorH: false,
    mirrorV: false,
    scrollMode: "continuous",
    scrollSpeed: 54,
    targetDurationSec: 180,
    countdownSec: 3,
    countdownSound: false,
  };
}

export interface StarterPresetProfile {
  id: string;
  name: string;
  nameId: string;
  patch: Partial<TeleprompterDisplaySettings>;
}

export const STARTER_PROFILES: StarterPresetProfile[] = [
  {
    id: "tiktok",
    name: "TikTok / Reels Creator",
    nameId: "Kreator TikTok / Reels",
    patch: { fontSize: 36, columnWidth: 55, scrollSpeed: 64, countdownSec: 3 },
  },
  {
    id: "youtube",
    name: "YouTube Creator",
    nameId: "Kreator YouTube",
    patch: { fontSize: 44, columnWidth: 76, scrollSpeed: 52, countdownSec: 5 },
  },
  {
    id: "academic",
    name: "Academic Presentation",
    nameId: "Presentasi Akademik",
    patch: {
      presetId: "paper",
      textColor: BRAND_COLORS.ink,
      bgColor: BRAND_COLORS.orange,
      fontSize: 38,
      scrollMode: "timed",
    },
  },
  {
    id: "interview",
    name: "Video Interview",
    nameId: "Wawancara Video",
    patch: { fontSize: 32, columnWidth: 52, guideStyle: "band", dimSurrounding: true },
  },
  {
    id: "mirror_rig",
    name: "Physical Teleprompter Mirror",
    nameId: "Teleprompter Kaca Fisik",
    patch: {
      mirrorH: true,
      presetId: "classic",
      textColor: BRAND_COLORS.surface,
      bgColor: BRAND_COLORS.ink,
      fontSize: 52,
    },
  },
];

export interface ScriptTemplate {
  id: string;
  title: string;
  titleId: string;
  category: string;
  categoryId: string;
  color: string;
  content: string;
  contentId: string;
}

export const SCRIPT_TEMPLATES: ScriptTemplate[] = [
  {
    id: "tiktok_30",
    title: "30-Second Short Video Hook",
    titleId: "Video Pendek 30 Detik (TikTok/Reels)",
    category: "Content Creator",
    categoryId: "Kreator Konten",
    color: BRAND_COLORS.orange,
    content: `# Hook
Stop scrolling if you struggle with [problem]. Here is a faster way to handle it in under 30 seconds.

[LOOK AT CAMERA]

# Core Tip
First, [step one]. Next, [step two].

[PAUSE 2s]

# Call to Action
Save this video for later and tell me in the comments if you want part two.`,
    contentId: `# Pembuka (Hook)
Berhenti scroll kalau kamu masih kesulitan dengan [masalah]. Ini cara lebih cepat dalam 30 detik.

[LOOK AT CAMERA]

# Inti Tips
Pertama, [langkah satu]. Kedua, [langkah dua].

[PAUSE 2s]

# Penutup
Simpan video ini dan tulis di komentar kalau kamu mau bagian keduanya.`,
  },
  {
    id: "academic_5min",
    title: "5-Minute Academic / Thesis Intro",
    titleId: "Presentasi Akademik / Sidang 5 Menit",
    category: "Student & Educator",
    categoryId: "Mahasiswa & Pengajar",
    color: BRAND_COLORS.green,
    content: `# Greeting & Topic
Good morning, everyone. My name is [Your Name], and today I am presenting my research on [Research Topic].

[BREATHE]

# Problem & Objective
Recent studies show [key gap or challenge]. Therefore, this study aims to [research objective].

[NEXT SLIDE]

# Methodology & Key Finding
Using [methodology], we evaluated [sample or dataset] and observed [verified finding].

[PAUSE 3s]

# Conclusion
Thank you for your attention. I welcome your questions and feedback.`,
    contentId: `# Salam & Topik
Selamat pagi Bapak dan Ibu dosen penguji. Nama saya [Nama Anda], hari ini saya memaparkan penelitian berjudul [Judul Penelitian].

[BREATHE]

# Latar Belakang & Tujuan
Berdasarkan kajian sebelumnya, masih terdapat tantangan pada [celah penelitian]. Penelitian ini bertujuan untuk [tujuan utama].

[NEXT SLIDE]

# Metodologi & Temuan
Dengan menggunakan [metode penelitian], kami menguji [sampel atau dataset] dan memperoleh hasil [temuan utama].

[PAUSE 3s]

# Penutup
Terima kasih atas perhatiannya. Saya siap menerima pertanyaan dan masukan.`,
  },
  {
    id: "interview_intro",
    title: "Tell Me About Yourself (Interview)",
    titleId: "Perkenalan Diri (Wawancara Kerja)",
    category: "Job Seeker",
    categoryId: "Pencari Kerja",
    color: BRAND_COLORS.lilac,
    content: `# Present
Hello [Interviewer Name], thank you for having me. I am [Your Name], a [Your Role or Major] focused on [core skill area].

[SMILE]

# Past Experience
Recently, I worked on [Project or Role], where I [key responsibility and verified outcome].

[PAUSE 2s]

# Future Fit
I am excited about [Company Name] because [specific reason], and I look forward to contributing to [team goal].`,
    contentId: `# Saat Ini
Halo [Nama Pewawancara], terima kasih atas kesempatannya. Saya [Nama Anda], seorang [Peran atau Jurusan] dengan fokus di bidang [keahlian utama].

[SMILE]

# Pengalaman Sebelumnya
Baru-baru ini, saya mengerjakan [Proyek atau Peran] di mana saya [tanggung jawab dan hasil terukur].

[PAUSE 2s]

# Alasan Bergabung
Saya tertarik dengan [Nama Perusahaan] karena [alasan spesifik], dan berharap dapat berkontribusi pada [tujuan tim].`,
  },
];

export function createScriptFromTemplate(
  tpl: ScriptTemplate,
  locale: "en" | "id"
): TeleprompterScript {
  const now = new Date().toISOString();
  return {
    id: makeTeleprompterId(),
    title: locale === "id" ? tpl.titleId : tpl.title,
    content: locale === "id" ? tpl.contentId : tpl.content,
    description: "",
    category: locale === "id" ? tpl.categoryId : tpl.category,
    tags: [],
    color: tpl.color,
    favorite: false,
    wpm: 150,
    settings: defaultDisplaySettings(),
    lastScrollProgress: 0,
    createdAt: now,
    updatedAt: now,
  };
}
