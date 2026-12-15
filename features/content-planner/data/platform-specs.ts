import type { PlatformId } from "../types";

export interface PlatformConstraintSpec {
  id: PlatformId;
  name: string;
  /** Hard character limit enforced by platform where known; null if variable or unverified. */
  hardCharLimit: number | null;
  /** Recommended character range for readable posts/captions. */
  recommendedMaxChars: number;
  /** Approximate "See more" truncation point on feeds. */
  foldPreviewChars: number | null;
  guidanceNote: {
    en: string;
    id: string;
  };
}

export const PLATFORM_SPECS: Record<PlatformId, PlatformConstraintSpec> = {
  linkedin: {
    id: "linkedin",
    name: "LinkedIn",
    hardCharLimit: 3000,
    recommendedMaxChars: 1300,
    foldPreviewChars: 210,
    guidanceNote: {
      en: "LinkedIn posts allow up to 3,000 characters; the feed preview typically folds around ~210 characters.",
      id: "Postingan LinkedIn mendukung hingga 3.000 karakter; pratinjau feed biasanya terpotong di sekitar ~210 karakter.",
    },
  },
  instagram: {
    id: "instagram",
    name: "Instagram",
    hardCharLimit: 2200,
    recommendedMaxChars: 900,
    foldPreviewChars: 125,
    guidanceNote: {
      en: "Instagram captions allow up to 2,200 characters; the first ~125 characters appear before 'more'.",
      id: "Caption Instagram maksimal 2.200 karakter; sekitar ~125 karakter pertama tampil sebelum tombol 'selengkapnya'.",
    },
  },
  tiktok: {
    id: "tiktok",
    name: "TikTok",
    hardCharLimit: 4000,
    recommendedMaxChars: 300,
    foldPreviewChars: 100,
    guidanceNote: {
      en: "Short punchy captions work best alongside strong opening hooks in the first 3 seconds.",
      id: "Caption ringkas paling efektif mendampingi hook pembuka yang kuat di 3 detik pertama.",
    },
  },
  youtube: {
    id: "youtube",
    name: "YouTube",
    hardCharLimit: 5000,
    recommendedMaxChars: 2000,
    foldPreviewChars: 150,
    guidanceNote: {
      en: "Keep video titles concise (~60 chars) and put key links or summary in the first 2 lines of description.",
      id: "Buat judul video ringkas (~60 karakter) dan taruh ringkasan atau tautan penting di 2 baris pertama deskripsi.",
    },
  },
  x: {
    id: "x",
    name: "X",
    hardCharLimit: 280,
    recommendedMaxChars: 260,
    foldPreviewChars: 280,
    guidanceNote: {
      en: "Standard X posts are limited to 280 characters per post; break longer ideas into numbered thread posts.",
      id: "Postingan standar X dibatasi 280 karakter per post; pecah ide panjang menjadi utas (thread) bernomor.",
    },
  },
  threads: {
    id: "threads",
    name: "Threads",
    hardCharLimit: 500,
    recommendedMaxChars: 380,
    foldPreviewChars: 500,
    guidanceNote: {
      en: "Threads posts allow up to 500 characters; conversational openers encourage replies.",
      id: "Postingan Threads mendukung hingga 500 karakter; pembuka yang memicu diskusi mendorong balasan.",
    },
  },
  blog: {
    id: "blog",
    name: "Blog / Article",
    hardCharLimit: null,
    recommendedMaxChars: 8000,
    foldPreviewChars: 160,
    guidanceNote: {
      en: "Use clear subheadings, scannable examples, and a concise summary meta description.",
      id: "Gunakan subjudul yang jelas, contoh konkret, dan ringkasan pembuka yang padat.",
    },
  },
  newsletter: {
    id: "newsletter",
    name: "Newsletter",
    hardCharLimit: null,
    recommendedMaxChars: 4500,
    foldPreviewChars: 90,
    guidanceNote: {
      en: "Keep subject lines clear (~50 chars) and focus each issue on one core takeaway.",
      id: "Buat baris subjek email jelas (~50 karakter) dan fokuskan tiap edisi pada satu pesan utama.",
    },
  },
};
