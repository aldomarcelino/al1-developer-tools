/* eslint-disable @next/next/no-img-element -- Local base64/blob card images stay in browser. */
"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  CheckCircle2,
  Eye,
  FlipHorizontal2,
  Lightbulb,
  Maximize2,
  Minimize2,
  RotateCcw,
  Shuffle,
  Volume2,
  X,
} from "lucide-react";
import {
  formatFlashcardSafeHtml,
  renderClozeAnswer,
  renderClozePrompt,
} from "../lib/formatting";
import {
  buildReviewQueue,
  createInitialReviewItem,
  makeReviewItemId,
  previewAllRatings,
} from "../lib/scheduler";
import type {
  Deck,
  Flashcard,
  ReviewItem,
  ReviewRating,
  StudyDirection,
} from "../lib/types";
import { ActionButton } from "@/components/ui/action-button";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { useI18n } from "@/lib/i18n/context";
import styles from "../styles.module.css";

type StudyMode = "spaced" | "free" | "cram" | "difficult";

interface StudySessionProps {
  deck: Deck;
  cards: Flashcard[];
  reviewItems: ReviewItem[];
  dailyNewLimit: number;
  simpleMode: boolean;
  shortcutsEnabled: boolean;
  initialStudyMode?: StudyMode;
  onAssessCard: (item: ReviewItem, rating: ReviewRating, updateSchedule: boolean) => void;
  onToggleBookmark: (cardId: string) => void;
  onEditCard: (cardId?: string) => void;
  onExit: () => void;
}

export function StudySession({
  deck,
  cards,
  reviewItems,
  dailyNewLimit,
  simpleMode,
  shortcutsEnabled,
  initialStudyMode = "spaced",
  onAssessCard,
  onToggleBookmark,
  onEditCard,
  onExit,
}: StudySessionProps) {
  const { t } = useI18n();
  const c = t.flashcardMaker.studySession;
  const [studyMode, setStudyMode] = useState(initialStudyMode);
  const [direction, setDirection] = useState<StudyDirection>(deck.defaultStudyDirection);
  const [shuffle, setShuffle] = useState(false);
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [focusMode, setFocusMode] = useState(false);
  const [sessionStats, setSessionStats] = useState({
    reviewed: 0,
    recalled: 0,
    again: 0,
  });
  const [startedAt, setStartedAt] = useState(() => Date.now());
  const [completedAt, setCompletedAt] = useState<number | null>(null);
  const [completed, setCompleted] = useState(false);

  const buildQueue = (mode: StudyMode, side: StudyDirection, shuffled: boolean) =>
    buildReviewQueue({
      cards,
      reviewItems,
      direction: side,
      mode,
      dailyNewLimit,
      shuffle: shuffled,
    }).map(({ card }) => card.id);

  // Ratings update the schedule immediately. Hold the session order steady until a new session begins.
  const [queue, setQueue] = useState(() =>
    buildQueue(initialStudyMode, deck.defaultStudyDirection, false)
  );
  const card = cards.find(({ id }) => id === queue[index]);
  const current = useMemo(() => {
    if (!card) return null;
    const id = makeReviewItemId(card.id, direction);
    return (
      reviewItems.find((item) => item.id === id) ??
      createInitialReviewItem(card.id, card.deckId, direction)
    );
  }, [card, direction, reviewItems]);
  const updatesSchedule = studyMode === "spaced" || studyMode === "difficult";

  const restartSession = (mode = studyMode, side = direction, shuffled = shuffle) => {
    setStudyMode(mode);
    setDirection(side);
    setShuffle(shuffled);
    setQueue(buildQueue(mode, side, shuffled));
    setIndex(0);
    setFlipped(false);
    setShowHint(false);
    setSessionStats({ reviewed: 0, recalled: 0, again: 0 });
    setStartedAt(Date.now());
    setCompletedAt(null);
    setCompleted(false);
  };

  const ratingsPreview = current
    ? previewAllRatings(current, startedAt, c.intervalUnits)
    : null;

  const handleAssess = useCallback(
    (rating: ReviewRating) => {
      if (!current) return;
      onAssessCard(current, rating, updatesSchedule);
      setSessionStats((prev) => ({
        reviewed: prev.reviewed + 1,
        recalled: prev.recalled + (rating !== "again" ? 1 : 0),
        again: prev.again + (rating === "again" ? 1 : 0),
      }));
      setFlipped(false);
      setShowHint(false);
      if (index + 1 >= queue.length) {
        setCompletedAt(Date.now());
        setCompleted(true);
      } else {
        setIndex((i) => i + 1);
      }
    },
    [current, index, queue.length, onAssessCard, updatesSchedule]
  );

  // Keyboard shortcuts (disabled while typing into inputs)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented) return;
      if (e.key === "Escape" && focusMode) {
        setFocusMode(false);
        return;
      }
      if (!shortcutsEnabled || completed || !card) return;
      const target = e.target as HTMLElement;
      if (
        target.isContentEditable ||
        target.closest("input, textarea, select, [role=tablist], [role=combobox]")
      )
        return;
      if (e.key === " ") {
        if (target.closest("button")) return;
        e.preventDefault();
        setFlipped((f) => !f);
      } else if (e.key === "ArrowRight") {
        setFlipped(false);
        setShowHint(false);
        setIndex((i) => Math.min(queue.length - 1, i + 1));
      } else if (e.key === "ArrowLeft") {
        setFlipped(false);
        setShowHint(false);
        setIndex((i) => Math.max(0, i - 1));
      } else if (e.key.toLowerCase() === "h") {
        setShowHint((h) => !h);
      } else if (e.key.toLowerCase() === "e") {
        onEditCard(card.id);
      } else if (flipped && !e.repeat && ["1", "2", "3", "4"].includes(e.key)) {
        const map: Record<string, ReviewRating> = {
          "1": "again",
          "2": "hard",
          "3": "good",
          "4": "easy",
        };
        handleAssess(map[e.key]);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    shortcutsEnabled,
    completed,
    card,
    flipped,
    focusMode,
    queue.length,
    handleAssess,
    onEditCard,
  ]);

  const speakText = (text: string) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    window.speechSynthesis.speak(utter);
  };

  if (completed) {
    const mins = Math.max(
      1,
      Math.round(((completedAt ?? startedAt) - startedAt) / 60_000)
    );
    return (
      <section className={styles.studyStage} aria-label={c.summaryAria}>
        <div
          className={styles.panel}
          style={{ textAlign: "center", padding: "32px 24px" }}
        >
          <CheckCircle2 size={36} color="var(--success)" style={{ margin: "0 auto" }} />
          <h2 style={{ margin: 0, fontSize: "26px", fontWeight: 850 }}>
            {(sessionStats.reviewed === 1
              ? c.completedHeadingOne
              : c.completedHeadingOther
            ).replace("{n}", String(sessionStats.reviewed))}
          </h2>
          <p style={{ margin: 0, color: "var(--muted)", fontSize: "14px" }}>
            {c.completedStats
              .replace("{recalled}", String(sessionStats.recalled))
              .replace("{again}", String(sessionStats.again))
              .replace("{mins}", String(mins))}
          </p>
          <div
            className={styles.toolbarGroup}
            style={{ justifyContent: "center", paddingTop: "8px" }}
          >
            <ActionButton variant="primary" onClick={() => restartSession()}>
              <RotateCcw size={15} /> {c.studyAgain}
            </ActionButton>
            <ActionButton onClick={onExit}>{c.backToDecks}</ActionButton>
          </div>
        </div>
      </section>
    );
  }

  if (queue.length === 0 || !card) {
    return (
      <section className={styles.studyStage}>
        <div
          className={styles.panel}
          style={{ textAlign: "center", padding: "32px 24px" }}
        >
          <h2 style={{ margin: 0 }}>
            {cards.length === 0
              ? c.emptyDeck
              : studyMode === "spaced"
                ? c.noCardsDue
                : c.noCardsMatch}
          </h2>
          {cards.length > 0 && studyMode !== "free" && (
            <p style={{ margin: 0, color: "var(--muted)", fontSize: "14px" }}>
              {c.switchToFreeHint}
            </p>
          )}
          <div className={styles.toolbarGroup} style={{ justifyContent: "center" }}>
            {cards.length === 0 ? (
              <ActionButton variant="primary" onClick={() => onEditCard()}>
                {c.addCards}
              </ActionButton>
            ) : (
              studyMode !== "free" && (
                <ActionButton variant="primary" onClick={() => restartSession("free")}>
                  {c.freePracticeAll}
                </ActionButton>
              )
            )}
            <ActionButton onClick={onExit}>{c.backToDecks}</ActionButton>
          </div>
        </div>
      </section>
    );
  }

  const isCloze = card.type === "cloze";
  const rawFront =
    direction === "front-to-back"
      ? isCloze
        ? renderClozePrompt(card.front)
        : card.front
      : isCloze
        ? renderClozeAnswer(card.back || card.front)
        : card.back;

  const rawBack =
    direction === "front-to-back"
      ? isCloze
        ? renderClozeAnswer(card.back || card.front)
        : card.back
      : isCloze
        ? renderClozePrompt(card.front)
        : card.front;

  const activeImage =
    direction === "front-to-back"
      ? flipped
        ? card.backImageDataUrl
        : card.frontImageDataUrl
      : flipped
        ? card.frontImageDataUrl
        : card.backImageDataUrl;

  const progressPct = Math.round(((index + 1) / queue.length) * 100);

  return (
    <section
      className={`${styles.studyStage} ${focusMode ? styles.studyFocused : ""}`}
      aria-label={c.studySessionAria}
    >
      {/* Calm Study Header */}
      <div className={styles.toolbar}>
        <div className={styles.toolbarGroup}>
          <ActionButton size="sm" variant="ghost" onClick={onExit}>
            <X size={15} /> {c.exit}
          </ActionButton>
          <strong style={{ fontSize: "14px" }}>{deck.title}</strong>
          <span style={{ fontSize: "12.5px", color: "var(--muted)" }}>
            {index + 1} / {queue.length}
          </span>
        </div>

        <div className={styles.toolbarGroup}>
          <SegmentedTabs<StudyMode>
            size="sm"
            ariaLabel={c.studyModeAria}
            value={studyMode}
            onChange={(mode) => {
              if (mode !== studyMode) restartSession(mode);
            }}
            options={c.studyModes as { value: StudyMode; label: string }[]}
          />
          <ActionButton
            size="sm"
            iconOnly
            aria-pressed={shuffle}
            title={c.shuffleCards}
            onClick={() => restartSession(studyMode, direction, !shuffle)}
          >
            <Shuffle size={14} />
          </ActionButton>
          <ActionButton
            size="sm"
            iconOnly
            title={c.reverseSides}
            onClick={() =>
              restartSession(
                studyMode,
                direction === "front-to-back" ? "back-to-front" : "front-to-back"
              )
            }
          >
            <FlipHorizontal2 size={14} />
          </ActionButton>
          <ActionButton
            size="sm"
            iconOnly
            title={focusMode ? c.exitFocus : c.fullscreenFocus}
            onClick={() => setFocusMode((f) => !f)}
          >
            {focusMode ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
          </ActionButton>
        </div>
      </div>

      <div
        className={styles.progressTrack}
        role="progressbar"
        aria-valuenow={progressPct}
        aria-label={c.progressAria.replace("{pct}", String(progressPct))}
      >
        <div className={styles.progressFill} style={{ width: `${progressPct}%` }} />
      </div>

      {/* Interactive Flashcard */}
      <div className={styles.cardViewport}>
        <div className={styles.flashcardSurface}>
          <ActionButton
            className={styles.flipTarget}
            aria-label={flipped ? c.cardAriaFlipped : c.cardAriaPrompt}
            onClick={() => setFlipped((shown) => !shown)}
          />
          <div className={styles.cardHeader}>
            <span className={styles.flashcardSideLabel}>
              {flipped ? c.answerSide : c.questionSide} ·{" "}
              {t.flashcardMaker.editor.cardTypeOptions.find(
                ({ value }) => value === card.type
              )?.label ?? card.type}
            </span>
            <div className={`${styles.toolbarGroup} ${styles.cardActions}`}>
              {card.hint && !flipped && (
                <ActionButton
                  size="sm"
                  variant="ghost"
                  onClick={() => setShowHint((h) => !h)}
                >
                  <Lightbulb size={14} /> {c.hintBtn}
                </ActionButton>
              )}
              <ActionButton
                size="sm"
                iconOnly
                title={c.pronounceTitle}
                onClick={() => speakText(flipped ? rawBack : rawFront)}
              >
                <Volume2 size={14} />
              </ActionButton>
              <ActionButton
                size="sm"
                iconOnly
                aria-pressed={Boolean(card.bookmarked)}
                title={c.bookmarkTitle}
                onClick={() => onToggleBookmark(card.id)}
              >
                <Bookmark size={14} />
              </ActionButton>
            </div>
          </div>

          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "12px",
              alignItems: "center",
            }}
          >
            {activeImage && (
              <img
                src={activeImage}
                alt={c.visualAlt}
                style={{ maxHeight: "160px", maxWidth: "100%", borderRadius: "10px" }}
              />
            )}
            <div
              className={styles.flashcardMainText}
              dangerouslySetInnerHTML={{
                __html: formatFlashcardSafeHtml(flipped ? rawBack : rawFront),
              }}
            />

            {!flipped && showHint && card.hint && (
              <div
                style={{
                  fontSize: "13px",
                  color: "var(--accent-orange)",
                  fontWeight: 600,
                }}
              >
                {c.hintPrefix} {card.hint}
              </div>
            )}

            {flipped && (
              <div
                aria-hidden={!flipped}
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: "6px",
                  fontSize: "13.5px",
                  color: "var(--muted)",
                }}
              >
                {card.pronunciation && (
                  <div>
                    {c.pronunciationPrefix} {card.pronunciation}
                  </div>
                )}
                {card.example && (
                  <div>
                    {c.examplePrefix} <em>{card.example}</em>
                  </div>
                )}
                {card.explanation && <div>{card.explanation}</div>}
              </div>
            )}
          </div>

          <span style={{ fontSize: "12px", color: "var(--muted)" }}>
            {flipped ? c.rateBelow : c.tapToReveal}
          </span>
        </div>
      </div>

      {/* Assessment or Reveal Controls */}
      {!flipped ? (
        <div className={styles.toolbarGroup} style={{ justifyContent: "space-between" }}>
          <ActionButton
            size="sm"
            disabled={index === 0}
            onClick={() => {
              setIndex((i) => Math.max(0, i - 1));
              setFlipped(false);
              setShowHint(false);
            }}
          >
            <ArrowLeft size={14} /> {c.previous}
          </ActionButton>
          <ActionButton variant="primary" onClick={() => setFlipped(true)}>
            <Eye size={15} /> {c.revealAnswer}
          </ActionButton>
          <ActionButton
            size="sm"
            disabled={index + 1 >= queue.length}
            onClick={() => {
              setIndex((i) => Math.min(queue.length - 1, i + 1));
              setFlipped(false);
              setShowHint(false);
            }}
          >
            {c.next} <ArrowRight size={14} />
          </ActionButton>
        </div>
      ) : simpleMode ? (
        <div className={styles.grid2}>
          <ActionButton
            type="button"
            className={styles.ratingBtn}
            onClick={() => handleAssess("again")}
          >
            <span>{c.stillLearning}</span>
            <span className={styles.ratingInterval}>
              {updatesSchedule ? ratingsPreview?.again : c.practiceLabel}
            </span>
          </ActionButton>
          <ActionButton
            type="button"
            className={styles.ratingBtn}
            style={{ background: "var(--palette-lime)", color: "var(--ink)" }}
            onClick={() => handleAssess("good")}
          >
            <span>{c.gotIt}</span>
            <span className={styles.ratingInterval}>
              {updatesSchedule ? ratingsPreview?.good : c.practiceLabel}
            </span>
          </ActionButton>
        </div>
      ) : (
        <div className={styles.ratingGrid}>
          <ActionButton
            type="button"
            className={styles.ratingBtn}
            onClick={() => handleAssess("again")}
          >
            <span>{c.again}</span>
            <span className={styles.ratingInterval}>
              {updatesSchedule ? ratingsPreview?.again : c.practiceLabel}
            </span>
          </ActionButton>
          <ActionButton
            type="button"
            className={styles.ratingBtn}
            onClick={() => handleAssess("hard")}
          >
            <span>{c.hard}</span>
            <span className={styles.ratingInterval}>
              {updatesSchedule ? ratingsPreview?.hard : c.practiceLabel}
            </span>
          </ActionButton>
          <ActionButton
            type="button"
            className={styles.ratingBtn}
            style={{ background: "var(--palette-green)", color: "var(--ink)" }}
            onClick={() => handleAssess("good")}
          >
            <span>{c.good}</span>
            <span className={styles.ratingInterval}>
              {updatesSchedule ? ratingsPreview?.good : c.practiceLabel}
            </span>
          </ActionButton>
          <ActionButton
            type="button"
            className={styles.ratingBtn}
            style={{ background: "var(--palette-lime)", color: "var(--ink)" }}
            onClick={() => handleAssess("easy")}
          >
            <span>{c.easy}</span>
            <span className={styles.ratingInterval}>
              {updatesSchedule ? ratingsPreview?.easy : c.practiceLabel}
            </span>
          </ActionButton>
        </div>
      )}
    </section>
  );
}
