"use client";

import { useStagedToolFile, type StagedToolFile } from "@/hooks/use-tool-file";
import { TextAreaField, TextField } from "@/components/ui/text-field";
import React, { useMemo, useState } from "react";
import {
  ArrowLeftRight,
  Check,
  Copy,
  Download,
  FileUp,
  Plus,
  Trash2,
} from "lucide-react";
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
import { Alert } from "@/components/ui/alert";
import { ActionButton } from "@/components/ui/action-button";
import { useI18n } from "@/lib/i18n/context";
import styles from "../styles.module.css";

interface FlashcardEditorProps {
  stagedFile?: StagedToolFile;
  onBulkImport?: () => void;
  deck: Deck;
  initialCardId?: string;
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
  stagedFile,
  onBulkImport,
  deck,
  initialCardId,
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
  const [selectedCardId, setSelectedCardId] = useState<string | null>(
    initialCardId ?? cards[0]?.id ?? null
  );

  // Quick Add / New Card fields
  const [cardType, setCardType] = useState<CardType>("qa");
  const [front, setFront] = useState("");
  const [back, setBack] = useState("");
  const [hint, setHint] = useState("");
  const [pronunciation, setPronunciation] = useState("");
  const [example, setExample] = useState("");

  // Bulk import state
  const [bulkDraft, setBulkText] = useState<string>();
  const bulkText = bulkDraft ?? c.bulkExample;
  const [cardError, setCardError] = useState(false);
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
      setCardError(true);
      return;
    }
    setCardError(false);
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
    onBulkImport?.();
    setBulkText("");
    setTab("cards");
    onNotify(c.importedCards.replace("{n}", String(created.length)), "success");
  };

  const handleFileImport = async (files: File[]) => {
    const file = files[0];
    if (!file) return;
    try {
      setBulkText(await file.text());
      onNotify(c.loadedIntoBulk.replace("{name}", file.name), "success");
    } catch {
      onNotify(c.fileReadFailed, "error");
    }
  };

  useStagedToolFile(stagedFile, (file) => {
    setTab("bulk");
    void handleFileImport([file]);
  });

  const downloadDeck = (
    content: string,
    type: string,
    suffix: string,
    format: string
  ) => {
    downloadBlob(new Blob([content], { type }), `${deck.title}${suffix}`);
    onNotify(c.downloaded.replace("{format}", format), "success");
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
              downloadDeck(
                exportCardsToCsv(cards),
                "text/csv;charset=utf-8",
                ".csv",
                "CSV"
              )
            }
          >
            <Download size={14} /> CSV
          </ActionButton>
          <ActionButton
            size="sm"
            onClick={() =>
              downloadDeck(
                exportCardsToAnkiTsv(cards),
                "text/tab-separated-values",
                "-anki.txt",
                "Anki TSV"
              )
            }
          >
            Anki TSV
          </ActionButton>
          <ActionButton
            size="sm"
            onClick={() =>
              downloadDeck(
                exportDeckBackupJson(deck, cards),
                "application/json",
                ".json",
                "JSON"
              )
            }
          >
            JSON
          </ActionButton>
          <ActionButton
            size="sm"
            variant="primary"
            onClick={onStartStudy}
            disabled={cards.length === 0}
          >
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
                variant="basic"
                ariaLabel={c.cardTypeAria}
                value={cardType}
                onChange={(v) => setCardType(v as CardType)}
                options={[...c.cardTypeOptions]}
              />
            </div>

            <div className={styles.field}>
              <TextAreaField
                variant="basic"
                id="fc-front"
                className={styles.textarea}
                value={front}
                onChange={(e) => setFront(e.target.value)}
                placeholder={
                  cardType === "cloze"
                    ? c.frontClozePlaceholder
                    : c.frontNormalPlaceholder
                }
                label={cardType === "cloze" ? c.frontCloze : c.frontNormal}
              />
            </div>

            <div className={styles.field}>
              <div
                className={styles.toolbarGroup}
                style={{ justifyContent: "space-between" }}
              >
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
              <TextAreaField
                variant="basic"
                id="fc-back"
                className={styles.textarea}
                value={back}
                onChange={(e) => setBack(e.target.value)}
                placeholder={c.backPlaceholder}
                standalone
              />
            </div>

            <div className={styles.grid2}>
              <div className={styles.field}>
                <TextField
                  variant="basic"
                  id="fc-hint"
                  className={styles.input}
                  value={hint}
                  onChange={(e) => setHint(e.target.value)}
                  label={c.hintOptional}
                />
              </div>
              <div className={styles.field}>
                <TextField
                  variant="basic"
                  id="fc-pron"
                  className={styles.input}
                  value={pronunciation}
                  onChange={(e) => setPronunciation(e.target.value)}
                  label={c.pronunciationOptional}
                />
              </div>
            </div>

            <div className={styles.field}>
              <TextField
                variant="basic"
                id="fc-ex"
                className={styles.input}
                value={example}
                onChange={(e) => setExample(e.target.value)}
                label={c.exampleOptional}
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
              <h2 className={styles.panelTitle}>
                {c.cardsInDeck.replace("{title}", deck.title)}
              </h2>
            </div>

            {cards.length === 0 ? (
              <p style={{ margin: 0, fontSize: "13px", color: "var(--muted)" }}>
                {c.emptyDeckHint}
              </p>
            ) : (
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: "8px",
                  maxHeight: "480px",
                  overflowY: "auto",
                }}
              >
                {cards.map((card, idx) => (
                  <div
                    key={card.id}
                    className={styles.statCard}
                    style={{
                      borderColor:
                        card.id === activeCard?.id ? "var(--outline)" : "var(--border)",
                    }}
                  >
                    <div
                      className={styles.toolbarGroup}
                      style={{ justifyContent: "space-between" }}
                    >
                      <span
                        style={{
                          fontSize: "11px",
                          fontWeight: 700,
                          color: "var(--muted)",
                        }}
                      >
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
                    <TextField
                      variant="basic"
                      className={styles.input}
                      value={card.front}
                      onChange={(e) =>
                        onUpdateCard({
                          ...card,
                          front: e.target.value,
                          updatedAt: Date.now(),
                        })
                      }
                      aria-label={c.cardFrontAria.replace("{n}", String(idx + 1))}
                      standalone
                    />
                    <TextField
                      variant="basic"
                      className={styles.input}
                      value={card.back}
                      onChange={(e) =>
                        onUpdateCard({
                          ...card,
                          back: e.target.value,
                          updatedAt: Date.now(),
                        })
                      }
                      aria-label={c.cardBackAria.replace("{n}", String(idx + 1))}
                      standalone
                    />
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {tab === "cards" && cardError && <Alert variant="error">{c.needFrontBack}</Alert>}

      {tab === "bulk" && (
        <div className={styles.panel}>
          <div className={styles.panelHeader}>
            <h2 className={styles.panelTitle}>
              <FileUp size={16} /> {c.bulkTitle}
            </h2>
            <CustomSelect
              variant="basic"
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

          <TextAreaField
            variant="basic"
            className={styles.textarea}
            style={{ minHeight: "150px", fontFamily: "var(--font-code)" }}
            value={bulkText}
            onChange={(e) => setBulkText(e.target.value)}
            placeholder={c.bulkPlaceholder}
            standalone
            aria-label={c.bulkPlaceholder}
          />

          {bulkPreview.length > 0 && (
            <Alert variant={bulkPreview.some((row) => row.error) ? "warning" : "info"}>
              {c.parsedSummary
                .replace("{total}", String(bulkPreview.length))
                .replace("{valid}", String(bulkPreview.filter((r) => !r.error).length))
                .replace("{dup}", String(bulkPreview.filter((r) => r.duplicate).length))
                .replace("{err}", String(bulkPreview.filter((r) => r.error).length))}
            </Alert>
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
              <TextField
                variant="basic"
                className={styles.input}
                value={deck.title}
                onChange={(e) =>
                  onUpdateDeck({ ...deck, title: e.target.value, updatedAt: Date.now() })
                }
                label={c.deckTitle}
              />
            </div>
            <div className={styles.field}>
              <TextField
                variant="basic"
                className={styles.input}
                value={deck.subject}
                onChange={(e) =>
                  onUpdateDeck({
                    ...deck,
                    subject: e.target.value,
                    updatedAt: Date.now(),
                  })
                }
                label={c.subject}
              />
            </div>
          </div>
          <div className={styles.field}>
            <TextField
              variant="basic"
              className={styles.input}
              value={deck.description}
              onChange={(e) =>
                onUpdateDeck({
                  ...deck,
                  description: e.target.value,
                  updatedAt: Date.now(),
                })
              }
              label={c.description}
            />
          </div>
          <div className={styles.grid2}>
            <div className={styles.field}>
              <span className={styles.label}>{c.coverColor}</span>
              <div className={styles.toolbarGroup}>
                {DECK_COLORS.map((hex) => (
                  <ActionButton
                    key={hex}
                    size="sm"
                    iconOnly
                    className={styles.swatch}
                    aria-label={c.coverColorAria.replace("{hex}", hex)}
                    aria-pressed={deck.coverStyle.color === hex}
                    onClick={() =>
                      onUpdateDeck({
                        ...deck,
                        coverStyle: { ...deck.coverStyle, color: hex },
                        updatedAt: Date.now(),
                      })
                    }
                    style={{ background: hex, color: "var(--ink)" }}
                  >
                    {deck.coverStyle.color === hex && <Check aria-hidden="true" />}
                  </ActionButton>
                ))}
              </div>
            </div>
            <CustomSelect
              variant="basic"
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
