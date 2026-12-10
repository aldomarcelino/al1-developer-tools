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

const copyByLocale = {
  en: {
    needFrontBack: "Enter both front and back content.",
    cardAdded: "Flashcard added.",
    noValidBulk: "No valid flashcards to import.",
    importedCards: (n: number) => `Imported ${n} flashcard(s).`,
    loadedIntoBulk: (name: string) => `Loaded ${name} into bulk preview.`,
    tabCards: (n: number) => `Cards (${n})`,
    tabBulk: "Bulk Create & Import",
    tabDeckStyle: "Deck & Cover Style",
    studyDeck: "Study Deck",
    addFlashcardTitle: "Add Flashcard",
    cardTypeAria: "Card type",
    cardTypeOptions: [
      { value: "qa", label: "Question & Answer" },
      { value: "term", label: "Term & Definition" },
      { value: "vocab", label: "Vocabulary" },
      { value: "cloze", label: "Cloze {{blank}}" },
      { value: "code", label: "Code Snippet" },
      { value: "math", label: "Math Formula" },
      { value: "image", label: "Image Card" },
    ],
    frontCloze: "Front (use {{word}} to hide)",
    frontNormal: "Front (Question / Term)",
    frontClozePlaceholder: "The process is called {{photosynthesis}}.",
    frontNormalPlaceholder: "Enter question, term, or prompt...",
    backLabel: "Back (Answer / Definition)",
    swap: "Swap",
    backPlaceholder: "Enter answer or definition...",
    hintOptional: "Hint (Optional)",
    pronunciationOptional: "Pronunciation (Optional)",
    exampleOptional: "Example Sentence / Note (Optional)",
    addCardToDeck: "Add Card to Deck",
    cardsInDeck: (title: string) => `Cards in ${title}`,
    emptyDeckHint:
      "No cards in this deck yet. Add your first card on the left or use Bulk Create.",
    duplicateCard: "Duplicate card",
    deleteCard: "Delete card",
    cardFrontAria: (n: number) => `Card ${n} front`,
    cardBackAria: (n: number) => `Card ${n} back`,
    bulkTitle: "Bulk Create & Import (CSV, TSV, Pipe, Q&A)",
    delimiterAria: "Delimiter",
    delimiterOptions: [
      { value: "auto", label: "Auto Detect" },
      { value: "tab", label: "Tab-Separated (Excel/Sheets)" },
      { value: "pipe", label: "Pipe (|)" },
      { value: "comma", label: "CSV (Comma)" },
      { value: "qa", label: "Question: / Answer:" },
    ],
    uploadStudyFileTitle: "Upload CSV, TSV, or TXT study file",
    bulkPlaceholder:
      "Paste rows from Excel/Google Sheets, CSV, or Question: ... / Answer: ...",
    parsedSummary: (total: number, valid: number, dup: number, err: number) =>
      `Parsed ${total} row(s): ${valid} valid, ${dup} duplicate(s), ${err} error(s).`,
    importValidCards: "Import Valid Cards",
    customizeDeckTitle: "Customize Deck & Cover",
    deckTitle: "Deck Title",
    subject: "Subject",
    description: "Description",
    coverColor: "Cover Color",
    coverColorAria: (hex: string) => `Cover color ${hex}`,
    coverPattern: "Cover Pattern",
    patternOptions: [
      { value: "blocks", label: "Geometric Blocks" },
      { value: "circles", label: "Abstract Circles" },
      { value: "grid", label: "Grid Pattern" },
      { value: "stripes", label: "Colorful Stripes" },
      { value: "mono", label: "Minimal Monochrome" },
      { value: "editorial", label: "Editorial" },
    ],
  },
  id: {
    needFrontBack: "Isi sisi depan dan sisi belakang kartu terlebih dahulu.",
    cardAdded: "Kartu flashcard ditambahkan.",
    noValidBulk: "Tidak ada flashcard valid untuk diimpor.",
    importedCards: (n: number) => `Berhasil mengimpor ${n} flashcard.`,
    loadedIntoBulk: (name: string) => `Berhasil memuat ${name} ke pratinjau massal.`,
    tabCards: (n: number) => `Kartu (${n})`,
    tabBulk: "Buat Massal & Impor",
    tabDeckStyle: "Gaya Dek & Sampul",
    studyDeck: "Mulai Belajar",
    addFlashcardTitle: "Tambah Flashcard",
    cardTypeAria: "Jenis kartu",
    cardTypeOptions: [
      { value: "qa", label: "Tanya & Jawab" },
      { value: "term", label: "Istilah & Definisi" },
      { value: "vocab", label: "Kosakata" },
      { value: "cloze", label: "Isian Rumpang {{kosong}}" },
      { value: "code", label: "Potongan Kode" },
      { value: "math", label: "Rumus Matematika" },
      { value: "image", label: "Kartu Gambar" },
    ],
    frontCloze: "Depan (gunakan {{kata}} untuk disembunyikan)",
    frontNormal: "Depan (Pertanyaan / Istilah)",
    frontClozePlaceholder: "Proses ini disebut {{fotosintesis}}.",
    frontNormalPlaceholder: "Masukkan pertanyaan, istilah, atau petunjuk...",
    backLabel: "Belakang (Jawaban / Definisi)",
    swap: "Tukar",
    backPlaceholder: "Masukkan jawaban atau definisi...",
    hintOptional: "Petunjuk (Opsional)",
    pronunciationOptional: "Pelafalan (Opsional)",
    exampleOptional: "Contoh Kalimat / Catatan (Opsional)",
    addCardToDeck: "Tambahkan ke Dek",
    cardsInDeck: (title: string) => `Kartu di ${title}`,
    emptyDeckHint:
      "Belum ada kartu di dek ini. Tambahkan kartu pertama Anda di sebelah kiri atau gunakan Buat Massal.",
    duplicateCard: "Duplikat kartu",
    deleteCard: "Hapus kartu",
    cardFrontAria: (n: number) => `Sisi depan kartu ${n}`,
    cardBackAria: (n: number) => `Sisi belakang kartu ${n}`,
    bulkTitle: "Buat Massal & Impor (CSV, TSV, Pipa, Tanya-Jawab)",
    delimiterAria: "Pemisah",
    delimiterOptions: [
      { value: "auto", label: "Deteksi Otomatis" },
      { value: "tab", label: "Dipisah Tab (Excel/Sheets)" },
      { value: "pipe", label: "Pipa (|)" },
      { value: "comma", label: "CSV (Koma)" },
      { value: "qa", label: "Question: / Answer:" },
    ],
    uploadStudyFileTitle: "Unggah file belajar CSV, TSV, atau TXT",
    bulkPlaceholder:
      "Tempel baris dari Excel/Google Sheets, CSV, atau format Question: ... / Answer: ...",
    parsedSummary: (total: number, valid: number, dup: number, err: number) =>
      `Memproses ${total} baris: ${valid} valid, ${dup} duplikat, ${err} galat.`,
    importValidCards: "Impor Kartu Valid",
    customizeDeckTitle: "Sesuaikan Dek & Sampul",
    deckTitle: "Judul Dek",
    subject: "Mata Kuliah / Topik",
    description: "Deskripsi",
    coverColor: "Warna Sampul",
    coverColorAria: (hex: string) => `Warna sampul ${hex}`,
    coverPattern: "Pola Sampul",
    patternOptions: [
      { value: "blocks", label: "Blok Geometris" },
      { value: "circles", label: "Lingkaran Abstrak" },
      { value: "grid", label: "Pola Kisi" },
      { value: "stripes", label: "Garis Warna-Warni" },
      { value: "mono", label: "Monokrom Minimalis" },
      { value: "editorial", label: "Editorial" },
    ],
  },
} as const;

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
  const { locale } = useI18n();
  const copy = copyByLocale[locale];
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

  const activeCard = cards.find((c) => c.id === selectedCardId) ?? null;

  const existingFrontSet = useMemo(
    () => new Set(cards.map((c) => c.front.trim().toLowerCase())),
    [cards]
  );

  const bulkPreview = useMemo(
    () => parseBulkFlashcards(bulkText, delimiterMode, existingFrontSet, "qa"),
    [bulkText, delimiterMode, existingFrontSet]
  );

  const handleCreateSingleCard = (e: React.FormEvent) => {
    e.preventDefault();
    if (!front.trim() || !back.trim()) {
      onNotify(copy.needFrontBack, "error");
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
    onNotify(copy.cardAdded, "success");
  };

  const handleImportBulk = () => {
    const valid = bulkPreview.filter((r) => !r.error);
    if (valid.length === 0) {
      onNotify(copy.noValidBulk, "error");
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
    onNotify(copy.importedCards(created.length), "success");
  };

  const handleFileImport = async (files: File[]) => {
    const file = files[0];
    if (!file) return;
    const text = await file.text();
    setBulkText(text);
    setTab("bulk");
    onNotify(copy.loadedIntoBulk(file.name), "info");
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
      <div className={styles.toolbar}>
        <SegmentedTabs<EditorTab>
          size="sm"
          value={tab}
          onChange={setTab}
          options={[
            { value: "cards", label: copy.tabCards(cards.length) },
            { value: "bulk", label: copy.tabBulk },
            { value: "deck-style", label: copy.tabDeckStyle },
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
            {copy.studyDeck}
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
                {copy.addFlashcardTitle}
              </h2>
              <CustomSelect
                ariaLabel={copy.cardTypeAria}
                value={cardType}
                onChange={(v) => setCardType(v as CardType)}
                options={[...copy.cardTypeOptions]}
              />
            </div>

            <div className={styles.field}>
              <label className={styles.label} htmlFor="fc-front">
                {cardType === "cloze" ? copy.frontCloze : copy.frontNormal}
              </label>
              <textarea
                id="fc-front"
                className={styles.textarea}
                value={front}
                onChange={(e) => setFront(e.target.value)}
                placeholder={
                  cardType === "cloze"
                    ? copy.frontClozePlaceholder
                    : copy.frontNormalPlaceholder
                }
              />
            </div>

            <div className={styles.field}>
              <div className={styles.toolbarGroup} style={{ justifyContent: "space-between" }}>
                <label className={styles.label} htmlFor="fc-back">
                  {copy.backLabel}
                </label>
                <ActionButton
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setFront(back);
                    setBack(front);
                  }}
                >
                  <ArrowLeftRight size={13} /> {copy.swap}
                </ActionButton>
              </div>
              <textarea
                id="fc-back"
                className={styles.textarea}
                value={back}
                onChange={(e) => setBack(e.target.value)}
                placeholder={copy.backPlaceholder}
              />
            </div>

            <div className={styles.grid2}>
              <div className={styles.field}>
                <label className={styles.label} htmlFor="fc-hint">{copy.hintOptional}</label>
                <input
                  id="fc-hint"
                  type="text"
                  className={styles.input}
                  value={hint}
                  onChange={(e) => setHint(e.target.value)}
                />
              </div>
              <div className={styles.field}>
                <label className={styles.label} htmlFor="fc-pron">{copy.pronunciationOptional}</label>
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
              <label className={styles.label} htmlFor="fc-ex">{copy.exampleOptional}</label>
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
                <Plus size={15} /> {copy.addCardToDeck}
              </ActionButton>
            </div>
          </form>

          {/* Right: Card List & Inline Edit */}
          <div className={styles.panel}>
            <div className={styles.panelHeader}>
              <h2 className={styles.panelTitle}>{copy.cardsInDeck(deck.title)}</h2>
            </div>

            {cards.length === 0 ? (
              <p style={{ margin: 0, fontSize: "13px", color: "var(--muted)" }}>
                {copy.emptyDeckHint}
              </p>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: "8px", maxHeight: "480px", overflowY: "auto" }}>
                {cards.map((c, idx) => (
                  <div
                    key={c.id}
                    className={styles.statCard}
                    style={{
                      borderColor: c.id === activeCard?.id ? "var(--outline)" : "var(--border)",
                    }}
                  >
                    <div className={styles.toolbarGroup} style={{ justifyContent: "space-between" }}>
                      <span style={{ fontSize: "11px", fontWeight: 700, color: "var(--muted)" }}>
                        #{idx + 1} · {c.type.toUpperCase()}
                      </span>
                      <div className={styles.toolbarGroup}>
                        <ActionButton
                          size="sm"
                          iconOnly
                          title={copy.duplicateCard}
                          onClick={() => {
                            const now = Date.now();
                            onAddCards([
                              {
                                ...c,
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
                          title={copy.deleteCard}
                          onClick={() => onDeleteCard(c.id)}
                        >
                          <Trash2 size={13} />
                        </ActionButton>
                      </div>
                    </div>
                    <input
                      type="text"
                      className={styles.input}
                      value={c.front}
                      onChange={(e) => onUpdateCard({ ...c, front: e.target.value, updatedAt: Date.now() })}
                      aria-label={copy.cardFrontAria(idx + 1)}
                    />
                    <input
                      type="text"
                      className={styles.input}
                      value={c.back}
                      onChange={(e) => onUpdateCard({ ...c, back: e.target.value, updatedAt: Date.now() })}
                      aria-label={copy.cardBackAria(idx + 1)}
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
              <FileUp size={16} /> {copy.bulkTitle}
            </h2>
            <CustomSelect
              ariaLabel={copy.delimiterAria}
              value={delimiterMode}
              onChange={(v) => setDelimiterMode(v as BulkDelimiterMode)}
              options={[...copy.delimiterOptions]}
            />
          </div>

          <DropArea
            variant="compact"
            title={copy.uploadStudyFileTitle}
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
            placeholder={copy.bulkPlaceholder}
          />

          {bulkPreview.length > 0 && (
            <div style={{ fontSize: "12.5px", color: "var(--muted)" }}>
              {copy.parsedSummary(
                bulkPreview.length,
                bulkPreview.filter((r) => !r.error).length,
                bulkPreview.filter((r) => r.duplicate).length,
                bulkPreview.filter((r) => r.error).length
              )}
            </div>
          )}

          <div>
            <ActionButton variant="primary" onClick={handleImportBulk}>
              {copy.importValidCards}
            </ActionButton>
          </div>
        </div>
      )}

      {tab === "deck-style" && (
        <div className={styles.panel}>
          <div className={styles.panelHeader}>
            <h2 className={styles.panelTitle}>{copy.customizeDeckTitle}</h2>
          </div>
          <div className={styles.grid2}>
            <div className={styles.field}>
              <label className={styles.label}>{copy.deckTitle}</label>
              <input
                type="text"
                className={styles.input}
                value={deck.title}
                onChange={(e) => onUpdateDeck({ ...deck, title: e.target.value, updatedAt: Date.now() })}
              />
            </div>
            <div className={styles.field}>
              <label className={styles.label}>{copy.subject}</label>
              <input
                type="text"
                className={styles.input}
                value={deck.subject}
                onChange={(e) => onUpdateDeck({ ...deck, subject: e.target.value, updatedAt: Date.now() })}
              />
            </div>
          </div>
          <div className={styles.field}>
            <label className={styles.label}>{copy.description}</label>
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
              <span className={styles.label}>{copy.coverColor}</span>
              <div className={styles.toolbarGroup}>
                {DECK_COLORS.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    aria-label={copy.coverColorAria(hex)}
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
              label={copy.coverPattern}
              layout="stacked"
              value={deck.coverStyle.pattern}
              onChange={(v) =>
                onUpdateDeck({
                  ...deck,
                  coverStyle: { ...deck.coverStyle, pattern: v as DeckCoverPattern },
                  updatedAt: Date.now(),
                })
              }
              options={[...copy.patternOptions]}
            />
          </div>
        </div>
      )}
    </div>
  );
}
