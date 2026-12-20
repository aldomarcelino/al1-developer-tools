"use client";

import { useState } from "react";
import { ArrowRight, Layers, RotateCw } from "lucide-react";
import { ToolHeader } from "@/components/cummon/tool-header";
import { ActionButton } from "@/components/ui/action-button";
import { useI18n } from "@/lib/i18n/context";
import type { DeckTemplatePreset } from "../lib/templates";
import styles from "../styles.module.css";

export function FlashcardHero({
  example,
  hasDecks,
  loading,
  onOpenLibrary,
  onTryExample,
}: {
  example: DeckTemplatePreset;
  hasDecks: boolean;
  loading: boolean;
  onOpenLibrary: () => void;
  onTryExample: () => void;
}) {
  const { t } = useI18n();
  const { landing, studySession: study, workspace } = t.flashcardMaker;
  const [flipped, setFlipped] = useState(false);
  const card = example.cards[0];

  return (
    <section className={styles.heroCard}>
      <div className={styles.heroCopy}>
        <ToolHeader title={workspace.heroTitle} />
        <p className={styles.heroDesc}>{landing.description}</p>
        <div className={styles.heroActions}>
          <ActionButton
            variant="primary"
            disabled={loading}
            onClick={hasDecks ? onOpenLibrary : onTryExample}
          >
            {hasDecks ? landing.openLibrary : landing.tryExample}
            <ArrowRight aria-hidden="true" />
          </ActionButton>
          <ActionButton
            disabled={loading}
            onClick={hasDecks ? onTryExample : onOpenLibrary}
          >
            <Layers aria-hidden="true" />
            {hasDecks ? landing.tryExample : landing.createDeck}
          </ActionButton>
        </div>
      </div>

      <figure className={styles.heroVisual}>
        <figcaption className={styles.previewCaption}>{example.title}</figcaption>
        <div className={styles.previewStack}>
          <div className={styles.stackBack} aria-hidden="true" />
          <div className={styles.stackMid} aria-hidden="true" />
          <ActionButton
            className={styles.stackFront}
            onClick={() => setFlipped((shown) => !shown)}
          >
            <span className={styles.previewSide}>
              {flipped ? study.answerSide : study.questionSide}
            </span>
            <strong lang={flipped ? undefined : "ja"} aria-live="polite">
              {flipped ? card.back : card.front}
            </strong>
            {flipped && <small>{card.pronunciation}</small>}
            <span className={styles.previewReveal}>
              <RotateCw size={14} aria-hidden="true" />
              {flipped ? landing.showQuestion : landing.reveal}
            </span>
          </ActionButton>
        </div>
      </figure>
    </section>
  );
}
