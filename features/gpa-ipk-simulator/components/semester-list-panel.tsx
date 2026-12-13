"use client";

import { Plus } from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import { useI18n } from "@/lib/i18n/context";
import type { AcademicProfile, CumulativeMetrics, SemesterRecord } from "../lib/types";
import { SemesterCard } from "./semester-card";
import { TrajectoryChart } from "./trajectory-chart";
import styles from "../styles.module.css";

interface SemesterListPanelProps {
  profile: AcademicProfile;
  projectedMetrics: CumulativeMetrics;
  onUpdateSemester: (semId: string, next: SemesterRecord) => void;
  onAddSemester: (status: "completed" | "planned") => void;
  onDeleteSemester: (semId: string) => void;
  onDeleteCourse: (semId: string, courseId: string) => void;
}

export function SemesterListPanel({
  profile,
  projectedMetrics,
  onUpdateSemester,
  onAddSemester,
  onDeleteSemester,
  onDeleteCourse,
}: SemesterListPanelProps) {
  const { t } = useI18n();
  const c = t.gpaIpkSimulator.transcript;

  return (
    <div className={styles.transcriptGrid}>
      <section className={styles.stackCol} aria-label={c.semestersTitle}>
        <div className={styles.sectionHeader}>
          <h2 className={styles.sectionTitle}>{c.semestersTitle}</h2>
          <ActionButton
            size="sm"
            variant="primary"
            onClick={() => onAddSemester("completed")}
          >
            <Plus size={14} /> {c.addSemester}
          </ActionButton>
        </div>

        {profile.semesters.map((semester, idx) => {
          const priorCourses = profile.semesters
            .slice(0, idx)
            .filter((s) => s.status === "completed" && s.entryMode === "courses")
            .flatMap((s) =>
              s.courses.map((crs) => ({
                id: crs.id,
                label: `${crs.name || crs.code || "Course"} (${s.name} · ${crs.grade})`,
              }))
            );

          return (
            <SemesterCard
              key={semester.id}
              semester={semester}
              policy={profile.policy}
              priorCourses={priorCourses}
              defaultCollapsed={
                profile.semesters.length >= 3 &&
                idx < profile.semesters.length - 1 &&
                semester.status === "completed"
              }
              canDelete={profile.semesters.length > 1}
              onChange={(next) => onUpdateSemester(semester.id, next)}
              onDeleteSemester={() => onDeleteSemester(semester.id)}
              onDeleteCourse={(courseId) => onDeleteCourse(semester.id, courseId)}
            />
          );
        })}
      </section>

      <TrajectoryChart profile={profile} projectedMetrics={projectedMetrics} />
    </div>
  );
}
