"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  BookOpen,
  Check,
  Eye,
  Feather,
  Flame,
  Heart,
  LayoutTemplate,
  PenLine,
  RefreshCw,
  Lightbulb,
  SmilePlus,
  Wind,
  X,
} from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import { TextField } from "@/components/ui/text-field";
import { useI18n } from "@/lib/i18n/context";
import { formatMessage } from "@/lib/i18n/format-message";
import {
  MOOD_IDS,
  SECONDARY_EMOTION_IDS,
  type JournalEntry,
  type MoodCheckIn,
  type MoodId,
  type SecondaryEmotionId,
} from "../types";
import { computeOverviewStats, getActiveEntries } from "../lib/analytics";
import {
  formatLongDate,
  formatMediumDate,
  getGreetingPeriod,
  todayDateKey,
} from "../lib/dates";
import { createMoodCheckIn } from "../lib/model";
import { DAILY_PROMPTS, getDailyPromptIndex } from "../lib/templates";
import { MascotCompanion } from "./mascot-companion";
import { MoodIcon } from "./mood-icon";
import styles from "../styles.module.css";

interface OverviewViewProps {
  entries: readonly JournalEntry[];
  moodCheckIns: readonly MoodCheckIn[];
  showMascot: boolean;
  skipMoodTracking: boolean;
  onboardingDismissed: boolean;
  previewMode: boolean;
  onStartFreeWrite: () => void;
  onStartTemplate: (templateId: string) => void;
  onAnswerPrompt: (promptText: string) => void;
  onOpenEntry: (entryId: string) => void;
  onOpenTemplates: () => void;
  onSaveMoodCheckIn: (checkIn: MoodCheckIn) => void;
  onToggleSkipMood: (skip: boolean) => void;
  onDismissMascot: () => void;
  onEnterPreview: () => void;
  onOpenDateInCalendar: (dateKey: string) => void;
}

export function OverviewView({
  entries,
  moodCheckIns,
  showMascot,
  skipMoodTracking,
  onboardingDismissed,
  previewMode,
  onStartFreeWrite,
  onStartTemplate,
  onAnswerPrompt,
  onOpenEntry,
  onOpenTemplates,
  onSaveMoodCheckIn,
  onToggleSkipMood,
  onDismissMascot,
  onEnterPreview,
  onOpenDateInCalendar,
}: OverviewViewProps) {
  const { locale, t } = useI18n();
  const c = t.journalStudio;
  const today = todayDateKey();
  const greetingPeriod = getGreetingPeriod();

  const activeEntries = useMemo(() => getActiveEntries(entries), [entries]);
  const stats = useMemo(
    () => computeOverviewStats(activeEntries, moodCheckIns, today),
    [activeEntries, moodCheckIns, today]
  );

  const latestDraft = useMemo(
    () =>
      activeEntries
        .filter((e) => e.isDraft)
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0] ?? null,
    [activeEntries]
  );

  const todayCheckIns = useMemo(
    () =>
      moodCheckIns
        .filter((m) => m.date === today)
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    [moodCheckIns, today]
  );

  const latestTodayCheckIn = todayCheckIns[0] ?? null;

  const [editingCheckInId, setEditingCheckInId] = useState<string | null>(null);
  const [selectedMood, setSelectedMood] = useState<MoodId | null>(
    () => latestTodayCheckIn?.mood ?? null
  );
  const [selectedEmotions, setSelectedEmotions] = useState<SecondaryEmotionId[]>(
    () => latestTodayCheckIn?.secondaryEmotions ?? []
  );
  const [moodNote, setMoodNote] = useState(() => latestTodayCheckIn?.note ?? "");
  const [justSavedMood, setJustSavedMood] = useState(false);

  const [promptIndex, setPromptIndex] = useState(() => getDailyPromptIndex(today));
  const [promptDismissed, setPromptDismissed] = useState(false);

  const isBrandNew =
    !onboardingDismissed && activeEntries.length === 0 && moodCheckIns.length === 0;

  const currentPrompt = DAILY_PROMPTS[promptIndex % DAILY_PROMPTS.length];
  const promptText = locale === "id" ? currentPrompt.idCopy : currentPrompt.en;

  const toggleEmotion = (emotion: SecondaryEmotionId) => {
    setSelectedEmotions((prev) =>
      prev.includes(emotion)
        ? prev.filter((item) => item !== emotion)
        : prev.length < 6
          ? [...prev, emotion]
          : prev
    );
  };

  const handleSaveMood = () => {
    if (!selectedMood) return;
    if (editingCheckInId) {
      const existing = todayCheckIns.find((item) => item.id === editingCheckInId);
      if (existing) {
        onSaveMoodCheckIn({
          ...existing,
          mood: selectedMood,
          secondaryEmotions: selectedEmotions,
          note: moodNote.trim(),
          updatedAt: new Date().toISOString(),
        });
      }
    } else if (latestTodayCheckIn && editingCheckInId === null && justSavedMood) {
      onSaveMoodCheckIn({
        ...latestTodayCheckIn,
        mood: selectedMood,
        secondaryEmotions: selectedEmotions,
        note: moodNote.trim(),
        updatedAt: new Date().toISOString(),
      });
    } else {
      const created = createMoodCheckIn({
        date: today,
        mood: selectedMood,
        secondaryEmotions: selectedEmotions,
        note: moodNote,
      });
      onSaveMoodCheckIn(created);
      setEditingCheckInId(created.id);
    }
    setJustSavedMood(true);
    setTimeout(() => setJustSavedMood(false), 2400);
  };

  const startNewCheckIn = () => {
    setEditingCheckInId(null);
    setSelectedMood(null);
    setSelectedEmotions([]);
    setMoodNote("");
    setJustSavedMood(false);
  };

  const loadCheckInForEdit = (item: MoodCheckIn) => {
    setEditingCheckInId(item.id);
    setSelectedMood(item.mood);
    setSelectedEmotions(item.secondaryEmotions);
    setMoodNote(item.note);
  };

  const moodSectionRef = useRef<HTMLElement>(null);
  const revealMoodRef = useRef(false);

  const focusMoodSection = () => {
    const section = moodSectionRef.current;
    if (!section) return;
    section.focus({ preventScroll: true });
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    section.scrollIntoView({
      behavior: reducedMotion ? "instant" : "smooth",
      block: "start",
    });
  };

  useEffect(() => {
    if (!skipMoodTracking && revealMoodRef.current) {
      revealMoodRef.current = false;
      focusMoodSection();
    }
  }, [skipMoodTracking]);

  const scrollToMood = () => {
    if (skipMoodTracking) {
      revealMoodRef.current = true;
      onToggleSkipMood(false);
    } else {
      focusMoodSection();
    }
  };

  return (
    <div className={styles.overviewStack}>
      {/* First-Use Welcome Card */}
      {isBrandNew && (
        <section
          className={styles.onboardingCard}
          aria-labelledby="journal-onboarding-title"
        >
          <div className={styles.onboardingTop}>
            <div className={styles.onboardingCopy}>
              <p className={styles.greetingDate}>{formatLongDate(today, locale)}</p>
              <h2 id="journal-onboarding-title" className={styles.onboardingHeadline}>
                {c.onboarding.headline}
              </h2>
              <p className={styles.onboardingSubtitle}>{c.onboarding.subtitle}</p>
            </div>
            <MascotCompanion
              scene="greeting"
              visible={showMascot}
              onDismiss={onDismissMascot}
              compact
            />
          </div>

          <div className={styles.onboardingActions}>
            <ActionButton variant="primary" onClick={onStartFreeWrite}>
              <Feather size={15} aria-hidden="true" />
              {c.onboarding.writeFreely}
            </ActionButton>
            <ActionButton variant="secondary" onClick={scrollToMood}>
              <SmilePlus size={15} aria-hidden="true" />
              {c.onboarding.checkInMood}
            </ActionButton>
            <ActionButton variant="secondary" onClick={onOpenTemplates}>
              <LayoutTemplate size={15} aria-hidden="true" />
              {c.onboarding.exploreTemplates}
            </ActionButton>
            {!previewMode && (
              <ActionButton variant="ghost" onClick={onEnterPreview}>
                <Eye size={15} aria-hidden="true" />
                {c.onboarding.tryPreview}
              </ActionButton>
            )}
          </div>

          <p className={styles.onboardingPrivacy}>{c.onboarding.privacyNote}</p>
        </section>
      )}

      {!isBrandNew && (
        <section className={styles.greetingCard}>
          <div className={styles.greetingText}>
            <p className={styles.greetingDate}>{formatLongDate(today, locale)}</p>
            <h2 className={styles.greetingHeadline}>{c.greetings[greetingPeriod]}</h2>
            {latestDraft && (
              <div className={styles.greetingQuickRow}>
                <ActionButton
                  variant="secondary"
                  onClick={() => onOpenEntry(latestDraft.id)}
                >
                  <Feather size={15} aria-hidden="true" />
                  {c.overview.actionContinueDraft}
                </ActionButton>
              </div>
            )}
          </div>
          <MascotCompanion
            scene="greeting"
            visible={showMascot}
            onDismiss={onDismissMascot}
            compact
          />
        </section>
      )}

      {/* Quick Mood Check-In */}
      {!skipMoodTracking ? (
        <section
          ref={moodSectionRef}
          className={`${styles.sectionCard} ${styles.moodCheckInCard}`}
          tabIndex={-1}
          aria-labelledby="journal-mood-heading"
        >
          <div className={styles.sectionHeader}>
            <div>
              <h3 id="journal-mood-heading" className={styles.sectionTitle}>
                {c.overview.moodCheckInTitle}
              </h3>
              <p className={styles.sectionSub}>{c.overview.moodCheckInSubtitle}</p>
            </div>
            <button
              type="button"
              className={styles.textLinkBtn}
              onClick={() => onToggleSkipMood(true)}
            >
              {c.overview.skipMood}
            </button>
          </div>

          <div
            className={styles.moodPickerRow}
            role="radiogroup"
            aria-label={c.overview.moodCheckInTitle}
          >
            {MOOD_IDS.map((mood) => {
              const active = selectedMood === mood;
              return (
                <button
                  key={mood}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  data-mood={mood}
                  className={`${styles.moodOptionBtn} ${active ? styles.moodOptionActive : ""}`}
                  onClick={() => setSelectedMood(mood)}
                >
                  <MoodIcon mood={mood} size={58} />
                  <span className={styles.moodOptionLabel}>{c.moods[mood]}</span>
                </button>
              );
            })}
          </div>

          {selectedMood && (
            <div className={styles.moodDetailsArea}>
              <div className={styles.emotionGroup}>
                <span className={styles.microLabel}>
                  {c.overview.secondaryEmotionsLabel}
                </span>
                <div className={styles.chipWrap}>
                  {SECONDARY_EMOTION_IDS.map((emotion) => {
                    const selected = selectedEmotions.includes(emotion);
                    return (
                      <button
                        key={emotion}
                        type="button"
                        aria-pressed={selected}
                        className={`${styles.chipBtn} ${selected ? styles.chipBtnActive : ""}`}
                        onClick={() => toggleEmotion(emotion)}
                      >
                        {c.emotions[emotion]}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className={styles.moodNoteRow}>
                <TextField
                  standalone
                  aria-label={c.overview.moodNotePlaceholder}
                  variant="compact"
                  type="text"
                  value={moodNote}
                  onChange={(e) => setMoodNote(e.target.value)}
                  placeholder={c.overview.moodNotePlaceholder}
                  maxLength={280}
                />
                <ActionButton variant="primary" onClick={handleSaveMood}>
                  {justSavedMood ? (
                    <>
                      <Check size={15} aria-hidden="true" />
                      {c.overview.moodSaved}
                    </>
                  ) : editingCheckInId ? (
                    c.overview.updateMood
                  ) : (
                    c.overview.saveMood
                  )}
                </ActionButton>
              </div>
            </div>
          )}

          {todayCheckIns.length > 0 && (
            <div className={styles.todayCheckInsBar}>
              <span className={styles.microLabel}>{c.overview.todayCheckIns}:</span>
              <div className={styles.todayCheckInPills}>
                {todayCheckIns.map((ci) => (
                  <button
                    key={ci.id}
                    type="button"
                    className={`${styles.checkInSummaryPill} ${
                      editingCheckInId === ci.id ? styles.checkInSummaryActive : ""
                    }`}
                    onClick={() => loadCheckInForEdit(ci)}
                  >
                    <MoodIcon mood={ci.mood} size={18} />
                    <span>{c.moods[ci.mood]}</span>
                    {ci.note ? (
                      <span className={styles.pillNote}>· {ci.note}</span>
                    ) : null}
                  </button>
                ))}
                <button
                  type="button"
                  className={styles.textLinkBtn}
                  onClick={startNewCheckIn}
                >
                  + {c.overview.logAnotherMood}
                </button>
              </div>
            </div>
          )}
        </section>
      ) : (
        <div className={styles.compactRestoreBar}>
          <button
            type="button"
            className={styles.textLinkBtn}
            onClick={() => onToggleSkipMood(false)}
          >
            {c.overview.enableMood}
          </button>
        </div>
      )}

      {/* Quick Actions Grid */}
      <section
        className={styles.sectionCard}
        aria-labelledby="journal-quick-actions-heading"
      >
        <div className={styles.sectionHeader}>
          <h3 id="journal-quick-actions-heading" className={styles.sectionTitle}>
            {c.overview.quickActionsTitle}
          </h3>
        </div>
        <div className={styles.quickActionGrid}>
          <button
            type="button"
            className={styles.quickActionTile}
            data-accent="orange"
            onClick={() => onStartTemplate("tpl-daily")}
          >
            <span className={styles.quickActionIcon} aria-hidden="true">
              <PenLine size={18} />
            </span>
            <span className={styles.quickActionLabel}>{c.overview.actionDaily}</span>
          </button>

          <button
            type="button"
            className={styles.quickActionTile}
            data-accent="lime"
            onClick={() => onStartTemplate("tpl-gratitude")}
          >
            <span className={styles.quickActionIcon} aria-hidden="true">
              <Heart size={18} />
            </span>
            <span className={styles.quickActionLabel}>{c.overview.actionGratitude}</span>
          </button>

          <button
            type="button"
            className={styles.quickActionTile}
            data-accent="green"
            onClick={() => onStartTemplate("tpl-brain-dump")}
          >
            <span className={styles.quickActionIcon} aria-hidden="true">
              <Wind size={18} />
            </span>
            <span className={styles.quickActionLabel}>{c.overview.actionBrainDump}</span>
          </button>

          <button
            type="button"
            className={styles.quickActionTile}
            data-accent="lilac"
            onClick={() => onAnswerPrompt(promptText)}
          >
            <span className={styles.quickActionIcon} aria-hidden="true">
              <Lightbulb size={18} />
            </span>
            <span className={styles.quickActionLabel}>{c.overview.actionPrompt}</span>
          </button>
        </div>
      </section>

      {/* Daily Writing Prompt + Personal Overview */}
      <div className={styles.overviewTwoCol}>
        {/* Personal Overview Stats */}
        <section className={styles.sectionCard} aria-labelledby="journal-stats-heading">
          <div className={styles.sectionHeader}>
            <h3 id="journal-stats-heading" className={styles.sectionTitle}>
              {c.overview.statsTitle}
            </h3>
          </div>

          <div className={styles.statsGrid}>
            <div className={styles.statTile}>
              <span className={styles.statNumber}>{stats.totalEntries}</span>
              <span className={styles.statLabel}>{c.overview.statEntries}</span>
            </div>
            <div className={styles.statTile}>
              <span className={styles.statNumber}>{stats.daysJournaled}</span>
              <span className={styles.statLabel}>{c.overview.statDays}</span>
            </div>
            <div className={styles.statTile}>
              <span className={styles.statNumber}>
                <Flame size={18} className={styles.inlineAccentIcon} aria-hidden="true" />
                {formatMessage(c.overview.statStreakUnit, { count: stats.currentStreak })}
              </span>
              <span className={styles.statLabel}>{c.overview.statStreak}</span>
            </div>
            <div className={styles.statTile}>
              <span className={styles.statNumber}>
                {stats.totalWords.toLocaleString()}
              </span>
              <span className={styles.statLabel}>{c.overview.statWords}</span>
            </div>
          </div>

          <p className={styles.gentleNote}>{c.overview.statStreakGentle}</p>

          <div className={styles.recentMoodStrip}>
            <span className={styles.microLabel}>{c.overview.recentMoodsTitle}</span>
            <div className={styles.recentMoodDays}>
              {stats.recentMoodDays.map((day) => (
                <button
                  key={day.dateKey}
                  type="button"
                  className={styles.recentDayBtn}
                  onClick={() => onOpenDateInCalendar(day.dateKey)}
                  title={formatMediumDate(day.dateKey, locale)}
                >
                  <span className={styles.recentDayVisual}>
                    {day.mood ? (
                      <MoodIcon mood={day.mood} size={24} />
                    ) : day.entryCount > 0 ? (
                      <span className={styles.entryDotBadge}>
                        <BookOpen size={13} aria-hidden="true" />
                      </span>
                    ) : (
                      <span className={styles.emptyDayCircle} aria-hidden="true" />
                    )}
                  </span>
                  <span className={styles.recentDayNum}>{day.dateKey.slice(8)}</span>
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* Daily Prompt Card */}
        <section className={styles.promptCard} aria-labelledby="journal-prompt-heading">
          {!promptDismissed ? (
            <>
              <div className={styles.sectionHeader}>
                <span className={styles.eyebrowPill}>{c.overview.promptEyebrow}</span>
                <div className={styles.promptHeaderActions}>
                  <button
                    type="button"
                    className={styles.iconGhostBtn}
                    onClick={() =>
                      setPromptIndex((prev) => (prev + 1) % DAILY_PROMPTS.length)
                    }
                    aria-label={c.overview.shufflePrompt}
                    title={c.overview.shufflePrompt}
                  >
                    <RefreshCw size={14} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className={styles.iconGhostBtn}
                    onClick={() => setPromptDismissed(true)}
                    aria-label={c.overview.dismissPrompt}
                    title={c.overview.dismissPrompt}
                  >
                    <X size={14} aria-hidden="true" />
                  </button>
                </div>
              </div>

              <h3 id="journal-prompt-heading" className={styles.promptQuote}>
                “{promptText}”
              </h3>

              <div className={styles.promptFooter}>
                <ActionButton
                  variant="primary"
                  onClick={() => onAnswerPrompt(promptText)}
                >
                  <PenLine size={15} aria-hidden="true" />
                  {c.overview.answerPrompt}
                </ActionButton>
                <ActionButton
                  variant="secondary"
                  onClick={() =>
                    setPromptIndex((prev) => (prev + 1) % DAILY_PROMPTS.length)
                  }
                >
                  {c.overview.shufflePrompt}
                </ActionButton>
              </div>
            </>
          ) : (
            <div className={styles.promptDismissedBox}>
              <p className={styles.sectionSub}>{c.overview.emptyOverview}</p>
              <ActionButton variant="secondary" onClick={() => setPromptDismissed(false)}>
                {c.overview.showPrompt}
              </ActionButton>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
