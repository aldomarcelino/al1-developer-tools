"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Archive,
  BarChart3,
  BookOpen,
  Calendar,
  Copy,
  Download,
  Edit3,
  FolderPlus,
  Layers,
  Play,
  Plus,
  Search,
  Sparkles,
  Star,
  Target,
  Trash2,
  Upload,
} from "lucide-react";
import { computeLearningProgress } from "../lib/analytics";
import {
  createInitialReviewItem,
  scheduleNextReview,
} from "../lib/scheduler";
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
import { FlashcardGuide } from "./flashcard-guide";
import { PrintStudio } from "./print-studio";
import { StudySession } from "./study-session";
import { TestMode } from "./test-mode";
import { trackToolUsed } from "@/lib/browser/analytics";
import { downloadBlob } from "@/lib/browser/download";
import { ActionButton } from "@/components/ui/action-button";
import { Checkbox } from "@/components/ui/checkbox";
import { NumberInput } from "@/components/ui/number-input";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { Snackbar } from "@/components/ui/snackbar";
import { useSnackbar } from "@/hooks/use-snackbar";
import { useI18n } from "@/lib/i18n/context";
import styles from "../styles.module.css";

const copyByLocale = {
  en: {
    enterDeckTitle: "Enter a deck title first.",
    generalStudy: "General Study",
    createdDeck: (title: string) => `Created deck "${title}".`,
    loadedTemplate: (title: string, n: number) => `Loaded "${title}" (${n} cards).`,
    copySuffix: "Copy",
    duplicatedDeck: (title: string) => `Duplicated "${title}".`,
    deletedDeck: (title: string) => `Deleted "${title}".`,
    selectDeckAndExam: "Select a deck and enter an exam name.",
    addedExamTarget: (title: string) => `Added exam target "${title}".`,
    exportedBackup: "Exported full flashcard JSON backup.",
    noDecksInBackup: "No decks found in backup file.",
    importedDecks: (n: number) => `Imported ${n} deck(s).`,
    invalidBackup: "Invalid JSON backup file.",
    clearedAllData: "Cleared all local flashcard data.",
    navDecks: (n: number) => `Decks (${n})`,
    navEditor: "Editor",
    navStudy: "Study",
    navReview: (n: number) => `Review (${n})`,
    navQuiz: "Quiz",
    navProgressPrint: "Progress & Print",
    heroAria: "Flashcard Maker overview",
    tagline: "Flip. Recall. Remember.",
    heroTitle: "Flashcard Maker",
    heroDesc:
      "Create tactile decks, drill active recall with deterministic SM-2 spaced repetition, test yourself with quizzes, and export duplex printable PDFs — all stored privately in your browser.",
    reviewDue: (n: number) => `Review Due (${n})`,
    startStudying: "Start Studying",
    editDeckTitleBtn: (title: string) => `Edit "${title}"`,
    createFirstDeck: "Create First Deck",
    activeRecall: "Active Recall",
    readyToFlip: "Ready to Flip?",
    heroStats: (cards: number, due: number) => `${cards} cards · ${due} due today`,
    activeBadge: (title: string, count: number) => `Active: ${title} (${count})`,
    quickCreateDeck: "Quick Create Deck",
    deckTitle: "Deck Title",
    deckTitlePlaceholder: "e.g., Basic Anatomy, JLPT N5 Verbs, React Hooks",
    subject: "Subject",
    subjectPlaceholder: "e.g., Biology, Japanese, CS",
    color: "Color",
    selectColorAria: (color: string) => `Select color ${color}`,
    createDeckBtn: "Create Deck",
    myDecks: "My Decks",
    searchPlaceholder: "Search decks or subjects...",
    showArchived: "Show archived",
    emptyDecksMsg: "No decks yet. Create one above or load a starter deck below.",
    favoriteDeckAria: "Favorite deck",
    duplicateDeckAria: "Duplicate deck",
    unarchiveDeckAria: "Unarchive deck",
    archiveDeckAria: "Archive deck",
    deleteDeckAria: "Delete deck",
    deckMeta: (cards: number, due: number, pct: number) =>
      `${cards} cards · ${due} due · ${pct}% mastered`,
    studyBtn: "Study",
    editBtn: "Edit",
    quizBtn: "Quiz",
    starterTemplates: "Starter Templates (1-Click Load)",
    cardsCount: (n: number) => `${n} cards`,
    addTemplateDeck: "Add Template Deck",
    needDeckForEditor: "Create or select a deck first to add flashcards.",
    goToDecks: "Go to Decks",
    needDeckForStudy: "Select or create a deck to start studying.",
    browseDecks: "Browse Decks",
    needDeckForQuiz: "Select or create a deck to start a quiz.",
    progressTitle: "Learning Progress & Forecast",
    backupJson: "Backup JSON",
    restoreJson: "Restore JSON",
    clearLocalData: "Clear Local Data",
    totalCardsDecks: "Total Cards / Decks",
    dueTodayNext7: "Due Today / Next 7 Days",
    recentRecallRate: "Recent Recall Rate",
    memoryStateDist: "Memory State Distribution",
    stateNew: "New",
    stateLearning: "Learning",
    stateReview: "Review",
    stateRelearning: "Relearning",
    last14Days: "Last 14 Days Activity",
    reviewsTooltip: (dateKey: string, count: number) => `${dateKey}: ${count} reviews`,
    prefsAndExamTitle: "Study Preferences & Exam Prep Planner",
    dailyNewLimit: "Daily New Cards Limit",
    simpleRecallButtons: "Simple recall buttons (Still Learning / Got It)",
    enableShortcuts: "Enable study keyboard shortcuts (Space, 1-4, Arrows)",
    examNameLabel: "Exam / Test Name",
    examNamePlaceholder: "e.g., Cell Biology Final",
    examDateLabel: "Exam Date",
    planDailyPace: (title: string) => `Plan Daily Pace for ${title}`,
    deckFallback: "Deck",
    examPlanSummary: (date: string, nNew: number, nRev: number) =>
      `(${date}) — ${nNew} new/day, ${nRev} reviews/day`,
    removeExamPlanAria: "Remove exam plan",
    mobileNavAria: "Mobile navigation",
    mobileDecks: "Decks",
    mobileEdit: "Edit",
    mobileStudy: "Study",
    mobileQuiz: "Quiz",
    mobilePrint: "Print",
  },
  id: {
    enterDeckTitle: "Masukkan judul dek terlebih dahulu.",
    generalStudy: "Belajar Umum",
    createdDeck: (title: string) => `Dek "${title}" berhasil dibuat.`,
    loadedTemplate: (title: string, n: number) => `Memuat "${title}" (${n} kartu).`,
    copySuffix: "Salinan",
    duplicatedDeck: (title: string) => `"${title}" berhasil diduplikat.`,
    deletedDeck: (title: string) => `"${title}" dihapus.`,
    selectDeckAndExam: "Pilih dek dan masukkan nama ujian.",
    addedExamTarget: (title: string) => `Target ujian "${title}" ditambahkan.`,
    exportedBackup: "Cadangan JSON seluruh flashcard diekspor.",
    noDecksInBackup: "Tidak ada dek yang ditemukan di file cadangan.",
    importedDecks: (n: number) => `Berhasil mengimpor ${n} dek.`,
    invalidBackup: "File cadangan JSON tidak valid.",
    clearedAllData: "Semua data flashcard lokal dibersihkan.",
    navDecks: (n: number) => `Dek (${n})`,
    navEditor: "Editor",
    navStudy: "Belajar",
    navReview: (n: number) => `Ulasan (${n})`,
    navQuiz: "Kuis",
    navProgressPrint: "Progres & Cetak",
    heroAria: "Ringkasan Pembuat Flashcard",
    tagline: "Balik. Ingat. Kuasai.",
    heroTitle: "Pembuat Flashcard",
    heroDesc:
      "Buat dek belajar interaktif, latih daya ingat aktif dengan penjadwalan SM-2 deterministik, uji diri lewat kuis, dan ekspor PDF siap cetak bolak-balik — semua tersimpan privat di browser Anda.",
    reviewDue: (n: number) => `Ulas Sekarang (${n})`,
    startStudying: "Mulai Belajar",
    editDeckTitleBtn: (title: string) => `Edit "${title}"`,
    createFirstDeck: "Buat Dek Pertama",
    activeRecall: "Ingatan Aktif",
    readyToFlip: "Siap Membalik Kartu?",
    heroStats: (cards: number, due: number) => `${cards} kartu · ${due} jatuh tempo hari ini`,
    activeBadge: (title: string, count: number) => `Aktif: ${title} (${count})`,
    quickCreateDeck: "Buat Dek Cepat",
    deckTitle: "Judul Dek",
    deckTitlePlaceholder: "mis., Anatomi Dasar, Kosakata JLPT N5, React Hooks",
    subject: "Mata Kuliah / Topik",
    subjectPlaceholder: "mis., Biologi, Bahasa Jepang, Pemrograman",
    color: "Warna",
    selectColorAria: (color: string) => `Pilih warna ${color}`,
    createDeckBtn: "Buat Dek",
    myDecks: "Dek Saya",
    searchPlaceholder: "Cari dek atau topik...",
    showArchived: "Tampilkan arsip",
    emptyDecksMsg: "Belum ada dek. Buat satu di atas atau muat templat pemula di bawah.",
    favoriteDeckAria: "Favoritkan dek",
    duplicateDeckAria: "Duplikat dek",
    unarchiveDeckAria: "Keluarkan dari arsip",
    archiveDeckAria: "Arsipkan dek",
    deleteDeckAria: "Hapus dek",
    deckMeta: (cards: number, due: number, pct: number) =>
      `${cards} kartu · ${due} jatuh tempo · ${pct}% dikuasai`,
    studyBtn: "Belajar",
    editBtn: "Edit",
    quizBtn: "Kuis",
    starterTemplates: "Templat Pemula (Muat Sekali Klik)",
    cardsCount: (n: number) => `${n} kartu`,
    addTemplateDeck: "Tambahkan Dek Templat",
    needDeckForEditor: "Buat atau pilih dek terlebih dahulu untuk menambah kartu.",
    goToDecks: "Ke Daftar Dek",
    needDeckForStudy: "Pilih atau buat dek untuk mulai belajar.",
    browseDecks: "Lihat Daftar Dek",
    needDeckForQuiz: "Pilih atau buat dek untuk memulai kuis.",
    progressTitle: "Progres Belajar & Perkiraan",
    backupJson: "Cadangkan JSON",
    restoreJson: "Pulihkan JSON",
    clearLocalData: "Hapus Data Lokal",
    totalCardsDecks: "Total Kartu / Dek",
    dueTodayNext7: "Jatuh Tempo Hari Ini / 7 Hari",
    recentRecallRate: "Tingkat Keberhasilan Terbaru",
    memoryStateDist: "Distribusi Status Memori",
    stateNew: "Baru",
    stateLearning: "Diproses",
    stateReview: "Ulasan",
    stateRelearning: "Ulang",
    last14Days: "Aktivitas 14 Hari Terakhir",
    reviewsTooltip: (dateKey: string, count: number) => `${dateKey}: ${count} ulasan`,
    prefsAndExamTitle: "Preferensi Belajar & Perencana Ujian",
    dailyNewLimit: "Batas Kartu Baru Harian",
    simpleRecallButtons: "Tombol penilaian sederhana (Masih Belajar / Sudah Paham)",
    enableShortcuts: "Aktifkan pintasan keyboard belajar (Spasi, 1-4, Panah)",
    examNameLabel: "Nama Ujian / Tes",
    examNamePlaceholder: "mis., UAS Biologi Sel",
    examDateLabel: "Tanggal Ujian",
    planDailyPace: (title: string) => `Atur Target Harian untuk ${title}`,
    deckFallback: "Dek",
    examPlanSummary: (date: string, nNew: number, nRev: number) =>
      `(${date}) — ${nNew} baru/hari, ${nRev} ulasan/hari`,
    removeExamPlanAria: "Hapus rencana ujian",
    mobileNavAria: "Navigasi seluler",
    mobileDecks: "Dek",
    mobileEdit: "Edit",
    mobileStudy: "Belajar",
    mobileQuiz: "Kuis",
    mobilePrint: "Cetak",
  },
} as const;

type WorkspaceView = "decks" | "editor" | "study" | "review" | "test" | "progress";

export function FlashcardWorkspace() {
  const { locale } = useI18n();
  const c = copyByLocale[locale];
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
    if (!hydrated) return;
    const timer = window.setTimeout(() => {
      saveFlashcardStore(store);
      setNowTs(Date.now());
    }, 180);
    return () => window.clearTimeout(timer);
  }, [store, hydrated]);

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

  const progressSummary = useMemo(
    () => computeLearningProgress(store),
    [store]
  );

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
    showSnackbar(c.createdDeck(deck.title), "success");
  };

  const handleLoadTemplate = (templateId: string) => {
    const template = EXAMPLE_DECK_TEMPLATES.find((t) => t.id === templateId);
    if (!template) return;
    const { deck, cards } = instantiateTemplateDeck(template);
    const reviewItems = ensureReviewItemsForCards(
      cards,
      [],
      deck.defaultStudyDirection
    );
    setStore((prev) => ({
      ...prev,
      decks: [deck, ...prev.decks],
      cards: [...prev.cards, ...cards],
      reviewItems: [...prev.reviewItems, ...reviewItems],
    }));
    setActiveDeckId(deck.id);
    setView("study");
    trackToolUsed("flashcard-maker");
    showSnackbar(c.loadedTemplate(deck.title, cards.length), "success");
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
    showSnackbar(c.duplicatedDeck(deck.title), "success");
  };

  const handleDeleteDeck = (deckId: string) => {
    const target = store.decks.find((d) => d.id === deckId);
    setStore((prev) => {
      const nextDecks = prev.decks.filter((d) => d.id !== deckId);
      if (activeDeckId === deckId) {
        setActiveDeckId(nextDecks[0]?.id ?? null);
      }
      return {
        ...prev,
        decks: nextDecks,
        cards: prev.cards.filter((c) => c.deckId !== deckId),
        reviewItems: prev.reviewItems.filter((r) => r.deckId !== deckId),
        reviewLogs: prev.reviewLogs.filter((l) => l.deckId !== deckId),
      };
    });
    if (target) {
      showSnackbar(c.deletedDeck(target.title), "info");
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
      reviewItems: prev.reviewItems.map((r) => (r.id === item.id ? nextItem : r)),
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
    showSnackbar(c.addedExamTarget(plan.title), "success");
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

  const handleImportJsonBackup = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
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
      showSnackbar(c.importedDecks(migrated.decks.length), "success");
    } catch {
      showSnackbar(c.invalidBackup, "error");
    } finally {
      e.target.value = "";
    }
  };

  const handleClearAllData = async () => {
    await clearFlashcardStore();
    const empty = createEmptyFlashcardStore();
    setStore(empty);
    setActiveDeckId(null);
    setView("decks");
    showSnackbar(c.clearedAllData, "info");
  };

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

  const navOptions = [
    { value: "decks", label: c.navDecks(store.decks.filter((d) => !d.archivedAt).length) },
    { value: "editor", label: c.navEditor },
    { value: "study", label: c.navStudy },
    { value: "review", label: c.navReview(progressSummary.dueToday) },
    { value: "test", label: c.navQuiz },
    { value: "progress", label: c.navProgressPrint },
  ];

  return (
    <div className={`workspace-page page-width ${styles.workspace}`}>
      {/* Geometric Minimalism Hero */}
      <section className={styles.heroCard} aria-label={c.heroAria}>
        <div className={styles.heroCopy}>
          <span className={styles.taglinePill}>
            <Sparkles size={14} /> {c.tagline}
          </span>
          <h1 className={styles.heroTitle}>{c.heroTitle}</h1>
          <p className={styles.heroDesc}>{c.heroDesc}</p>
          <div className={styles.heroActions}>
            <ActionButton
              variant="primary"
              onClick={() => {
                if (activeDeck && activeDeckCards.length > 0) {
                  setView("review");
                } else {
                  setView("decks");
                }
              }}
            >
              <Play size={16} />
              {progressSummary.dueToday > 0
                ? c.reviewDue(progressSummary.dueToday)
                : c.startStudying}
            </ActionButton>
            <ActionButton
              variant="secondary"
              onClick={() => setView(activeDeck ? "editor" : "decks")}
            >
              <Plus size={16} />
              {activeDeck ? c.editDeckTitleBtn(activeDeck.title) : c.createFirstDeck}
            </ActionButton>
          </div>
        </div>

        <div className={styles.heroVisual} aria-hidden="true">
          <div className={styles.stackBack} />
          <div className={styles.stackMid} />
          <div className={styles.stackFront}>
            <span
              style={{
                fontSize: "0.72rem",
                fontWeight: 800,
                textTransform: "uppercase",
                letterSpacing: "0.08em",
                opacity: 0.7,
              }}
            >
              {c.activeRecall}
            </span>
            <strong style={{ fontSize: "1.15rem", lineHeight: 1.25 }}>
              {activeDeck ? activeDeck.title : c.readyToFlip}
            </strong>
            <span style={{ fontSize: "0.82rem", opacity: 0.78 }}>
              {c.heroStats(store.cards.length, progressSummary.dueToday)}
            </span>
          </div>
        </div>
      </section>

      {/* Main Navigation Toolbar */}
      <div className={styles.toolbar}>
        <SegmentedTabs
          value={view}
          onChange={(val) => setView(val as WorkspaceView)}
          options={navOptions}
        />

        {activeDeck && (
          <div className={styles.toolbarGroup}>
            <span
              style={{
                fontSize: "0.82rem",
                fontWeight: 700,
                padding: "0.35rem 0.7rem",
                borderRadius: "999px",
                border: "1.5px solid var(--border-strong, #191a15)",
                background: activeDeck.coverStyle.color,
                color: "var(--ink)",
              }}
            >
              {c.activeBadge(activeDeck.title, activeDeckCards.length)}
            </span>
          </div>
        )}
      </div>

      {/* VIEW 1: MY DECKS */}
      {view === "decks" && (
        <>
          <section className={styles.panel}>
            <div className={styles.panelHeader}>
              <h2 className={styles.panelTitle}>
                <span className={styles.geoSquare} style={{ background: "var(--palette-orange)" }} />
                {c.quickCreateDeck}
              </h2>
            </div>

            <form
              onSubmit={handleCreateDeck}
              style={{
                display: "grid",
                gridTemplateColumns: "minmax(0, 2fr) minmax(0, 1.3fr) auto auto",
                gap: "0.75rem",
                alignItems: "end",
              }}
            >
              <div className={styles.field}>
                <label className={styles.label}>{c.deckTitle}</label>
                <input
                  className={styles.input}
                  value={newDeckTitle}
                  onChange={(e) => setNewDeckTitle(e.target.value)}
                  placeholder={c.deckTitlePlaceholder}
                />
              </div>

              <div className={styles.field}>
                <label className={styles.label}>{c.subject}</label>
                <input
                  className={styles.input}
                  value={newDeckSubject}
                  onChange={(e) => setNewDeckSubject(e.target.value)}
                  placeholder={c.subjectPlaceholder}
                />
              </div>

              <div className={styles.field}>
                <label className={styles.label}>{c.color}</label>
                <div style={{ display: "flex", gap: "0.35rem", paddingBottom: "0.35rem" }}>
                  {DECK_COLORS.slice(0, 5).map((color) => (
                    <button
                      key={color}
                      type="button"
                      onClick={() => setNewDeckColor(color)}
                      aria-label={c.selectColorAria(color)}
                      style={{
                        width: "28px",
                        height: "28px",
                        borderRadius: "8px",
                        background: color,
                        border:
                          newDeckColor === color
                            ? "3px solid var(--text-primary, #191a15)"
                            : "1.5px solid var(--border-strong, #eea6f2)",
                        cursor: "pointer",
                      }}
                    />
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
                <span className={styles.geoSquare} style={{ background: "var(--palette-lilac)" }} />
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
                  <input
                    className={styles.input}
                    style={{ paddingLeft: "32px", minWidth: "210px" }}
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={c.searchPlaceholder}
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
                  border: "1.5px dashed var(--border-strong, #eea6f2)",
                  borderRadius: "14px",
                  textAlign: "center",
                }}
              >
                <p style={{ margin: "0 0 0.5rem", fontWeight: 700 }}>
                  {c.emptyDecksMsg}
                </p>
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
                      style={{
                        outline: isSelected
                          ? "3px solid var(--accent-primary, #ff861f)"
                          : "none",
                      }}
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
                            aria-label={deck.archivedAt ? c.unarchiveDeckAria : c.archiveDeckAria}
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
                          {c.deckMeta(stats.cardCount, stats.dueCount, stats.masteredPercent)}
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
                <span className={styles.geoSquare} style={{ background: "var(--palette-orange)" }} />
                {c.starterTemplates}
              </h2>
            </div>
            <div className={styles.deckGrid}>
              {EXAMPLE_DECK_TEMPLATES.map((tpl) => (
                <article key={tpl.id} className={styles.deckCard}>
                  <div
                    className={styles.deckCover}
                    style={{ background: tpl.coverColor }}
                  >
                    <span className={styles.deckSubjectPill}>{tpl.subject}</span>
                    <span style={{ fontSize: "0.78rem", fontWeight: 800, color: "var(--ink)" }}>
                      {c.cardsCount(tpl.cards.length)}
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
      {view === "editor" && (
        activeDeck ? (
          <FlashcardEditor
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
        )
      )}

      {/* VIEW 3 & 4: STUDY & SPACED REVIEW */}
      {(view === "study" || view === "review") && (
        activeDeck ? (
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
            onEditCard={() => setView("editor")}
            onExit={() => setView("decks")}
          />
        ) : (
          <div className={styles.panel}>
            <p>{c.needDeckForStudy}</p>
            <ActionButton variant="primary" onClick={() => setView("decks")}>
              {c.browseDecks}
            </ActionButton>
          </div>
        )
      )}

      {/* VIEW 5: TEST & QUIZ */}
      {view === "test" && (
        activeDeck ? (
          <TestMode deck={activeDeck} cards={activeDeckCards} />
        ) : (
          <div className={styles.panel}>
            <p>{c.needDeckForQuiz}</p>
            <ActionButton variant="primary" onClick={() => setView("decks")}>
              {c.browseDecks}
            </ActionButton>
          </div>
        )
      )}

      {/* VIEW 6: PROGRESS, EXAM PLANNER & PRINT STUDIO */}
      {view === "progress" && (
        <>
          <section className={styles.panel}>
            <div className={styles.panelHeader}>
              <h2 className={styles.panelTitle}>
                <span className={styles.geoSquare} style={{ background: "var(--palette-lilac)" }} />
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
                    : "—"}
                </span>
              </div>
            </div>

            <div className={styles.grid2}>
              <div
                style={{
                  border: "2px solid var(--border-strong, #191a15)",
                  borderRadius: "14px",
                  padding: "1rem",
                  background: "var(--surface-0)",
                }}
              >
                <h3 style={{ margin: "0 0 0.75rem", fontSize: "0.95rem", fontWeight: 800 }}>
                  {c.memoryStateDist}
                </h3>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "0.5rem" }}>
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
                  border: "2px solid var(--border-strong, #191a15)",
                  borderRadius: "14px",
                  padding: "1rem",
                  background: "var(--surface-0)",
                }}
              >
                <h3 style={{ margin: "0 0 0.75rem", fontSize: "0.95rem", fontWeight: 800 }}>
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
                        title={c.reviewsTooltip(day.dateKey, day.count)}
                        style={{
                          height: `${pct}%`,
                          borderRadius: "4px",
                          background:
                            day.count > 0
                              ? "var(--accent-primary, #ff861f)"
                              : "var(--surface-2, #bcbcbc)",
                          border: "1px solid var(--border-strong, #191a15)",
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
                <span className={styles.geoSquare} style={{ background: "var(--palette-lilac)" }} />
                {c.prefsAndExamTitle}
              </h2>
            </div>

            <div className={styles.grid2}>
              <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
                <div className={styles.field}>
                  <label className={styles.label}>{c.dailyNewLimit}</label>
                  <NumberInput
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
                    <label className={styles.label}>{c.examNameLabel}</label>
                    <input
                      className={styles.input}
                      value={examTitle}
                      onChange={(e) => setExamTitle(e.target.value)}
                      placeholder={c.examNamePlaceholder}
                    />
                  </div>
                  <div className={styles.field}>
                    <label className={styles.label}>{c.examDateLabel}</label>
                    <input
                      type="date"
                      className={styles.input}
                      value={examDate}
                      onChange={(e) => setExamDate(e.target.value)}
                    />
                  </div>
                </div>
                <ActionButton type="submit" variant="secondary" disabled={!activeDeck}>
                  <Calendar size={15} /> {c.planDailyPace(activeDeck ? activeDeck.title : c.deckFallback)}
                </ActionButton>

                {store.examPlans.slice(0, 3).map((plan) => (
                  <div
                    key={plan.id}
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      padding: "0.55rem 0.75rem",
                      border: "1.5px solid var(--border-strong, #191a15)",
                      borderRadius: "10px",
                      fontSize: "0.84rem",
                    }}
                  >
                    <span>
                      <strong>{plan.title}</strong>{" "}
                      {c.examPlanSummary(plan.examDate, plan.targetNewPerDay, plan.targetReviewsPerDay)}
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

      <FlashcardGuide />

      {/* Mobile Bottom Navigation */}
      <nav className={styles.mobileBottomNav} aria-label={c.mobileNavAria}>
        <ActionButton
          size="sm"
          active={view === "decks"}
          onClick={() => setView("decks")}
        >
          <Layers size={15} /> {c.mobileDecks}
        </ActionButton>
        <ActionButton
          size="sm"
          active={view === "editor"}
          onClick={() => setView("editor")}
        >
          <Edit3 size={15} /> {c.mobileEdit}
        </ActionButton>
        <ActionButton
          size="sm"
          active={view === "study" || view === "review"}
          onClick={() => setView("review")}
        >
          <BookOpen size={15} /> {c.mobileStudy}
        </ActionButton>
        <ActionButton
          size="sm"
          active={view === "test"}
          onClick={() => setView("test")}
        >
          <Target size={15} /> {c.mobileQuiz}
        </ActionButton>
        <ActionButton
          size="sm"
          active={view === "progress"}
          onClick={() => setView("progress")}
        >
          <BarChart3 size={15} /> {c.mobilePrint}
        </ActionButton>
      </nav>

      <Snackbar snackbar={snackbar} onDismiss={dismissSnackbar} />
    </div>
  );
}
