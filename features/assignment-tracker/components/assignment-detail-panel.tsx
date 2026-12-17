"use client";

import { useEffect, useState } from "react";
import {
  ArrowLeft,
  CheckCircle2,
  Copy,
  ExternalLink,
  Pause,
  Play,
  Plus,
  Send,
  Square,
  Trash2,
  Users,
} from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import { Alert } from "@/components/ui/alert";
import { Checkbox } from "@/components/ui/checkbox";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { CustomSelect } from "@/components/ui/custom-select";
import { DatePicker } from "@/components/ui/date-picker";
import { NumberInput } from "@/components/ui/number-input";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { TextAreaField, TextField } from "@/components/ui/text-field";
import { prepareToolFile } from "@/lib/browser/tool-file-handoff";
import { useI18n } from "@/lib/i18n/context";
import {
  ALL_STATUSES,
  ASSIGNMENT_TYPES,
  DIFFICULTY_LEVELS,
  PRIORITY_LEVELS,
} from "../constants/index";
import { BREAKDOWN_TEMPLATES } from "../data/templates";
import {
  deriveSubmissionState,
  evaluateAssignmentPriority,
  getProgressPercent,
  isAssignmentOverdue,
} from "../services/priority-engine";
import { getTimerElapsedMs, type ActiveStudyTimer } from "../store/use-assignment-store";
import type {
  AssignmentAttachment,
  AssignmentItem,
  AssignmentProgressMode,
  AssignmentStatus,
  AssignmentType,
  AssignmentWorkspace,
  CustomBreakdownTemplate,
  DifficultyLevel,
  PriorityLevel,
  StudySessionLog,
} from "../types/index";
import styles from "../styles.module.css";

interface AssignmentDetailPanelProps {
  workspace: AssignmentWorkspace;
  assignment: AssignmentItem;
  activeTimer: ActiveStudyTimer | null;
  onBack: () => void;
  onUpdate: (patch: Partial<AssignmentItem>, activityNote?: string) => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onConfirmSubmission: (id: string) => void;
  onAttachFile: (
    file: File,
    kind: "submission_proof" | "reference_file"
  ) => Promise<AssignmentAttachment | null>;
  onRemoveAttachment: (att: AssignmentAttachment) => void;
  onSaveTemplate: (tpl: CustomBreakdownTemplate) => void;
  onStartTimer: (subtaskId: string | null) => void;
  onPauseTimer: () => void;
  onResumeTimer: () => void;
  onFinishTimer: (notes?: string, remainingOverride?: number | null) => void;
  onAddManualLog: (
    log: Omit<StudySessionLog, "id">,
    remainingOverride?: number | null
  ) => void;
}

function formatMsTimer(ms: number): string {
  const totalSec = Math.floor(ms / 1000);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function AssignmentDetailPanel({
  workspace,
  assignment,
  activeTimer,
  onBack,
  onUpdate,
  onDuplicate,
  onDelete,
  onConfirmSubmission,
  onAttachFile,
  onRemoveAttachment,
  onSaveTemplate,
  onStartTimer,
  onPauseTimer,
  onResumeTimer,
  onFinishTimer,
  onAddManualLog,
}: AssignmentDetailPanelProps) {
  const { t, locale } = useI18n();
  const dict = t.assignmentTracker;
  const lang = locale === "id" ? "id" : "en";

  const [tab, setTab] = useState<"details" | "submission" | "group" | "grade" | "focus">(
    "details"
  );
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [newSubtaskTitle, setNewSubtaskTitle] = useState("");
  const [newSubtaskMins, setNewSubtaskMins] = useState("30");
  const [newChecklistTitle, setNewChecklistTitle] = useState("");
  const [newMemberName, setNewMemberName] = useState("");
  const [newMemberTask, setNewMemberTask] = useState("");

  // Live timer display synced via interval against wall clock timestamps
  const isTimerForThis = activeTimer?.assignmentId === assignment.id;
  const [nowTick, setNowTick] = useState(() => Date.now());
  const [manualFocusMins, setManualFocusMins] = useState("45");
  const [manualFocusNotes, setManualFocusNotes] = useState("");

  useEffect(() => {
    if (!isTimerForThis || !activeTimer?.running) return;
    const id = window.setInterval(() => setNowTick(Date.now()), 500);
    return () => window.clearInterval(id);
  }, [isTimerForThis, activeTimer?.running]);

  const elapsedMs =
    isTimerForThis && activeTimer ? getTimerElapsedMs(activeTimer, nowTick) : 0;

  const ev = evaluateAssignmentPriority(assignment, workspace);
  const overdue = isAssignmentOverdue(assignment);
  const subState = deriveSubmissionState(assignment);
  const progressPct = getProgressPercent(assignment);
  const assignmentLogs = workspace.studyLogs.filter(
    (l) => l.assignmentId === assignment.id
  );

  const handleOpenFlashcards = () => {
    const content = [
      assignment.title,
      assignment.description,
      ...assignment.subtasks.map((s) => `${s.title}: ${s.notes || ""}`),
      assignment.notes,
    ]
      .filter(Boolean)
      .join("\n");
    const file = new File([content], `${assignment.title || "study"}.txt`, {
      type: "text/plain",
    });
    const url = prepareToolFile(
      { tool: "flashcard-maker", label: "Send to Flashcards", mode: "text" },
      file
    );
    window.open(url, "_blank", "noopener,noreferrer");
  };

  return (
    <div className={styles.root}>
      {/* Detail Header */}
      <div className={styles.panel}>
        <div className={styles.sectionHeader}>
          <div className={styles.topbarGroup}>
            <ActionButton
              variant="secondary"
              size="sm"
              iconOnly
              aria-label={dict.topbar.back}
              tooltip={dict.topbar.back}
              onClick={onBack}
            >
              <ArrowLeft size={15} aria-hidden="true" />
            </ActionButton>
            <span className={styles.statusBadge}>{dict.statuses[assignment.status]}</span>
            <span
              className={`${styles.badge} ${
                ev.effectivePriority === "critical"
                  ? styles.tone_orange
                  : ev.effectivePriority === "high"
                    ? styles.tone_lime
                    : styles.tone_neutral
              }`}
            >
              {dict.priorities[ev.effectivePriority]}
              {ev.isManualOverride ? " (Manual)" : " (Recommended)"}
            </span>
            {overdue && (
              <span className={styles.overdueBadge}>{dict.assignments.overdueTag}</span>
            )}
          </div>

          <div className={styles.topbarGroup}>
            <ActionButton variant="secondary" size="sm" onClick={handleOpenFlashcards}>
              <ExternalLink size={14} aria-hidden="true" />
              Flashcard Maker
            </ActionButton>
            <ActionButton variant="secondary" size="sm" onClick={onDuplicate}>
              <Copy size={14} aria-hidden="true" />
              {dict.common.duplicate}
            </ActionButton>
            <ActionButton
              variant="danger"
              size="sm"
              onClick={() => setConfirmDeleteOpen(true)}
            >
              <Trash2 size={14} aria-hidden="true" />
              {dict.common.delete}
            </ActionButton>
          </div>
        </div>

        <TextField
          value={assignment.title}
          onChange={(e) => onUpdate({ title: e.target.value })}
          aria-label={dict.quickAdd.titleLabel}
        />

        <SegmentedTabs
          value={tab}
          onChange={(v) => setTab(v as typeof tab)}
          size="sm"
          options={[
            {
              value: "details",
              label: `${dict.detail.overviewTab} (${assignment.subtasks.filter((s) => s.done).length}/${assignment.subtasks.length})`,
            },
            { value: "submission", label: dict.detail.submissionTab },
            { value: "group", label: dict.detail.groupTab },
            { value: "grade", label: dict.detail.gradeTab },
            { value: "focus", label: dict.detail.focusTab },
          ]}
        />
      </div>

      {/* Main Content + Right Metadata Sidebar */}
      <div className={styles.mainSideSplit}>
        <div>
          {tab === "details" && (
            <div className={styles.root}>
              <section className={styles.panel}>
                <div className={styles.sectionHeader}>
                  <h3 className={styles.sectionTitle}>Progress: {progressPct}%</h3>
                  <CustomSelect
                    value={assignment.progressMode}
                    onChange={(v) =>
                      onUpdate({ progressMode: v as AssignmentProgressMode })
                    }
                    variant="compact"
                    ariaLabel={dict.detail.progressMethod}
                    options={[
                      { value: "manual", label: dict.detail.modeManual },
                      { value: "subtask_count", label: dict.detail.modeSubtasks },
                      { value: "effort_weighted", label: dict.detail.modeEffort },
                    ]}
                  />
                </div>
                <div className={styles.progressTrack}>
                  <div
                    className={styles.progressFill}
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
                {assignment.progressMode === "manual" && (
                  <NumberInput
                    label={dict.detail.manualProgressLabel}
                    value={assignment.manualProgressPercent}
                    min={0}
                    max={100}
                    variant="compact"
                    onChange={(e) => {
                      const n = Math.min(100, Math.max(0, Number(e.target.value) || 0));
                      onUpdate({ manualProgressPercent: n });
                    }}
                  />
                )}
              </section>

              <section className={styles.panel}>
                <div className={styles.sectionHeader}>
                  <h3 className={styles.sectionTitle}>{dict.detail.subtasksTitle}</h3>
                  <div className={styles.topbarGroup}>
                    {BREAKDOWN_TEMPLATES[assignment.assignmentType] && (
                      <ActionButton
                        size="sm"
                        variant="secondary"
                        onClick={() => {
                          const steps =
                            BREAKDOWN_TEMPLATES[assignment.assignmentType] ?? [];
                          onUpdate({
                            subtasks: [
                              ...assignment.subtasks,
                              ...steps.map((st, idx) => ({
                                id: `subt-${Date.now()}-${idx}`,
                                title: st.title[lang],
                                description: "",
                                estimatedMinutes: st.estimatedMinutes,
                                deadline: null,
                                done: false,
                                dependsOnIds: [],
                                notes: "",
                                owner: "me" as const,
                              })),
                            ],
                          });
                        }}
                      >
                        {dict.detail.applyTemplateBtn.replace(
                          "{type}",
                          dict.types[assignment.assignmentType]
                        )}
                      </ActionButton>
                    )}
                    {assignment.subtasks.length > 0 && (
                      <ActionButton
                        size="sm"
                        variant="ghost"
                        onClick={() =>
                          onSaveTemplate({
                            id: `ctpl-${Date.now()}`,
                            name: assignment.title || dict.detail.customBreakdownDefault,
                            assignmentType: assignment.assignmentType,
                            steps: assignment.subtasks.map((s) => ({
                              title: s.title,
                              estimatedMinutes: s.estimatedMinutes ?? 30,
                            })),
                          })
                        }
                      >
                        {dict.detail.saveTemplateBtn}
                      </ActionButton>
                    )}
                  </div>
                </div>

                <div className={styles.listRows}>
                  {assignment.subtasks.map((sub, idx) => (
                    <div key={sub.id} className={styles.listRow}>
                      <label
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "8px",
                          cursor: "pointer",
                          textDecoration: sub.done ? "line-through" : "none",
                        }}
                      >
                        <Checkbox
                          checked={sub.done}
                          onChange={(e) =>
                            onUpdate({
                              subtasks: assignment.subtasks.map((x, i) =>
                                i === idx ? { ...x, done: e.target.checked } : x
                              ),
                            })
                          }
                        />
                        <span>{sub.title}</span>
                      </label>
                      <div className={styles.topbarGroup}>
                        <span className={styles.statusBadge}>
                          {sub.estimatedMinutes ?? "-"}m
                        </span>
                        <ActionButton
                          size="sm"
                          variant="ghost"
                          iconOnly
                          aria-label={dict.detail.removeSubtaskLabel}
                          onClick={() =>
                            onUpdate({
                              subtasks: assignment.subtasks.filter((_, i) => i !== idx),
                            })
                          }
                        >
                          <Trash2 size={14} aria-hidden="true" />
                        </ActionButton>
                      </div>
                    </div>
                  ))}
                </div>

                <div className={styles.toolbar}>
                  <TextField
                    value={newSubtaskTitle}
                    onChange={(e) => setNewSubtaskTitle(e.target.value)}
                    placeholder={dict.detail.subtaskPlaceholder}
                    variant="compact"
                  />
                  <NumberInput
                    value={newSubtaskMins}
                    type="text"
                    placeholder={dict.detail.minutesShortPlaceholder}
                    variant="compact"
                    onChange={(e) => setNewSubtaskMins(e.target.value)}
                  />
                  <ActionButton
                    size="sm"
                    variant="primary"
                    onClick={() => {
                      if (!newSubtaskTitle.trim()) return;
                      onUpdate({
                        subtasks: [
                          ...assignment.subtasks,
                          {
                            id: `subt-${Date.now()}`,
                            title: newSubtaskTitle.trim(),
                            description: "",
                            estimatedMinutes:
                              newSubtaskMins.trim() === ""
                                ? null
                                : Number(newSubtaskMins) || 30,
                            deadline: null,
                            done: false,
                            dependsOnIds: [],
                            notes: "",
                            owner: "me",
                          },
                        ],
                      });
                      setNewSubtaskTitle("");
                    }}
                  >
                    <Plus size={14} aria-hidden="true" /> {dict.detail.addBtn}
                  </ActionButton>
                </div>
              </section>

              <section className={styles.panel}>
                <TextAreaField
                  label={dict.detail.instructionsLabel}
                  value={assignment.instructions}
                  rows={3}
                  placeholder={dict.detail.instructionsPlaceholder}
                  onChange={(e) => onUpdate({ instructions: e.target.value })}
                />
                <TextAreaField
                  label={dict.detail.personalNotesLabel}
                  value={assignment.notes}
                  rows={3}
                  placeholder={dict.detail.personalNotesPlaceholder}
                  onChange={(e) => onUpdate({ notes: e.target.value })}
                />
              </section>
            </div>
          )}

          {tab === "submission" && (
            <section className={styles.panel}>
              <div className={styles.sectionHeader}>
                <div>
                  <h3 className={styles.sectionTitle}>
                    {dict.detail.submissionStateHeading.replace(
                      "{state}",
                      dict.detail.submissionStates[subState]
                    )}
                  </h3>
                  <p className={styles.sectionSub}>{dict.detail.confirmSubmitDesc}</p>
                </div>
                <ActionButton
                  variant="primary"
                  onClick={() => onConfirmSubmission(assignment.id)}
                >
                  <Send size={15} aria-hidden="true" />
                  {assignment.submissionConfirmed
                    ? dict.detail.updateSubmissionReceipt
                    : dict.overview.quickActions.markSubmitted}
                </ActionButton>
              </div>

              <div className={styles.twoCol}>
                <TextField
                  label={dict.detail.submissionMethodLabel}
                  value={assignment.submissionMethod}
                  onChange={(e) => onUpdate({ submissionMethod: e.target.value })}
                  placeholder={dict.detail.submissionMethodPlaceholder}
                  variant="compact"
                />
                <TextField
                  label={dict.detail.submissionUrlLabel}
                  value={assignment.submissionUrl}
                  onChange={(e) => onUpdate({ submissionUrl: e.target.value })}
                  placeholder="https://..."
                  variant="compact"
                />
                <TextField
                  label={dict.detail.requiredFormatLabel}
                  value={assignment.requiredFileFormat}
                  onChange={(e) => onUpdate({ requiredFileFormat: e.target.value })}
                  placeholder={dict.detail.requiredFormatPlaceholder}
                  variant="compact"
                />
                <CustomSelect
                  label={dict.detail.lateOverride}
                  layout="stacked"
                  variant="compact"
                  value={assignment.submissionLateOverride}
                  onChange={(v) =>
                    onUpdate({
                      submissionLateOverride: v as "auto" | "on_time" | "late",
                    })
                  }
                  options={[
                    { value: "auto", label: dict.detail.lateModes.auto },
                    { value: "on_time", label: dict.detail.lateModes.on_time },
                    { value: "late", label: dict.detail.lateModes.late },
                  ]}
                />
              </div>

              <div className={styles.listRows}>
                {assignment.submissionChecklist.map((chk, idx) => (
                  <div key={chk.id} className={styles.listRow}>
                    <label
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "8px",
                        cursor: "pointer",
                        textDecoration: chk.done ? "line-through" : "none",
                      }}
                    >
                      <Checkbox
                        checked={chk.done}
                        onChange={(e) =>
                          onUpdate({
                            submissionChecklist: assignment.submissionChecklist.map(
                              (c, i) => (i === idx ? { ...c, done: e.target.checked } : c)
                            ),
                          })
                        }
                      />
                      <span>{chk.title}</span>
                    </label>
                  </div>
                ))}
              </div>

              <div className={styles.inlineAddRow}>
                <TextField
                  value={newChecklistTitle}
                  onChange={(e) => setNewChecklistTitle(e.target.value)}
                  placeholder={dict.detail.customCheckPlaceholder}
                  variant="compact"
                />
                <button
                  type="button"
                  className={styles.inlineAddBtn}
                  onClick={() => {
                    if (!newChecklistTitle.trim()) return;
                    onUpdate({
                      submissionChecklist: [
                        ...assignment.submissionChecklist,
                        {
                          id: `subchk-${Date.now()}`,
                          title: newChecklistTitle.trim(),
                          done: false,
                        },
                      ],
                    });
                    setNewChecklistTitle("");
                  }}
                >
                  <Plus size={15} aria-hidden="true" />
                </button>
              </div>

              <div className={styles.sectionHeader}>
                <label className={styles.statLabel}>
                  {dict.detail.attachProofLabel}{" "}
                  <input
                    type="file"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (f) await onAttachFile(f, "submission_proof");
                      e.target.value = "";
                    }}
                  />
                </label>
                <a
                  href="/tools/document-submission-assistant"
                  target="_blank"
                  rel="noopener noreferrer"
                  className={styles.statusBadge}
                >
                  <ExternalLink size={12} aria-hidden="true" />
                  {dict.detail.docAssistantLink}
                </a>
              </div>

              {assignment.attachments.length > 0 && (
                <div className={styles.listRows}>
                  {assignment.attachments.map((att) => (
                    <div key={att.id} className={styles.listRow}>
                      <span>{att.title}</span>
                      <ActionButton
                        size="sm"
                        variant="ghost"
                        iconOnly
                        aria-label={dict.detail.deleteAttachmentLabel}
                        onClick={() => onRemoveAttachment(att)}
                      >
                        <Trash2 size={14} aria-hidden="true" />
                      </ActionButton>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {tab === "group" && (
            <section className={styles.panel}>
              <div className={styles.sectionHeader}>
                <h3 className={styles.sectionTitle}>
                  <Users size={16} aria-hidden="true" /> {dict.detail.groupTab}
                </h3>
                <label
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "8px",
                    cursor: "pointer",
                    fontSize: "0.85rem",
                  }}
                >
                  <Checkbox
                    checked={assignment.isGroupProject}
                    onChange={(e) => onUpdate({ isGroupProject: e.target.checked })}
                  />
                  <span>{dict.detail.groupAssignmentToggle}</span>
                </label>
              </div>

              <Alert variant="info">{dict.detail.groupDisclaimer}</Alert>

              <TextField
                label={dict.detail.groupNameLabel}
                value={assignment.groupName}
                onChange={(e) => onUpdate({ groupName: e.target.value })}
                placeholder={dict.detail.groupNamePlaceholder}
                variant="compact"
              />

              <div className={styles.toolbar}>
                <TextField
                  value={newMemberName}
                  onChange={(e) => setNewMemberName(e.target.value)}
                  placeholder={dict.detail.memberNamePlaceholder}
                  variant="compact"
                />
                <TextField
                  value={newMemberTask}
                  onChange={(e) => setNewMemberTask(e.target.value)}
                  placeholder={dict.detail.memberRolePlaceholder}
                  variant="compact"
                />
                <ActionButton
                  size="sm"
                  variant="primary"
                  onClick={() => {
                    if (!newMemberName.trim()) return;
                    onUpdate({
                      groupMembers: [
                        ...assignment.groupMembers,
                        {
                          id: `gm-${Date.now()}`,
                          name: newMemberName.trim(),
                          responsibility: newMemberTask.trim(),
                          internalDeadline: null,
                          done: false,
                        },
                      ],
                    });
                    setNewMemberName("");
                    setNewMemberTask("");
                  }}
                >
                  <Plus size={14} aria-hidden="true" /> {dict.detail.addMemberTaskBtn}
                </ActionButton>
              </div>

              <div className={styles.listRows}>
                {assignment.groupMembers.map((gm, idx) => (
                  <div key={gm.id} className={styles.listRow}>
                    <label
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "8px",
                        cursor: "pointer",
                      }}
                    >
                      <Checkbox
                        checked={gm.done}
                        onChange={(e) =>
                          onUpdate({
                            groupMembers: assignment.groupMembers.map((m, i) =>
                              i === idx ? { ...m, done: e.target.checked } : m
                            ),
                          })
                        }
                      />
                      <span>
                        <strong>{gm.name}</strong>: {gm.responsibility || "-"}
                      </span>
                    </label>
                    <ActionButton
                      size="sm"
                      variant="ghost"
                      iconOnly
                      aria-label={dict.detail.removeMemberLabel}
                      onClick={() =>
                        onUpdate({
                          groupMembers: assignment.groupMembers.filter(
                            (_, i) => i !== idx
                          ),
                        })
                      }
                    >
                      <Trash2 size={14} aria-hidden="true" />
                    </ActionButton>
                  </div>
                ))}
              </div>

              <TextAreaField
                label={dict.detail.meetingNotesLabel}
                value={assignment.groupMeetingNotes}
                rows={3}
                onChange={(e) => onUpdate({ groupMeetingNotes: e.target.value })}
              />
            </section>
          )}

          {tab === "grade" && (
            <section className={styles.panel}>
              <h3 className={styles.sectionTitle}>{dict.detail.gradeTab}</h3>
              <div className={styles.twoCol}>
                <NumberInput
                  label={dict.detail.scoreReceivedLabel}
                  type="text"
                  value={
                    assignment.receivedScore === null
                      ? ""
                      : String(assignment.receivedScore)
                  }
                  placeholder={dict.detail.blankIfUngraded}
                  variant="compact"
                  onChange={(e) => {
                    const s = e.target.value.trim();
                    onUpdate({
                      receivedScore:
                        s === "" ? null : Number.isFinite(Number(s)) ? Number(s) : null,
                      status:
                        s !== "" && assignment.status !== "graded"
                          ? "graded"
                          : assignment.status,
                    });
                  }}
                />
                <NumberInput
                  label={dict.detail.maxScoreLabel}
                  type="text"
                  value={
                    assignment.maxScore === null ? "100" : String(assignment.maxScore)
                  }
                  variant="compact"
                  onChange={(e) => {
                    const s = e.target.value.trim();
                    onUpdate({
                      maxScore:
                        s === "" ? 100 : Number.isFinite(Number(s)) ? Number(s) : 100,
                    });
                  }}
                />
                <NumberInput
                  label={dict.detail.courseWeightLabel}
                  type="text"
                  value={
                    assignment.gradeWeightPercent === null
                      ? ""
                      : String(assignment.gradeWeightPercent)
                  }
                  placeholder={dict.detail.blankIfUnknown}
                  variant="compact"
                  onChange={(e) => {
                    const s = e.target.value.trim();
                    onUpdate({
                      gradeWeightPercent:
                        s === "" ? null : Number.isFinite(Number(s)) ? Number(s) : null,
                    });
                  }}
                />
              </div>

              <TextAreaField
                label={dict.detail.lecturerFeedbackLabel}
                value={assignment.lecturerFeedback}
                rows={2}
                onChange={(e) => onUpdate({ lecturerFeedback: e.target.value })}
              />
              <TextAreaField
                label={dict.detail.personalReflectionLabel}
                value={assignment.gradeReflection}
                rows={2}
                onChange={(e) => onUpdate({ gradeReflection: e.target.value })}
              />
            </section>
          )}

          {tab === "focus" && (
            <section className={styles.panel}>
              <div className={styles.sectionHeader}>
                <h3 className={styles.sectionTitle}>{dict.detail.focusTab}</h3>
                <a
                  href="/tools/pomodoro"
                  target="_blank"
                  rel="noopener noreferrer"
                  className={styles.statusBadge}
                >
                  <ExternalLink size={12} aria-hidden="true" />
                  {dict.detail.openPomodoroLink}
                </a>
              </div>
              <Alert variant="info">{dict.detail.focusNote}</Alert>

              <div className={styles.focusTimerDisplay}>{formatMsTimer(elapsedMs)}</div>

              <div className={styles.topbarGroup}>
                {!isTimerForThis ? (
                  <ActionButton variant="primary" onClick={() => onStartTimer(null)}>
                    <Play size={15} aria-hidden="true" /> {dict.detail.startStudySession}
                  </ActionButton>
                ) : activeTimer?.running ? (
                  <>
                    <ActionButton variant="secondary" onClick={onPauseTimer}>
                      <Pause size={15} aria-hidden="true" /> {dict.detail.pauseTimer}
                    </ActionButton>
                    <ActionButton
                      variant="primary"
                      onClick={() => onFinishTimer(manualFocusNotes)}
                    >
                      <Square size={15} aria-hidden="true" /> {dict.detail.finishAndLog}
                    </ActionButton>
                  </>
                ) : (
                  <>
                    <ActionButton variant="primary" onClick={onResumeTimer}>
                      <Play size={15} aria-hidden="true" /> {dict.detail.resumeTimer}
                    </ActionButton>
                    <ActionButton
                      variant="secondary"
                      onClick={() => onFinishTimer(manualFocusNotes)}
                    >
                      <CheckCircle2 size={15} aria-hidden="true" />{" "}
                      {dict.detail.finishAndLog}
                    </ActionButton>
                  </>
                )}
              </div>

              <div className={styles.twoCol}>
                <NumberInput
                  label={dict.detail.manualFocusLabel}
                  type="text"
                  value={manualFocusMins}
                  onChange={(e) => setManualFocusMins(e.target.value)}
                  variant="compact"
                />
                <TextField
                  label={dict.detail.sessionNotesLabel}
                  value={manualFocusNotes}
                  onChange={(e) => setManualFocusNotes(e.target.value)}
                  placeholder={dict.detail.sessionNotesPlaceholder}
                  variant="compact"
                />
              </div>

              <div>
                <ActionButton
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    const mins = Number(manualFocusMins) || 30;
                    const now = new Date();
                    const start = new Date(now.getTime() - mins * 60000);
                    onAddManualLog({
                      assignmentId: assignment.id,
                      startedAt: start.toISOString(),
                      endedAt: now.toISOString(),
                      durationMinutes: mins,
                      completedSubtaskIds: [],
                      notes: manualFocusNotes,
                    });
                    setManualFocusNotes("");
                  }}
                >
                  <Plus size={14} aria-hidden="true" /> Log Manual Session
                </ActionButton>
              </div>

              <div className={styles.listRows}>
                {assignmentLogs.map((log) => (
                  <div key={log.id} className={styles.listRow}>
                    <div>
                      <strong>{log.durationMinutes} min</strong> ·{" "}
                      {log.startedAt.slice(0, 10)}
                      {log.notes && <div className={styles.sectionSub}>{log.notes}</div>}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>

        {/* Right Metadata & Priority Override Inspector */}
        <aside className={styles.panel}>
          <CustomSelect
            label={dict.detail.subjectFieldLabel}
            layout="stacked"
            variant="compact"
            value={assignment.subjectId ?? "none"}
            onChange={(v) => onUpdate({ subjectId: v === "none" ? null : v })}
            options={[
              { value: "none", label: dict.quickAdd.noSubject },
              ...workspace.subjects.map((s) => ({
                value: s.id,
                label: s.code ? `${s.code} - ${s.name}` : s.name,
              })),
            ]}
          />

          <CustomSelect
            label={dict.detail.statusFieldLabel}
            layout="stacked"
            variant="compact"
            value={assignment.status}
            onChange={(v) => onUpdate({ status: v as AssignmentStatus })}
            options={ALL_STATUSES.map((st) => ({
              value: st,
              label: dict.statuses[st],
            }))}
          />

          <CustomSelect
            label={dict.detail.typeFieldLabel}
            layout="stacked"
            variant="compact"
            value={assignment.assignmentType}
            onChange={(v) => onUpdate({ assignmentType: v as AssignmentType })}
            options={ASSIGNMENT_TYPES.map((tp) => ({
              value: tp,
              label: dict.types[tp],
            }))}
          />

          <label
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "8px",
              cursor: "pointer",
              fontSize: "0.85rem",
              fontWeight: 600,
            }}
          >
            <Checkbox
              checked={assignment.hasDeadline}
              onChange={(e) => onUpdate({ hasDeadline: e.target.checked })}
            />
            <span>{dict.detail.hasDueDateLabel}</span>
          </label>

          {assignment.hasDeadline && (
            <>
              <DatePicker
                label={dict.quickAdd.deadlineLabel}
                value={assignment.dueDate ?? ""}
                onChange={(v) => onUpdate({ dueDate: v || null })}
                locale={lang}
                variant="compact"
              />
              <TextField
                label={dict.quickAdd.dueTimeLabel}
                value={assignment.dueTime ?? ""}
                onChange={(e) => onUpdate({ dueTime: e.target.value || null })}
                placeholder="23:59"
                variant="compact"
              />
            </>
          )}

          <NumberInput
            label={dict.detail.remainingEffortLabel}
            type="text"
            value={
              assignment.remainingMinutes === null
                ? ""
                : String(assignment.remainingMinutes)
            }
            placeholder={dict.detail.blankIfUnknown}
            variant="compact"
            onChange={(e) => {
              const s = e.target.value.trim();
              onUpdate({
                remainingMinutes:
                  s === "" ? null : Number.isFinite(Number(s)) ? Number(s) : null,
              });
            }}
          />

          <CustomSelect
            label={dict.detail.priorityOverrideLabel}
            layout="stacked"
            variant="compact"
            value={assignment.manualPriority ?? "auto"}
            onChange={(v) =>
              onUpdate({
                manualPriority: v === "auto" ? null : (v as PriorityLevel),
              })
            }
            options={[
              {
                value: "auto",
                label: dict.detail.recommendedOption.replace(
                  "{priority}",
                  dict.priorities[ev.recommendedPriority]
                ),
              },
              ...PRIORITY_LEVELS.map((p) => ({
                value: p,
                label: dict.detail.manualOption.replace("{priority}", dict.priorities[p]),
              })),
            ]}
          />

          <CustomSelect
            label={dict.detail.difficultyLabel}
            layout="stacked"
            variant="compact"
            value={assignment.difficulty}
            onChange={(v) => onUpdate({ difficulty: v as DifficultyLevel })}
            options={DIFFICULTY_LEVELS.map((d) => ({
              value: d,
              label: dict.detail.difficulties[d],
            }))}
          />
        </aside>
      </div>

      <ConfirmDialog
        open={confirmDeleteOpen}
        onClose={() => setConfirmDeleteOpen(false)}
        onConfirm={() => {
          setConfirmDeleteOpen(false);
          onDelete();
        }}
        title={dict.common.confirmDeleteTitle}
        description={dict.common.confirmDeleteDesc}
        confirmLabel={dict.common.delete}
        cancelLabel={dict.common.cancel}
        tone="danger"
      />
    </div>
  );
}
