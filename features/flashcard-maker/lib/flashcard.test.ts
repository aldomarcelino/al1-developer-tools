import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

import {
  buildReviewQueue,
  createInitialReviewItem,
  formatIntervalLabel,
  previewAllRatings,
  scheduleNextReview,
} from "./scheduler.ts";
import {
  formatFlashcardSafeHtml,
  parseClozeSegments,
  renderClozeAnswer,
  renderClozePrompt,
} from "./formatting.ts";
import {
  detectBulkDelimiter,
  exportCardsToAnkiTsv,
  exportCardsToCsv,
  parseBulkFlashcards,
  sanitizeSpreadsheetCell,
} from "./import-export.ts";
import {
  evaluateWrittenAnswer,
  generateMatchingBoard,
  generateMultipleChoiceQuiz,
} from "./quiz.ts";
import { computeLearningProgress } from "./analytics.ts";
import {
  DEFAULT_PRINT_CONFIG,
  computeFlashcardPrintLayout,
} from "./print-pdf.ts";
import { createEmptyFlashcardStore, migrateFlashcardStore } from "./storage.ts";
import { EXAMPLE_DECK_TEMPLATES, instantiateTemplateDeck } from "./templates.ts";
import type { Flashcard } from "./types.ts";

function makeCard(id: string, front: string, back: string, order = 0): Flashcard {
  const now = 1_700_000_000_000;
  return {
    id,
    deckId: "deck-1",
    type: "qa",
    front,
    back,
    tags: [],
    displayOrder: order,
    createdAt: now,
    updatedAt: now,
  };
}

test("SM-2 scheduling advances intervals on Good/Easy and resets on Again", () => {
  const now = 1_700_000_000_000;
  const item = createInitialReviewItem("c1", "d1", "front-to-back", now);
  assert.equal(item.schedulingState, "new");

  const good1 = scheduleNextReview(item, "good", now);
  assert.equal(good1.schedulingState, "review");
  assert.equal(good1.reviewCount, 1);
  assert.ok(good1.intervalDays >= 1);

  const good2 = scheduleNextReview(good1, "good", now + 86_400_000);
  assert.equal(good2.schedulingState, "review");
  assert.equal(good2.reviewCount, 2);
  assert.ok(good2.intervalDays > good1.intervalDays);

  const easy3 = scheduleNextReview(good2, "easy", now + 7 * 86_400_000);
  assert.ok(easy3.intervalDays > good2.intervalDays);

  const lapsed = scheduleNextReview(easy3, "again", now + 20 * 86_400_000);
  assert.equal(lapsed.schedulingState, "relearning");
  assert.equal(lapsed.lapseCount, 1);
  assert.ok(lapsed.intervalDays < 1);
});

test("previewAllRatings returns labels for all 4 ratings", () => {
  const item = createInitialReviewItem("c1", "d1", "front-to-back");
  const preview = previewAllRatings(item);
  assert.ok(preview.again.length > 0);
  assert.ok(preview.hard.length > 0);
  assert.ok(preview.good.length > 0);
  assert.ok(preview.easy.length > 0);
  assert.equal(formatIntervalLabel(1 / 1440), "1m");
  assert.equal(formatIntervalLabel(3), "3d");
});

test("buildReviewQueue supports front-to-back and back-to-front directions", () => {
  const cards = [makeCard("c1", "Q1", "A1", 0), makeCard("c2", "Q2", "A2", 1)];
  const items = [
    createInitialReviewItem("c1", "deck-1", "front-to-back"),
    createInitialReviewItem("c1", "deck-1", "back-to-front"),
    createInitialReviewItem("c2", "deck-1", "front-to-back"),
    createInitialReviewItem("c2", "deck-1", "back-to-front"),
  ];

  const forwardQueue = buildReviewQueue({
    cards,
    reviewItems: items,
    direction: "front-to-back",
    mode: "free",
    dailyNewLimit: 20,
    shuffle: false,
  });
  assert.equal(forwardQueue.length, 2);
  assert.ok(forwardQueue.every((q) => q.direction === "front-to-back"));

  const reverseQueue = buildReviewQueue({
    cards,
    reviewItems: items,
    direction: "back-to-front",
    mode: "free",
    dailyNewLimit: 20,
    shuffle: false,
  });
  assert.equal(reverseQueue.length, 2);
  assert.ok(reverseQueue.every((q) => q.direction === "back-to-front"));
});

test("Cloze parsing and safe HTML escaping work cleanly", () => {
  const text = "The {{c1::mitochondria}} produces {{c2::ATP}}.";
  const segments = parseClozeSegments(text);
  assert.equal(segments.filter((s) => s.type === "cloze").length, 2);
  assert.equal(renderClozePrompt(text), "The [ _____ ] produces [ _____ ].");
  assert.equal(renderClozeAnswer(text), "The mitochondria produces ATP.");

  const xssHtml = formatFlashcardSafeHtml("<script>alert(1)</script> **bold**");
  assert.ok(!xssHtml.includes("<script>"));
  assert.ok(xssHtml.includes("&lt;script&gt;"));
  assert.ok(xssHtml.includes("<strong>bold</strong>"));
});

test("Bulk parser handles TSV, Q:/A:, and detects duplicates", () => {
  assert.equal(detectBulkDelimiter("a\tb\nc\td"), "tab");
  assert.equal(detectBulkDelimiter("Q: 1\nA: 2"), "qa");

  const existing = new Set(["hello"]);
  const rows = parseBulkFlashcards(
    "Hello\tWorld\nBonjour\tHello\nInvalidLine",
    "tab",
    existing,
    "qa"
  );
  const validRows = rows.filter((r) => !r.error && !r.duplicate);
  const dupRows = rows.filter((r) => r.duplicate);
  const errorRows = rows.filter((r) => Boolean(r.error));

  assert.equal(rows.length, 3);
  assert.equal(validRows.length, 1);
  assert.equal(dupRows.length, 1);
  assert.equal(errorRows.length, 1);

  const qaRows = parseBulkFlashcards(
    "Q: What is HTTP?\nA: Hypertext Transfer Protocol",
    "qa",
    new Set(),
    "qa"
  );
  assert.equal(qaRows.length, 1);
  assert.equal(qaRows[0].front, "What is HTTP?");
});

test("CSV/TSV exports neutralize spreadsheet formula injection", () => {
  assert.equal(sanitizeSpreadsheetCell("=SUM(A1:A2)"), "'=SUM(A1:A2)");
  assert.equal(sanitizeSpreadsheetCell("+cmd"), "'+cmd");
  assert.equal(sanitizeSpreadsheetCell("Normal text"), "Normal text");

  const cards = [makeCard("c1", "=1+1", "@evil")];
  const csv = exportCardsToCsv(cards);
  assert.ok(csv.includes("'=1+1"));
  assert.ok(csv.includes("'@evil"));

  const tsv = exportCardsToAnkiTsv(cards);
  assert.ok(tsv.includes("'=1+1\t'@evil"));
});

test("Quiz generator deduplicates distractors and normalizes written answers", () => {
  const cards = [
    makeCard("c1", "Capital of Japan", "Tokyo", 0),
    makeCard("c2", "Capital of France", "Paris", 1),
    makeCard("c3", "Capital of Italy", "Rome", 2),
    makeCard("c4", "Capital of Spain", "Madrid", 3),
  ];
  const mc = generateMultipleChoiceQuiz(cards, 4, 4, false);
  assert.equal(mc.length, 4);
  for (const q of mc) {
    assert.equal(new Set(q.options).size, q.options.length);
    assert.ok(q.options.includes(q.correctAnswer));
  }

  assert.equal(evaluateWrittenAnswer("  tokyo ", "Tokyo").isMatch, true);
  assert.equal(
    evaluateWrittenAnswer("  TOKYO! ", "Tokyo", [], { ignorePunctuation: true }).isMatch,
    true
  );
  assert.equal(evaluateWrittenAnswer("Osaka", "Tokyo").isMatch, false);

  const board = generateMatchingBoard(cards, 4);
  assert.equal(board.leftTiles.length, 4);
  assert.equal(board.rightTiles.length, 4);
});

test("Analytics and print layout compute valid metrics", () => {
  const store = createEmptyFlashcardStore();
  const tpl = instantiateTemplateDeck(EXAMPLE_DECK_TEMPLATES[0]);
  store.decks.push(tpl.deck);
  store.cards.push(...tpl.cards);
  store.reviewItems.push(
    ...tpl.cards.map((c) => createInitialReviewItem(c.id, tpl.deck.id, "front-to-back"))
  );

  const summary = computeLearningProgress(store);
  assert.equal(summary.totalDecks, 1);
  assert.equal(summary.totalCards, tpl.cards.length);
  assert.equal(summary.dailyActivityLast14Days.length, 14);

  const migrated = migrateFlashcardStore(store);
  assert.ok(migrated);
  assert.equal(migrated.decks.length, 1);

  const duplexMetrics = computeFlashcardPrintLayout(DEFAULT_PRINT_CONFIG, 9);
  assert.ok(duplexMetrics.cardsPerPage >= 4);
  assert.equal(duplexMetrics.totalPages % 2, 0);

  const samePageMetrics = computeFlashcardPrintLayout(
    { ...DEFAULT_PRINT_CONFIG, layoutMode: "same-page" },
    5
  );
  assert.ok(samePageMetrics.totalPages >= 1);
});

test("Flashcard Maker SEO metadata and guides contain no em-dashes and register tool", () => {
  const root = process.cwd();
  const toolsJson = fs.readFileSync(path.join(root, "config/tools.json"), "utf8");
  assert.ok(toolsJson.includes('"flashcard-maker"'));

  const metadataTs = fs.readFileSync(
    path.join(root, "lib/seo/tool-metadata.ts"),
    "utf8"
  );
  const metaMatch = metadataTs.match(/"flashcard-maker":\s*\{[\s\S]*?\}/);
  assert.ok(metaMatch, "flashcard-maker metadata entry must exist");
  assert.ok(!metaMatch[0].includes("\u2014"), "metadata must not contain em-dash");

  const guidesTs = fs.readFileSync(path.join(root, "lib/seo/tool-guides.ts"), "utf8");
  const guideMatch = guidesTs.match(/"flashcard-maker":\s*\{[\s\S]*?\n  \}/);
  assert.ok(guideMatch, "flashcard-maker guide entry must exist");
  assert.ok(!guideMatch[0].includes("\u2014"), "guide must not contain em-dash");
});
