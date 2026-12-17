import type { Locale } from "../../../lib/i18n/config.ts";
import type {
  JournalCollection,
  JournalEntry,
  JournalTemplate,
  JournalWorkspaceData,
  MoodCheckIn,
  MoodId,
} from "../types/index.ts";
import { JOURNAL_SCHEMA_VERSION } from "../types/index.ts";
import { addDaysToKey, todayDateKey } from "./dates.ts";
import {
  countWordsAndChars,
  extractPlainText,
  templateQuestionsToRichDocument,
} from "./rich-text.ts";
import { createDefaultPreferences } from "./model.ts";

export interface LocalizedTemplateDefinition {
  id: string;
  estimatedMinutes: number;
  icon: JournalTemplate["icon"];
  accent: JournalTemplate["accent"];
  category: JournalTemplate["category"];
  en: {
    name: string;
    description: string;
    questions: readonly string[];
  };
  idCopy: {
    name: string;
    description: string;
    questions: readonly string[];
  };
}

export const BUILT_IN_TEMPLATE_DEFINITIONS: readonly LocalizedTemplateDefinition[] = [
  {
    id: "tpl-daily",
    estimatedMinutes: 5,
    icon: "sun",
    accent: "orange",
    category: "daily",
    en: {
      name: "Daily Journal",
      description:
        "A gentle daily check-in to capture moments, feelings, and what you want to keep.",
      questions: [
        "How was your day?",
        "What happened today?",
        "How are you feeling?",
        "What would you like to remember?",
      ],
    },
    idCopy: {
      name: "Jurnal Harian",
      description:
        "Catatan harian santai untuk merekam momen, perasaan, dan hal yang ingin diingat.",
      questions: [
        "Bagaimana harimu hari ini?",
        "Apa yang terjadi hari ini?",
        "Bagaimana perasaanmu saat ini?",
        "Apa yang ingin kamu kenang dari hari ini?",
      ],
    },
  },
  {
    id: "tpl-gratitude",
    estimatedMinutes: 3,
    icon: "heart",
    accent: "lime",
    category: "gratitude",
    en: {
      name: "Gratitude Journal",
      description: "Notice small moments of warmth, kindness, and quiet appreciation.",
      questions: [
        "Three things I am grateful for",
        "Someone I appreciate",
        "A small moment that made me happy",
      ],
    },
    idCopy: {
      name: "Jurnal Syukur",
      description:
        "Perhatikan momen kecil yang hangat, kebaikan sekitar, dan rasa terima kasih.",
      questions: [
        "Tiga hal yang aku syukuri hari ini",
        "Seseorang yang aku apresiasi",
        "Momen kecil yang membuatku tersenyum",
      ],
    },
  },
  {
    id: "tpl-morning",
    estimatedMinutes: 4,
    icon: "sunrise",
    accent: "orange",
    category: "daily",
    en: {
      name: "Morning Journal",
      description:
        "Clear your mind at the start of the day and choose one gentle intention.",
      questions: [
        "How am I feeling this morning?",
        "What matters most today?",
        "What intention do I want to set?",
        "What am I looking forward to?",
      ],
    },
    idCopy: {
      name: "Jurnal Pagi",
      description: "Tenangkan pikiran di awal hari dan tentukan satu niat sederhana.",
      questions: [
        "Bagaimana perasaanku pagi ini?",
        "Apa hal terpenting hari ini?",
        "Niat apa yang ingin aku pegang hari ini?",
        "Apa yang sedang aku nantikan?",
      ],
    },
  },
  {
    id: "tpl-evening",
    estimatedMinutes: 5,
    icon: "moon",
    accent: "lilac",
    category: "reflection",
    en: {
      name: "Evening Reflection",
      description:
        "Unwind before rest by honoring what went well and what today taught you.",
      questions: [
        "What went well today?",
        "What challenged me?",
        "What did I learn?",
        "What can I improve tomorrow?",
      ],
    },
    idCopy: {
      name: "Refleksi Malam",
      description: "Tutup harimu dengan tenang, hargai hal baik dan pelajaran hari ini.",
      questions: [
        "Apa yang berjalan baik hari ini?",
        "Apa yang terasa menantang?",
        "Apa yang aku pelajari hari ini?",
        "Apa hal kecil yang bisa aku perbaiki besok?",
      ],
    },
  },
  {
    id: "tpl-brain-dump",
    estimatedMinutes: 5,
    icon: "wind",
    accent: "green",
    category: "daily",
    en: {
      name: "Brain Dump",
      description:
        "A completely open canvas for unstructured thoughts, without prompts or rules.",
      questions: [],
    },
    idCopy: {
      name: "Curah Pikiran",
      description: "Kanvas bebas tanpa aturan untuk melepaskan semua isi pikiran.",
      questions: [],
    },
  },
  {
    id: "tpl-weekly",
    estimatedMinutes: 10,
    icon: "calendar",
    accent: "green",
    category: "reflection",
    en: {
      name: "Weekly Reflection",
      description:
        "Zoom out on your week to notice progress, lessons, and next week's rhythm.",
      questions: [
        "Highlights of the week",
        "Challenges",
        "Lessons learned",
        "Things I am proud of",
        "Intentions for next week",
      ],
    },
    idCopy: {
      name: "Refleksi Mingguan",
      description:
        "Lihat gambaran besar minggumu: capaian, pelajaran, dan arah minggu depan.",
      questions: [
        "Sorotan terbaik minggu ini",
        "Tantangan yang dihadapi",
        "Pelajaran yang didapat",
        "Hal yang membuatku bangga",
        "Niat untuk minggu depan",
      ],
    },
  },
  {
    id: "tpl-study",
    estimatedMinutes: 6,
    icon: "book",
    accent: "lime",
    category: "study",
    en: {
      name: "Study Journal",
      description:
        "Track concepts learned, tricky questions, and clear next study steps.",
      questions: [
        "What did I learn today?",
        "What concepts were difficult?",
        "What progress did I make?",
        "What should I study next?",
      ],
    },
    idCopy: {
      name: "Jurnal Belajar",
      description:
        "Catat konsep baru, bagian yang sulit, dan langkah belajar berikutnya.",
      questions: [
        "Apa yang aku pelajari hari ini?",
        "Konsep apa yang terasa sulit?",
        "Kemajuan apa yang sudah aku capai?",
        "Apa yang sebaiknya aku pelajari selanjutnya?",
      ],
    },
  },
  {
    id: "tpl-career",
    estimatedMinutes: 7,
    icon: "briefcase",
    accent: "ink",
    category: "career",
    en: {
      name: "Career Journal",
      description:
        "Document accomplishments, interview lessons, feedback, and skill growth.",
      questions: [
        "What did I accomplish?",
        "What challenges did I encounter?",
        "What skills did I improve?",
        "What feedback did I receive?",
        "What should I focus on next?",
      ],
    },
    idCopy: {
      name: "Jurnal Karier",
      description:
        "Dokumentasikan pencapaian, wawancara, umpan balik, dan perkembangan keahlian.",
      questions: [
        "Apa yang berhasil aku selesaikan?",
        "Tantangan apa yang aku temui?",
        "Keahlian apa yang berkembang?",
        "Umpan balik apa yang aku terima?",
        "Apa fokus utamaku berikutnya?",
      ],
    },
  },
  {
    id: "tpl-growth",
    estimatedMinutes: 8,
    icon: "sprout",
    accent: "green",
    category: "reflection",
    en: {
      name: "Personal Growth Journal",
      description:
        "Explore your patterns, supportive habits, and small sustainable shifts.",
      questions: [
        "What am I learning about myself?",
        "What habits are helping me?",
        "What is holding me back?",
        "What small change can I make?",
      ],
    },
    idCopy: {
      name: "Jurnal Pengembangan Diri",
      description:
        "Kenali pola dirimu, kebiasaan yang membantu, dan perubahan kecil yang bermakna.",
      questions: [
        "Apa yang sedang aku pelajari tentang diriku?",
        "Kebiasaan apa yang membantuku?",
        "Apa yang terasa menahanku?",
        "Perubahan kecil apa yang bisa aku mulai?",
      ],
    },
  },
  {
    id: "tpl-creative",
    estimatedMinutes: 6,
    icon: "lightbulb",
    accent: "lilac",
    category: "creative",
    en: {
      name: "Creative Journal",
      description:
        "Collect sparks, half-formed ideas, inspirations, and creative experiments.",
      questions: [
        "Ideas worth exploring",
        "Things that inspired me",
        "Creative experiments",
        "Unfinished thoughts",
      ],
    },
    idCopy: {
      name: "Jurnal Kreatif",
      description:
        "Kumpulkan ide liar, inspirasi, eksperimen kreatif, dan gagasan yang belum selesai.",
      questions: [
        "Ide yang layak dieksplorasi",
        "Hal-hal yang menginspirasiku",
        "Eksperimen kreatif",
        "Gagasan yang masih berkembang",
      ],
    },
  },
];

export function getBuiltInTemplates(locale: Locale): JournalTemplate[] {
  const iso = "2026-01-01T00:00:00.000Z";
  return BUILT_IN_TEMPLATE_DEFINITIONS.map((def) => {
    const copy = locale === "id" ? def.idCopy : def.en;
    return {
      id: def.id,
      name: copy.name,
      description: copy.description,
      estimatedMinutes: def.estimatedMinutes,
      icon: def.icon,
      accent: def.accent,
      category: def.category,
      questions: copy.questions.map((prompt, index) => ({
        id: `${def.id}-q-${index + 1}`,
        prompt,
      })),
      isBuiltIn: true,
      createdAt: iso,
      updatedAt: iso,
    };
  });
}

export const DEFAULT_COLLECTIONS_SEED: ReadonlyArray<{
  id: string;
  en: string;
  idLabel: string;
  icon: JournalCollection["icon"];
  accent: JournalCollection["accent"];
}> = [
  {
    id: "col-personal",
    en: "Personal",
    idLabel: "Pribadi",
    icon: "user",
    accent: "orange",
  },
  { id: "col-study", en: "Study", idLabel: "Belajar", icon: "book", accent: "lime" },
  { id: "col-career", en: "Career", idLabel: "Karier", icon: "briefcase", accent: "ink" },
  {
    id: "col-gratitude",
    en: "Gratitude",
    idLabel: "Syukur",
    icon: "heart",
    accent: "green",
  },
  {
    id: "col-creative",
    en: "Creative Ideas",
    idLabel: "Ide Kreatif",
    icon: "lightbulb",
    accent: "lilac",
  },
];

export function createDefaultCollections(locale: Locale = "en"): JournalCollection[] {
  const now = new Date().toISOString();
  return DEFAULT_COLLECTIONS_SEED.map((col) => ({
    id: col.id,
    name: locale === "id" ? col.idLabel : col.en,
    icon: col.icon,
    accent: col.accent,
    archived: false,
    isDefault: true,
    createdAt: now,
    updatedAt: now,
  }));
}

export const DAILY_PROMPTS: ReadonlyArray<{ id: string; en: string; idCopy: string }> = [
  {
    id: "p-meaningful",
    en: "What made today meaningful?",
    idCopy: "Apa yang membuat hari ini terasa bermakna?",
  },
  {
    id: "p-different",
    en: "What is something you wish you had handled differently?",
    idCopy: "Apa hal yang kamu harap bisa kamu tangani dengan cara berbeda?",
  },
  {
    id: "p-looking-forward",
    en: "What are you looking forward to?",
    idCopy: "Hal apa yang sedang kamu nantikan?",
  },
  {
    id: "p-mind",
    en: "What has been occupying your mind lately?",
    idCopy: "Apa yang paling sering memenuhi pikiranmu akhir-akhir ini?",
  },
  {
    id: "p-grateful",
    en: "What is one thing you are grateful for today?",
    idCopy: "Apa satu hal yang kamu syukuri hari ini?",
  },
  {
    id: "p-energy",
    en: "What gave you energy today, and what quietly drained it?",
    idCopy: "Apa yang memberimu energi hari ini, dan apa yang diam-diam mengurasnya?",
  },
  {
    id: "p-small-win",
    en: "What small win deserves a quiet celebration today?",
    idCopy: "Kemenangan kecil apa yang layak kamu rayakan hari ini?",
  },
  {
    id: "p-let-go",
    en: "What is one worry or expectation you can set down for tonight?",
    idCopy: "Kekhawatiran atau ekspektasi apa yang bisa kamu lepaskan malam ini?",
  },
  {
    id: "p-conversation",
    en: "Which conversation or moment stayed with you today?",
    idCopy: "Percakapan atau momen mana yang paling membekas hari ini?",
  },
  {
    id: "p-curiosity",
    en: "What sparked your curiosity recently?",
    idCopy: "Apa yang baru-baru ini memicu rasa ingin tahumu?",
  },
  {
    id: "p-kindness",
    en: "How were you kind to yourself, or how could you be gentler tomorrow?",
    idCopy:
      "Bagaimana kamu bersikap baik pada dirimu hari ini, atau bagaimana bisa lebih lembut besok?",
  },
  {
    id: "p-learned",
    en: "What is something new you noticed or understood this week?",
    idCopy: "Hal baru apa yang kamu sadari atau pahami minggu ini?",
  },
  {
    id: "p-place",
    en: "Describe a place or atmosphere where you felt most at ease recently.",
    idCopy:
      "Ceritakan tempat atau suasana yang membuatmu merasa paling tenang akhir-akhir ini.",
  },
  {
    id: "p-future-note",
    en: "If you could leave a short note for yourself a month from now, what would it say?",
    idCopy:
      "Jika kamu bisa meninggalkan catatan singkat untuk dirimu sebulan lagi, apa isinya?",
  },
  {
    id: "p-boundary",
    en: "Where do you need a clearer boundary or more breathing room right now?",
    idCopy:
      "Di bagian mana kamu membutuhkan batasan yang lebih jelas atau ruang bernapas saat ini?",
  },
  {
    id: "p-joy-detail",
    en: "What sensory detail (a sound, scent, meal, or light) made today feel real?",
    idCopy:
      "Detail kecil apa (suara, aroma, makanan, atau cahaya) yang membuat hari ini terasa nyata?",
  },
  {
    id: "p-proud",
    en: "What did you handle recently that your past self would have found hard?",
    idCopy: "Apa yang baru-baru ini kamu lewati yang dulu terasa berat bagi dirimu?",
  },
  {
    id: "p-slow-down",
    en: "If tomorrow had no rush, how would you spend the first hour?",
    idCopy:
      "Jika besok tidak terburu-buru, bagaimana kamu ingin menghabiskan jam pertamamu?",
  },
];

export function getDailyPromptIndex(dateKey: string): number {
  let hash = 0;
  for (let i = 0; i < dateKey.length; i++) {
    hash = (hash * 31 + dateKey.charCodeAt(i)) >>> 0;
  }
  return hash % DAILY_PROMPTS.length;
}

/**
 * Creates the in-memory sample dataset for preview mode, including direct links
 * to preview and reloads. Preview entries are separate from the saved journal.
 */
export function buildIsolatedPreviewWorkspace(locale: Locale): JournalWorkspaceData {
  const today = todayDateKey();
  const collections = createDefaultCollections(locale);
  const nowIso = new Date().toISOString();
  const isId = locale === "id";

  const sampleMoods: ReadonlyArray<{
    offset: number;
    mood: MoodId;
    secondary: MoodCheckIn["secondaryEmotions"];
    noteEn: string;
    noteId: string;
  }> = [
    {
      offset: 0,
      mood: "calm",
      secondary: ["focused", "grateful"],
      noteEn: "Slow coffee and a clear head before starting.",
      noteId: "Kopi santai dan pikiran jernih sebelum memulai hari.",
    },
    {
      offset: -1,
      mood: "happy",
      secondary: ["proud", "energized"],
      noteEn: "Wrapped up a project milestone on time.",
      noteId: "Menyelesaikan target proyek tepat waktu.",
    },
    {
      offset: -2,
      mood: "amazing",
      secondary: ["inspired", "grateful"],
      noteEn: "Long evening walk and great catch-up with a friend.",
      noteId: "Jalan sore yang panjang dan obrolan hangat bersama teman.",
    },
    {
      offset: -3,
      mood: "neutral",
      secondary: ["tired", "reflective"],
      noteEn: "Quiet mid-week pace.",
      noteId: "Ritme pertengahan minggu yang tenang.",
    },
    {
      offset: -4,
      mood: "anxious",
      secondary: ["overwhelmed", "uncertain"],
      noteEn: "Tight deadline. Writing it down helped calm the noise.",
      noteId: "Tenggat agak ketat. Menuliskannya membantu meredakan pikiran.",
    },
    {
      offset: -6,
      mood: "calm",
      secondary: ["peaceful", "curious"],
      noteEn: "Read two chapters without checking my phone.",
      noteId: "Membaca dua bab tanpa melihat ponsel.",
    },
    {
      offset: -8,
      mood: "sad",
      secondary: ["tender", "reflective"],
      noteEn: "Missing home a little today.",
      noteId: "Sedikit rindu rumah hari ini.",
    },
    {
      offset: -10,
      mood: "happy",
      secondary: ["hopeful", "relieved"],
      noteEn: "Feedback from the mentor session was encouraging.",
      noteId: "Masukan dari sesi mentoring terasa sangat menyemangati.",
    },
    {
      offset: -14,
      mood: "frustrated",
      secondary: ["restless", "tired"],
      noteEn: "Stuck on a tricky bug for hours, stepped away to reset.",
      noteId: "Tersendat masalah teknis beberapa jam, lalu rehat sejenak.",
    },
    {
      offset: -18,
      mood: "amazing",
      secondary: ["inspired", "proud"],
      noteEn: "Published my first draft.",
      noteId: "Merampungkan draf pertama.",
    },
  ];

  const moodCheckIns: MoodCheckIn[] = sampleMoods.map((item, idx) => ({
    id: `preview-mood-${idx + 1}`,
    date: addDaysToKey(today, item.offset),
    mood: item.mood,
    secondaryEmotions: [...item.secondary],
    note: isId ? item.noteId : item.noteEn,
    createdAt: nowIso,
    updatedAt: nowIso,
    schemaVersion: JOURNAL_SCHEMA_VERSION,
  }));

  const makeSampleEntry = (
    id: string,
    offsetDays: number,
    time: string,
    title: string,
    paragraphs: readonly string[],
    mood: MoodId | null,
    secondaryEmotions: JournalEntry["secondaryEmotions"],
    tags: string[],
    collectionId: string,
    templateId: string | null,
    favorite = false
  ): JournalEntry => {
    const content = templateQuestionsToRichDocument([]);
    content.content = paragraphs.map((text) => ({
      type: "paragraph",
      content: [{ type: "text", text }],
    }));
    const plainText = extractPlainText(content);
    const { wordCount, charCount } = countWordsAndChars(plainText);
    return {
      id,
      title,
      content,
      plainText,
      wordCount,
      charCount,
      journalDate: addDaysToKey(today, offsetDays),
      journalTime: time,
      createdAt: nowIso,
      updatedAt: nowIso,
      mood,
      secondaryEmotions,
      tags,
      collectionId,
      templateId,
      favorite,
      isDraft: false,
      attachments: [],
      deletedAt: null,
      schemaVersion: JOURNAL_SCHEMA_VERSION,
    };
  };

  const entries: JournalEntry[] = [
    makeSampleEntry(
      "preview-entry-1",
      0,
      "08:30",
      isId ? "Pagi yang tenang sebelum hari sibuk" : "A quiet morning before a full day",
      isId
        ? [
            "Pagi ini aku mulai tanpa langsung membuka layar. Sepuluh menit duduk dekat jendela sambil minum kopi ternyata cukup untuk menata ulang ritme.",
            "Niatku hari ini sederhana: selesaikan satu hal penting sampai tuntas sebelum berpindah ke tugas lain.",
          ]
        : [
            "Started today without reaching for my phone right away. Ten quiet minutes by the window with coffee was enough to steady my pace.",
            "One simple intention today: finish one meaningful piece of work completely before switching gears.",
          ],
      "calm",
      ["focused", "grateful"],
      isId ? ["pagi", "ketenangan"] : ["morning", "clarity"],
      "col-personal",
      "tpl-morning",
      true
    ),
    makeSampleEntry(
      "preview-entry-2",
      -1,
      "21:15",
      isId ? "Tiga hal kecil yang aku syukuri" : "Three small things worth keeping",
      isId
        ? [
            "1. Hujan sore yang membuat udara lebih sejuk.",
            "2. Pesan singkat dari teman lama yang menanyakan kabar.",
            "3. Akhirnya berani menutup laptop tepat waktu.",
          ]
        : [
            "1. Afternoon rain that cooled the whole street down.",
            "2. An unexpected message from an old friend checking in.",
            "3. Closing my laptop on time without guilt.",
          ],
      "happy",
      ["grateful", "relieved"],
      isId ? ["syukur", "malam"] : ["gratitude", "evening"],
      "col-gratitude",
      "tpl-gratitude",
      true
    ),
    makeSampleEntry(
      "preview-entry-3",
      -2,
      "19:40",
      isId
        ? "Catatan belajar & kemajuan minggu ini"
        : "Study notes & quiet breakthroughs",
      isId
        ? [
            "Konsep yang kemarin terasa membingungkan mulai masuk akal setelah aku menggambar diagramnya sendiri.",
            "Besok aku ingin mengulang latihan soal tanpa melihat catatan terlebih dahulu.",
          ]
        : [
            "The concept that felt tangled yesterday finally clicked once I sketched it out in my own words.",
            "Tomorrow I want to try two practice problems before glancing at my notes.",
          ],
      "amazing",
      ["curious", "proud"],
      isId ? ["belajar", "kemajuan"] : ["study", "progress"],
      "col-study",
      "tpl-study",
      false
    ),
    makeSampleEntry(
      "preview-entry-4",
      -4,
      "22:05",
      isId ? "Melepaskan isi kepala malam ini" : "Clearing mental clutter before sleep",
      isId
        ? [
            "Terlalu banyak tab terbuka di kepala hari ini. Menuliskannya satu per satu membuat semuanya terlihat jauh lebih bisa diatur.",
          ]
        : [
            "Too many open tabs in my head today. Putting them on paper makes each one look much smaller and easier to handle tomorrow.",
          ],
      "anxious",
      ["overwhelmed", "reflective"],
      isId ? ["pikiran", "malam"] : ["brain-dump", "reset"],
      "col-personal",
      "tpl-brain-dump",
      false
    ),
  ];

  return {
    schemaVersion: JOURNAL_SCHEMA_VERSION,
    entries,
    moodCheckIns,
    customTemplates: [],
    collections,
    preferences: {
      ...createDefaultPreferences(),
      onboardingDismissed: true,
    },
  };
}
