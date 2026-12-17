"use client";

import { useId, useMemo, useRef, useState } from "react";
import {
  ArrowUp,
  Bookmark,
  Clock,
  PenLine,
  Play,
  Plus,
  RotateCcw,
  Search,
  Shuffle,
  ListFilter,
  Target,
  X,
} from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import { CustomSelect } from "@/components/ui/custom-select";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { TextAreaField, TextField } from "@/components/ui/text-field";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import { ROLE_CATEGORIES } from "../constants";
import { recommendQuestions } from "../services/jd-analyzer";
import { makeStudioId } from "../store/storage";
import type {
  Difficulty,
  InterviewProject,
  PracticeStatus,
  QuestionItem,
  RoleCategory,
} from "../types";
import styles from "../styles.module.css";

type StudioDict = Dictionary["interviewStudio"];

export function QuestionBankTab({
  project,
  allQuestions,
  t,
  onUpdateProject,
  onBuildAnswer,
  onPracticeQuestion,
  onNotify,
}: {
  project: InterviewProject;
  allQuestions: QuestionItem[];
  t: StudioDict;
  onUpdateProject: (updater: (prev: InterviewProject) => InterviewProject) => void;
  onBuildAnswer: (questionId: string) => void;
  onPracticeQuestion: (questionId: string) => void;
  onNotify?: (message: string, tone?: "info" | "success" | "error") => void;
}) {
  const [query, setQuery] = useState("");
  const debouncedQuery = useDebouncedValue(query, 200);
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [difficultyFilter, setDifficultyFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [onlyRecommended, setOnlyRecommended] = useState(false);
  const [onlyBookmarked, setOnlyBookmarked] = useState(false);
  const [selectedId, setSelectedId] = useState<string>(allQuestions[0]?.id ?? "");
  const [showCustomModal, setShowCustomModal] = useState(false);

  const customFormId = useId();
  const listRef = useRef<HTMLDivElement>(null);
  const detailRef = useRef<HTMLElement>(null);

  // Custom question form state
  const [customTitle, setCustomTitle] = useState("");
  const [customCategory, setCustomCategory] = useState<RoleCategory>("general");
  const [customDifficulty, setCustomDifficulty] = useState<Difficulty>("medium");
  const [customIntent, setCustomIntent] = useState("");

  const lang = project.language;

  const recommendedIds = useMemo(
    () => new Set(recommendQuestions(allQuestions, project, 18).map((q) => q.id)),
    [allQuestions, project]
  );

  const hasActiveFilters =
    Boolean(query.trim()) ||
    categoryFilter !== "all" ||
    difficultyFilter !== "all" ||
    statusFilter !== "all" ||
    onlyRecommended ||
    onlyBookmarked;

  const clearFilters = () => {
    setQuery("");
    setCategoryFilter("all");
    setDifficultyFilter("all");
    setStatusFilter("all");
    setOnlyRecommended(false);
    setOnlyBookmarked(false);
  };

  const filtered = useMemo(() => {
    const qLower = debouncedQuery.trim().toLowerCase();
    return allQuestions.filter((item) => {
      const prog = project.questionProgress[item.id];
      if (categoryFilter !== "all" && item.category !== categoryFilter) return false;
      if (difficultyFilter !== "all" && item.difficulty !== difficultyFilter)
        return false;
      if (onlyRecommended && !recommendedIds.has(item.id)) return false;
      if (onlyBookmarked && !prog?.bookmarked) return false;
      if (statusFilter !== "all") {
        const st: PracticeStatus =
          prog?.status ?? (project.answers[item.id] ? "drafted" : "unpracticed");
        if (st !== statusFilter) return false;
      }
      if (!qLower) return true;
      return (
        item.text[lang].toLowerCase().includes(qLower) ||
        item.intent[lang].toLowerCase().includes(qLower)
      );
    });
  }, [
    allQuestions,
    categoryFilter,
    debouncedQuery,
    difficultyFilter,
    lang,
    onlyBookmarked,
    onlyRecommended,
    project.answers,
    project.questionProgress,
    recommendedIds,
    statusFilter,
  ]);

  const activeQuestion =
    filtered.find((q) => q.id === selectedId) ??
    allQuestions.find((q) => q.id === selectedId) ??
    filtered[0] ??
    allQuestions[0];
  const activeProg = activeQuestion
    ? project.questionProgress[activeQuestion.id]
    : undefined;

  const selectQuestion = (id: string) => {
    setSelectedId(id);
    if (
      typeof window !== "undefined" &&
      window.matchMedia("(max-width: 960px)").matches
    ) {
      requestAnimationFrame(() => {
        detailRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    }
  };

  const weakQuestions = useMemo(
    () =>
      allQuestions.filter((q) => {
        const p = project.questionProgress[q.id];
        return p?.markedDifficult || (p && p.confidence > 0 && p.confidence <= 2);
      }),
    [allQuestions, project.questionProgress]
  );

  const pickRandom = () => {
    if (filtered.length === 0) return;
    const idx = Math.floor(Math.random() * filtered.length);
    selectQuestion(filtered[idx].id);
  };

  const practiceWeak = () => {
    const weak = weakQuestions[0];
    if (weak) {
      onPracticeQuestion(weak.id);
      return;
    }
    onNotify?.(
      lang === "id"
        ? "Belum ada soal yang ditandai lemah (nilai kesiapan 1–2). Mulai latihan soal ini dulu."
        : "No questions rated 1–2 yet. Starting practice with the current question.",
      "info"
    );
    if (activeQuestion) onPracticeQuestion(activeQuestion.id);
  };

  const toggleBookmark = (qId: string) => {
    onUpdateProject((prev) => {
      const cur = prev.questionProgress[qId] ?? {
        questionId: qId,
        bookmarked: false,
        status: "unpracticed",
        confidence: 0,
        markedDifficult: false,
        lastPracticedAt: null,
        practiceCount: 0,
      };
      return {
        ...prev,
        questionProgress: {
          ...prev.questionProgress,
          [qId]: { ...cur, bookmarked: !cur.bookmarked },
        },
      };
    });
  };

  const setConfidence = (qId: string, confidence: number) => {
    onUpdateProject((prev) => {
      const cur = prev.questionProgress[qId] ?? {
        questionId: qId,
        bookmarked: false,
        status: "practiced",
        confidence: 0,
        markedDifficult: false,
        lastPracticedAt: null,
        practiceCount: 0,
      };
      return {
        ...prev,
        questionProgress: {
          ...prev.questionProgress,
          [qId]: {
            ...cur,
            confidence,
            status: confidence >= 4 ? "confident" : "practiced",
          },
        },
      };
    });
  };

  const handleSaveCustom = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customTitle.trim()) return;
    const item: QuestionItem = {
      id: makeStudioId("cust"),
      text: { en: customTitle.trim(), id: customTitle.trim() },
      category: customCategory,
      roles: [customCategory],
      levels: [project.experienceLevel],
      difficulty: customDifficulty,
      recommendedSeconds: 120,
      recommendedFramework: customCategory === "behavioral" ? "star" : "prep",
      competencies: ["communication"],
      intent: {
        en: customIntent.trim() || "Custom preparation question.",
        id: customIntent.trim() || "Pertanyaan persiapan kustom.",
      },
      structure: {
        en: ["Context", "Main point / Action", "Outcome"],
        id: ["Konteks", "Poin utama / Tindakan", "Hasil"],
      },
      keyPoints: { en: ["Be concise and specific"], id: ["Jawab ringkas dan spesifik"] },
      commonMistakes: { en: ["Rambling"], id: ["Bertele-tele"] },
      illustrativeAnswer: { en: "", id: "" },
      followUps: { en: [], id: [] },
      isCustom: true,
    };
    onUpdateProject((prev) => ({
      ...prev,
      customQuestions: [item, ...prev.customQuestions],
    }));
    selectQuestion(item.id);
    setCustomTitle("");
    setCustomIntent("");
    setShowCustomModal(false);
  };

  const copyMisc =
    lang === "id"
      ? {
          countLabel: "{shown} dari {total} pertanyaan",
          reset: "Reset",
          clearSearch: "Hapus pencarian",
          backToList: "Kembali ke daftar",
          questionLabel: "Pertanyaan",
          questionPlaceholder: "mis. Ceritakan saat Anda menangani tenggat yang ketat...",
          categoryLabel: "Kategori",
          difficultyLabel: "Tingkat kesulitan",
          intentPlaceholder: "Apa yang ingin dinilai pewawancara dari pertanyaan ini?",
          bookmarkLabel: "Simpan",
          bookmarkedLabel: "Tersimpan",
          durationTitle: "Saran durasi bicara",
          durationUnit: "dtk",
          lowReady: "Belum siap",
          highReady: "Siap",
          difficulties: {
            easy: "Mudah",
            medium: "Sedang",
            hard: "Sulit",
          } as Record<Difficulty, string>,
          statuses: {
            unpracticed: "Belum dilatih",
            drafted: "Ada draf",
            practiced: "Sudah latihan",
            confident: "Sudah siap",
          } as Record<PracticeStatus, string>,
        }
      : {
          countLabel: "{shown} of {total} questions",
          reset: "Reset",
          clearSearch: "Clear search",
          backToList: "Back to list",
          questionLabel: "Question",
          questionPlaceholder:
            "e.g. Tell me about a time you handled a tight deadline...",
          categoryLabel: "Category",
          difficultyLabel: "Difficulty",
          intentPlaceholder: "What is the interviewer trying to evaluate?",
          bookmarkLabel: "Save",
          bookmarkedLabel: "Saved",
          durationTitle: "Suggested speaking time",
          durationUnit: "sec",
          lowReady: "Not ready",
          highReady: "Ready",
          difficulties: {
            easy: "Easy",
            medium: "Medium",
            hard: "Hard",
          } as Record<Difficulty, string>,
          statuses: {
            unpracticed: "Not practiced",
            drafted: "Draft saved",
            practiced: "Practiced",
            confident: "Ready",
          } as Record<PracticeStatus, string>,
        };

  const getQuestionStatus = (qId: string): PracticeStatus =>
    project.questionProgress[qId]?.status ??
    (project.answers[qId] ? "drafted" : "unpracticed");

  const activeStatus: PracticeStatus = activeQuestion
    ? getQuestionStatus(activeQuestion.id)
    : "unpracticed";

  return (
    <div className={styles.sectionStack}>
      {/* Filters & Toolbar */}
      <div className={styles.filterControlsCard}>
        <div className={styles.filterBar}>
          <div className={styles.searchWrap}>
            <Search size={15} className={styles.searchIcon} aria-hidden="true" />
            <TextField
              standalone
              variant="compact"
              placeholder={t.questions.searchPlaceholder}
              aria-label={t.questions.searchPlaceholder}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className={styles.searchInput}
            />
            {query && (
              <button
                type="button"
                className={styles.searchClearBtn}
                aria-label={copyMisc.clearSearch}
                onClick={() => setQuery("")}
              >
                <X size={13} aria-hidden="true" />
              </button>
            )}
          </div>
          <CustomSelect
            variant="compact"
            ariaLabel={t.questions.allCategories}
            value={categoryFilter}
            onChange={setCategoryFilter}
            options={[
              { value: "all", label: t.questions.allCategories },
              ...ROLE_CATEGORIES.map((r) => ({ value: r, label: t.roles[r] })),
            ]}
          />
          <CustomSelect
            variant="compact"
            ariaLabel={t.questions.allDifficulties}
            value={difficultyFilter}
            onChange={setDifficultyFilter}
            options={[
              { value: "all", label: t.questions.allDifficulties },
              { value: "easy", label: copyMisc.difficulties.easy },
              { value: "medium", label: copyMisc.difficulties.medium },
              { value: "hard", label: copyMisc.difficulties.hard },
            ]}
          />
          <CustomSelect
            variant="compact"
            ariaLabel={t.questions.allStatuses}
            value={statusFilter}
            onChange={setStatusFilter}
            options={[
              { value: "all", label: t.questions.allStatuses },
              { value: "unpracticed", label: copyMisc.statuses.unpracticed },
              { value: "drafted", label: copyMisc.statuses.drafted },
              { value: "practiced", label: copyMisc.statuses.practiced },
              { value: "confident", label: copyMisc.statuses.confident },
            ]}
          />
        </div>

        <div className={styles.questionToolbar}>
          <div className={styles.toolbarGroup}>
            <ActionButton
              size="sm"
              active={onlyRecommended}
              aria-pressed={onlyRecommended}
              onClick={() => setOnlyRecommended((v) => !v)}
            >
              <ListFilter size={14} aria-hidden="true" />
              {t.questions.recommendedOnly}
            </ActionButton>
            <ActionButton
              size="sm"
              active={onlyBookmarked}
              aria-pressed={onlyBookmarked}
              onClick={() => setOnlyBookmarked((v) => !v)}
            >
              <Bookmark size={14} aria-hidden="true" />
              {t.questions.bookmarkedOnly}
            </ActionButton>
            <span className={styles.resultCount}>
              {copyMisc.countLabel
                .replace("{shown}", String(filtered.length))
                .replace("{total}", String(allQuestions.length))}
            </span>
            {hasActiveFilters && (
              <button
                type="button"
                className={styles.clearFilterBtn}
                onClick={clearFilters}
              >
                <RotateCcw size={12} aria-hidden="true" />
                {copyMisc.reset}
              </button>
            )}
          </div>

          <div className={styles.toolbarGroup}>
            <ActionButton size="sm" onClick={pickRandom} disabled={filtered.length === 0}>
              <Shuffle size={14} aria-hidden="true" />
              {t.questions.randomQuestion}
            </ActionButton>
            <ActionButton size="sm" onClick={practiceWeak}>
              <Target size={14} aria-hidden="true" />
              {t.questions.practiceWeak}
              {weakQuestions.length > 0 ? ` (${weakQuestions.length})` : ""}
            </ActionButton>
            <ActionButton
              size="sm"
              variant="primary"
              onClick={() => setShowCustomModal(true)}
            >
              <Plus size={14} aria-hidden="true" />
              {t.questions.addCustom}
            </ActionButton>
          </div>
        </div>
      </div>

      {/* Master-Detail Split */}
      <div className={styles.bankSplit}>
        <div ref={listRef} className={styles.bankList}>
          {filtered.length === 0 ? (
            <div className={styles.emptyBox}>
              <strong>{t.questions.emptyTitle}</strong>
              <p className={styles.smallMuted}>{t.questions.emptyDesc}</p>
              {hasActiveFilters && (
                <ActionButton size="sm" onClick={clearFilters}>
                  <RotateCcw size={13} aria-hidden="true" />
                  {copyMisc.reset}
                </ActionButton>
              )}
            </div>
          ) : (
            filtered.map((q) => {
              const isSelected = activeQuestion?.id === q.id;
              const isRec = recommendedIds.has(q.id);
              const isBook = project.questionProgress[q.id]?.bookmarked;
              const qStatus = getQuestionStatus(q.id);
              return (
                <button
                  key={q.id}
                  type="button"
                  aria-current={isSelected ? "true" : undefined}
                  onClick={() => selectQuestion(q.id)}
                  className={`${styles.bankItem} ${
                    isSelected ? styles.bankItemActive : ""
                  }`}
                >
                  <div className={styles.bankItemTop}>
                    <span className={styles.badge}>{t.roles[q.category]}</span>
                    <div className={styles.tagWrap}>
                      {isRec && (
                        <span className={styles.badgeAccent}>
                          {t.questions.recommendedOnly}
                        </span>
                      )}
                      {qStatus !== "unpracticed" && (
                        <span
                          className={
                            qStatus === "confident" ? styles.badgeReady : styles.badge
                          }
                        >
                          {copyMisc.statuses[qStatus]}
                        </span>
                      )}
                      {isBook && <Bookmark size={13} aria-hidden="true" />}
                    </div>
                  </div>
                  <strong className={styles.bankItemTitle}>{q.text[lang]}</strong>
                </button>
              );
            })
          )}
        </div>

        {activeQuestion && (
          <article
            ref={detailRef}
            className={`${styles.panelCard} ${styles.questionDetailCard}`}
          >
            <button
              type="button"
              className={styles.mobileBackToList}
              onClick={() =>
                listRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })
              }
            >
              <ArrowUp size={13} aria-hidden="true" />
              {copyMisc.backToList}
            </button>

            <div className={styles.cardHeader}>
              <div className={styles.tagWrap}>
                <span className={styles.badge}>{t.roles[activeQuestion.category]}</span>
                <span className={styles.badge}>
                  {copyMisc.difficulties[activeQuestion.difficulty]}
                </span>
                <span className={styles.badge} title={copyMisc.durationTitle}>
                  <Clock size={11} aria-hidden="true" />
                  <span>
                    ~{activeQuestion.recommendedSeconds} {copyMisc.durationUnit}
                  </span>
                </span>
                <span
                  className={
                    activeStatus === "confident" ? styles.badgeReady : styles.badge
                  }
                >
                  {copyMisc.statuses[activeStatus]}
                </span>
              </div>
              <ActionButton
                size="sm"
                active={Boolean(activeProg?.bookmarked)}
                aria-pressed={Boolean(activeProg?.bookmarked)}
                aria-label={t.questions.bookmarkedOnly}
                onClick={() => toggleBookmark(activeQuestion.id)}
              >
                <Bookmark size={14} aria-hidden="true" />
                <span>
                  {activeProg?.bookmarked
                    ? copyMisc.bookmarkedLabel
                    : copyMisc.bookmarkLabel}
                </span>
              </ActionButton>
            </div>

            <h3 className={styles.questionDetailTitle}>{activeQuestion.text[lang]}</h3>

            <div className={styles.detailActionRow}>
              <div className={styles.actions}>
                <ActionButton
                  variant="primary"
                  size="sm"
                  onClick={() => onBuildAnswer(activeQuestion.id)}
                >
                  <PenLine size={14} aria-hidden="true" />
                  {t.questions.buildAnswer}
                </ActionButton>
                <ActionButton
                  size="sm"
                  onClick={() => onPracticeQuestion(activeQuestion.id)}
                >
                  <Play size={14} aria-hidden="true" />
                  {t.questions.practiceNow}
                </ActionButton>
              </div>

              <div className={styles.confidenceBar}>
                <span className={styles.smallMuted}>{t.questions.confidence}</span>
                <div className={styles.confScale}>
                  <span className={styles.confAnchor}>{copyMisc.lowReady}</span>
                  {[1, 2, 3, 4, 5].map((num) => {
                    const selected = (activeProg?.confidence ?? 0) === num;
                    return (
                      <button
                        key={num}
                        type="button"
                        aria-label={`${t.questions.confidence} ${num} / 5`}
                        aria-pressed={selected}
                        className={`${styles.confBtn} ${selected ? styles.confBtnActive : ""}`}
                        onClick={() => setConfidence(activeQuestion.id, num)}
                      >
                        {num}
                      </button>
                    );
                  })}
                  <span className={styles.confAnchor}>{copyMisc.highReady}</span>
                </div>
              </div>
            </div>

            <div className={styles.intentCallout}>
              <h4>{t.questions.intent}</h4>
              <p>{activeQuestion.intent[lang]}</p>
            </div>

            <div className={styles.guidanceGrid}>
              <div className={styles.guidanceCard}>
                <h4>{t.questions.structure}</h4>
                <ol className={styles.orderedGuidanceList}>
                  {activeQuestion.structure[lang].map((s) => (
                    <li key={s}>{s}</li>
                  ))}
                </ol>
              </div>

              <div className={styles.guidanceCard}>
                <h4>{t.questions.keyPoints}</h4>
                <ul className={styles.bulletGuidanceList}>
                  {activeQuestion.keyPoints[lang].map((k) => (
                    <li key={k}>{k}</li>
                  ))}
                </ul>
              </div>

              <div className={styles.guidanceCard}>
                <h4>{t.questions.commonMistakes}</h4>
                <ul className={`${styles.bulletGuidanceList} ${styles.mistakeList}`}>
                  {activeQuestion.commonMistakes[lang].map((m) => (
                    <li key={m}>{m}</li>
                  ))}
                </ul>
              </div>
            </div>

            {activeQuestion.illustrativeAnswer[lang] && (
              <div className={styles.sampleAnswerBox}>
                <h4>{t.questions.sampleAnswer}</h4>
                <p>{activeQuestion.illustrativeAnswer[lang]}</p>
              </div>
            )}

            {activeQuestion.followUps[lang].length > 0 && (
              <div className={styles.guidanceCard}>
                <h4>{t.questions.followUps}</h4>
                <ul className={styles.bulletGuidanceList}>
                  {activeQuestion.followUps[lang].map((f) => (
                    <li key={f}>{f}</li>
                  ))}
                </ul>
              </div>
            )}
          </article>
        )}
      </div>

      {showCustomModal && (
        <ModalDialog
          open
          onClose={() => setShowCustomModal(false)}
          maxWidth={520}
          title={t.questions.addCustom}
          footer={
            <div className={styles.modalFooter}>
              <ActionButton size="sm" onClick={() => setShowCustomModal(false)}>
                {t.actions.cancel}
              </ActionButton>
              <ActionButton
                type="submit"
                form={customFormId}
                variant="primary"
                size="sm"
                disabled={!customTitle.trim()}
              >
                {t.actions.save}
              </ActionButton>
            </div>
          }
        >
          <form
            id={customFormId}
            className={styles.modalForm}
            onSubmit={handleSaveCustom}
          >
            <TextField
              label={copyMisc.questionLabel}
              placeholder={copyMisc.questionPlaceholder}
              required
              autoFocus
              value={customTitle}
              onChange={(e) => setCustomTitle(e.target.value)}
            />
            <div className={styles.fieldGrid}>
              <CustomSelect
                label={copyMisc.categoryLabel}
                layout="stacked"
                value={customCategory}
                onChange={(v) => setCustomCategory(v as RoleCategory)}
                options={ROLE_CATEGORIES.map((r) => ({ value: r, label: t.roles[r] }))}
              />
              <CustomSelect
                label={copyMisc.difficultyLabel}
                layout="stacked"
                value={customDifficulty}
                onChange={(v) => setCustomDifficulty(v as Difficulty)}
                options={[
                  { value: "easy", label: copyMisc.difficulties.easy },
                  { value: "medium", label: copyMisc.difficulties.medium },
                  { value: "hard", label: copyMisc.difficulties.hard },
                ]}
              />
            </div>
            <TextAreaField
              label={t.questions.intent}
              placeholder={copyMisc.intentPlaceholder}
              rows={3}
              value={customIntent}
              onChange={(e) => setCustomIntent(e.target.value)}
            />
          </form>
        </ModalDialog>
      )}
    </div>
  );
}
