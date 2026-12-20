import { BRAND_COLORS } from "../../../lib/brand-colors.ts";
import type { CardType, Deck, Flashcard } from "./types.ts";

export function createFlashcardId(prefix = "fc"): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}`;
}

export const DECK_COLORS = [
  BRAND_COLORS.lime, // Ramupod Lime
  BRAND_COLORS.orange, // Ramupod Orange
  BRAND_COLORS.green, // Ramupod Green
  BRAND_COLORS.lilac, // Ramupod Lilac
  BRAND_COLORS.error, // Coral
] as const;

export interface DeckTemplatePreset {
  id: "tpl-japanese" | "tpl-science" | "tpl-research" | "tpl-swe";
  title: string;
  description: string;
  subject: string;
  coverColor: string;
  pattern: Deck["coverStyle"]["pattern"];
  cards: Array<{
    type: CardType;
    front: string;
    back: string;
    hint?: string;
    pronunciation?: string;
    example?: string;
    tags?: string[];
  }>;
}

export const EXAMPLE_DECK_TEMPLATES: readonly DeckTemplatePreset[] = [
  {
    id: "tpl-japanese",
    title: "Japanese Everyday Vocabulary",
    description: "Core beginner verbs and nouns with readings and example sentences.",
    subject: "Languages",
    coverColor: BRAND_COLORS.orange,
    pattern: "circles",
    cards: [
      {
        type: "vocab",
        front: "食べる",
        back: "To eat",
        pronunciation: "たべる (taberu)",
        example: "朝ごはんを食べます。",
        tags: ["verb", "n5"],
      },
      {
        type: "vocab",
        front: "飲む",
        back: "To drink",
        pronunciation: "のむ (nomu)",
        example: "水を飲みます。",
        tags: ["verb", "n5"],
      },
      {
        type: "vocab",
        front: "行く",
        back: "To go",
        pronunciation: "いく (iku)",
        example: "大学へ行きます。",
        tags: ["verb", "n5"],
      },
      {
        type: "vocab",
        front: "見る",
        back: "To see / watch",
        pronunciation: "みる (miru)",
        example: "映画を見ます。",
        tags: ["verb", "n5"],
      },
      {
        type: "vocab",
        front: "本",
        back: "Book",
        pronunciation: "ほん (hon)",
        example: "図書館で本を借ります。",
        tags: ["noun", "n5"],
      },
      {
        type: "vocab",
        front: "水",
        back: "Water",
        pronunciation: "みず (mizu)",
        example: "冷たい水をください。",
        tags: ["noun", "n5"],
      },
    ],
  },
  {
    id: "tpl-science",
    title: "Biology & Science Essentials",
    description: "Cloze deletions and core scientific definitions for quick recall.",
    subject: "Science",
    coverColor: BRAND_COLORS.lime,
    pattern: "blocks",
    cards: [
      {
        type: "cloze",
        front:
          "The process by which plants convert light energy into chemical energy is called {{photosynthesis}}.",
        back: "photosynthesis",
        tags: ["biology"],
      },
      {
        type: "term",
        front: "ATP (Adenosine Triphosphate)",
        back: "The primary energy-carrying molecule used by cells for metabolic processes.",
        tags: ["biology"],
      },
      {
        type: "qa",
        front: "What is the chemical symbol for Sodium?",
        back: "Na (from Latin natrium)",
        tags: ["chemistry"],
      },
      {
        type: "math",
        front: "State Newton's Second Law of Motion.",
        back: "F = m * a (Force equals mass times acceleration).",
        tags: ["physics"],
      },
    ],
  },
  {
    id: "tpl-research",
    title: "University Research Methods",
    description:
      "Key terminology for skripsi, thesis proposals, and quantitative/qualitative study.",
    subject: "University",
    coverColor: BRAND_COLORS.lilac,
    pattern: "editorial",
    cards: [
      {
        type: "term",
        front: "Active Recall",
        back: "A learning strategy that involves actively retrieving information from memory rather than passively re-reading notes.",
        tags: ["learning"],
      },
      {
        type: "qa",
        front: "What distinguishes an independent variable from a dependent variable?",
        back: "The independent variable is manipulated or varied by the researcher; the dependent variable is the measured outcome.",
        tags: ["methodology"],
      },
      {
        type: "term",
        front: "Reliability vs Validity",
        back: "Reliability is consistency of measurement; validity is whether the instrument measures what it is intended to measure.",
        tags: ["methodology"],
      },
      {
        type: "qa",
        front: "What is the purpose of a literature review?",
        back: "To synthesize existing scholarly work, establish theoretical context, and identify gaps the current study addresses.",
        tags: ["thesis"],
      },
    ],
  },
  {
    id: "tpl-swe",
    title: "Software Engineering & Web",
    description:
      "Essential JavaScript, HTTP, Git, and algorithm concepts for interviews.",
    subject: "Software Engineering",
    coverColor: BRAND_COLORS.green,
    pattern: "grid",
    cards: [
      {
        type: "term",
        front: "Closure",
        back: "A function that retains access to variables from its outer lexical scope even after the outer function has returned.",
        tags: ["javascript"],
      },
      {
        type: "qa",
        front: "What does HTTP status code 429 indicate?",
        back: "Too Many Requests (the client has sent too many requests in a given amount of time).",
        tags: ["http"],
      },
      {
        type: "qa",
        front: "What is the time complexity of binary search on a sorted array?",
        back: "O(log n)",
        hint: "Each step halves the search space.",
        tags: ["algorithms"],
      },
      {
        type: "code",
        front: "```js\nconsole.log(typeof null);\n```\nWhat does this print?",
        back: '"object" (a historical JavaScript quirk from its first implementation).',
        tags: ["javascript"],
      },
      {
        type: "qa",
        front: "What is the difference between HTTP 401 and 403?",
        back: "401 Unauthorized means authentication is missing or invalid; 403 Forbidden means the client is authenticated but lacks permission.",
        tags: ["http"],
      },
      {
        type: "term",
        front: "Idempotency",
        back: "An operation that produces the same state whether executed once or multiple times (e.g., HTTP PUT or DELETE).",
        tags: ["api"],
      },
    ],
  },
];

export function instantiateTemplateDeck(tpl: DeckTemplatePreset): {
  deck: Deck;
  cards: Flashcard[];
} {
  const now = Date.now();
  const deckId = createFlashcardId("deck");
  const deck: Deck = {
    id: deckId,
    title: tpl.title,
    description: tpl.description,
    subject: tpl.subject,
    tags: [],
    coverStyle: {
      color: tpl.coverColor,
      pattern: tpl.pattern,
      subjectLabel: tpl.subject,
    },
    defaultStudyDirection: "front-to-back",
    dailyNewLimit: 20,
    createdAt: now,
    updatedAt: now,
  };

  const cards: Flashcard[] = tpl.cards.map((c, idx) => ({
    id: createFlashcardId("card"),
    deckId,
    type: c.type,
    front: c.front,
    back: c.back,
    hint: c.hint,
    pronunciation: c.pronunciation,
    example: c.example,
    tags: c.tags ?? [],
    displayOrder: idx,
    createdAt: now,
    updatedAt: now,
  }));

  return { deck, cards };
}
