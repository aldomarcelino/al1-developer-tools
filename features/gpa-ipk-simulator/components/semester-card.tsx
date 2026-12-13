"use client";

import { useState } from "react";
import { ChevronDown, ChevronUp, Copy, Plus, Trash2 } from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import { Alert } from "@/components/ui/alert";
import { CustomSelect } from "@/components/ui/custom-select";
import { InlineTitleInput } from "@/components/ui/inline-title-input";
import { NumberInput } from "@/components/ui/number-input";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { TextField } from "@/components/ui/text-field";
import { useI18n } from "@/lib/i18n/context";
import { calculateSemesterMetrics } from "../lib/calculators";
import { formatGpa, resolveCourseOutcome } from "../lib/grading";
import { makeId } from "../lib/storage";
import type {
  CourseRecord,
  CourseStatus,
  GradingPolicy,
  SemesterRecord,
} from "../lib/types";
import styles from "../styles.module.css";

interface SemesterCardProps {
  semester: SemesterRecord;
  policy: GradingPolicy;
  priorCourses: Array<{ id: string; label: string }>;
  defaultCollapsed?: boolean;
  canDelete: boolean;
  onChange: (next: SemesterRecord) => void;
  onDeleteSemester: () => void;
  onDeleteCourse: (courseId: string) => void;
}

function CourseCreditsInput({
  value,
  ariaLabel,
  onCommit,
}: {
  value: number;
  ariaLabel: string;
  onCommit: (credits: number) => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);

  return (
    <NumberInput
      min={0}
      max={4}
      step={1}
      aria-label={ariaLabel}
      value={draft !== null ? draft : String(value)}
      onFocus={() => setDraft(String(value))}
      onChange={(e) => {
        const raw = e.target.value;
        if (raw.trim() === "") {
          setDraft("");
          return;
        }
        const parsed = Number(raw);
        if (Number.isFinite(parsed)) {
          const clamped = Math.max(0, Math.min(4, parsed));
          setDraft(String(clamped));
          onCommit(clamped);
        } else {
          setDraft(raw);
        }
      }}
      onBlur={() => {
        if (draft !== null && draft.trim() === "") {
          onCommit(0);
        }
        setDraft(null);
      }}
    />
  );
}

function GuardedSummaryInput({
  value,
  min,
  max,
  step,
  inputMode,
  placeholder,
  onCommit,
}: {
  value: number | undefined;
  min: number;
  max: number;
  step: string;
  inputMode: "decimal" | "numeric";
  placeholder: string;
  onCommit: (next: number | undefined) => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);

  return (
    <InlineTitleInput
      size="lg"
      mono
      type="number"
      inputMode={inputMode}
      min={min}
      max={max}
      step={step}
      className={styles.summaryMetricInput}
      placeholder={placeholder}
      value={draft !== null ? draft : value ?? ""}
      onFocus={() => setDraft(value !== undefined ? String(value) : "")}
      onChange={(e) => {
        const raw = e.target.value;
        if (raw.trim() === "") {
          setDraft("");
          onCommit(undefined);
          return;
        }
        const parsed = Number(raw);
        if (!Number.isFinite(parsed)) {
          setDraft(raw);
          return;
        }
        const clamped = Math.max(min, Math.min(max, parsed));
        if (clamped !== parsed) {
          setDraft(String(clamped));
        } else {
          setDraft(raw);
        }
        onCommit(clamped);
      }}
      onBlur={() => setDraft(null)}
    />
  );
}

export function SemesterCard({
  semester,
  policy,
  priorCourses,
  defaultCollapsed = false,
  canDelete,
  onChange,
  onDeleteSemester,
  onDeleteCourse,
}: SemesterCardProps) {
  const { locale, t } = useI18n();
  const c = t.gpaIpkSimulator.transcript;
  const [collapsed, setCollapsed] = useState(defaultCollapsed);

  const metrics = calculateSemesterMetrics(semester, policy);
  const gradeOptions = policy.scales.map((s) => ({
    value: s.label,
    label: `${s.label} (${formatGpa(s.points, locale, 2)})`,
  }));

  const statusOptions: Array<{ value: CourseStatus; label: string }> = [
    { value: "graded", label: c.statuses.graded },
    { value: "pass", label: c.statuses.pass },
    { value: "fail", label: c.statuses.fail },
    { value: "withdrawn", label: c.statuses.withdrawn },
    { value: "incomplete", label: c.statuses.incomplete },
    { value: "audit", label: c.statuses.audit },
    { value: "ungraded", label: c.statuses.ungraded },
  ];

  const updateCourse = (courseId: string, patch: Partial<CourseRecord>) => {
    onChange({
      ...semester,
      courses: semester.courses.map((crs) =>
        crs.id === courseId ? { ...crs, ...patch } : crs
      ),
    });
  };

  const addCourse = () => {
    const defaultGrade = policy.scales[0]?.label ?? "A";
    onChange({
      ...semester,
      courses: [
        ...semester.courses,
        {
          id: makeId("crs"),
          code: "",
          name: "",
          credits: 3,
          grade: defaultGrade,
          status: "graded",
        },
      ],
    });
    setCollapsed(false);
  };

  const duplicateCourse = (course: CourseRecord) => {
    onChange({
      ...semester,
      courses: [
        ...semester.courses,
        {
          ...course,
          id: makeId("crs"),
          name: course.name ? `${course.name} (2)` : "",
        },
      ],
    });
  };

  return (
    <article
      className={styles.semesterCard}
      data-planned={semester.status === "planned" ? "true" : undefined}
    >
      <div className={styles.semesterHeader}>
        <div className={styles.semesterTitleGroup}>
          <InlineTitleInput
            size="md"
            value={semester.name}
            placeholder={c.semesterNamePlaceholder}
            aria-label={c.semesterNamePlaceholder}
            onChange={(e) => onChange({ ...semester, name: e.target.value })}
          />
          <InlineTitleInput
            size="sm"
            value={semester.academicYear}
            placeholder={c.academicYearPlaceholder}
            aria-label={c.academicYearPlaceholder}
            style={{ maxWidth: 110 }}
            onChange={(e) => onChange({ ...semester, academicYear: e.target.value })}
          />
        </div>

        <div className={styles.semesterStatsRow}>
          <span
            className={styles.tonePill}
            data-tone={semester.status === "planned" ? "lilac" : "mint"}
          >
            IPS:{" "}
            {metrics.gpa !== null ? formatGpa(metrics.gpa, locale, 2) : "—"} ·{" "}
            {metrics.gpaBearingCredits} SKS
          </span>
          <ActionButton
            iconOnly
            size="sm"
            variant="secondary"
            tooltip={c.collapseSemester}
            aria-label={c.collapseSemester}
            aria-expanded={!collapsed}
            onClick={() => setCollapsed((v) => !v)}
          >
            {collapsed ? <ChevronDown size={14} /> : <ChevronUp size={14} />}
          </ActionButton>
          {canDelete ? (
            <ActionButton
              iconOnly
              size="sm"
              variant="secondary"
              dangerHover
              tooltip={c.deleteSemester}
              aria-label={c.deleteSemester}
              onClick={onDeleteSemester}
            >
              <Trash2 size={14} />
            </ActionButton>
          ) : null}
        </div>
      </div>

      {!collapsed && (
        <>
          <div className={styles.semesterControlsBar}>
            <SegmentedTabs
              size="xs"
              value={semester.entryMode}
              onChange={(mode) =>
                onChange({
                  ...semester,
                  entryMode: mode,
                })
              }
              ariaLabel={c.coursesMode}
              options={[
                { value: "courses", label: c.coursesMode },
                { value: "summary", label: c.quickSummaryMode },
              ]}
            />

            <CustomSelect
              variant="basic"
              className={styles.compactSelect}
              ariaLabel={c.status}
              value={semester.status}
              onChange={(v) =>
                onChange({ ...semester, status: v as SemesterRecord["status"] })
              }
              options={[
                { value: "completed", label: c.statusCompleted },
                { value: "planned", label: c.statusPlanned },
              ]}
            />
          </div>

          {semester.entryMode === "summary" ? (
            <>
              <Alert variant="info" size="xs">{c.summaryHint}</Alert>
              <div className={styles.summaryEntryGrid}>
                <label className={styles.stackCol} style={{ gap: 4 }}>
                  <span className={styles.kicker}>{c.summaryGpaLabel}</span>
                  <GuardedSummaryInput
                    value={semester.summaryGpa}
                    min={0}
                    max={policy.maxGpa}
                    step="0.01"
                    inputMode="decimal"
                    placeholder={c.summaryGpaPlaceholder}
                    onCommit={(summaryGpa) =>
                      onChange({ ...semester, summaryGpa })
                    }
                  />
                </label>
                <label className={styles.stackCol} style={{ gap: 4 }}>
                  <span className={styles.kicker}>{c.summaryCreditsLabel}</span>
                  <GuardedSummaryInput
                    value={semester.summaryCredits}
                    min={0}
                    max={60}
                    step="1"
                    inputMode="numeric"
                    placeholder={c.summaryCreditsPlaceholder}
                    onCommit={(summaryCredits) =>
                      onChange({ ...semester, summaryCredits })
                    }
                  />
                </label>
                <label className={styles.stackCol} style={{ gap: 4 }}>
                  <span className={styles.kicker}>{c.summaryEarnedLabel}</span>
                  <GuardedSummaryInput
                    value={semester.summaryEarnedCredits}
                    min={0}
                    max={60}
                    step="1"
                    inputMode="numeric"
                    placeholder={c.summaryEarnedPlaceholder}
                    onCommit={(summaryEarnedCredits) =>
                      onChange({ ...semester, summaryEarnedCredits })
                    }
                  />
                </label>
              </div>
            </>
          ) : (
            <>
              {semester.courses.length === 0 ? (
                <Alert variant="info" size="xs">{c.emptyCourses}</Alert>
              ) : (
                <>
                  <div className={styles.courseHeaderRow} aria-hidden="true">
                    <span>{c.courseCode}</span>
                    <span>{c.courseName}</span>
                    <span>{c.credits}</span>
                    <span>{c.grade}</span>
                    <span>{c.status}</span>
                    <span style={{ textAlign: "right" }}>{c.points}</span>
                    <span />
                  </div>

                  <div className={styles.courseRows}>
                    {semester.courses.map((course) => {
                      const outcome = resolveCourseOutcome(course, policy);
                      return (
                        <div key={course.id} className={styles.courseRow}>
                          <TextField
                            variant="basic"
                            mono
                            hideLabel
                            label={c.courseCode}
                            placeholder="CS101"
                            value={course.code ?? ""}
                            fieldClassName={styles.compactInput}
                            onChange={(e) =>
                              updateCourse(course.id, { code: e.target.value })
                            }
                          />
                          <TextField
                            variant="basic"
                            hideLabel
                            label={c.courseName}
                            placeholder={c.courseNamePlaceholder}
                            value={course.name}
                            fieldClassName={styles.compactInput}
                            onChange={(e) =>
                              updateCourse(course.id, { name: e.target.value })
                            }
                          />
                          <CourseCreditsInput
                            value={course.credits}
                            ariaLabel={c.credits}
                            onCommit={(credits) =>
                              updateCourse(course.id, { credits })
                            }
                          />
                          <CustomSelect
                            variant="basic"
                            className={styles.compactSelect}
                            ariaLabel={c.grade}
                            value={course.grade}
                            disabled={course.status !== "graded"}
                            onChange={(v) => updateCourse(course.id, { grade: v })}
                            options={gradeOptions}
                          />
                          <CustomSelect
                            variant="basic"
                            className={styles.compactSelect}
                            ariaLabel={c.status}
                            value={course.status}
                            onChange={(v) =>
                              updateCourse(course.id, { status: v as CourseStatus })
                            }
                            options={statusOptions}
                          />
                          <span className={styles.coursePoints}>
                            {outcome.gpaBearing
                              ? formatGpa(course.credits * outcome.points, locale, 2)
                              : "—"}
                          </span>
                          <div className={styles.courseActions}>
                            <ActionButton
                              iconOnly
                              size="sm"
                              variant="secondary"
                              tooltip={c.duplicateCourse}
                              aria-label={c.duplicateCourse}
                              onClick={() => duplicateCourse(course)}
                            >
                              <Copy size={13} />
                            </ActionButton>
                            <ActionButton
                              iconOnly
                              size="sm"
                              variant="secondary"
                              dangerHover
                              tooltip={c.deleteCourse}
                              aria-label={c.deleteCourse}
                              onClick={() => onDeleteCourse(course.id)}
                            >
                              <Trash2 size={13} />
                            </ActionButton>
                          </div>

                          {priorCourses.length > 0 && (
                            <div className={styles.courseSubRow}>
                              <span>{c.retakeOf}:</span>
                              <CustomSelect
                                variant="basic"
                                className={styles.compactSelect}
                                ariaLabel={c.retakeOf}
                                value={course.retakeOfCourseId ?? ""}
                                onChange={(v) =>
                                  updateCourse(course.id, {
                                    retakeOfCourseId: v || undefined,
                                  })
                                }
                                options={[
                                  { value: "", label: c.retakeNone },
                                  ...priorCourses
                                    .filter((p) => p.id !== course.id)
                                    .map((p) => ({ value: p.id, label: p.label })),
                                ]}
                              />
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </>
              )}

              <div>
                <ActionButton size="sm" variant="secondary" onClick={addCourse}>
                  <Plus size={14} /> {c.addCourse}
                </ActionButton>
              </div>
            </>
          )}
        </>
      )}
    </article>
  );
}
