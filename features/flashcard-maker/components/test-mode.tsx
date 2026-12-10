"use client";

import React, { useMemo, useState } from "react";
import { CheckCircle2, RotateCcw, XCircle } from "lucide-react";
import {
  evaluateWrittenAnswer,
  generateMatchingBoard,
  generateMultipleChoiceQuiz,
} from "../lib/quiz";
import type { Deck, Flashcard } from "../lib/types";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { ActionButton } from "@/components/ui/action-button";
import { useI18n } from "@/lib/i18n/context";
import styles from "../styles.module.css";

const copyByLocale = {
  en: {
    emptyBefore: "Add cards to ",
    emptyAfter: " before starting a quiz or matching game.",
    title: (deckTitle: string) => `Test & Practice: ${deckTitle}`,
    formats: [
      { value: "multiple-choice", label: "Multiple Choice" },
      { value: "written", label: "Written Recall" },
      { value: "matching", label: "Matching Game" },
    ] as const,
    score: (correct: number, total: number) => `Score: ${correct} / ${total}`,
    newQuiz: "New Quiz",
    questionOf: (idx: number, total: number) => `Question ${idx} of ${total}`,
    correct: "Correct",
    correctAnswer: (ans: string) => `Correct answer: ${ans}`,
    finishQuiz: "Finish Quiz",
    nextQuestion: "Next Question",
    cardOfScore: (idx: number, total: number, correct: number, wTotal: number) =>
      `Card ${idx} of ${total} · Score: ${correct} / ${wTotal}`,
    typeAnswerPlaceholder: "Type your answer...",
    checkAnswer: "Check Answer",
    exactMatch: "Exact / Normalized Match!",
    expected: "Expected:",
    iWasRight: "I Was Right",
    nextCard: "Next Card",
    matchedMistakes: (matched: number, total: number, mistakes: number) =>
      `Matched: ${matched} / ${total} · Mistakes: ${mistakes}`,
    newBoard: "New Board",
  },
  id: {
    emptyBefore: "Tambahkan kartu ke ",
    emptyAfter: " sebelum memulai kuis atau permainan mencocokkan.",
    title: (deckTitle: string) => `Uji & Latihan: ${deckTitle}`,
    formats: [
      { value: "multiple-choice", label: "Pilihan Ganda" },
      { value: "written", label: "Isian Tertulis" },
      { value: "matching", label: "Cocokkan Pasangan" },
    ] as const,
    score: (correct: number, total: number) => `Skor: ${correct} / ${total}`,
    newQuiz: "Kuis Baru",
    questionOf: (idx: number, total: number) => `Pertanyaan ${idx} dari ${total}`,
    correct: "Benar",
    correctAnswer: (ans: string) => `Jawaban yang benar: ${ans}`,
    finishQuiz: "Selesaikan Kuis",
    nextQuestion: "Pertanyaan Berikutnya",
    cardOfScore: (idx: number, total: number, correct: number, wTotal: number) =>
      `Kartu ${idx} dari ${total} · Skor: ${correct} / ${wTotal}`,
    typeAnswerPlaceholder: "Ketik jawaban Anda...",
    checkAnswer: "Periksa Jawaban",
    exactMatch: "Cocok Sempurna!",
    expected: "Jawaban seharusnya:",
    iWasRight: "Jawaban Saya Benar",
    nextCard: "Kartu Berikutnya",
    matchedMistakes: (matched: number, total: number, mistakes: number) =>
      `Cocok: ${matched} / ${total} · Kesalahan: ${mistakes}`,
    newBoard: "Acak Ulang Papan",
  },
} as const;

type TestFormat = "multiple-choice" | "written" | "matching";

export function TestMode({ deck, cards }: { deck: Deck; cards: Flashcard[] }) {
  const { locale } = useI18n();
  const c = copyByLocale[locale];
  const [format, setFormat] = useState<TestFormat>("multiple-choice");

  // Multiple-Choice state
  const [quizSeed, setQuizSeed] = useState(0);
  const [mcIndex, setMcIndex] = useState(0);
  const [mcAnswers, setMcAnswers] = useState<Record<string, string>>({});
  const [mcDone, setMcDone] = useState(false);

  // Written Recall state
  const [writtenInput, setWrittenInput] = useState("");
  const [writtenResult, setWrittenResult] = useState<{
    checked: boolean;
    isMatch: boolean;
  }>({ checked: false, isMatch: false });
  const [writtenScore, setWrittenScore] = useState({ correct: 0, total: 0 });

  // Matching Game state
  const [selectedLeft, setSelectedLeft] = useState<string | null>(null);
  const [matchedIds, setMatchedIds] = useState<Set<string>>(new Set());
  const [mistakes, setMistakes] = useState(0);

  const mcQuestions = useMemo(
    () => {
      void quizSeed;
      return generateMultipleChoiceQuiz(cards, 10, 4, true);
    },
    [cards, quizSeed]
  );

  const matchBoard = useMemo(
    () => {
      void quizSeed;
      return generateMatchingBoard(cards, 6);
    },
    [cards, quizSeed]
  );

  if (cards.length === 0) {
    return (
      <div className={styles.panel}>
        <p style={{ margin: 0, color: "var(--muted)" }}>
          {c.emptyBefore}
          <strong>{deck.title}</strong>
          {c.emptyAfter}
        </p>
      </div>
    );
  }

  return (
    <div className={styles.panel}>
      <div className={styles.panelHeader}>
        <h2 className={styles.panelTitle}>
          <span className={styles.geoSquare} aria-hidden="true" />
          {c.title(deck.title)}
        </h2>
        <SegmentedTabs<TestFormat>
          size="sm"
          value={format}
          onChange={(f) => {
            setFormat(f);
            setMcIndex(0);
            setMcDone(false);
            setWrittenResult({ checked: false, isMatch: false });
          }}
          options={c.formats}
        />
      </div>

      {/* MULTIPLE CHOICE */}
      {format === "multiple-choice" && (
        <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
          {mcDone ? (
            <div style={{ textAlign: "center", padding: "16px" }}>
              <h3 style={{ margin: "0 0 6px" }}>
                {c.score(
                  mcQuestions.filter((q) => mcAnswers[q.id] === q.correctAnswer).length,
                  mcQuestions.length
                )}
              </h3>
              <ActionButton
                variant="primary"
                onClick={() => {
                  setMcAnswers({});
                  setMcIndex(0);
                  setMcDone(false);
                  setQuizSeed((s) => s + 1);
                }}
              >
                <RotateCcw size={14} /> {c.newQuiz}
              </ActionButton>
            </div>
          ) : (
            (() => {
              const q = mcQuestions[mcIndex];
              if (!q) return null;
              const chosen = mcAnswers[q.id];
              return (
                <>
                  <div style={{ fontSize: "12px", color: "var(--muted)" }}>
                    {c.questionOf(mcIndex + 1, mcQuestions.length)}
                  </div>
                  <div style={{ fontSize: "18px", fontWeight: 750 }}>{q.prompt}</div>
                  <div className={styles.grid2}>
                    {q.options.map((opt) => {
                      const isSelected = chosen === opt;
                      const isCorrect = opt === q.correctAnswer;
                      return (
                        <button
                          key={opt}
                          type="button"
                          disabled={Boolean(chosen)}
                          onClick={() =>
                            setMcAnswers((prev) => ({ ...prev, [q.id]: opt }))
                          }
                          className={`${styles.matchTile} ${
                            chosen && isCorrect
                              ? styles.matchTileSelected
                              : isSelected
                                ? styles.matchTileMatched
                                : ""
                          }`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                  {chosen && (
                    <div className={styles.toolbarGroup} style={{ justifyContent: "space-between" }}>
                      <span
                        style={{
                          fontWeight: 700,
                          color:
                            chosen === q.correctAnswer ? "var(--success)" : "var(--error)",
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "6px",
                        }}
                      >
                        {chosen === q.correctAnswer ? (
                          <>
                            <CheckCircle2 size={15} /> {c.correct}
                          </>
                        ) : (
                          <>
                            <XCircle size={15} /> {c.correctAnswer(q.correctAnswer)}
                          </>
                        )}
                      </span>
                      <ActionButton
                        size="sm"
                        variant="primary"
                        onClick={() => {
                          if (mcIndex + 1 >= mcQuestions.length) setMcDone(true);
                          else setMcIndex((i) => i + 1);
                        }}
                      >
                        {mcIndex + 1 >= mcQuestions.length ? c.finishQuiz : c.nextQuestion}
                      </ActionButton>
                    </div>
                  )}
                </>
              );
            })()
          )}
        </div>
      )}

      {/* WRITTEN RECALL */}
      {format === "written" && (
        <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
          {(() => {
            const card = cards[mcIndex % cards.length];
            return (
              <>
                <div style={{ fontSize: "12px", color: "var(--muted)" }}>
                  {c.cardOfScore(
                    (mcIndex % cards.length) + 1,
                    cards.length,
                    writtenScore.correct,
                    writtenScore.total
                  )}
                </div>
                <div style={{ fontSize: "18px", fontWeight: 750 }}>{card.front}</div>
                <div className={styles.toolbarGroup}>
                  <input
                    type="text"
                    className={styles.input}
                    style={{ flex: 1 }}
                    placeholder={c.typeAnswerPlaceholder}
                    value={writtenInput}
                    onChange={(e) => setWrittenInput(e.target.value)}
                  />
                  <ActionButton
                    variant="primary"
                    onClick={() => {
                      const ev = evaluateWrittenAnswer(
                        writtenInput,
                        card.back,
                        card.acceptedAnswers ?? [],
                        { caseSensitive: false, ignorePunctuation: true }
                      );
                      setWrittenResult({ checked: true, isMatch: ev.isMatch });
                      setWrittenScore((s) => ({
                        correct: s.correct + (ev.isMatch ? 1 : 0),
                        total: s.total + 1,
                      }));
                    }}
                  >
                    {c.checkAnswer}
                  </ActionButton>
                </div>

                {writtenResult.checked && (
                  <div className={styles.toolbarGroup} style={{ justifyContent: "space-between" }}>
                    <div>
                      <strong>
                        {writtenResult.isMatch ? c.exactMatch : c.expected}
                      </strong>{" "}
                      {card.back}
                    </div>
                    <div className={styles.toolbarGroup}>
                      {!writtenResult.isMatch && (
                        <ActionButton
                          size="sm"
                          onClick={() => {
                            setWrittenScore((s) => ({ ...s, correct: s.correct + 1 }));
                            setWrittenInput("");
                            setWrittenResult({ checked: false, isMatch: false });
                            setMcIndex((i) => i + 1);
                          }}
                        >
                          {c.iWasRight}
                        </ActionButton>
                      )}
                      <ActionButton
                        size="sm"
                        variant="primary"
                        onClick={() => {
                          setWrittenInput("");
                          setWrittenResult({ checked: false, isMatch: false });
                          setMcIndex((i) => i + 1);
                        }}
                      >
                        {c.nextCard}
                      </ActionButton>
                    </div>
                  </div>
                )}
              </>
            );
          })()}
        </div>
      )}

      {/* MATCHING GAME */}
      {format === "matching" && (
        <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
          <div className={styles.toolbarGroup} style={{ justifyContent: "space-between" }}>
            <span style={{ fontSize: "13px", color: "var(--muted)" }}>
              {c.matchedMistakes(matchedIds.size, matchBoard.leftTiles.length, mistakes)}
            </span>
            <ActionButton
              size="sm"
              onClick={() => {
                setMatchedIds(new Set());
                setSelectedLeft(null);
                setMistakes(0);
                setQuizSeed((s) => s + 1);
              }}
            >
              <RotateCcw size={14} /> {c.newBoard}
            </ActionButton>
          </div>

          <div className={styles.matchingGrid}>
            <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
              {matchBoard.leftTiles.map((tile) => {
                const isMatched = matchedIds.has(tile.pairId);
                const isSelected = selectedLeft === tile.pairId;
                return (
                  <button
                    key={tile.id}
                    type="button"
                    disabled={isMatched}
                    onClick={() => setSelectedLeft(tile.pairId)}
                    className={`${styles.matchTile} ${
                      isMatched
                        ? styles.matchTileMatched
                        : isSelected
                          ? styles.matchTileSelected
                          : ""
                    }`}
                  >
                    {tile.text}
                  </button>
                );
              })}
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
              {matchBoard.rightTiles.map((tile) => {
                const isMatched = matchedIds.has(tile.pairId);
                return (
                  <button
                    key={tile.id}
                    type="button"
                    disabled={isMatched}
                    onClick={() => {
                      if (!selectedLeft) return;
                      if (selectedLeft === tile.pairId) {
                        setMatchedIds((prev) => new Set([...prev, tile.pairId]));
                        setSelectedLeft(null);
                      } else {
                        setMistakes((m) => m + 1);
                        setSelectedLeft(null);
                      }
                    }}
                    className={`${styles.matchTile} ${isMatched ? styles.matchTileMatched : ""}`}
                  >
                    {tile.text}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
