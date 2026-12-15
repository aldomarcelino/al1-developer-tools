import type { ContentPillar, PillarColorToken, PlatformId } from "../types";

export type WorkspacePresetId =
  | "personal_branding"
  | "linkedin_growth"
  | "tiktok_creator"
  | "instagram_creator"
  | "youtube_creator"
  | "small_business"
  | "educational"
  | "product_marketing"
  | "blank";

export interface WorkspacePreset {
  id: WorkspacePresetId;
  name: { en: string; id: string };
  description: { en: string; id: string };
  platforms: PlatformId[];
  frequencyPerWeek: number;
  preferredDays: number[];
  pillars: Array<{
    name: { en: string; id: string };
    targetPercent: number;
    colorToken: PillarColorToken;
  }>;
}

export const WORKSPACE_PRESETS: WorkspacePreset[] = [
  {
    id: "personal_branding",
    name: { en: "Personal Branding", id: "Personal Branding" },
    description: {
      en: "Balanced mix of expertise, personal projects, lessons learned, and community stories.",
      id: "Kombinasi seimbang antara wawasan keahlian, proyek pribadi, pelajaran hidup, dan cerita komunitas.",
    },
    platforms: ["linkedin", "x", "threads"],
    frequencyPerWeek: 3,
    preferredDays: [1, 3, 5],
    pillars: [
      {
        name: { en: "Core Expertise", id: "Wawasan Keahlian" },
        targetPercent: 40,
        colorToken: "orange",
      },
      {
        name: { en: "Projects & Case Studies", id: "Proyek & Studi Kasus" },
        targetPercent: 25,
        colorToken: "lime",
      },
      {
        name: { en: "Lessons Learned", id: "Pelajaran & Refleksi" },
        targetPercent: 20,
        colorToken: "lilac",
      },
      {
        name: { en: "Career & Community", id: "Karier & Komunitas" },
        targetPercent: 15,
        colorToken: "green",
      },
    ],
  },
  {
    id: "linkedin_growth",
    name: { en: "LinkedIn Growth", id: "Pertumbuhan LinkedIn" },
    description: {
      en: "Text posts and carousels built around industry frameworks and behind-the-scenes execution.",
      id: "Postingan teks dan carousel seputar kerangka kerja industri dan praktik di balik layar.",
    },
    platforms: ["linkedin"],
    frequencyPerWeek: 3,
    preferredDays: [1, 3, 5],
    pillars: [
      {
        name: { en: "How-to Frameworks", id: "Panduan & Kerangka" },
        targetPercent: 40,
        colorToken: "orange",
      },
      {
        name: { en: "Industry Observations", id: "Observasi Industri" },
        targetPercent: 30,
        colorToken: "lilac",
      },
      {
        name: { en: "Proof & Results", id: "Bukti & Hasil Kerja" },
        targetPercent: 30,
        colorToken: "green",
      },
    ],
  },
  {
    id: "tiktok_creator",
    name: { en: "TikTok Creator", id: "Kreator TikTok" },
    description: {
      en: "Short-form video production pipeline with hooks, scenes, and trend experiments.",
      id: "Alur produksi video pendek lengkap dengan hook, skrip adegan, dan eksperimen format.",
    },
    platforms: ["tiktok", "instagram"],
    frequencyPerWeek: 5,
    preferredDays: [1, 2, 3, 4, 5],
    pillars: [
      {
        name: { en: "Quick Tutorials", id: "Tutorial Singkat" },
        targetPercent: 40,
        colorToken: "orange",
      },
      {
        name: { en: "Storytelling & POV", id: "Cerita & POV" },
        targetPercent: 35,
        colorToken: "lilac",
      },
      {
        name: { en: "Series & Experiments", id: "Seri & Eksperimen" },
        targetPercent: 25,
        colorToken: "lime",
      },
    ],
  },
  {
    id: "instagram_creator",
    name: { en: "Instagram Creator", id: "Kreator Instagram" },
    description: {
      en: "Reels, image posts, and carousels structured for saves and shares.",
      id: "Reels, foto, dan carousel yang dirancang agar mudah disimpan dan dibagikan.",
    },
    platforms: ["instagram"],
    frequencyPerWeek: 4,
    preferredDays: [1, 3, 5, 6],
    pillars: [
      {
        name: { en: "Saveable Guides", id: "Panduan Praktis" },
        targetPercent: 40,
        colorToken: "lime",
      },
      {
        name: { en: "Daily Inspiration", id: "Inspirasi Harian" },
        targetPercent: 30,
        colorToken: "lilac",
      },
      {
        name: { en: "Behind the Scenes", id: "Di Balik Layar" },
        targetPercent: 30,
        colorToken: "orange",
      },
    ],
  },
  {
    id: "youtube_creator",
    name: { en: "YouTube Creator", id: "Kreator YouTube" },
    description: {
      en: "Weekly long-form video workflow paired with Shorts repurposing.",
      id: "Alur video panjang mingguan yang dipadukan dengan turunan Shorts.",
    },
    platforms: ["youtube"],
    frequencyPerWeek: 2,
    preferredDays: [2, 6],
    pillars: [
      {
        name: { en: "Deep Dives", id: "Pembahasan Mendalam" },
        targetPercent: 50,
        colorToken: "orange",
      },
      {
        name: { en: "Tutorials & Workflows", id: "Tutorial & Alur Kerja" },
        targetPercent: 30,
        colorToken: "green",
      },
      {
        name: { en: "YouTube Shorts", id: "YouTube Shorts" },
        targetPercent: 20,
        colorToken: "lime",
      },
    ],
  },
  {
    id: "small_business",
    name: { en: "Small Business Marketing", id: "Pemasaran UMKM" },
    description: {
      en: "Product education, customer stories, behind-the-scenes, and seasonal campaigns.",
      id: "Edukasi produk, cerita pelanggan, proses produksi, dan kampanye promo berkala.",
    },
    platforms: ["instagram", "tiktok", "linkedin"],
    frequencyPerWeek: 4,
    preferredDays: [1, 3, 5, 6],
    pillars: [
      {
        name: { en: "Product Education", id: "Edukasi Produk" },
        targetPercent: 35,
        colorToken: "orange",
      },
      {
        name: { en: "Customer Stories", id: "Cerita Pelanggan" },
        targetPercent: 25,
        colorToken: "green",
      },
      {
        name: { en: "Behind the Scenes", id: "Di Balik Layar" },
        targetPercent: 20,
        colorToken: "lilac",
      },
      {
        name: { en: "Promotions & Offers", id: "Promo & Penawaran" },
        targetPercent: 20,
        colorToken: "lime",
      },
    ],
  },
  {
    id: "educational",
    name: { en: "Educational Content", id: "Konten Edukasi" },
    description: {
      en: "Structured teaching workflow across articles, carousels, and short explainers.",
      id: "Alur pengajaran terstruktur untuk artikel, carousel, dan video penjelasan singkat.",
    },
    platforms: ["linkedin", "youtube", "blog"],
    frequencyPerWeek: 3,
    preferredDays: [1, 3, 5],
    pillars: [
      {
        name: { en: "Core Concepts", id: "Konsep Dasar" },
        targetPercent: 45,
        colorToken: "orange",
      },
      {
        name: { en: "Practical Examples", id: "Contoh Praktik" },
        targetPercent: 35,
        colorToken: "green",
      },
      {
        name: { en: "Common Mistakes", id: "Kesalahan Umum" },
        targetPercent: 20,
        colorToken: "lilac",
      },
    ],
  },
  {
    id: "product_marketing",
    name: { en: "Product Marketing", id: "Product Marketing" },
    description: {
      en: "Launches, use-case spotlights, comparison breakdowns, and customer proof.",
      id: "Peluncuran fitur, studi kasus penggunaan, perbandingan, dan bukti pelanggan.",
    },
    platforms: ["linkedin", "x", "newsletter"],
    frequencyPerWeek: 3,
    preferredDays: [2, 4, 5],
    pillars: [
      {
        name: { en: "Feature Spotlights", id: "Sorotan Fitur" },
        targetPercent: 35,
        colorToken: "orange",
      },
      {
        name: { en: "Use Cases", id: "Skenario Penggunaan" },
        targetPercent: 35,
        colorToken: "lime",
      },
      {
        name: { en: "Customer Proof", id: "Testimoni & Bukti" },
        targetPercent: 30,
        colorToken: "green",
      },
    ],
  },
  {
    id: "blank",
    name: { en: "Blank Workspace", id: "Workspace Kosong" },
    description: {
      en: "Start with a clean slate and add your own platforms and pillars.",
      id: "Mulai dari halaman bersih dan atur platform serta pilar konten Anda sendiri.",
    },
    platforms: ["linkedin", "instagram"],
    frequencyPerWeek: 3,
    preferredDays: [1, 3, 5],
    pillars: [],
  },
];

export function buildPresetPillars(
  preset: WorkspacePreset,
  locale: "en" | "id"
): ContentPillar[] {
  return preset.pillars.map((p, idx) => ({
    id: `pil-${preset.id}-${idx + 1}`,
    name: p.name[locale],
    description: "",
    targetAudience: "",
    objective: "",
    exampleTopics: "",
    targetPercent: p.targetPercent,
    colorToken: p.colorToken,
    archived: false,
  }));
}
