"use client";

import { useState } from "react";
import { Archive, BookOpen, Download, Plus, Trash2 } from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import { Alert } from "@/components/ui/alert";
import { CustomSelect } from "@/components/ui/custom-select";
import { NumberInput } from "@/components/ui/number-input";
import { TextField } from "@/components/ui/text-field";
import { useI18n } from "@/lib/i18n/context";
import { SUBJECT_COLORS } from "../constants/index";
import { computeSubjectGradeSummary } from "../services/grades-insights";
import type {
  AssignmentWorkspace,
  Semester,
  Subject,
  SubjectColorToken,
} from "../types/index";
import styles from "../styles.module.css";

interface SubjectsTabProps {
  workspace: AssignmentWorkspace;
  hasClassSchedule: boolean;
  onSaveSemester: (sem: Semester) => void;
  onSaveSubject: (subj: Subject) => void;
  onDeleteSubject: (id: string) => void;
  onImportClassSchedule: () => number;
}

export function SubjectsTab({
  workspace,
  hasClassSchedule,
  onSaveSemester,
  onSaveSubject,
  onDeleteSubject,
  onImportClassSchedule,
}: SubjectsTabProps) {
  const { t } = useI18n();
  const dict = t.assignmentTracker;

  const [newSemName, setNewSemName] = useState("");
  const [newSemYear, setNewSemYear] = useState("2025/2026");

  const activeSemId =
    workspace.semesters.find((s) => s.isActive && !s.archived)?.id ??
    workspace.semesters[0]?.id ??
    "sem-1";

  const [subName, setSubName] = useState("");
  const [subCode, setSubCode] = useState("");
  const [subLecturer, setSubLecturer] = useState("");
  const [subCredits, setSubCredits] = useState("3");
  const [subTarget, setSubTarget] = useState("85");
  const [subColor, setSubColor] = useState<SubjectColorToken>("orange");
  const [importNote, setImportNote] = useState<string | null>(null);

  return (
    <div className={styles.root}>
      {/* Semesters Section */}
      <section className={styles.panel}>
        <div className={styles.sectionHeader}>
          <h2 className={styles.sectionTitle}>{dict.subjects.semestersTitle}</h2>
          {hasClassSchedule && (
            <ActionButton
              variant="secondary"
              size="sm"
              onClick={() => {
                const count = onImportClassSchedule();
                setImportNote(
                  count > 0
                    ? `Imported ${count} subjects from Class Schedule Maker.`
                    : "All Class Schedule Maker courses are already present."
                );
              }}
            >
              <Download size={14} aria-hidden="true" />
              {dict.subjects.importClassSchedule}
            </ActionButton>
          )}
        </div>

        {importNote && <Alert variant="info">{importNote}</Alert>}

        <div className={styles.toolbar}>
          <TextField
            value={newSemName}
            onChange={(e) => setNewSemName(e.target.value)}
            placeholder={dict.subjects.semesterNamePlaceholder}
            variant="compact"
          />
          <TextField
            value={newSemYear}
            onChange={(e) => setNewSemYear(e.target.value)}
            placeholder={dict.subjects.semesterYearPlaceholder}
            variant="compact"
          />
          <ActionButton
            size="sm"
            variant="primary"
            onClick={() => {
              if (!newSemName.trim()) return;
              onSaveSemester({
                id: `sem-${Date.now()}`,
                name: newSemName.trim(),
                academicYear: newSemYear.trim() || "2025/2026",
                isActive: true,
                archived: false,
                startDate: "",
                endDate: "",
              });
              setNewSemName("");
            }}
          >
            <Plus size={14} aria-hidden="true" />
            {dict.subjects.addSemester}
          </ActionButton>
        </div>

        <div className={styles.listRows}>
          {workspace.semesters.map((sem) => (
            <div key={sem.id} className={styles.listRow}>
              <div className={styles.topbarGroup}>
                <strong>{sem.name}</strong>
                <span className={styles.statusBadge}>{sem.academicYear}</span>
                {sem.isActive && !sem.archived && (
                  <span className={`${styles.badge} ${styles.tone_lime}`}>
                    {dict.subjects.activeBadge}
                  </span>
                )}
                {sem.archived && (
                  <span className={styles.statusBadge}>
                    {dict.subjects.archivedBadge}
                  </span>
                )}
              </div>
              <div className={styles.topbarGroup}>
                {!sem.isActive && !sem.archived && (
                  <ActionButton
                    size="sm"
                    variant="secondary"
                    onClick={() => onSaveSemester({ ...sem, isActive: true })}
                  >
                    {dict.subjects.activateSemester}
                  </ActionButton>
                )}
                <ActionButton
                  size="sm"
                  variant="ghost"
                  onClick={() =>
                    onSaveSemester({
                      ...sem,
                      archived: !sem.archived,
                      isActive: sem.archived ? sem.isActive : false,
                    })
                  }
                >
                  <Archive size={14} aria-hidden="true" />
                  {sem.archived ? "Restore" : dict.subjects.archiveSemester}
                </ActionButton>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Subjects & Weighted Grade Summary */}
      <section className={styles.panel}>
        <h2 className={styles.sectionTitle}>
          <BookOpen size={17} aria-hidden="true" /> {dict.subjects.subjectsTitle}
        </h2>
        <Alert variant="info">{dict.subjects.ungradedDisclaimer}</Alert>

        <div className={styles.threeCol}>
          <TextField
            value={subName}
            onChange={(e) => setSubName(e.target.value)}
            placeholder={dict.subjects.subjectNamePlaceholder}
            variant="compact"
          />
          <TextField
            value={subCode}
            onChange={(e) => setSubCode(e.target.value)}
            placeholder={dict.subjects.subjectCodePlaceholder}
            variant="compact"
          />
          <TextField
            value={subLecturer}
            onChange={(e) => setSubLecturer(e.target.value)}
            placeholder={dict.subjects.lecturerPlaceholder}
            variant="compact"
          />
        </div>

        <div className={styles.toolbar}>
          <NumberInput
            label={dict.subjects.creditsLabel}
            type="text"
            value={subCredits}
            onChange={(e) => setSubCredits(e.target.value)}
            variant="compact"
          />
          <NumberInput
            label={dict.subjects.targetGradeLabel}
            type="text"
            value={subTarget}
            onChange={(e) => setSubTarget(e.target.value)}
            variant="compact"
          />
          <CustomSelect
            value={subColor}
            onChange={(v) => setSubColor(v as SubjectColorToken)}
            variant="compact"
            ariaLabel={dict.subjects.colorTokenLabel}
            options={SUBJECT_COLORS.map((c) => ({ value: c, label: c }))}
          />
          <ActionButton
            variant="primary"
            size="sm"
            onClick={() => {
              if (!subName.trim()) return;
              const cr = subCredits.trim() === "" ? null : Number(subCredits);
              const tg = subTarget.trim() === "" ? null : Number(subTarget);
              onSaveSubject({
                id: `sub-${Date.now()}`,
                semesterId: activeSemId,
                name: subName.trim(),
                code: subCode.trim(),
                lecturer: subLecturer.trim(),
                credits: cr !== null && Number.isFinite(cr) ? cr : null,
                targetGrade: tg !== null && Number.isFinite(tg) ? tg : null,
                gradingComponents: [],
                notes: "",
                colorToken: subColor,
              });
              setSubName("");
              setSubCode("");
              setSubLecturer("");
            }}
          >
            <Plus size={14} aria-hidden="true" />
            {dict.subjects.addSubject}
          </ActionButton>
        </div>

        <div className={styles.twoCol}>
          {workspace.subjects.map((subj) => {
            const summary = computeSubjectGradeSummary(subj, workspace.assignments);
            const itemCount = workspace.assignments.filter(
              (a) => !a.archived && a.subjectId === subj.id
            ).length;

            return (
              <article key={subj.id} className={styles.panel}>
                <div className={styles.sectionHeader}>
                  <div className={styles.topbarGroup}>
                    <span
                      className={`${styles.badge} ${styles[`tone_${subj.colorToken}`]}`}
                    >
                      {subj.code || "SUBJ"}
                    </span>
                    <strong>{subj.name}</strong>
                  </div>
                  <ActionButton
                    size="sm"
                    variant="ghost"
                    iconOnly
                    aria-label={dict.common.delete}
                    onClick={() => onDeleteSubject(subj.id)}
                  >
                    <Trash2 size={14} aria-hidden="true" />
                  </ActionButton>
                </div>

                <div className={styles.sectionSub}>
                  {subj.lecturer || "No lecturer"} ·{" "}
                  {subj.credits !== null ? `${subj.credits} SKS` : "-"} · {itemCount}{" "}
                  assignments
                </div>

                <div className={styles.topbarGroup}>
                  <span className={styles.statusBadge}>
                    Current avg:{" "}
                    {summary.currentPerformancePercent !== null
                      ? `${summary.currentPerformancePercent}%`
                      : "-"}
                  </span>
                  <span className={styles.statusBadge}>
                    Weight graded: {summary.gradedWeightCovered}%
                  </span>
                  <span className={styles.statusBadge}>
                    Max achievable: {summary.maxAchievableGradePercent}%
                  </span>
                </div>

                {summary.requiredAverageForTarget !== null && (
                  <div className={styles.sectionSub}>
                    To hit {subj.targetGrade}% target: need{" "}
                    <strong>{summary.requiredAverageForTarget}%</strong> avg on remaining{" "}
                    {summary.remainingUngradedWeight}% ungraded weight.
                  </div>
                )}

                {summary.weightValidationIssue !== "ok" && (
                  <div className={styles.sectionSub}>
                    Note:{" "}
                    {summary.weightValidationIssue === "exceeds_100"
                      ? "Configured weights exceed 100%."
                      : "Grading weights do not total 100% yet."}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}
