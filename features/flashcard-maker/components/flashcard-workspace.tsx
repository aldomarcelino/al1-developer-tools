"use client";

import { useToolFile, stageToolFile } from "@/hooks/use-tool-file";
import { TextField } from "@/components/ui/text-field";
import { DatePicker } from "@/components/ui/date-picker";
import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Archive,
  Check,
  Calendar,
  Copy,
  Download,
  Edit3,
  FolderPlus,
  Layers,
  Play,
  Search,
  Star,
  Target,
  Trash2,
  Upload,
} from "lucide-react";
import { computeLearningProgress } from "../lib/analytics";
import { createInitialReviewItem, scheduleNextReview } from "../lib/scheduler";
import {
  clearFlashcardStore,
  createEmptyFlashcardStore,
  loadFlashcardStore,
  migrateFlashcardStore,
  saveFlashcardStore,
} from "../lib/storage";
import {
  DECK_COLORS,
  EXAMPLE_DECK_TEMPLATES,
  createFlashcardId,
  instantiateTemplateDeck,
} from "../lib/templates";
import type {
  Deck,
  ExamPlan,
  Flashcard,
  FlashcardStoreState,
  ReviewItem,
  ReviewLog,
  ReviewRating,
  StudyDirection,
} from "../lib/types";
import { FlashcardEditor } from "./flashcard-editor";
import { FlashcardHero } from "./flashcard-hero";
import { FlashcardGuide } from "./flashcard-guide";
import { PrintStudio } from "./print-studio";
import { StudySession } from "./study-session";
import { TestMode } from "./test-mode";
import { trackToolUsed } from "@/lib/browser/analytics";
import { downloadBlob } from "@/lib/browser/download";
import { ActionButton } from "@/components/ui/action-button";
import { Alert } from "@/components/ui/alert";
import { CustomSelect } from "@/components/ui/custom-select";
import { Checkbox } from "@/components/ui/checkbox";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { Snackbar } from "@/components/ui/snackbar";
import { useSnackbar } from "@/hooks/use-snackbar";
import { useI18n } from "@/lib/i18n/context";
import styles from "../styles.module.css";

type WorkspaceTab = "decks" | "editor" | "study" | "test" | "progress";
type WorkspaceView = WorkspaceTab | "review";

export function FlashcardWorkspace({ children }: { children: React.ReactNode }) {
  const { t, locale } = useI18n();
  const { workspace: c, landing, templates: templateCopy } = t.flashcardMaker;
  const templates = useMemo(
    () =>
      EXAMPLE_DECK_TEMPLATES.map((template) => {
        const { cards, ...metadata } = templateCopy[template.id];
        return {
          ...template,
          ...metadata,
          cards: template.cards.map((card, index) => ({ ...card, ...cards[index] })),
        };
      }),
    [templateCopy]
  );
  const [inWorkspace, setInWorkspace] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const [store, setStore] = useState<FlashcardStoreState>(() =>
    createEmptyFlashcardStore()
  );
  const [hydrated, setHydrated] = useState(false);
  const [nowTs, setNowTs] = useState(() => Date.now());
  const [view, setView] = useState<WorkspaceView>("decks");
  const [activeDeckId, setActiveDeckId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [showArchived, setShowArchived] = useState(false);

  // Quick Create Deck form
  const [newDeckTitle, setNewDeckTitle] = useState("");
  const [newDeckSubject, setNewDeckSubject] = useState("");
  const [newDeckColor, setNewDeckColor] = useState<string>(DECK_COLORS[0]);

  // Exam planner quick inputs
  const [examTitle, setExamTitle] = useState("");
  const [examDate, setExamDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 14);
    return d.toISOString().slice(0, 10);
  });

  const workspaceRef = useRef<HTMLDivElement>(null);
  const previousMode = useRef(false);
  const [editingCardId, setEditingCardId] = useState<string>();
  const saveQueue = useRef(Promise.resolve());
  const backupInputRef = useRef<HTMLInputElement | null>(null);
  const { snackbar, showSnackbar, dismissSnackbar } = useSnackbar();

  useEffect(() => {
    let mounted = true;
    loadFlashcardStore().then((loaded) => {
      if (!mounted) return;
      setStore(loaded);
      setActiveDeckId(loaded.decks[0]?.id ?? null);
      setHydrated(true);
    });
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    const readMode = () => {
      const editing = window.location.hash === "#edit";
      setInWorkspace(editing);
      if (editing) setView("decks");
    };
    readMode();
    window.addEventListener("hashchange", readMode);
    return () => window.removeEventListener("hashchange", readMode);
  }, []);

  useEffect(() => {
    if (previousMode.current === inWorkspace) return;
    previousMode.current = inWorkspace;
    workspaceRef.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [inWorkspace]);

  useEffect(() => {
    if (!hydrated) return;
    let current = true;
    saveQueue.current = saveQueue.current.then(async () => {
      if (!current) return;
      const saved = await saveFlashcardStore(store);
      if (!current) return;
      setSaveFailed(!saved);
      setNowTs(Date.now());
    });
    return () => {
      current = false;
    };
  }, [store, hydrated]);

  const openWorkspace = (next: WorkspaceView = "decks") => {
    const url = new URL(window.location.href);
    url.hash = "edit";
    if (window.location.href !== url.href) window.history.pushState(null, "", url);
    setView(next);
    setInWorkspace(true);
  };

  const activeDeck = useMemo(
    () => store.decks.find((d) => d.id === activeDeckId) ?? store.decks[0] ?? null,
    [store.decks, activeDeckId]
  );

  const activeDeckCards = useMemo(() => {
    if (!activeDeck) return [];
    return store.cards
      .filter((c) => c.deckId === activeDeck.id)
      .sort((a, b) => a.displayOrder - b.displayOrder);
  }, [store.cards, activeDeck]);

  const activeDeckReviewItems = useMemo(() => {
    if (!activeDeck) return [];
    return store.reviewItems.filter((r) => r.deckId === activeDeck.id);
  }, [store.reviewItems, activeDeck]);

  const progressSummary = useMemo(() => computeLearningProgress(store), [store]);

  const filteredDecks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return store.decks
      .filter((d) => (showArchived ? true : !d.archivedAt))
      .filter((d) => {
        if (!q) return true;
        return (
          d.title.toLowerCase().includes(q) ||
          d.subject.toLowerCase().includes(q) ||
          d.tags.some((t) => t.toLowerCase().includes(q))
        );
      })
      .sort(
        (a, b) =>
          Number(Boolean(b.favorite)) - Number(Boolean(a.favorite)) ||
          b.updatedAt - a.updatedAt
      );
  }, [store.decks, showArchived, searchQuery]);

  const ensureReviewItemsForCards = (
    cards: Flashcard[],
    existingItems: ReviewItem[],
    direction: StudyDirection
  ): ReviewItem[] => {
    const keySet = new Set(
      existingItems.map((item) => `${item.cardId}::${item.direction}`)
    );
    const additions: ReviewItem[] = [];

    for (const card of cards) {
      const key = `${card.id}::${direction}`;
      if (!keySet.has(key)) {
        keySet.add(key);
        additions.push(createInitialReviewItem(card.id, card.deckId, direction));
      }
    }
    return additions;
  };

  const handleCreateDeck = (e: React.FormEvent) => {
    e.preventDefault();
    const title = newDeckTitle.trim();
    if (!title) {
      showSnackbar(c.enterDeckTitle, "error");
      return;
    }
    const now = Date.now();
    const subject = newDeckSubject.trim() || c.generalStudy;
    const deck: Deck = {
      id: createFlashcardId("deck"),
      title,
      description: "",
      subject,
      tags: [],
      coverStyle: {
        color: newDeckColor,
        pattern: "grid",
        subjectLabel: subject,
      },
      defaultStudyDirection: "front-to-back",
      dailyNewLimit: store.preferences.dailyNewLimit,
      favorite: false,
      createdAt: now,
      updatedAt: now,
    };

    setStore((prev) => ({
      ...prev,
      decks: [deck, ...prev.decks],
    }));
    setActiveDeckId(deck.id);
    setNewDeckTitle("");
    setNewDeckSubject("");
    setView("editor");
    trackToolUsed("flashcard-maker");
    showSnackbar(c.createdDeck.replace("{title}", deck.title), "success");
  };

  const handleLoadTemplate = (templateId: string) => {
    const template = templates.find((t) => t.id === templateId);
    if (!template) return;
    const { deck, cards } = instantiateTemplateDeck(template);
    const reviewItems = ensureReviewItemsForCards(cards, [], deck.defaultStudyDirection);
    setStore((prev) => ({
      ...prev,
      decks: [deck, ...prev.decks],
      cards: [...prev.cards, ...cards],
      reviewItems: [...prev.reviewItems, ...reviewItems],
    }));
    setActiveDeckId(deck.id);
    openWorkspace("study");
    trackToolUsed("flashcard-maker");
    showSnackbar(
      c.loadedTemplate
        .replace("{title}", deck.title)
        .replace("{n}", String(cards.length)),
      "success"
    );
  };

  const handleUpdateDeck = (nextDeck: Deck) => {
    setStore((prev) => {
      const deckCards = prev.cards.filter((c) => c.deckId === nextDeck.id);
      const extraReviewItems = ensureReviewItemsForCards(
        deckCards,
        prev.reviewItems,
        nextDeck.defaultStudyDirection
      );
      return {
        ...prev,
        decks: prev.decks.map((d) => (d.id === nextDeck.id ? nextDeck : d)),
        reviewItems:
          extraReviewItems.length > 0
            ? [...prev.reviewItems, ...extraReviewItems]
            : prev.reviewItems,
      };
    });
  };

  const handleDuplicateDeck = (deck: Deck) => {
    const now = Date.now();
    const newDeckId = createFlashcardId("deck");
    const clonedDeck: Deck = {
      ...deck,
      id: newDeckId,
      title: `${deck.title} (${c.copySuffix})`,
      favorite: false,
      createdAt: now,
      updatedAt: now,
    };
    const sourceCards = store.cards.filter((c) => c.deckId === deck.id);
    const clonedCards: Flashcard[] = sourceCards.map((c) => ({
      ...c,
      id: createFlashcardId("card"),
      deckId: newDeckId,
      createdAt: now,
      updatedAt: now,
    }));
    const clonedItems = ensureReviewItemsForCards(
      clonedCards,
      [],
      clonedDeck.defaultStudyDirection
    );
    setStore((prev) => ({
      ...prev,
      decks: [clonedDeck, ...prev.decks],
      cards: [...prev.cards, ...clonedCards],
      reviewItems: [...prev.reviewItems, ...clonedItems],
    }));
    setActiveDeckId(newDeckId);
    showSnackbar(c.duplicatedDeck.replace("{title}", deck.title), "success");
  };

  const handleDeleteDeck = (deckId: string) => {
    const target = store.decks.find((d) => d.id === deckId);
    if (activeDeckId === deckId) setActiveDeckId(null);
    setStore((prev) => ({
      ...prev,
      decks: prev.decks.filter((d) => d.id !== deckId),
      cards: prev.cards.filter((c) => c.deckId !== deckId),
      reviewItems: prev.reviewItems.filter((r) => r.deckId !== deckId),
      reviewLogs: prev.reviewLogs.filter((l) => l.deckId !== deckId),
    }));
    if (target) {
      showSnackbar(c.deletedDeck.replace("{title}", target.title), "info");
    }
  };

  const handleAddCards = (newCards: Flashcard[]) => {
    if (!activeDeck || newCards.length === 0) return;
    setStore((prev) => {
      const additions = ensureReviewItemsForCards(
        newCards,
        prev.reviewItems,
        activeDeck.defaultStudyDirection
      );
      return {
        ...prev,
        decks: prev.decks.map((d) =>
          d.id === activeDeck.id ? { ...d, updatedAt: Date.now() } : d
        ),
        cards: [...prev.cards, ...newCards],
        reviewItems: [...prev.reviewItems, ...additions],
      };
    });
    trackToolUsed("flashcard-maker");
  };

  const handleUpdateCard = (nextCard: Flashcard) => {
    setStore((prev) => ({
      ...prev,
      cards: prev.cards.map((c) => (c.id === nextCard.id ? nextCard : c)),
    }));
  };

  const handleDeleteCard = (cardId: string) => {
    setStore((prev) => ({
      ...prev,
      cards: prev.cards.filter((c) => c.id !== cardId),
      reviewItems: prev.reviewItems.filter((r) => r.cardId !== cardId),
    }));
  };

  const handleAssessCard = (
    item: ReviewItem,
    rating: ReviewRating,
    updateSchedule: boolean
  ) => {
    const now = Date.now();
    if (!updateSchedule) {
      return;
    }
    const nextItem = scheduleNextReview(item, rating, now);
    const log: ReviewLog = {
      id: createFlashcardId("log"),
      reviewItemId: item.id,
      deckId: item.deckId,
      rating,
      reviewedAt: now,
      previousState: item.schedulingState,
      resultingState: nextItem.schedulingState,
    };
    setStore((prev) => ({
      ...prev,
      reviewItems: prev.reviewItems.some((r) => r.id === item.id)
        ? prev.reviewItems.map((r) => (r.id === item.id ? nextItem : r))
        : [...prev.reviewItems, nextItem],
      reviewLogs: [...prev.reviewLogs.slice(-1999), log],
    }));
    trackToolUsed("flashcard-maker");
  };

  const handleToggleBookmark = (cardId: string) => {
    setStore((prev) => ({
      ...prev,
      cards: prev.cards.map((c) =>
        c.id === cardId ? { ...c, bookmarked: !c.bookmarked } : c
      ),
    }));
  };

  const handleAddExamPlan = (e: React.FormEvent) => {
    e.preventDefault();
    if (!examTitle.trim() || !activeDeck) {
      showSnackbar(c.selectDeckAndExam, "error");
      return;
    }
    const daysLeft = Math.max(
      1,
      Math.ceil((new Date(examDate).getTime() - Date.now()) / (24 * 60 * 60 * 1000))
    );
    const cardCount = activeDeckCards.length;
    const plan: ExamPlan = {
      id: createFlashcardId("exam"),
      title: examTitle.trim(),
      examDate,
      deckIds: [activeDeck.id],
      dailyMinutesAvailable: 30,
      targetNewPerDay: Math.max(5, Math.ceil(cardCount / daysLeft)),
      targetReviewsPerDay: Math.max(15, Math.ceil((cardCount * 2) / daysLeft)),
    };
    setStore((prev) => ({
      ...prev,
      examPlans: [plan, ...prev.examPlans],
    }));
    setExamTitle("");
    showSnackbar(c.addedExamTarget.replace("{title}", plan.title), "success");
  };

  const handleExportAllJson = () => {
    const json = JSON.stringify(
      {
        version: 1,
        exportedAt: new Date().toISOString(),
        decks: store.decks,
        cards: store.cards,
        reviewItems: store.reviewItems,
        reviewLogs: store.reviewLogs,
        examPlans: store.examPlans,
        preferences: store.preferences,
      },
      null,
      2
    );
    downloadBlob(
      new Blob([json], { type: "application/json;charset=utf-8" }),
      "ramupod-flashcards-backup.json"
    );
    trackToolUsed("flashcard-maker");
    showSnackbar(c.exportedBackup, "success");
  };

  const importJsonBackup = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const migrated = migrateFlashcardStore(parsed);
      if (!migrated || migrated.decks.length === 0) {
        showSnackbar(c.noDecksInBackup, "error");
        return;
      }
      setStore((prev) => {
        const existingDeckIds = new Set(prev.decks.map((d) => d.id));
        const existingCardIds = new Set(prev.cards.map((c) => c.id));
        const newDecks = migrated.decks.filter((d) => !existingDeckIds.has(d.id));
        const newCards = migrated.cards.filter((c) => !existingCardIds.has(c.id));
        const combinedItems = ensureReviewItemsForCards(
          newCards,
          [...prev.reviewItems, ...migrated.reviewItems],
          "front-to-back"
        );
        return {
          ...prev,
          decks: [...newDecks, ...prev.decks],
          cards: [...prev.cards, ...newCards],
          reviewItems: [
            ...prev.reviewItems,
            ...migrated.reviewItems.filter((r) => !existingCardIds.has(r.cardId)),
            ...combinedItems,
          ],
        };
      });
      showSnackbar(
        c.importedDecks.replace("{n}", String(migrated.decks.length)),
        "success"
      );
    } catch {
      showSnackbar(c.invalidBackup, "error");
    }
  };

  function handleImportJsonBackup(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (file) void importJsonBackup(file);
  }

  const handleClearAllData = async () => {
    await saveQueue.current;
    await clearFlashcardStore();
    const empty = createEmptyFlashcardStore();
    setStore(empty);
    setActiveDeckId(null);
    setView("decks");
    showSnackbar(c.clearedAllData, "info");
  };

  const [incomingCards, setIncomingCards] = useState<File>();
  const reviewDeckId = view === "editor" ? activeDeck?.id : undefined;
  const stagedFile = useMemo(
    () => (incomingCards && reviewDeckId ? stageToolFile(incomingCards) : undefined),
    [incomingCards, reviewDeckId]
  );
  useToolFile("flashcard-maker", (file, mode) => {
    if (mode === "backup") {
      openWorkspace("progress");
      void importJsonBackup(file);
    } else {
      setIncomingCards(file);
      if (activeDeck) openWorkspace("editor");
      else {
        openWorkspace("decks");
        setNewDeckTitle(file.name.replace(/\.[^.]+$/, ""));
        showSnackbar(t.common.chooseFileDestination);
      }
    }
  });

  const getDeckStats = (deck: Deck) => {
    const cards = store.cards.filter((c) => c.deckId === deck.id);
    const items = store.reviewItems.filter((r) => r.deckId === deck.id);
    const dueCount = items.filter(
      (r) => r.schedulingState !== "new" && r.nextReviewAt <= nowTs
    ).length;
    const masteredCount = items.filter(
      (r) => r.schedulingState === "review" && r.intervalDays >= 21
    ).length;
    return {
      cardCount: cards.length,
      dueCount,
      masteredPercent:
        items.length > 0 ? Math.round((masteredCount / items.length) * 100) : 0,
    };
  };

  const navOptions: { value: WorkspaceTab; label: string }[] = [
    {
      value: "decks",
      label: c.navDecks.replace(
        "{n}",
        String(store.decks.filter((d) => !d.archivedAt).length)
      ),
    },
    { value: "editor", label: c.navEditor },
    { value: "study", label: c.navStudy },
    { value: "test", label: c.navQuiz },
    { value: "progress", label: c.navProgressPrint },
  ];

  if (!inWorkspace) {
    return (
      <>
        <div
          className={`workspace-page page-width ${styles.workspace}`}
          ref={workspaceRef}
          tabIndex={-1}
        >
          <FlashcardHero
            example={templates[0]}
            hasDecks={store.decks.length > 0}
            loading={!hydrated}
            onOpenLibrary={() => openWorkspace()}
            onTryExample={() => handleLoadTemplate(templates[0].id)}
          />
          <FlashcardGuide />
        </div>
        {children}
      </>
    );
  }

  const workspaceClass = `workspace-page page-width ${styles.workspace} ${styles.workspaceFull}`;
  if (!hydrated) {
    return (
      <div className={workspaceClass} ref={workspaceRef} tabIndex={-1}>
        <Alert variant="info">{landing.loading}</Alert>
      </div>
    );
  }

  return (
    <div
      className={workspaceClass}
      ref={workspaceRef}
      tabIndex={-1}
      role="region"
      aria-label={landing.workspaceAria}
    >
      {/* Main Navigation Toolbar */}
      <div className={styles.toolbar}>
        <SegmentedTabs<WorkspaceTab>
          value={view === "review" ? "study" : view}
          ariaLabel={landing.workspaceAria}
          mobileSize="xs"
          onChange={(val) => {
            setEditingCardId(undefined);
            if (val === "study" && (view === "study" || view === "review")) return;
            setView(val === "study" ? "review" : val);
          }}
          options={navOptions}
        />

        {activeDeck && (
          <CustomSelect
            variant="basic"
            className={styles.deckPicker}
            ariaLabel={landing.activeDeck}
            value={activeDeck.id}
            onChange={(id) => {
              setEditingCardId(undefined);
              setActiveDeckId(id);
            }}
            options={store.decks.map((deck) => ({ value: deck.id, label: deck.title }))}
          />
        )}
      </div>

      {/* VIEW 1: MY DECKS */}
      {view === "decks" && (
        <>
          <section className={styles.panel}>
            <div className={styles.panelHeader}>
              <h2 className={styles.panelTitle}>
                <span
                  className={styles.geoSquare}
                  style={{ background: "var(--palette-orange)" }}
                />
                {c.quickCreateDeck}
              </h2>
            </div>

            <form onSubmit={handleCreateDeck} className={styles.createDeckForm}>
              <div className={styles.field}>
                <TextField
                  variant="basic"
                  className={styles.input}
                  value={newDeckTitle}
                  onChange={(e) => setNewDeckTitle(e.target.value)}
                  placeholder={c.deckTitlePlaceholder}
                  label={c.deckTitle}
                />
              </div>

              <div className={styles.field}>
                <TextField
                  variant="basic"
                  className={styles.input}
                  value={newDeckSubject}
                  onChange={(e) => setNewDeckSubject(e.target.value)}
                  placeholder={c.subjectPlaceholder}
                  label={c.subject}
                />
              </div>

              <div className={styles.field}>
                <span className={styles.label}>{c.color}</span>
                <div className={styles.toolbarGroup}>
                  {DECK_COLORS.map((color) => (
                    <ActionButton
                      key={color}
                      size="sm"
                      iconOnly
                      className={styles.swatch}
                      onClick={() => setNewDeckColor(color)}
                      aria-label={c.selectColorAria.replace("{color}", color)}
                      aria-pressed={newDeckColor === color}
                      style={{ background: color, color: "var(--ink)" }}
                    >
                      {newDeckColor === color && <Check aria-hidden="true" />}
                    </ActionButton>
                  ))}
                </div>
              </div>

              <ActionButton type="submit" variant="primary">
                <FolderPlus size={16} /> {c.createDeckBtn}
              </ActionButton>
            </form>
          </section>

          <section className={styles.panel}>
            <div className={styles.panelHeader}>
              <h2 className={styles.panelTitle}>
                <span
                  className={styles.geoSquare}
                  style={{ background: "var(--palette-lilac)" }}
                />
                {c.myDecks}
              </h2>
              <div className={styles.toolbarGroup}>
                <div style={{ position: "relative" }}>
                  <Search
                    size={15}
                    style={{
                      position: "absolute",
                      left: "10px",
                      top: "50%",
                      transform: "translateY(-50%)",
                      opacity: 0.6,
                    }}
                  />
                  <TextField
                    variant="basic"
                    className={styles.input}
                    style={{ paddingLeft: "32px" }}
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={c.searchPlaceholder}
                    standalone
                    aria-label={c.searchPlaceholder}
                  />
                </div>
                <label className={styles.checkboxLabel}>
                  <Checkbox
                    checked={showArchived}
                    onChange={(e) => setShowArchived(e.target.checked)}
                  />
                  {c.showArchived}
                </label>
              </div>
            </div>

            {filteredDecks.length === 0 ? (
              <div
                style={{
                  padding: "1.5rem",
                  border: "1px dashed var(--outline)",
                  borderRadius: "14px",
                  textAlign: "center",
                }}
              >
                <p style={{ margin: "0 0 0.5rem", fontWeight: 700 }}>{c.emptyDecksMsg}</p>
              </div>
            ) : (
              <div className={styles.deckGrid}>
                {filteredDecks.map((deck) => {
                  const stats = getDeckStats(deck);
                  const isSelected = activeDeck?.id === deck.id;
                  return (
                    <article
                      key={deck.id}
                      className={styles.deckCard}
                      data-selected={isSelected || undefined}
                    >
                      <div
                        className={styles.deckCover}
                        style={{ background: deck.coverStyle.color }}
                      >
                        <span className={styles.deckSubjectPill}>{deck.subject}</span>
                        <div style={{ display: "flex", gap: "0.35rem" }}>
                          <ActionButton
                            size="sm"
                            iconOnly
                            aria-label={c.favoriteDeckAria}
                            onClick={() =>
                              handleUpdateDeck({
                                ...deck,
                                favorite: !deck.favorite,
                              })
                            }
                          >
                            <Star
                              size={15}
                              fill={deck.favorite ? "currentColor" : "none"}
                            />
                          </ActionButton>
                          <ActionButton
                            size="sm"
                            iconOnly
                            aria-label={c.duplicateDeckAria}
                            onClick={() => handleDuplicateDeck(deck)}
                          >
                            <Copy size={15} />
                          </ActionButton>
                          <ActionButton
                            size="sm"
                            iconOnly
                            aria-label={
                              deck.archivedAt ? c.unarchiveDeckAria : c.archiveDeckAria
                            }
                            onClick={() =>
                              handleUpdateDeck({
                                ...deck,
                                archivedAt: deck.archivedAt ? undefined : Date.now(),
                              })
                            }
                          >
                            <Archive size={15} />
                          </ActionButton>
                          <ActionButton
                            size="sm"
                            iconOnly
                            dangerHover
                            aria-label={c.deleteDeckAria}
                            onClick={() => handleDeleteDeck(deck.id)}
                          >
                            <Trash2 size={15} />
                          </ActionButton>
                        </div>
                      </div>

                      <div className={styles.deckBody}>
                        <h3 className={styles.deckTitle}>{deck.title}</h3>
                        <p className={styles.deckDesc}>
                          {c.deckMeta
                            .replace("{cards}", String(stats.cardCount))
                            .replace("{due}", String(stats.dueCount))
                            .replace("{pct}", String(stats.masteredPercent))}
                        </p>
                        <div className={styles.progressTrack} style={{ height: "8px" }}>
                          <div
                            className={styles.progressFill}
                            style={{ width: `${stats.masteredPercent}%` }}
                          />
                        </div>

                        <div
                          style={{
                            display: "flex",
                            flexWrap: "wrap",
                            gap: "0.45rem",
                            marginTop: "0.35rem",
                          }}
                        >
                          <ActionButton
                            size="sm"
                            variant="primary"
                            onClick={() => {
                              setActiveDeckId(deck.id);
                              setView("study");
                            }}
                          >
                            <Play size={14} /> {c.studyBtn}
                          </ActionButton>
                          <ActionButton
                            size="sm"
                            variant="secondary"
                            onClick={() => {
                              setActiveDeckId(deck.id);
                              setView("editor");
                            }}
                          >
                            <Edit3 size={14} /> {c.editBtn}
                          </ActionButton>
                          <ActionButton
                            size="sm"
                            variant="secondary"
                            onClick={() => {
                              setActiveDeckId(deck.id);
                              setView("test");
                            }}
                          >
                            <Target size={14} /> {c.quizBtn}
                          </ActionButton>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          <section className={styles.panel}>
            <div className={styles.panelHeader}>
              <h2 className={styles.panelTitle}>
                <span
                  className={styles.geoSquare}
                  style={{ background: "var(--palette-orange)" }}
                />
                {c.starterTemplates}
              </h2>
            </div>
            <div className={styles.deckGrid}>
              {templates.map((tpl) => (
                <article key={tpl.id} className={styles.deckCard}>
                  <div
                    className={styles.deckCover}
                    style={{ background: tpl.coverColor }}
                  >
                    <span className={styles.deckSubjectPill}>{tpl.subject}</span>
                    <span
                      style={{
                        fontSize: "0.78rem",
                        fontWeight: 800,
                        color: "var(--ink)",
                      }}
                    >
                      {c.cardsCount.replace("{n}", String(tpl.cards.length))}
                    </span>
                  </div>
                  <div className={styles.deckBody}>
                    <h3 className={styles.deckTitle}>{tpl.title}</h3>
                    <p className={styles.deckDesc}>{tpl.description}</p>
                    <ActionButton
                      size="sm"
                      variant="secondary"
                      onClick={() => handleLoadTemplate(tpl.id)}
                    >
                      <Layers size={14} /> {c.addTemplateDeck}
                    </ActionButton>
                  </div>
                </article>
              ))}
            </div>
          </section>
        </>
      )}

      {/* VIEW 2: EDITOR */}
      {view === "editor" &&
        (activeDeck ? (
          <FlashcardEditor
            stagedFile={stagedFile}
            onBulkImport={() => setIncomingCards(undefined)}
            key={activeDeck.id}
            initialCardId={editingCardId}
            deck={activeDeck}
            cards={activeDeckCards}
            onUpdateDeck={handleUpdateDeck}
            onAddCards={handleAddCards}
            onUpdateCard={handleUpdateCard}
            onDeleteCard={handleDeleteCard}
            onStartStudy={() => setView("study")}
            onNotify={showSnackbar}
          />
        ) : (
          <div className={styles.panel}>
            <p>{c.needDeckForEditor}</p>
            <ActionButton variant="primary" onClick={() => setView("decks")}>
              {c.goToDecks}
            </ActionButton>
          </div>
        ))}

      {/* VIEW 3 & 4: STUDY & SPACED REVIEW */}
      {(view === "study" || view === "review") &&
        (activeDeck ? (
          <StudySession
            key={`${activeDeck.id}-${view}`}
            deck={activeDeck}
            cards={activeDeckCards}
            reviewItems={activeDeckReviewItems}
            dailyNewLimit={store.preferences.dailyNewLimit}
            simpleMode={store.preferences.simpleAssessmentMode}
            shortcutsEnabled={store.preferences.keyboardShortcuts}
            initialStudyMode={view === "review" ? "spaced" : "free"}
            onAssessCard={handleAssessCard}
            onToggleBookmark={handleToggleBookmark}
            onEditCard={(id) => {
              setEditingCardId(id);
              setView("editor");
            }}
            onExit={() => setView("decks")}
          />
        ) : (
          <div className={styles.panel}>
            <p>{c.needDeckForStudy}</p>
            <ActionButton variant="primary" onClick={() => setView("decks")}>
              {c.browseDecks}
            </ActionButton>
          </div>
        ))}

      {/* VIEW 5: TEST & QUIZ */}
      {view === "test" &&
        (activeDeck ? (
          <TestMode key={activeDeck.id} deck={activeDeck} cards={activeDeckCards} />
        ) : (
          <div className={styles.panel}>
            <p>{c.needDeckForQuiz}</p>
            <ActionButton variant="primary" onClick={() => setView("decks")}>
              {c.browseDecks}
            </ActionButton>
          </div>
        ))}

      {/* VIEW 6: PROGRESS, EXAM PLANNER & PRINT STUDIO */}
      {view === "progress" && (
        <>
          <section className={styles.panel}>
            <div className={styles.panelHeader}>
              <h2 className={styles.panelTitle}>
                <span
                  className={styles.geoSquare}
                  style={{ background: "var(--palette-lilac)" }}
                />
                {c.progressTitle}
              </h2>
              <div className={styles.toolbarGroup}>
                <ActionButton size="sm" variant="secondary" onClick={handleExportAllJson}>
                  <Download size={15} /> {c.backupJson}
                </ActionButton>
                <ActionButton
                  size="sm"
                  variant="secondary"
                  onClick={() => backupInputRef.current?.click()}
                >
                  <Upload size={15} /> {c.restoreJson}
                </ActionButton>
                <input
                  ref={backupInputRef}
                  type="file"
                  accept=".json"
                  style={{ display: "none" }}
                  onChange={handleImportJsonBackup}
                />
                <ActionButton size="sm" dangerHover onClick={handleClearAllData}>
                  <Trash2 size={15} /> {c.clearLocalData}
                </ActionButton>
              </div>
            </div>

            <div className={styles.grid3} style={{ marginBottom: "1rem" }}>
              <div className={styles.statCard}>
                <span className={styles.statLabel}>{c.totalCardsDecks}</span>
                <span className={styles.statValue}>
                  {progressSummary.totalCards} / {progressSummary.totalDecks}
                </span>
              </div>
              <div className={styles.statCard}>
                <span className={styles.statLabel}>{c.dueTodayNext7}</span>
                <span className={styles.statValue}>
                  {progressSummary.dueToday} / {progressSummary.dueNext7Days}
                </span>
              </div>
              <div className={styles.statCard}>
                <span className={styles.statLabel}>{c.recentRecallRate}</span>
                <span className={styles.statValue}>
                  {progressSummary.recentRecallSuccessRate !== null
                    ? `${progressSummary.recentRecallSuccessRate}%`
                    : "-"}
                </span>
              </div>
            </div>

            <div className={styles.grid2}>
              <div
                style={{
                  border: "1px solid var(--outline)",
                  borderRadius: "14px",
                  padding: "1rem",
                  background: "var(--surface)",
                }}
              >
                <h3
                  style={{ margin: "0 0 0.75rem", fontSize: "0.95rem", fontWeight: 800 }}
                >
                  {c.memoryStateDist}
                </h3>
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(4, 1fr)",
                    gap: "0.5rem",
                  }}
                >
                  <div className={styles.statCard}>
                    <span className={styles.statLabel}>{c.stateNew}</span>
                    <span className={styles.statValue}>
                      {progressSummary.stateDistribution.new}
                    </span>
                  </div>
                  <div className={styles.statCard}>
                    <span className={styles.statLabel}>{c.stateLearning}</span>
                    <span className={styles.statValue}>
                      {progressSummary.stateDistribution.learning}
                    </span>
                  </div>
                  <div className={styles.statCard}>
                    <span className={styles.statLabel}>{c.stateReview}</span>
                    <span className={styles.statValue}>
                      {progressSummary.stateDistribution.review}
                    </span>
                  </div>
                  <div className={styles.statCard}>
                    <span className={styles.statLabel}>{c.stateRelearning}</span>
                    <span className={styles.statValue}>
                      {progressSummary.stateDistribution.relearning}
                    </span>
                  </div>
                </div>
              </div>

              <div
                style={{
                  border: "1px solid var(--outline)",
                  borderRadius: "14px",
                  padding: "1rem",
                  background: "var(--surface)",
                }}
              >
                <h3
                  style={{ margin: "0 0 0.75rem", fontSize: "0.95rem", fontWeight: 800 }}
                >
                  {c.last14Days}
                </h3>
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(14, minmax(0, 1fr))",
                    gap: "4px",
                    alignItems: "end",
                    height: "78px",
                  }}
                >
                  {progressSummary.dailyActivityLast14Days.map((day) => {
                    const max = Math.max(
                      1,
                      ...progressSummary.dailyActivityLast14Days.map((d) => d.count)
                    );
                    const pct = Math.max(10, Math.round((day.count / max) * 100));
                    return (
                      <div
                        key={day.dateKey}
                        title={c.reviewsTooltip
                          .replace("{dateKey}", day.dateKey)
                          .replace("{count}", String(day.count))}
                        style={{
                          height: `${pct}%`,
                          borderRadius: "4px",
                          background:
                            day.count > 0
                              ? "var(--palette-green)"
                              : "var(--surface-inset)",
                          border: "1px solid var(--outline)",
                        }}
                      />
                    );
                  })}
                </div>
              </div>
            </div>
          </section>

          <section className={styles.panel}>
            <div className={styles.panelHeader}>
              <h2 className={styles.panelTitle}>
                <span
                  className={styles.geoSquare}
                  style={{ background: "var(--palette-lilac)" }}
                />
                {c.prefsAndExamTitle}
              </h2>
            </div>

            <div className={styles.grid2}>
              <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
                <div className={styles.field}>
                  <TextField
                    variant="basic"
                    type="number"
                    label={c.dailyNewLimit}
                    value={store.preferences.dailyNewLimit}
                    min={5}
                    max={200}
                    step={5}
                    onChange={(e) => {
                      const val = Number(e.target.value) || 20;
                      setStore((prev) => ({
                        ...prev,
                        preferences: { ...prev.preferences, dailyNewLimit: val },
                      }));
                    }}
                  />
                </div>
                <label className={styles.checkboxLabel}>
                  <Checkbox
                    checked={store.preferences.simpleAssessmentMode}
                    onChange={(e) => {
                      const checked = e.target.checked;
                      setStore((prev) => ({
                        ...prev,
                        preferences: {
                          ...prev.preferences,
                          simpleAssessmentMode: checked,
                        },
                      }));
                    }}
                  />
                  {c.simpleRecallButtons}
                </label>
                <label className={styles.checkboxLabel}>
                  <Checkbox
                    checked={store.preferences.keyboardShortcuts}
                    onChange={(e) => {
                      const checked = e.target.checked;
                      setStore((prev) => ({
                        ...prev,
                        preferences: {
                          ...prev.preferences,
                          keyboardShortcuts: checked,
                        },
                      }));
                    }}
                  />
                  {c.enableShortcuts}
                </label>
              </div>

              <form
                onSubmit={handleAddExamPlan}
                style={{ display: "flex", flexDirection: "column", gap: "0.7rem" }}
              >
                <div className={styles.grid2}>
                  <div className={styles.field}>
                    <TextField
                      variant="basic"
                      className={styles.input}
                      value={examTitle}
                      onChange={(e) => setExamTitle(e.target.value)}
                      placeholder={c.examNamePlaceholder}
                      label={c.examNameLabel}
                    />
                  </div>
                  <div className={styles.field}>
                    <DatePicker
                      variant="basic"
                      value={examDate}
                      onChange={(value) => setExamDate(value)}
                      label={c.examDateLabel}
                      locale={locale}
                    />
                  </div>
                </div>
                <ActionButton type="submit" variant="secondary" disabled={!activeDeck}>
                  <Calendar size={15} />{" "}
                  {c.planDailyPace.replace(
                    "{title}",
                    activeDeck ? activeDeck.title : c.deckFallback
                  )}
                </ActionButton>

                {store.examPlans.slice(0, 3).map((plan) => (
                  <div
                    key={plan.id}
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      padding: "0.55rem 0.75rem",
                      border: "1px solid var(--outline)",
                      borderRadius: "10px",
                      fontSize: "0.84rem",
                    }}
                  >
                    <span>
                      <strong>{plan.title}</strong>{" "}
                      {c.examPlanSummary
                        .replace("{date}", plan.examDate)
                        .replace("{nNew}", String(plan.targetNewPerDay))
                        .replace("{nRev}", String(plan.targetReviewsPerDay))}
                    </span>
                    <ActionButton
                      size="sm"
                      iconOnly
                      dangerHover
                      aria-label={c.removeExamPlanAria}
                      onClick={() =>
                        setStore((prev) => ({
                          ...prev,
                          examPlans: prev.examPlans.filter((p) => p.id !== plan.id),
                        }))
                      }
                    >
                      <Trash2 size={14} />
                    </ActionButton>
                  </div>
                ))}
              </form>
            </div>
          </section>

          {activeDeck && (
            <PrintStudio
              deck={activeDeck}
              cards={activeDeckCards}
              onNotify={showSnackbar}
            />
          )}
        </>
      )}

      {saveFailed && <Alert variant="warning">{landing.saveFailed}</Alert>}
      <Snackbar snackbar={snackbar} onDismiss={dismissSnackbar} />
    </div>
  );
}
