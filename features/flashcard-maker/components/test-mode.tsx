"use client";

import { TextField } from "@/components/ui/text-field";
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

type TestFormat = "multiple-choice" | "written" | "matching";

export function TestMode({ deck, cards }: { deck: Deck; cards: Flashcard[] }) {
  const { t } = useI18n();
  const c = t.flashcardMaker.testMode;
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

  const mcQuestions = useMemo(() => {
    void quizSeed;
    return generateMultipleChoiceQuiz(cards, 10, 4, true);
  }, [cards, quizSeed]);

  const matchBoard = useMemo(() => {
    void quizSeed;
    return generateMatchingBoard(cards, 6);
  }, [cards, quizSeed]);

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
          {c.title.replace("{deckTitle}", deck.title)}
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
          options={[...c.formats] as { value: TestFormat; label: string }[]}
        />
      </div>

      {/* MULTIPLE CHOICE */}
      {format === "multiple-choice" && (
        <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
          {mcDone ? (
            <div style={{ textAlign: "center", padding: "16px" }}>
              <h3 style={{ margin: "0 0 6px" }}>
                {c.score
                  .replace(
                    "{correct}",
                    String(
                      mcQuestions.filter((q) => mcAnswers[q.id] === q.correctAnswer)
                        .length
                    )
                  )
                  .replace("{total}", String(mcQuestions.length))}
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
                    {c.questionOf
                      .replace("{idx}", String(mcIndex + 1))
                      .replace("{total}", String(mcQuestions.length))}
                  </div>
                  <div style={{ fontSize: "18px", fontWeight: 750 }}>{q.prompt}</div>
                  <div className={styles.grid2}>
                    {q.options.map((opt) => {
                      const isSelected = chosen === opt;
                      const isCorrect = opt === q.correctAnswer;
                      return (
                        <ActionButton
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
                        </ActionButton>
                      );
                    })}
                  </div>
                  {chosen && (
                    <div
                      className={styles.toolbarGroup}
                      style={{ justifyContent: "space-between" }}
                    >
                      <span
                        style={{
                          fontWeight: 700,
                          color:
                            chosen === q.correctAnswer
                              ? "var(--success)"
                              : "var(--error)",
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
                            <XCircle size={15} />{" "}
                            {c.correctAnswer.replace("{ans}", q.correctAnswer)}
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
                        {mcIndex + 1 >= mcQuestions.length
                          ? c.finishQuiz
                          : c.nextQuestion}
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
                  {c.cardOfScore
                    .replace("{idx}", String((mcIndex % cards.length) + 1))
                    .replace("{total}", String(cards.length))
                    .replace("{correct}", String(writtenScore.correct))
                    .replace("{wTotal}", String(writtenScore.total))}
                </div>
                <div style={{ fontSize: "18px", fontWeight: 750 }}>{card.front}</div>
                <div className={styles.toolbarGroup}>
                  <TextField
                    variant="basic"
                    className={styles.input}
                    style={{ flex: 1 }}
                    placeholder={c.typeAnswerPlaceholder}
                    value={writtenInput}
                    onChange={(e) => setWrittenInput(e.target.value)}
                    standalone
                    aria-label={c.typeAnswerPlaceholder}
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
                  <div
                    className={styles.toolbarGroup}
                    style={{ justifyContent: "space-between" }}
                  >
                    <div>
                      <strong>{writtenResult.isMatch ? c.exactMatch : c.expected}</strong>{" "}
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
          <div
            className={styles.toolbarGroup}
            style={{ justifyContent: "space-between" }}
          >
            <span style={{ fontSize: "13px", color: "var(--muted)" }}>
              {c.matchedMistakes
                .replace("{matched}", String(matchedIds.size))
                .replace("{total}", String(matchBoard.leftTiles.length))
                .replace("{mistakes}", String(mistakes))}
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
                  <ActionButton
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
                  </ActionButton>
                );
              })}
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
              {matchBoard.rightTiles.map((tile) => {
                const isMatched = matchedIds.has(tile.pairId);
                return (
                  <ActionButton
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
                  </ActionButton>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
