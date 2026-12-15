"use client";

import { useMemo, useState } from "react";
import {
  Bookmark,
  PenLine,
  Play,
  Plus,
  Search,
  Shuffle,
  Sparkles,
  Target,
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
}: {
  project: InterviewProject;
  allQuestions: QuestionItem[];
  t: StudioDict;
  onUpdateProject: (updater: (prev: InterviewProject) => InterviewProject) => void;
  onBuildAnswer: (questionId: string) => void;
  onPracticeQuestion: (questionId: string) => void;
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
    allQuestions.find((q) => q.id === selectedId) ?? filtered[0] ?? allQuestions[0];
  const activeProg = activeQuestion
    ? project.questionProgress[activeQuestion.id]
    : undefined;

  const pickRandom = () => {
    if (filtered.length === 0) return;
    const idx = Math.floor(Math.random() * filtered.length);
    setSelectedId(filtered[idx].id);
  };

  const practiceWeak = () => {
    const weak = allQuestions.find((q) => {
      const p = project.questionProgress[q.id];
      return p?.markedDifficult || (p && p.confidence > 0 && p.confidence <= 2);
    });
    if (weak) onPracticeQuestion(weak.id);
    else if (activeQuestion) onPracticeQuestion(activeQuestion.id);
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
    setSelectedId(item.id);
    setCustomTitle("");
    setCustomIntent("");
    setShowCustomModal(false);
  };

  return (
    <div className={styles.sectionStack}>
      {/* Filters & Toolbar */}
      <div className={styles.filterBar}>
        <div className={styles.searchWrap}>
          <Search size={15} className={styles.searchIcon} aria-hidden="true" />
          <TextField
            variant="compact"
            placeholder={t.questions.searchPlaceholder}
            aria-label={t.questions.searchPlaceholder}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className={styles.searchInput}
          />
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
            { value: "easy", label: "Easy" },
            { value: "medium", label: "Medium" },
            { value: "hard", label: "Hard" },
          ]}
        />
        <CustomSelect
          variant="compact"
          ariaLabel={t.questions.allStatuses}
          value={statusFilter}
          onChange={setStatusFilter}
          options={[
            { value: "all", label: t.questions.allStatuses },
            { value: "unpracticed", label: "Unpracticed" },
            { value: "drafted", label: "Drafted" },
            { value: "practiced", label: "Practiced" },
            { value: "confident", label: "Confident" },
          ]}
        />
      </div>

      <div className={styles.actions}>
        <ActionButton
          size="sm"
          active={onlyRecommended}
          onClick={() => setOnlyRecommended((v) => !v)}
        >
          <Sparkles size={14} aria-hidden="true" />
          {t.questions.recommendedOnly}
        </ActionButton>
        <ActionButton
          size="sm"
          active={onlyBookmarked}
          onClick={() => setOnlyBookmarked((v) => !v)}
        >
          <Bookmark size={14} aria-hidden="true" />
          {t.questions.bookmarkedOnly}
        </ActionButton>
        <ActionButton size="sm" onClick={pickRandom}>
          <Shuffle size={14} aria-hidden="true" />
          {t.questions.randomQuestion}
        </ActionButton>
        <ActionButton size="sm" onClick={practiceWeak}>
          <Target size={14} aria-hidden="true" />
          {t.questions.practiceWeak}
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

      {/* Master-Detail Split */}
      <div className={styles.bankSplit}>
        <div className={styles.bankList}>
          {filtered.length === 0 ? (
            <div className={styles.emptyBox}>
              <strong>{t.questions.emptyTitle}</strong>
              <p className={styles.smallMuted}>{t.questions.emptyDesc}</p>
            </div>
          ) : (
            filtered.map((q) => {
              const isSelected = activeQuestion?.id === q.id;
              const isRec = recommendedIds.has(q.id);
              const isBook = project.questionProgress[q.id]?.bookmarked;
              const hasDraft = Boolean(project.answers[q.id]);
              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => setSelectedId(q.id)}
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
                      {hasDraft && <span className={styles.badge}>Draft</span>}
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
          <article className={styles.panelCard}>
            <div className={styles.cardHeader}>
              <div className={styles.tagWrap}>
                <span className={styles.badge}>{t.roles[activeQuestion.category]}</span>
                <span className={styles.badge}>{activeQuestion.difficulty}</span>
                <span className={styles.badge}>{activeQuestion.recommendedSeconds}s</span>
              </div>
              <ActionButton
                size="sm"
                iconOnly
                active={Boolean(activeProg?.bookmarked)}
                aria-label={t.questions.bookmarkedOnly}
                onClick={() => toggleBookmark(activeQuestion.id)}
              >
                <Bookmark size={15} aria-hidden="true" />
              </ActionButton>
            </div>

            <h3 className={styles.questionDetailTitle}>{activeQuestion.text[lang]}</h3>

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
              <span className={styles.smallMuted}>{t.questions.confidence}:</span>
              {[1, 2, 3, 4, 5].map((num) => (
                <button
                  key={num}
                  type="button"
                  className={`${styles.confBtn} ${
                    (activeProg?.confidence ?? 0) === num ? styles.confBtnActive : ""
                  }`}
                  onClick={() => setConfidence(activeQuestion.id, num)}
                >
                  {num}
                </button>
              ))}
            </div>

            <div className={styles.guidanceSection}>
              <h4>{t.questions.intent}</h4>
              <p>{activeQuestion.intent[lang]}</p>
            </div>

            <div className={styles.guidanceSection}>
              <h4>{t.questions.structure}</h4>
              <ul className={styles.plainList}>
                {activeQuestion.structure[lang].map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ul>
            </div>

            <div className={styles.guidanceSection}>
              <h4>{t.questions.keyPoints}</h4>
              <ul className={styles.plainList}>
                {activeQuestion.keyPoints[lang].map((k) => (
                  <li key={k}>{k}</li>
                ))}
              </ul>
            </div>

            <div className={styles.guidanceSection}>
              <h4>{t.questions.commonMistakes}</h4>
              <ul className={styles.plainList}>
                {activeQuestion.commonMistakes[lang].map((m) => (
                  <li key={m}>{m}</li>
                ))}
              </ul>
            </div>

            {activeQuestion.illustrativeAnswer[lang] && (
              <div className={styles.sampleAnswerBox}>
                <h4>{t.questions.sampleAnswer}</h4>
                <p>{activeQuestion.illustrativeAnswer[lang]}</p>
              </div>
            )}

            {activeQuestion.followUps[lang].length > 0 && (
              <div className={styles.guidanceSection}>
                <h4>{t.questions.followUps}</h4>
                <ul className={styles.plainList}>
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
        >
          <form className={styles.modalForm} onSubmit={handleSaveCustom}>
            <TextField
              label={t.questions.addCustom}
              required
              autoFocus
              value={customTitle}
              onChange={(e) => setCustomTitle(e.target.value)}
            />
            <div className={styles.fieldGrid}>
              <CustomSelect
                label={t.questions.allCategories}
                layout="stacked"
                value={customCategory}
                onChange={(v) => setCustomCategory(v as RoleCategory)}
                options={ROLE_CATEGORIES.map((r) => ({ value: r, label: t.roles[r] }))}
              />
              <CustomSelect
                label={t.questions.allDifficulties}
                layout="stacked"
                value={customDifficulty}
                onChange={(v) => setCustomDifficulty(v as Difficulty)}
                options={[
                  { value: "easy", label: "Easy" },
                  { value: "medium", label: "Medium" },
                  { value: "hard", label: "Hard" },
                ]}
              />
            </div>
            <TextAreaField
              label={t.questions.intent}
              rows={2}
              value={customIntent}
              onChange={(e) => setCustomIntent(e.target.value)}
            />
            <div className={styles.modalFooter}>
              <ActionButton size="sm" onClick={() => setShowCustomModal(false)}>
                {t.actions.cancel}
              </ActionButton>
              <ActionButton type="submit" variant="primary" size="sm">
                {t.actions.save}
              </ActionButton>
            </div>
          </form>
        </ModalDialog>
      )}
    </div>
  );
}
