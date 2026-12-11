"use client";

import React, { useMemo, useState } from "react";
import { ArrowLeftRight, Copy, Download, FileUp, Plus, Trash2 } from "lucide-react";
import {
  exportCardsToAnkiTsv,
  exportCardsToCsv,
  exportDeckBackupJson,
  parseBulkFlashcards,
  type BulkDelimiterMode,
} from "../lib/import-export";
import { createFlashcardId, DECK_COLORS } from "../lib/templates";
import type { CardType, Deck, DeckCoverPattern, Flashcard } from "../lib/types";
import { downloadBlob } from "@/lib/browser/download";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { CustomSelect } from "@/components/ui/custom-select";
import { DropArea } from "@/components/ui/drop-area";
import { ActionButton } from "@/components/ui/action-button";
import { useI18n } from "@/lib/i18n/context";
import styles from "../styles.module.css";

interface FlashcardEditorProps {
  deck: Deck;
  cards: Flashcard[];
  onUpdateDeck: (next: Deck) => void;
  onAddCards: (newCards: Flashcard[]) => void;
  onUpdateCard: (next: Flashcard) => void;
  onDeleteCard: (cardId: string) => void;
  onStartStudy: () => void;
  onNotify: (msg: string, variant?: "success" | "error" | "info") => void;
}

type EditorTab = "cards" | "bulk" | "deck-style";

export function FlashcardEditor({
  deck,
  cards,
  onUpdateDeck,
  onAddCards,
  onUpdateCard,
  onDeleteCard,
  onStartStudy,
  onNotify,
}: FlashcardEditorProps) {
  const { t } = useI18n();
  const c = t.flashcardMaker.editor;
  const [tab, setTab] = useState<EditorTab>("cards");
  const [selectedCardId, setSelectedCardId] = useState<string | null>(cards[0]?.id ?? null);

  // Quick Add / New Card fields
  const [cardType, setCardType] = useState<CardType>("qa");
  const [front, setFront] = useState("");
  const [back, setBack] = useState("");
  const [hint, setHint] = useState("");
  const [pronunciation, setPronunciation] = useState("");
  const [example, setExample] = useState("");

  // Bulk import state
  const [bulkText, setBulkText] = useState(
    "Active Recall\tRetrieving information from memory rather than passive re-reading\nSpaced Repetition\tReviewing material at increasing intervals over time"
  );
  const [delimiterMode, setDelimiterMode] = useState<BulkDelimiterMode>("auto");

  const activeCard = cards.find((card) => card.id === selectedCardId) ?? null;

  const existingFrontSet = useMemo(
    () => new Set(cards.map((card) => card.front.trim().toLowerCase())),
    [cards]
  );

  const bulkPreview = useMemo(
    () => parseBulkFlashcards(bulkText, delimiterMode, existingFrontSet, "qa"),
    [bulkText, delimiterMode, existingFrontSet]
  );

  const handleCreateSingleCard = (e: React.FormEvent) => {
    e.preventDefault();
    if (!front.trim() || !back.trim()) {
      onNotify(c.needFrontBack, "error");
      return;
    }
    const now = Date.now();
    const created: Flashcard = {
      id: createFlashcardId("card"),
      deckId: deck.id,
      type: cardType,
      front: front.trim(),
      back: back.trim(),
      hint: hint.trim() || undefined,
      pronunciation: pronunciation.trim() || undefined,
      example: example.trim() || undefined,
      tags: [],
      displayOrder: cards.length,
      createdAt: now,
      updatedAt: now,
    };
    onAddCards([created]);
    setFront("");
    setBack("");
    setHint("");
    setPronunciation("");
    setExample("");
    setSelectedCardId(created.id);
    onNotify(c.cardAdded, "success");
  };

  const handleImportBulk = () => {
    const valid = bulkPreview.filter((r) => !r.error);
    if (valid.length === 0) {
      onNotify(c.noValidBulk, "error");
      return;
    }
    const now = Date.now();
    const created: Flashcard[] = valid.map((r, idx) => ({
      id: createFlashcardId("card"),
      deckId: deck.id,
      type: r.type,
      front: r.front,
      back: r.back,
      hint: r.hint,
      tags: r.tags,
      displayOrder: cards.length + idx,
      createdAt: now,
      updatedAt: now,
    }));
    onAddCards(created);
    setBulkText("");
    setTab("cards");
    onNotify(c.importedCards.replace("{n}", String(created.length)), "success");
  };

  const handleFileImport = async (files: File[]) => {
    const file = files[0];
    if (!file) return;
    const text = await file.text();
    setBulkText(text);
    setTab("bulk");
    onNotify(c.loadedIntoBulk.replace("{name}", file.name), "info");
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
      <div className={styles.toolbar}>
        <SegmentedTabs<EditorTab>
          size="sm"
          value={tab}
          onChange={setTab}
          options={[
            { value: "cards", label: c.tabCards.replace("{n}", String(cards.length)) },
            { value: "bulk", label: c.tabBulk },
            { value: "deck-style", label: c.tabDeckStyle },
          ]}
        />

        <div className={styles.toolbarGroup}>
          <ActionButton
            size="sm"
            onClick={() =>
              downloadBlob(
                new Blob([exportCardsToCsv(cards)], { type: "text/csv;charset=utf-8" }),
                `${deck.title}.csv`
              )
            }
          >
            <Download size={14} /> CSV
          </ActionButton>
          <ActionButton
            size="sm"
            onClick={() =>
              downloadBlob(
                new Blob([exportCardsToAnkiTsv(cards)], { type: "text/tab-separated-values" }),
                `${deck.title}-anki.txt`
              )
            }
          >
            Anki TSV
          </ActionButton>
          <ActionButton
            size="sm"
            onClick={() =>
              downloadBlob(
                new Blob([exportDeckBackupJson(deck, cards)], { type: "application/json" }),
                `${deck.title}.json`
              )
            }
          >
            JSON
          </ActionButton>
          <ActionButton size="sm" variant="primary" onClick={onStartStudy} disabled={cards.length === 0}>
            {c.studyDeck}
          </ActionButton>
        </div>
      </div>

      {tab === "cards" && (
        <div className={styles.editorGrid}>
          {/* Left: Quick Create Form */}
          <form className={styles.panel} onSubmit={handleCreateSingleCard}>
            <div className={styles.panelHeader}>
              <h2 className={styles.panelTitle}>
                <span className={styles.geoSquare} aria-hidden="true" />
                {c.addFlashcardTitle}
              </h2>
              <CustomSelect
                ariaLabel={c.cardTypeAria}
                value={cardType}
                onChange={(v) => setCardType(v as CardType)}
                options={[...c.cardTypeOptions]}
              />
            </div>

            <div className={styles.field}>
              <label className={styles.label} htmlFor="fc-front">
                {cardType === "cloze" ? c.frontCloze : c.frontNormal}
              </label>
              <textarea
                id="fc-front"
                className={styles.textarea}
                value={front}
                onChange={(e) => setFront(e.target.value)}
                placeholder={
                  cardType === "cloze"
                    ? c.frontClozePlaceholder
                    : c.frontNormalPlaceholder
                }
              />
            </div>

            <div className={styles.field}>
              <div className={styles.toolbarGroup} style={{ justifyContent: "space-between" }}>
                <label className={styles.label} htmlFor="fc-back">
                  {c.backLabel}
                </label>
                <ActionButton
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setFront(back);
                    setBack(front);
                  }}
                >
                  <ArrowLeftRight size={13} /> {c.swap}
                </ActionButton>
              </div>
              <textarea
                id="fc-back"
                className={styles.textarea}
                value={back}
                onChange={(e) => setBack(e.target.value)}
                placeholder={c.backPlaceholder}
              />
            </div>

            <div className={styles.grid2}>
              <div className={styles.field}>
                <label className={styles.label} htmlFor="fc-hint">{c.hintOptional}</label>
                <input
                  id="fc-hint"
                  type="text"
                  className={styles.input}
                  value={hint}
                  onChange={(e) => setHint(e.target.value)}
                />
              </div>
              <div className={styles.field}>
                <label className={styles.label} htmlFor="fc-pron">{c.pronunciationOptional}</label>
                <input
                  id="fc-pron"
                  type="text"
                  className={styles.input}
                  value={pronunciation}
                  onChange={(e) => setPronunciation(e.target.value)}
                />
              </div>
            </div>

            <div className={styles.field}>
              <label className={styles.label} htmlFor="fc-ex">{c.exampleOptional}</label>
              <input
                id="fc-ex"
                type="text"
                className={styles.input}
                value={example}
                onChange={(e) => setExample(e.target.value)}
              />
            </div>

            <div>
              <ActionButton variant="primary" type="submit">
                <Plus size={15} /> {c.addCardToDeck}
              </ActionButton>
            </div>
          </form>

          {/* Right: Card List & Inline Edit */}
          <div className={styles.panel}>
            <div className={styles.panelHeader}>
              <h2 className={styles.panelTitle}>{c.cardsInDeck.replace("{title}", deck.title)}</h2>
            </div>

            {cards.length === 0 ? (
              <p style={{ margin: 0, fontSize: "13px", color: "var(--muted)" }}>
                {c.emptyDeckHint}
              </p>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: "8px", maxHeight: "480px", overflowY: "auto" }}>
                {cards.map((card, idx) => (
                  <div
                    key={card.id}
                    className={styles.statCard}
                    style={{
                      borderColor: card.id === activeCard?.id ? "var(--outline)" : "var(--border)",
                    }}
                  >
                    <div className={styles.toolbarGroup} style={{ justifyContent: "space-between" }}>
                      <span style={{ fontSize: "11px", fontWeight: 700, color: "var(--muted)" }}>
                        #{idx + 1} · {card.type.toUpperCase()}
                      </span>
                      <div className={styles.toolbarGroup}>
                        <ActionButton
                          size="sm"
                          iconOnly
                          title={c.duplicateCard}
                          onClick={() => {
                            const now = Date.now();
                            onAddCards([
                              {
                                ...card,
                                id: createFlashcardId("card"),
                                displayOrder: cards.length,
                                createdAt: now,
                                updatedAt: now,
                              },
                            ]);
                          }}
                        >
                          <Copy size={13} />
                        </ActionButton>
                        <ActionButton
                          size="sm"
                          iconOnly
                          dangerHover
                          title={c.deleteCard}
                          onClick={() => onDeleteCard(card.id)}
                        >
                          <Trash2 size={13} />
                        </ActionButton>
                      </div>
                    </div>
                    <input
                      type="text"
                      className={styles.input}
                      value={card.front}
                      onChange={(e) => onUpdateCard({ ...card, front: e.target.value, updatedAt: Date.now() })}
                      aria-label={c.cardFrontAria.replace("{n}", String(idx + 1))}
                    />
                    <input
                      type="text"
                      className={styles.input}
                      value={card.back}
                      onChange={(e) => onUpdateCard({ ...card, back: e.target.value, updatedAt: Date.now() })}
                      aria-label={c.cardBackAria.replace("{n}", String(idx + 1))}
                    />
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {tab === "bulk" && (
        <div className={styles.panel}>
          <div className={styles.panelHeader}>
            <h2 className={styles.panelTitle}>
              <FileUp size={16} /> {c.bulkTitle}
            </h2>
            <CustomSelect
              ariaLabel={c.delimiterAria}
              value={delimiterMode}
              onChange={(v) => setDelimiterMode(v as BulkDelimiterMode)}
              options={[...c.delimiterOptions]}
            />
          </div>

          <DropArea
            variant="compact"
            title={c.uploadStudyFileTitle}
            accept=".csv,.tsv,.txt,text/csv,text/plain"
            onFiles={handleFileImport}
            privacyLabel={false}
            showBackgroundShapes={false}
          />

          <textarea
            className={styles.textarea}
            style={{ minHeight: "150px", fontFamily: "var(--font-code)" }}
            value={bulkText}
            onChange={(e) => setBulkText(e.target.value)}
            placeholder={c.bulkPlaceholder}
          />

          {bulkPreview.length > 0 && (
            <div style={{ fontSize: "12.5px", color: "var(--muted)" }}>
              {c.parsedSummary
                .replace("{total}", String(bulkPreview.length))
                .replace("{valid}", String(bulkPreview.filter((r) => !r.error).length))
                .replace("{dup}", String(bulkPreview.filter((r) => r.duplicate).length))
                .replace("{err}", String(bulkPreview.filter((r) => r.error).length))}
            </div>
          )}

          <div>
            <ActionButton variant="primary" onClick={handleImportBulk}>
              {c.importValidCards}
            </ActionButton>
          </div>
        </div>
      )}

      {tab === "deck-style" && (
        <div className={styles.panel}>
          <div className={styles.panelHeader}>
            <h2 className={styles.panelTitle}>{c.customizeDeckTitle}</h2>
          </div>
          <div className={styles.grid2}>
            <div className={styles.field}>
              <label className={styles.label}>{c.deckTitle}</label>
              <input
                type="text"
                className={styles.input}
                value={deck.title}
                onChange={(e) => onUpdateDeck({ ...deck, title: e.target.value, updatedAt: Date.now() })}
              />
            </div>
            <div className={styles.field}>
              <label className={styles.label}>{c.subject}</label>
              <input
                type="text"
                className={styles.input}
                value={deck.subject}
                onChange={(e) => onUpdateDeck({ ...deck, subject: e.target.value, updatedAt: Date.now() })}
              />
            </div>
          </div>
          <div className={styles.field}>
            <label className={styles.label}>{c.description}</label>
            <input
              type="text"
              className={styles.input}
              value={deck.description}
              onChange={(e) =>
                onUpdateDeck({ ...deck, description: e.target.value, updatedAt: Date.now() })
              }
            />
          </div>
          <div className={styles.grid2}>
            <div className={styles.field}>
              <span className={styles.label}>{c.coverColor}</span>
              <div className={styles.toolbarGroup}>
                {DECK_COLORS.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    aria-label={c.coverColorAria.replace("{hex}", hex)}
                    onClick={() =>
                      onUpdateDeck({
                        ...deck,
                        coverStyle: { ...deck.coverStyle, color: hex },
                        updatedAt: Date.now(),
                      })
                    }
                    style={{
                      width: 26,
                      height: 26,
                      borderRadius: "999px",
                      background: hex,
                      border:
                        deck.coverStyle.color === hex
                          ? "2.5px solid var(--ink)"
                          : "1px solid var(--outline)",
                      cursor: "pointer",
                    }}
                  />
                ))}
              </div>
            </div>
            <CustomSelect
              label={c.coverPattern}
              layout="stacked"
              value={deck.coverStyle.pattern}
              onChange={(v) =>
                onUpdateDeck({
                  ...deck,
                  coverStyle: { ...deck.coverStyle, pattern: v as DeckCoverPattern },
                  updatedAt: Date.now(),
                })
              }
              options={[...c.patternOptions]}
            />
          </div>
        </div>
      )}
    </div>
  );
}
