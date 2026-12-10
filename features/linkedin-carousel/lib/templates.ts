import { BRAND_COLORS } from "../../../lib/brand-colors.ts";
import {
  makeProject,
  makeSlide,
  type Layout,
  type Project,
  type Slide,
  type Theme,
} from "./project.ts";

const defaultTheme: Theme = {
  background: BRAND_COLORS.lilac,
  text: BRAND_COLORS.ink,
  primary: BRAND_COLORS.lime,
  secondary: BRAND_COLORS.error,
  accent: BRAND_COLORS.lilac,
  border: BRAND_COLORS.ink,
  font: "sans",
  bodyFont: "sans",
  scale: 100,
  radius: 24,
  lineHeight: 128,
  tracking: 0,
  spacing: 7,
  stroke: 2,
  variant: "pop",
  pattern: "none",
};

export const templates = [
  {
    id: "pop",
    name: "Geometric Pop",
    category: "creative",
    theme: defaultTheme,
    layouts: ["cover", "numbered", "stat", "cta"],
  },
  {
    id: "editorial",
    name: "Bold Editorial",
    category: "creative",
    theme: {
      ...defaultTheme,
      variant: "editorial",
      background: BRAND_COLORS.orange,
      primary: BRAND_COLORS.error,
      secondary: BRAND_COLORS.orange,
      accent: BRAND_COLORS.error,
      font: "serif",
      stroke: 0,
    },
    layouts: ["cover", "quote", "text", "cta"],
  },
  {
    id: "terminal",
    name: "Developer Mode",
    category: "technical",
    theme: {
      ...defaultTheme,
      variant: "terminal",
      background: BRAND_COLORS.lilac,
      text: BRAND_COLORS.lilac,
      primary: BRAND_COLORS.lilac,
      secondary: BRAND_COLORS.lilac,
      accent: BRAND_COLORS.green,
      border: BRAND_COLORS.lilac,
      font: "mono",
      radius: 14,
      pattern: "grid",
    },
    layouts: ["cover", "code", "comparison", "cta"],
  },
  {
    id: "clean",
    name: "Clean Professional",
    category: "professional",
    theme: {
      ...defaultTheme,
      variant: "clean",
      background: BRAND_COLORS.surface,
      text: BRAND_COLORS.lilac,
      primary: BRAND_COLORS.lilac,
      secondary: BRAND_COLORS.lilac,
      accent: BRAND_COLORS.lilac,
      border: BRAND_COLORS.lilac,
      font: "professional",
      stroke: 1,
    },
    layouts: ["cover", "bullets", "text", "cta"],
  },
  {
    id: "dark",
    name: "Dark Minimal",
    category: "professional",
    theme: {
      ...defaultTheme,
      variant: "dark",
      background: BRAND_COLORS.ink,
      text: BRAND_COLORS.lime,
      primary: BRAND_COLORS.ink,
      secondary: BRAND_COLORS.ink,
      accent: BRAND_COLORS.lime,
      border: BRAND_COLORS.muted,
      stroke: 1,
    },
    layouts: ["cover", "stat", "quote", "cta"],
  },
  {
    id: "bento",
    name: "Bento Storytelling",
    category: "creative",
    theme: {
      ...defaultTheme,
      variant: "bento",
      background: BRAND_COLORS.orange,
      primary: BRAND_COLORS.orange,
      secondary: BRAND_COLORS.orange,
      accent: BRAND_COLORS.error,
      radius: 42,
    },
    layouts: ["cover", "comparison", "process", "cta"],
  },
  {
    id: "profile",
    name: "Personal Branding",
    category: "professional",
    theme: {
      ...defaultTheme,
      variant: "profile",
      background: BRAND_COLORS.error,
      primary: BRAND_COLORS.error,
      secondary: BRAND_COLORS.error,
      accent: BRAND_COLORS.error,
      font: "serif",
      radius: 58,
      stroke: 0,
    },
    layouts: ["cover", "image", "quote", "cta"],
  },
  {
    id: "data",
    name: "Data Storytelling",
    category: "technical",
    theme: {
      ...defaultTheme,
      variant: "data",
      background: BRAND_COLORS.lilac,
      text: BRAND_COLORS.lilac,
      primary: BRAND_COLORS.lilac,
      secondary: BRAND_COLORS.lilac,
      accent: BRAND_COLORS.lilac,
      border: BRAND_COLORS.lilac,
      pattern: "grid",
    },
    layouts: ["cover", "stat", "comparison", "cta"],
  },
  {
    id: "notes",
    name: "Educational Notes",
    category: "education",
    theme: {
      ...defaultTheme,
      variant: "notes",
      background: BRAND_COLORS.lime,
      primary: BRAND_COLORS.lime,
      secondary: BRAND_COLORS.lime,
      accent: BRAND_COLORS.orange,
      font: "geometric",
      pattern: "dots",
    },
    layouts: ["cover", "numbered", "checklist", "cta"],
  },
  {
    id: "contrast",
    name: "Before & After",
    category: "education",
    theme: {
      ...defaultTheme,
      variant: "contrast",
      background: BRAND_COLORS.green,
      primary: BRAND_COLORS.green,
      secondary: BRAND_COLORS.lilac,
      accent: BRAND_COLORS.success,
      border: BRAND_COLORS.success,
      radius: 14,
    },
    layouts: ["cover", "comparison", "checklist", "cta"],
  },
] satisfies {
  id: string;
  name: string;
  category: string;
  theme: Theme;
  layouts: Layout[];
}[];

export type Template = (typeof templates)[number];
export const palettes = templates.filter(({ id }) =>
  ["pop", "editorial", "terminal", "clean", "dark", "contrast"].includes(id)
);

const samples = {
  en: {
    cover: {
      title: "Make ideas worth swiping.",
      subtitle: "A short guide to clearer technical stories",
    },
    text: {
      title: "One point per slide",
      body: "Pick one idea that earns its space. Give it a heading readers can understand without context.",
    },
    numbered: {
      title: "Start with a specific hook",
      body: "Tell readers what they will learn. A concrete promise beats a vague headline.",
    },
    bullets: {
      title: "Give readers a path",
      body: "Lead with the question\nExplain the key principle\nShow a concrete example",
    },
    quote: {
      title: "The editorial rule",
      body: "Make the next slide worth the swipe.",
      subtitle: "A writing prompt",
    },
    stat: {
      title: "A simple reading rule",
      emphasis: "1",
      body: "Main idea per slide. Move supporting detail to the next page if it needs space.",
    },
    comparison: {
      title: "Before & after",
      body: "Before\nA long paragraph with several competing ideas.\n\nAfter\nA clear headline and one example.",
    },
    code: {
      title: "Show the smallest example",
      body: "Keep the snippet focused on the key behavior.",
      code: "const topics = ['hook', 'example'];\nconst slides = topics.map(title => ({ title }));",
      language: "javascript",
      filename: "slides.js",
    },
    image: {
      title: "Show the result",
      body: "Add a screenshot or illustration that supports your point.",
    },
    checklist: {
      title: "Before you export",
      body: "Review the cover\nCheck every slide on a small screen\nRead the final CTA",
    },
    process: {
      title: "From notes to slides",
      body: "Collect your ideas\nArrange one point per slide\nCheck the finished flow",
    },
    cta: {
      title: "Try it with your next idea.",
      body: "Start with one takeaway you want your readers to remember.",
      cta: "Save this for later",
    },
    blank: {},
  },
  id: {
    cover: {
      title: "Bikin ide mudah dipahami.",
      subtitle: "Panduan singkat menulis cerita teknis",
    },
    text: {
      title: "Satu ide per slide",
      body: "Pilih satu ide utama. Beri judul yang tetap jelas saat dibaca tanpa konteks.",
    },
    numbered: {
      title: "Mulai dengan pembuka spesifik",
      body: "Sebutkan apa yang akan dipelajari pembaca. Janji yang konkret lebih mudah dipahami.",
    },
    bullets: {
      title: "Buat alur yang jelas",
      body: "Mulai dengan pertanyaan\nJelaskan prinsip utama\nTunjukkan contoh konkret",
    },
    quote: {
      title: "Aturan menulis",
      body: "Buat setiap slide layak dibaca.",
      subtitle: "Catatan editorial",
    },
    stat: {
      title: "Satu aturan sederhana",
      emphasis: "1",
      body: "Ide utama per slide. Pindahkan detail ke halaman berikutnya jika perlu ruang.",
    },
    comparison: {
      title: "Sebelum dan sesudah",
      body: "Sebelum\nParagraf panjang berisi beberapa ide.\n\nSesudah\nSatu judul yang jelas dan satu contoh.",
    },
    code: {
      title: "Tunjukkan contoh terkecil",
      body: "Fokuskan cuplikan kode pada satu perilaku.",
      code: "const topics = ['pembuka', 'contoh'];\nconst slides = topics.map(title => ({ title }));",
      language: "javascript",
      filename: "slides.js",
    },
    image: {
      title: "Tunjukkan hasilnya",
      body: "Tambahkan screenshot atau ilustrasi yang mendukung penjelasan.",
    },
    checklist: {
      title: "Sebelum ekspor",
      body: "Periksa sampul\nBaca slide di layar kecil\nTinjau ajakan terakhir",
    },
    process: {
      title: "Dari catatan ke slide",
      body: "Kumpulkan ide\nSusun satu ide per slide\nPeriksa alur akhir",
    },
    cta: {
      title: "Coba dengan idemu berikutnya.",
      body: "Mulai dari satu hal yang ingin diingat pembaca.",
      cta: "Simpan untuk nanti",
    },
    blank: {},
  },
} satisfies Record<Project["language"], Record<Layout, Partial<Slide>>>;

export function startProject(
  locale: Project["language"],
  template = templates[0],
  sample = false
) {
  const types: Layout[] = sample ? template.layouts : ["cover", "text", "cta"];
  const slides = types.map((layout) =>
    makeSlide(layout, sample ? samples[locale][layout] : {})
  );
  const result = makeProject(locale, { ...template.theme }, template.id, slides);
  if (sample) result.name = template.name;
  return result;
}
export function sampleSlides(locale: Project["language"], template: Template) {
  return template.layouts.map((layout) => makeSlide(layout, samples[locale][layout]));
}

export const outlineLabels = {
  educational: {
    en: ["Hook", "Problem", "Explanation", "Example", "Key takeaways", "CTA"],
    id: ["Pembuka", "Masalah", "Penjelasan", "Contoh", "Inti pembahasan", "Ajakan"],
  },
  problem: {
    en: ["Problem", "Why it matters", "Common mistakes", "Solution", "Example", "CTA"],
    id: ["Masalah", "Dampak", "Kesalahan umum", "Solusi", "Contoh", "Ajakan"],
  },
  listicle: {
    en: ["Hook", "Tip 1", "Tip 2", "Tip 3", "Summary", "CTA"],
    id: ["Pembuka", "Tip 1", "Tip 2", "Tip 3", "Ringkasan", "Ajakan"],
  },
  personal: {
    en: ["Opening", "Context", "Challenge", "Turning point", "Lesson", "CTA"],
    id: ["Pembuka", "Konteks", "Tantangan", "Titik balik", "Pelajaran", "Ajakan"],
  },
  technical: {
    en: [
      "Problem",
      "Explanation",
      "Code example",
      "Improved solution",
      "Results",
      "Takeaways",
      "CTA",
    ],
    id: [
      "Masalah",
      "Penjelasan",
      "Contoh kode",
      "Solusi perbaikan",
      "Hasil",
      "Inti pembahasan",
      "Ajakan",
    ],
  },
  caseStudy: {
    en: ["Background", "Challenge", "Approach", "Results", "Lessons learned", "CTA"],
    id: ["Latar belakang", "Tantangan", "Pendekatan", "Hasil", "Pembelajaran", "Ajakan"],
  },
} as const;
export function outlineSlides(
  locale: Project["language"],
  kind: keyof typeof outlineLabels
) {
  const labels = outlineLabels[kind][locale];
  return labels.map((title, index) =>
    makeSlide(
      index === 0
        ? "cover"
        : index === labels.length - 1
          ? "cta"
          : kind === "technical" && index === 2
            ? "code"
            : kind === "listicle"
              ? "numbered"
              : "text",
      { title }
    )
  );
}
