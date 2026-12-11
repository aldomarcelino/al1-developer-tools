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
import { buildReviewQueue, previewAllRatings } from "../lib/scheduler";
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

interface StudySessionProps {
  deck: Deck;
  cards: Flashcard[];
  reviewItems: ReviewItem[];
  dailyNewLimit: number;
  simpleMode: boolean;
  shortcutsEnabled: boolean;
  initialStudyMode?: "spaced" | "free" | "cram" | "difficult";
  onAssessCard: (
    item: ReviewItem,
    rating: ReviewRating,
    updateSchedule: boolean
  ) => void;
  onToggleBookmark: (cardId: string) => void;
  onEditCard: (cardId: string) => void;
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
  const [studyMode, setStudyMode] = useState<"spaced" | "free" | "cram" | "difficult">(
    initialStudyMode
  );
  const [direction, setDirection] = useState<StudyDirection>(deck.defaultStudyDirection);
  const [shuffle, setShuffle] = useState(false);
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [focusMode, setFocusMode] = useState(false);
  const [sessionStats, setSessionStats] = useState({ reviewed: 0, recalled: 0, again: 0 });
  const [startedAt] = useState(() => Date.now());
  const [completedAt, setCompletedAt] = useState<number | null>(null);
  const [completed, setCompleted] = useState(false);

  const queue = useMemo(
    () =>
      buildReviewQueue({
        cards,
        reviewItems,
        direction,
        mode: studyMode,
        dailyNewLimit,
        shuffle,
      }),
    [cards, reviewItems, direction, studyMode, dailyNewLimit, shuffle]
  );

  const current = queue[index];
  const updatesSchedule = studyMode === "spaced" || studyMode === "difficult";

  const ratingsPreview = useMemo(() => {
    if (!current) return null;
    return previewAllRatings(current.reviewItem);
  }, [current]);

  const handleAssess = useCallback(
    (rating: ReviewRating) => {
      if (!current) return;
      onAssessCard(current.reviewItem, rating, updatesSchedule);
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
    if (!shortcutsEnabled || completed || !current) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (e.key === " ") {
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
        onEditCard(current.card.id);
      } else if (e.key === "Escape" && focusMode) {
        setFocusMode(false);
      } else if (flipped && ["1", "2", "3", "4"].includes(e.key)) {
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
  }, [shortcutsEnabled, completed, current, flipped, focusMode, queue.length, handleAssess, onEditCard]);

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
        <div className={styles.panel} style={{ textAlign: "center", padding: "32px 24px" }}>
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
          <div className={styles.toolbarGroup} style={{ justifyContent: "center", paddingTop: "8px" }}>
            <ActionButton
              variant="primary"
              onClick={() => {
                setIndex(0);
                setCompleted(false);
                setSessionStats({ reviewed: 0, recalled: 0, again: 0 });
              }}
            >
              <RotateCcw size={15} /> {c.studyAgain}
            </ActionButton>
            <ActionButton onClick={onExit}>{c.backToDecks}</ActionButton>
          </div>
        </div>
      </section>
    );
  }

  if (queue.length === 0 || !current) {
    return (
      <section className={styles.studyStage}>
        <div className={styles.panel} style={{ textAlign: "center", padding: "32px 24px" }}>
          <h2 style={{ margin: 0 }}>
            {studyMode === "spaced" ? c.noCardsDue : c.noCardsMatch}
          </h2>
          <p style={{ margin: 0, color: "var(--muted)", fontSize: "14px" }}>
            {c.switchToFreeHint}
          </p>
          <div className={styles.toolbarGroup} style={{ justifyContent: "center" }}>
            <ActionButton
              variant="primary"
              onClick={() => {
                setStudyMode("free");
                setIndex(0);
              }}
            >
              {c.freePracticeAll}
            </ActionButton>
            <ActionButton onClick={onExit}>{c.backToDecks}</ActionButton>
          </div>
        </div>
      </section>
    );
  }

  const card = current.card;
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
      className={styles.studyStage}
      aria-label={c.studySessionAria}
      style={
        focusMode
          ? {
              position: "fixed",
              inset: 0,
              zIndex: 110,
              maxWidth: "none",
              background: "var(--bg)",
              padding: "24px",
              justifyContent: "center",
            }
          : undefined
      }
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
          <SegmentedTabs<"spaced" | "free" | "cram" | "difficult">
            size="sm"
            value={studyMode}
            onChange={(m) => {
              setStudyMode(m);
              setIndex(0);
              setFlipped(false);
            }}
            options={[...c.studyModes] as { value: "spaced" | "free" | "cram" | "difficult"; label: string }[]}
          />
          <ActionButton
            size="sm"
            iconOnly
            active={shuffle}
            title={c.shuffleCards}
            onClick={() => setShuffle((s) => !s)}
          >
            <Shuffle size={14} />
          </ActionButton>
          <ActionButton
            size="sm"
            iconOnly
            title={c.reverseSides}
            onClick={() => {
              setDirection((d) =>
                d === "front-to-back" ? "back-to-front" : "front-to-back"
              );
              setFlipped(false);
            }}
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

      <div className={styles.progressTrack} aria-label={c.progressAria.replace("{pct}", String(progressPct))}>
        <div className={styles.progressFill} style={{ width: `${progressPct}%` }} />
      </div>

      {/* Interactive Flashcard */}
      <div className={styles.cardViewport}>
        <div
          role="button"
          tabIndex={0}
          className={styles.flashcardSurface}
          onClick={() => setFlipped((f) => !f)}
          onKeyDown={(e) => {
            if (e.key === "Enter") setFlipped((f) => !f);
          }}
          aria-label={flipped ? c.cardAriaFlipped : c.cardAriaPrompt}
        >
          <div className={styles.toolbarGroup} style={{ justifyContent: "space-between" }}>
            <span className={styles.flashcardSideLabel}>
              {flipped ? c.answerSide : c.questionSide} · {card.type.toUpperCase()}
            </span>
            <div className={styles.toolbarGroup} onClick={(e) => e.stopPropagation()}>
              {card.hint && !flipped && (
                <ActionButton size="sm" variant="ghost" onClick={() => setShowHint((h) => !h)}>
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
                active={Boolean(card.bookmarked)}
                title={c.bookmarkTitle}
                onClick={() => onToggleBookmark(card.id)}
              >
                <Bookmark size={14} />
              </ActionButton>
            </div>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: "12px", alignItems: "center" }}>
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
              <div style={{ fontSize: "13px", color: "var(--accent-orange)", fontWeight: 600 }}>
                {c.hintPrefix} {card.hint}
              </div>
            )}

            {flipped && (
              <div
                aria-hidden={!flipped}
                style={{ display: "flex", flexDirection: "column", gap: "6px", fontSize: "13.5px", color: "var(--muted)" }}
              >
                {card.pronunciation && <div>{c.pronunciationPrefix} {card.pronunciation}</div>}
                {card.example && <div>{c.examplePrefix} <em>{card.example}</em></div>}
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
            }}
          >
            {c.next} <ArrowRight size={14} />
          </ActionButton>
        </div>
      ) : simpleMode ? (
        <div className={styles.grid2}>
          <button type="button" className={styles.ratingBtn} onClick={() => handleAssess("again")}>
            <span>{c.stillLearning}</span>
            <span className={styles.ratingInterval}>{ratingsPreview?.again}</span>
          </button>
          <button
            type="button"
            className={styles.ratingBtn}
            style={{ background: "var(--palette-lime)", color: "var(--ink)" }}
            onClick={() => handleAssess("good")}
          >
            <span>{c.gotIt}</span>
            <span className={styles.ratingInterval}>{ratingsPreview?.good}</span>
          </button>
        </div>
      ) : (
        <div className={styles.ratingGrid}>
          <button type="button" className={styles.ratingBtn} onClick={() => handleAssess("again")}>
            <span>{c.again}</span>
            <span className={styles.ratingInterval}>{updatesSchedule ? ratingsPreview?.again : c.practiceLabel}</span>
          </button>
          <button type="button" className={styles.ratingBtn} onClick={() => handleAssess("hard")}>
            <span>{c.hard}</span>
            <span className={styles.ratingInterval}>{updatesSchedule ? ratingsPreview?.hard : c.practiceLabel}</span>
          </button>
          <button
            type="button"
            className={styles.ratingBtn}
            style={{ background: "var(--palette-green)", color: "var(--ink)" }}
            onClick={() => handleAssess("good")}
          >
            <span>{c.good}</span>
            <span className={styles.ratingInterval}>{updatesSchedule ? ratingsPreview?.good : c.practiceLabel}</span>
          </button>
          <button
            type="button"
            className={styles.ratingBtn}
            style={{ background: "var(--palette-lime)", color: "var(--ink)" }}
            onClick={() => handleAssess("easy")}
          >
            <span>{c.easy}</span>
            <span className={styles.ratingInterval}>{updatesSchedule ? ratingsPreview?.easy : c.practiceLabel}</span>
          </button>
        </div>
      )}
    </section>
  );
}
