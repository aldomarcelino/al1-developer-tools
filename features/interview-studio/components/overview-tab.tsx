"use client";

import { useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  Circle,
  Clock,
  History,
  Play,
  Plus,
  SkipForward,
  Trash2,
} from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import { Checkbox } from "@/components/ui/checkbox";
import { CustomSelect } from "@/components/ui/custom-select";
import { TextField } from "@/components/ui/text-field";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import { ROADMAP_MILESTONES } from "../constants";
import { CURATED_QUESTIONS } from "../data/questions";
import { generatePrepSchedule, type SchedulePreset } from "../services/prep-scheduler";
import { computeReadiness } from "../services/readiness";
import { makeStudioId } from "../store/storage";
import type { InterviewProject, StudioTab } from "../types";
import styles from "../styles.module.css";

type StudioDict = Dictionary["interviewStudio"];

function formatCountdown(dateStr: string, t: StudioDict["overview"]): string {
  if (!dateStr) return t.dateNotSet;
  const target = new Date(dateStr);
  if (Number.isNaN(target.getTime())) return t.dateNotSet;
  const now = new Date();
  const diffDays = Math.ceil((target.getTime() - now.getTime()) / 86_400_000);
  if (diffDays === 0) return t.today;
  if (diffDays < 0) return t.passed;
  return t.daysLeft.replace("{count}", String(diffDays));
}

function roadmapStateLabel(
  state: "pending" | "in_progress" | "done",
  isId: boolean
): string {
  if (state === "done") return isId ? "Selesai" : "Done";
  if (state === "in_progress") return isId ? "Berjalan" : "In progress";
  return isId ? "Belum" : "Pending";
}

export function OverviewTab({
  project,
  t,
  onNavigate,
  onStartMock,
  onUpdateProject,
}: {
  project: InterviewProject;
  t: StudioDict;
  onNavigate: (tab: StudioTab) => void;
  onStartMock: () => void;
  onUpdateProject: (updater: (prev: InterviewProject) => InterviewProject) => void;
}) {
  const [checklistDraft, setChecklistDraft] = useState("");
  const [expandedMilestone, setExpandedMilestone] = useState<string | null>(
    "understand_role"
  );

  const isId = project.language === "id";
  const readiness = computeReadiness(project, project.language);
  const countdownText = formatCountdown(project.interviewDateTime, t.overview);

  const allQuestions = [...project.customQuestions, ...CURATED_QUESTIONS];
  const questionMap = new Map(allQuestions.map((q) => [q.id, q]));

  const weakQuestionList = Object.values(project.questionProgress)
    .filter((p) => p.markedDifficult || (p.confidence > 0 && p.confidence <= 2))
    .slice(0, 4)
    .map((p) => ({
      progress: p,
      question: questionMap.get(p.questionId),
    }))
    .filter((entry) => Boolean(entry.question));

  const recentSessions = project.mockSessions.slice(0, 3);

  const toggleRoadmapState = (id: string) => {
    onUpdateProject((prev) => {
      const cur = prev.roadmapProgress[id] ?? "pending";
      const next =
        cur === "pending" ? "in_progress" : cur === "in_progress" ? "done" : "pending";
      return {
        ...prev,
        roadmapProgress: { ...prev.roadmapProgress, [id]: next },
      };
    });
  };

  const regenerateSchedule = (preset: SchedulePreset) => {
    onUpdateProject((prev) => ({
      ...prev,
      prepPlan: {
        ...prev.prepPlan,
        preset,
        tasks: generatePrepSchedule({
          preset,
          dailyMinutes: prev.prepPlan.dailyMinutes,
          interviewType: prev.interviewType,
          language: prev.language,
        }),
      },
    }));
  };

  const addChecklistItem = () => {
    const trimmed = checklistDraft.trim();
    if (!trimmed) return;
    onUpdateProject((prev) => ({
      ...prev,
      checklist: [
        ...prev.checklist,
        {
          id: makeStudioId("chk"),
          group: "general",
          text: trimmed,
          done: false,
          isCustom: true,
        },
      ],
    }));
    setChecklistDraft("");
  };

  const scheduleOptions: Array<{ value: SchedulePreset; label: string }> = isId
    ? [
        { value: "tomorrow", label: "1 hari (Besok)" },
        { value: "3_days", label: "3 hari" },
        { value: "7_days", label: "7 hari" },
        { value: "14_days", label: "14 hari" },
      ]
    : [
        { value: "tomorrow", label: "1 day (Tomorrow)" },
        { value: "3_days", label: "3 days" },
        { value: "7_days", label: "7 days" },
        { value: "14_days", label: "14 days" },
      ];

  return (
    <div className={styles.sectionStack}>
      {/* Hero Summary Banner */}
      <section className={styles.overviewHero}>
        <div className={styles.overviewMeta}>
          <span className={styles.badgeAccent}>
            <CalendarClock size={13} aria-hidden="true" />
            {countdownText}
          </span>
          <span className={styles.badge}>{t.types[project.interviewType]}</span>
          <span className={styles.badge}>{t.formats[project.interviewFormat]}</span>
          <span className={styles.badge}>{t.levels[project.experienceLevel]}</span>
        </div>

        <div className={styles.overviewHeaderRow}>
          <div>
            <h2 className={styles.overviewTitle}>
              {project.companyName} · {project.jobTitle}
            </h2>
            {project.interviewStage && (
              <p className={styles.mutedText}>{project.interviewStage}</p>
            )}
          </div>
          <div className={styles.actions}>
            <ActionButton variant="primary" size="sm" onClick={onStartMock}>
              <Play size={15} aria-hidden="true" />
              {t.actions.startMock}
            </ActionButton>
            <ActionButton size="sm" onClick={() => onNavigate("workshop")}>
              {t.actions.continuePrep}
              <ArrowRight size={15} aria-hidden="true" />
            </ActionButton>
          </div>
        </div>

        {/* Flat Actionable Metrics Strip (no nested cards) */}
        <div className={styles.metricsStripGrid}>
          <button
            type="button"
            className={styles.metricTileBtn}
            onClick={() => onNavigate("questions")}
          >
            <span className={styles.statLabel}>{t.overview.stats.practiced}</span>
            <strong className={styles.statValue}>
              {readiness.practicedQuestionsCount}
            </strong>
          </button>
          <button
            type="button"
            className={styles.metricTileBtn}
            onClick={() => onNavigate("workshop")}
          >
            <span className={styles.statLabel}>{t.overview.stats.answered}</span>
            <strong className={styles.statValue}>{readiness.answersCount}</strong>
          </button>
          <button
            type="button"
            className={styles.metricTileBtn}
            onClick={() => onNavigate("workshop")}
          >
            <span className={styles.statLabel}>{t.overview.stats.stories}</span>
            <strong className={styles.statValue}>{project.stories.length}</strong>
          </button>
          <button
            type="button"
            className={styles.metricTileBtn}
            onClick={() => onNavigate("mock")}
          >
            <span className={styles.statLabel}>{t.overview.stats.mocks}</span>
            <strong className={styles.statValue}>{readiness.mockCount}</strong>
          </button>
        </div>
      </section>

      <div className={styles.twoColGrid}>
        {/* Preparation Completion + Next Actions */}
        <section className={styles.panelCard}>
          <div className={styles.cardHeader}>
            <h3 className={styles.cardTitle}>{t.overview.readinessTitle}</h3>
            <span className={styles.readinessPct}>{readiness.overallPercent}%</span>
          </div>
          <div
            className={styles.progressTrack}
            role="progressbar"
            aria-label={t.overview.readinessTitle}
            aria-valuenow={readiness.overallPercent}
          >
            <div style={{ width: `${readiness.overallPercent}%` }} />
          </div>
          <p className={styles.smallMuted}>{t.overview.readinessNote}</p>

          <div className={styles.breakdownList}>
            <div className={styles.breakdownRow}>
              <span>{t.overview.stats.answered} (25%)</span>
              <strong>{readiness.answersPercent}%</strong>
            </div>
            <div className={styles.breakdownRow}>
              <span>{t.overview.stats.mocks} (25%)</span>
              <strong>{readiness.mockPercent}%</strong>
            </div>
            <div className={styles.breakdownRow}>
              <span>{t.tabs.research} (20%)</span>
              <strong>{readiness.researchPercent}%</strong>
            </div>
            <div className={styles.breakdownRow}>
              <span>{t.overview.stats.stories} (15%)</span>
              <strong>{readiness.storiesPercent}%</strong>
            </div>
            <div className={styles.breakdownRow}>
              <span>{t.overview.checklistTitle} (15%)</span>
              <strong>{readiness.checklistPercent}%</strong>
            </div>
          </div>

          {readiness.recommendations.length > 0 && (
            <div className={styles.dashedSubSection}>
              <strong className={styles.subSectionLabel}>{t.overview.nextAction}</strong>
              <ul className={styles.plainList}>
                {readiness.recommendations.map((rec) => (
                  <li key={rec}>{rec}</li>
                ))}
              </ul>
            </div>
          )}
        </section>

        {/* Interactive Preparation Roadmap (vertical spine, no nested cards) */}
        <section className={styles.panelCard}>
          <div className={styles.cardHeader}>
            <h3 className={styles.cardTitle}>{t.overview.roadmapTitle}</h3>
            <span className={styles.badge}>
              {
                ROADMAP_MILESTONES.filter(
                  (m) => (project.roadmapProgress[m.id] ?? "pending") === "done"
                ).length
              }
              /{ROADMAP_MILESTONES.length}
            </span>
          </div>
          <ol className={styles.roadmapSpineList}>
            {ROADMAP_MILESTONES.map((step, index) => {
              const state = project.roadmapProgress[step.id] ?? "pending";
              const isExpanded = expandedMilestone === step.id;
              return (
                <li key={step.id} className={styles.roadmapSpineItem} data-state={state}>
                  <div className={styles.roadmapRow}>
                    <button
                      type="button"
                      className={styles.roadmapToggle}
                      onClick={() => toggleRoadmapState(step.id)}
                      title={roadmapStateLabel(state, isId)}
                      aria-label={t.overview.roadmapSteps[step.id]}
                    >
                      {state === "done" ? (
                        <CheckCircle2 size={18} color="var(--palette-green)" />
                      ) : state === "in_progress" ? (
                        <Clock size={18} color="var(--palette-orange)" />
                      ) : (
                        <Circle size={18} />
                      )}
                    </button>
                    <button
                      type="button"
                      className={styles.roadmapTitleBtn}
                      aria-expanded={isExpanded}
                      onClick={() => setExpandedMilestone(isExpanded ? null : step.id)}
                    >
                      <span>
                        {index + 1}. {t.overview.roadmapSteps[step.id]}
                      </span>
                      <span className={styles.badge}>
                        {roadmapStateLabel(state, isId)}
                      </span>
                    </button>
                  </div>
                  {isExpanded && (
                    <div className={styles.roadmapDetail}>
                      <ActionButton size="sm" onClick={() => onNavigate(step.targetTab)}>
                        {t.tabs[step.targetTab]}
                        <ArrowRight size={14} aria-hidden="true" />
                      </ActionButton>
                    </div>
                  )}
                </li>
              );
            })}
          </ol>
        </section>
      </div>

      {/* Focus Areas & Recent Practice Sessions */}
      <div className={styles.twoColGrid}>
        <section className={styles.panelCard}>
          <div className={styles.cardHeader}>
            <h3 className={styles.cardTitle}>
              {isId ? "Area yang Perlu Ditingkatkan" : "Areas Requiring Practice"}
            </h3>
            <ActionButton size="sm" onClick={() => onNavigate("questions")}>
              {t.questions.practiceWeak}
            </ActionButton>
          </div>
          {weakQuestionList.length === 0 && readiness.missingCompetencies.length === 0 ? (
            <p className={styles.smallMuted}>
              {isId
                ? "Belum ada pertanyaan yang ditandai sulit atau bernilai rendah. Tandai tingkat keyakinan di Bank Pertanyaan."
                : "No low-confidence or difficult questions flagged yet. Rate your confidence in the Question Bank."}
            </p>
          ) : (
            <div className={styles.flatList}>
              {weakQuestionList.map(({ progress, question }) => (
                <div key={progress.questionId} className={styles.flatListRow}>
                  <div className={styles.flatRowMain}>
                    <AlertCircle size={14} aria-hidden="true" color="var(--warning)" />
                    <span>{question!.text[project.language]}</span>
                  </div>
                  <span className={styles.badge}>
                    {progress.confidence > 0 ? `${progress.confidence}/5` : "Difficult"}
                  </span>
                </div>
              ))}
              {readiness.missingCompetencies.length > 0 && (
                <div className={styles.dashedSubSection}>
                  <span className={styles.smallMuted}>
                    {isId ? "Kompetensi belum ada cerita:" : "Uncovered competencies:"}{" "}
                    <strong>
                      {readiness.missingCompetencies
                        .slice(0, 4)
                        .map((c) => t.competencies[c])
                        .join(", ")}
                    </strong>
                  </span>
                </div>
              )}
            </div>
          )}
        </section>

        <section className={styles.panelCard}>
          <div className={styles.cardHeader}>
            <h3 className={styles.cardTitle}>
              {isId ? "Sesi Latihan Terakhir" : "Recent Practice Sessions"}
            </h3>
            <ActionButton size="sm" onClick={() => onNavigate("progress")}>
              <History size={14} aria-hidden="true" />
              {t.tabs.progress}
            </ActionButton>
          </div>
          {recentSessions.length === 0 ? (
            <p className={styles.smallMuted}>{t.progress.noHistoryDesc}</p>
          ) : (
            <div className={styles.flatList}>
              {recentSessions.map((session) => {
                const totalSec = session.attempts.reduce(
                  (a, b) => a + b.durationSeconds,
                  0
                );
                return (
                  <div key={session.id} className={styles.flatListRow}>
                    <div className={styles.flatRowMain}>
                      <strong>{t.types[session.interviewType]}</strong>
                      <span className={styles.smallMuted}>
                        {new Date(session.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                    <span className={styles.badge}>
                      {session.attempts.length} Q · {totalSec}s
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Schedule & Checklist */}
      <div className={styles.twoColGrid}>
        <section className={styles.panelCard}>
          <div className={styles.cardHeader}>
            <h3 className={styles.cardTitle}>{t.overview.plannerTitle}</h3>
            <CustomSelect
              variant="compact"
              ariaLabel={t.overview.plannerTitle}
              value={project.prepPlan.preset}
              onChange={(val) => regenerateSchedule(val as SchedulePreset)}
              options={scheduleOptions}
            />
          </div>
          <div className={styles.flatList}>
            {project.prepPlan.tasks.map((task) => (
              <div
                key={task.id}
                className={`${styles.flatListRow} ${
                  task.done || task.skipped ? styles.taskRowDone : ""
                }`}
              >
                <label className={styles.checkboxLabel}>
                  <Checkbox
                    checked={task.done}
                    onChange={(e) =>
                      onUpdateProject((prev) => ({
                        ...prev,
                        prepPlan: {
                          ...prev.prepPlan,
                          tasks: prev.prepPlan.tasks.map((tk) =>
                            tk.id === task.id
                              ? { ...tk, done: e.target.checked, skipped: false }
                              : tk
                          ),
                        },
                      }))
                    }
                  />
                  <span
                    className={task.done || task.skipped ? styles.strikeText : undefined}
                  >
                    <strong>D{task.dayNumber}:</strong> {task.title}
                  </span>
                </label>
                <div className={styles.flatRowActions}>
                  <span className={styles.smallMuted}>{task.estimatedMinutes}m</span>
                  <button
                    type="button"
                    className={styles.iconGhostBtn}
                    title={isId ? "Lewati" : "Skip"}
                    aria-label={isId ? "Lewati" : "Skip"}
                    onClick={() =>
                      onUpdateProject((prev) => ({
                        ...prev,
                        prepPlan: {
                          ...prev.prepPlan,
                          tasks: prev.prepPlan.tasks.map((tk) =>
                            tk.id === task.id ? { ...tk, skipped: !tk.skipped } : tk
                          ),
                        },
                      }))
                    }
                  >
                    <SkipForward size={13} aria-hidden="true" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className={styles.panelCard}>
          <div className={styles.cardHeader}>
            <h3 className={styles.cardTitle}>{t.overview.checklistTitle}</h3>
            <span className={styles.badge}>
              {project.checklist.filter((c) => c.done).length}/{project.checklist.length}
            </span>
          </div>
          <div className={styles.inlineForm}>
            <TextField
              variant="compact"
              placeholder={t.overview.addCustomChecklist}
              aria-label={t.overview.addCustomChecklist}
              value={checklistDraft}
              onChange={(e) => setChecklistDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addChecklistItem();
                }
              }}
              fieldClassName={styles.flexField}
            />
            <button
              type="button"
              className={styles.inlineAddBtn}
              aria-label={t.actions.add}
              onClick={addChecklistItem}
            >
              <Plus size={15} aria-hidden="true" />
            </button>
          </div>
          <div className={styles.flatList}>
            {project.checklist.map((item) => (
              <div key={item.id} className={styles.flatListRow}>
                <label className={styles.checkboxLabel}>
                  <Checkbox
                    checked={item.done}
                    onChange={(e) =>
                      onUpdateProject((prev) => ({
                        ...prev,
                        checklist: prev.checklist.map((c) =>
                          c.id === item.id ? { ...c, done: e.target.checked } : c
                        ),
                      }))
                    }
                  />
                  <span className={item.done ? styles.strikeText : undefined}>
                    {item.text}
                  </span>
                </label>
                {item.isCustom && (
                  <button
                    type="button"
                    className={styles.iconGhostBtn}
                    aria-label={t.actions.delete}
                    onClick={() =>
                      onUpdateProject((prev) => ({
                        ...prev,
                        checklist: prev.checklist.filter((c) => c.id !== item.id),
                      }))
                    }
                  >
                    <Trash2 size={13} aria-hidden="true" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
