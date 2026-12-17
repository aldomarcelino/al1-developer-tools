"use client";

import { useState } from "react";
import { AlertTriangle, Check, Copy, Link2, Play, Plus, Trash2 } from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import { Checkbox } from "@/components/ui/checkbox";
import { CustomSelect } from "@/components/ui/custom-select";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { NumberInput } from "@/components/ui/number-input";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { TextAreaField, TextField } from "@/components/ui/text-field";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import { COMPETENCIES, FRAMEWORK_SECTIONS } from "../constants";
import { analyzeAnswerDraft } from "../services/answer-analysis";
import { makeStudioId } from "../store/storage";
import type {
  AnswerDraft,
  AnswerFramework,
  CompetencyId,
  InterviewProject,
  QuestionItem,
  StoryItem,
} from "../types";
import styles from "../styles.module.css";

type StudioDict = Dictionary["interviewStudio"];

const SECTION_PROMPTS: Record<string, { en: string; id: string }> = {
  situation: {
    en: "Situation: What was the context?",
    id: "Situation: Apa konteksnya?",
  },
  task: {
    en: "Task: What was your responsibility?",
    id: "Task: Apa tanggung jawab Anda?",
  },
  action: {
    en: "Action: What did you personally do?",
    id: "Action: Apa langkah pribadi Anda?",
  },
  result: { en: "Result: What was the outcome?", id: "Result: Apa hasil nyatanya?" },
  challenge: {
    en: "Challenge: What obstacle did you face?",
    id: "Challenge: Tantangan apa yang dihadapi?",
  },
  present: {
    en: "Present: Where are you focused now?",
    id: "Present: Fokus Anda saat ini?",
  },
  past: { en: "Past: 1-2 relevant achievements", id: "Past: 1-2 pencapaian relevan" },
  future: { en: "Future: Why this role next?", id: "Future: Mengapa peran ini?" },
  point: { en: "Point: Your clear main answer", id: "Point: Jawaban inti Anda" },
  reason: { en: "Reason: Why it matters", id: "Reason: Alasan utamanya" },
  example: { en: "Example: Concrete proof", id: "Example: Contoh nyata" },
  point_again: { en: "Point: Brief closing takeaway", id: "Point: Penutup ringkas" },
  problem: {
    en: "Problem: What needed solving?",
    id: "Problem: Masalah apa yang dihadapi?",
  },
  approach: {
    en: "Approach: Options & solution chosen",
    id: "Approach: Pendekatan yang dipilih",
  },
  tradeoff: {
    en: "Trade-off: Constraints & compromises",
    id: "Trade-off: Batasan & kompromi",
  },
  outcome: { en: "Outcome: Impact & learnings", id: "Outcome: Dampak & pelajaran" },
  answer: { en: "Answer: Structured response", id: "Jawaban: Uraian lengkap" },
};

export function AnswerWorkshopTab({
  project,
  allQuestions,
  selectedQuestionId,
  onSelectQuestion,
  t,
  onUpdateProject,
  onPracticeQuestion,
}: {
  project: InterviewProject;
  allQuestions: QuestionItem[];
  selectedQuestionId: string;
  onSelectQuestion: (id: string) => void;
  t: StudioDict;
  onUpdateProject: (updater: (prev: InterviewProject) => InterviewProject) => void;
  onPracticeQuestion: (questionId: string) => void;
}) {
  const [subTab, setSubTab] = useState<"builder" | "stories">("builder");
  const [copied, setCopied] = useState(false);
  const [showStoryModal, setShowStoryModal] = useState(false);
  const [editingStory, setEditingStory] = useState<StoryItem | null>(null);

  // Story form state
  const [stTitle, setStTitle] = useState("");
  const [stOrg, setStOrg] = useState("");
  const [stContext, setStContext] = useState("");
  const [stChallenge, setStChallenge] = useState("");
  const [stResp, setStResp] = useState("");
  const [stActions, setStActions] = useState("");
  const [stResults, setStResults] = useState("");
  const [stLessons, setStLessons] = useState("");
  const [stSkills, setStSkills] = useState("");
  const [stComps, setStComps] = useState<CompetencyId[]>(["problem_solving"]);

  const lang = project.language;
  const question =
    allQuestions.find((q) => q.id === selectedQuestionId) ?? allQuestions[0];

  const draft: AnswerDraft = (question && project.answers[question.id]) ?? {
    questionId: question?.id ?? "",
    framework: question?.recommendedFramework ?? "star",
    sections: {},
    notes: "",
    targetSeconds: question?.recommendedSeconds ?? 120,
    linkedStoryIds: [],
    updatedAt: new Date().toISOString(),
  };

  const saveDraft = (next: AnswerDraft) => {
    if (!question) return;
    onUpdateProject((prev) => ({
      ...prev,
      answers: {
        ...prev.answers,
        [question.id]: { ...next, updatedAt: new Date().toISOString() },
      },
      questionProgress: {
        ...prev.questionProgress,
        [question.id]: {
          ...(prev.questionProgress[question.id] ?? {
            questionId: question.id,
            bookmarked: false,
            confidence: 0,
            markedDifficult: false,
            lastPracticedAt: null,
            practiceCount: 0,
          }),
          status:
            prev.questionProgress[question.id]?.status === "confident"
              ? "confident"
              : "drafted",
        },
      },
    }));
  };

  const keys = FRAMEWORK_SECTIONS[draft.framework];
  const combinedAnswer = keys
    .map((k) => (draft.sections[k] ?? "").trim())
    .filter(Boolean)
    .join("\n\n");

  const checks = analyzeAnswerDraft({
    framework: draft.framework,
    sections: draft.sections,
    targetSeconds: draft.targetSeconds,
    wpm: project.speakingRateWpm,
    language: lang,
  });

  const handleCopy = async () => {
    if (!combinedAnswer) return;
    await navigator.clipboard.writeText(combinedAnswer).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1500);
  };

  const openNewStory = (story?: StoryItem) => {
    setEditingStory(story ?? null);
    setStTitle(story?.title ?? "");
    setStOrg(story?.organization ?? "");
    setStContext(story?.context ?? "");
    setStChallenge(story?.challenge ?? "");
    setStResp(story?.responsibility ?? "");
    setStActions(story?.actions ?? "");
    setStResults(story?.results ?? "");
    setStLessons(story?.lessons ?? "");
    setStSkills(story?.skills.join(", ") ?? "");
    setStComps(story?.competencies ?? ["problem_solving"]);
    setShowStoryModal(true);
  };

  const saveStory = (e: React.FormEvent) => {
    e.preventDefault();
    if (!stTitle.trim()) return;
    const item: StoryItem = {
      id: editingStory?.id ?? makeStudioId("story"),
      title: stTitle.trim(),
      organization: stOrg.trim(),
      context: stContext.trim(),
      challenge: stChallenge.trim(),
      responsibility: stResp.trim(),
      actions: stActions.trim(),
      results: stResults.trim(),
      lessons: stLessons.trim(),
      skills: stSkills
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
      competencies: stComps,
      evidence: editingStory?.evidence ?? "",
      notes: editingStory?.notes ?? "",
      linkedQuestionIds: editingStory?.linkedQuestionIds ?? [],
      updatedAt: new Date().toISOString(),
    };
    onUpdateProject((prev) => ({
      ...prev,
      stories: editingStory
        ? prev.stories.map((s) => (s.id === item.id ? item : s))
        : [item, ...prev.stories],
    }));
    setShowStoryModal(false);
  };

  const toggleStoryLink = (storyId: string) => {
    if (!question) return;
    const linked = draft.linkedStoryIds.includes(storyId);
    const nextLinked = linked
      ? draft.linkedStoryIds.filter((id) => id !== storyId)
      : [...draft.linkedStoryIds, storyId];
    saveDraft({ ...draft, linkedStoryIds: nextLinked });
  };

  const coveredComps = new Set<CompetencyId>();
  for (const s of project.stories) {
    for (const c of s.competencies) coveredComps.add(c);
  }

  return (
    <div className={styles.sectionStack}>
      <SegmentedTabs<"builder" | "stories">
        ariaLabel={t.tabs.workshop}
        value={subTab}
        onChange={setSubTab}
        size="sm"
        options={[
          { value: "builder", label: t.workshop.tabBuilder },
          {
            value: "stories",
            label: `${t.workshop.tabStories} (${project.stories.length})`,
          },
        ]}
      />

      {subTab === "builder" ? (
        <div className={styles.workshopSplit}>
          <div className={styles.panelCard}>
            <div className={styles.fieldGrid}>
              <CustomSelect
                label={t.workshop.selectQuestion}
                layout="stacked"
                value={question?.id ?? ""}
                onChange={onSelectQuestion}
                options={allQuestions.slice(0, 80).map((q) => ({
                  value: q.id,
                  label: q.text[lang],
                }))}
              />
              <CustomSelect
                label={t.workshop.frameworkLabel}
                layout="stacked"
                value={draft.framework}
                onChange={(v) => saveDraft({ ...draft, framework: v as AnswerFramework })}
                options={(
                  ["star", "car", "ppf", "prep", "pato", "freeform"] as AnswerFramework[]
                ).map((fw) => ({
                  value: fw,
                  label: t.frameworks[fw],
                }))}
              />
              <NumberInput
                label={`${t.workshop.targetDuration} (s)`}
                min={30}
                max={300}
                step={15}
                value={draft.targetSeconds}
                onChange={(e) =>
                  saveDraft({
                    ...draft,
                    targetSeconds: parseInt(e.target.value, 10) || 90,
                  })
                }
              />
              <NumberInput
                label={t.workshop.speakingRate}
                min={80}
                max={200}
                step={5}
                value={project.speakingRateWpm}
                onChange={(e) =>
                  onUpdateProject((prev) => ({
                    ...prev,
                    speakingRateWpm: parseInt(e.target.value, 10) || 130,
                  }))
                }
              />
            </div>

            {keys.map((key) => {
              const prompt = SECTION_PROMPTS[key];
              return (
                <TextAreaField
                  key={key}
                  label={prompt ? prompt[lang] : key}
                  rows={3}
                  value={draft.sections[key] ?? ""}
                  onChange={(e) =>
                    saveDraft({
                      ...draft,
                      sections: { ...draft.sections, [key]: e.target.value },
                    })
                  }
                />
              );
            })}

            <TextAreaField
              label={t.setup.notes}
              rows={2}
              value={draft.notes}
              onChange={(e) => saveDraft({ ...draft, notes: e.target.value })}
            />

            <div className={styles.actions}>
              <ActionButton size="sm" onClick={handleCopy} disabled={!combinedAnswer}>
                {copied ? <Check size={14} /> : <Copy size={14} />}
                {copied ? t.actions.copied : t.actions.copy}
              </ActionButton>
              {question && (
                <ActionButton
                  variant="primary"
                  size="sm"
                  onClick={() => onPracticeQuestion(question.id)}
                >
                  <Play size={14} aria-hidden="true" />
                  {t.questions.practiceNow}
                </ActionButton>
              )}
            </div>
          </div>

          <aside className={styles.sectionStack}>
            {/* Speaking Metrics & Deterministic Quality Checks */}
            <div className={styles.panelCard}>
              <div className={styles.cardHeader}>
                <h3 className={styles.cardTitle}>{t.workshop.qualityChecks}</h3>
                <span className={styles.badge}>
                  {t.workshop.wordCount.replace("{count}", String(checks.wordCount))} ·{" "}
                  {t.workshop.estSpeakingTime.replace(
                    "{seconds}",
                    String(checks.estimatedSeconds)
                  )}
                </span>
              </div>

              <ul className={styles.checkList}>
                {checks.missingSections.length > 0 && (
                  <li className={styles.checkWarn}>
                    <AlertTriangle size={14} aria-hidden="true" />
                    Missing sections: {checks.missingSections.join(", ")}
                  </li>
                )}
                {checks.lengthStatus !== "good" && (
                  <li className={styles.checkWarn}>
                    <AlertTriangle size={14} aria-hidden="true" />
                    {checks.lengthStatus === "too_short"
                      ? `Answer may be brief for a ${draft.targetSeconds}s target.`
                      : `Answer may run longer than your ${draft.targetSeconds}s target.`}
                  </li>
                )}
                {!checks.hasConcreteExample && (
                  <li className={styles.checkWarn}>
                    <AlertTriangle size={14} aria-hidden="true" />
                    Add a concrete past project or situation for stronger proof.
                  </li>
                )}
                {!checks.hasMeasurableResult && (
                  <li className={styles.checkWarn}>
                    <AlertTriangle size={14} aria-hidden="true" />
                    Include a truthful outcome or observable impact where relevant.
                  </li>
                )}
                {checks.fillerMatches.length > 0 && (
                  <li className={styles.checkWarn}>
                    <AlertTriangle size={14} aria-hidden="true" />
                    Filler phrases spotted:{" "}
                    {checks.fillerMatches.map((f) => `${f.word} (${f.count})`).join(", ")}
                  </li>
                )}
                {checks.missingSections.length === 0 &&
                  checks.lengthStatus === "good" &&
                  checks.hasConcreteExample && (
                    <li className={styles.checkOk}>
                      <Check size={14} aria-hidden="true" />
                      All framework sections and target pacing look solid.
                    </li>
                  )}
              </ul>
            </div>

            {/* Combined Preview */}
            <div className={styles.panelCard}>
              <h3 className={styles.cardTitle}>{t.workshop.combinedPreview}</h3>
              <p className={styles.previewProse}>
                {combinedAnswer || t.workshop.selectQuestion}
              </p>
            </div>

            {/* Linked Personal Stories */}
            {project.stories.length > 0 && (
              <div className={styles.panelCard}>
                <h3 className={styles.cardTitle}>{t.workshop.linkedStories}</h3>
                <div className={styles.taskList}>
                  {project.stories.map((st) => (
                    <label key={st.id} className={styles.checkboxLabel}>
                      <Checkbox
                        checked={draft.linkedStoryIds.includes(st.id)}
                        onChange={() => toggleStoryLink(st.id)}
                      />
                      <span>{st.title}</span>
                    </label>
                  ))}
                </div>
              </div>
            )}
          </aside>
        </div>
      ) : (
        <div className={styles.sectionStack}>
          {/* Competency Coverage Matrix */}
          <section className={styles.panelCard}>
            <div className={styles.cardHeader}>
              <div>
                <h3 className={styles.cardTitle}>{t.workshop.storyMatrixTitle}</h3>
                <p className={styles.smallMuted}>{t.workshop.storyMatrixDesc}</p>
              </div>
              <ActionButton variant="primary" size="sm" onClick={() => openNewStory()}>
                <Plus size={14} aria-hidden="true" />
                {t.workshop.addStory}
              </ActionButton>
            </div>

            <div className={styles.matrixGrid}>
              {COMPETENCIES.map((comp) => {
                const count = project.stories.filter((s) =>
                  s.competencies.includes(comp)
                ).length;
                const covered = coveredComps.has(comp);
                return (
                  <div
                    key={comp}
                    className={`${styles.matrixCell} ${
                      covered ? styles.matrixCellCovered : styles.matrixCellMissing
                    }`}
                  >
                    <span>{t.competencies[comp]}</span>
                    <strong>{count}</strong>
                  </div>
                );
              })}
            </div>
          </section>

          {project.stories.length === 0 ? (
            <div className={styles.emptyBox}>
              <strong>{t.workshop.noStoriesTitle}</strong>
              <p className={styles.smallMuted}>{t.workshop.noStoriesDesc}</p>
            </div>
          ) : (
            <div className={styles.storyGrid}>
              {project.stories.map((story) => (
                <article key={story.id} className={styles.panelCard}>
                  <div className={styles.cardHeader}>
                    <h4 className={styles.cardTitle}>{story.title}</h4>
                    <div className={styles.actions}>
                      <ActionButton size="sm" onClick={() => openNewStory(story)}>
                        Edit
                      </ActionButton>
                      <ActionButton
                        size="sm"
                        iconOnly
                        dangerHover
                        aria-label={t.actions.delete}
                        onClick={() =>
                          onUpdateProject((prev) => ({
                            ...prev,
                            stories: prev.stories.filter((s) => s.id !== story.id),
                          }))
                        }
                      >
                        <Trash2 size={14} aria-hidden="true" />
                      </ActionButton>
                    </div>
                  </div>
                  {story.organization && (
                    <span className={styles.smallMuted}>{story.organization}</span>
                  )}
                  <p className={styles.smallText}>
                    <strong>{t.workshop.actionPrefix}</strong> {story.actions || "-"}
                  </p>
                  <p className={styles.smallText}>
                    <strong>{t.workshop.resultPrefix}</strong> {story.results || "-"}
                  </p>
                  <div className={styles.tagWrap}>
                    {story.competencies.map((c) => (
                      <span key={c} className={styles.badgeAccent}>
                        {t.competencies[c]}
                      </span>
                    ))}
                    {story.linkedQuestionIds.length > 0 && (
                      <span className={styles.badge}>
                        <Link2 size={11} aria-hidden="true" />
                        {story.linkedQuestionIds.length}
                      </span>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      )}

      {showStoryModal && (
        <ModalDialog
          open
          onClose={() => setShowStoryModal(false)}
          maxWidth={660}
          title={editingStory ? editingStory.title : t.workshop.addStory}
        >
          <form className={styles.modalForm} onSubmit={saveStory}>
            <div className={styles.fieldGrid}>
              <TextField
                label={t.workshop.storyFields.title}
                required
                autoFocus
                value={stTitle}
                onChange={(e) => setStTitle(e.target.value)}
              />
              <TextField
                label={t.workshop.storyFields.organization}
                value={stOrg}
                onChange={(e) => setStOrg(e.target.value)}
              />
            </div>
            <TextAreaField
              label={t.workshop.storyFields.context}
              rows={2}
              value={stContext}
              onChange={(e) => setStContext(e.target.value)}
            />
            <TextAreaField
              label={t.workshop.storyFields.responsibility}
              rows={2}
              value={stResp}
              onChange={(e) => setStResp(e.target.value)}
            />
            <TextAreaField
              label={t.workshop.storyFields.actions}
              rows={3}
              value={stActions}
              onChange={(e) => setStActions(e.target.value)}
            />
            <TextAreaField
              label={t.workshop.storyFields.results}
              rows={2}
              value={stResults}
              onChange={(e) => setStResults(e.target.value)}
            />
            <TextField
              label={t.workshop.storyFields.skills}
              value={stSkills}
              onChange={(e) => setStSkills(e.target.value)}
            />

            <div className={styles.competencyCheckGrid}>
              {COMPETENCIES.map((c) => (
                <label key={c} className={styles.checkboxLabel}>
                  <Checkbox
                    checked={stComps.includes(c)}
                    onChange={(e) =>
                      setStComps((prev) =>
                        e.target.checked
                          ? [...prev, c]
                          : prev.filter((item) => item !== c)
                      )
                    }
                  />
                  <span>{t.competencies[c]}</span>
                </label>
              ))}
            </div>

            <div className={styles.modalFooter}>
              <ActionButton size="sm" onClick={() => setShowStoryModal(false)}>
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
