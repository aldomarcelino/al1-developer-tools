"use client";

import { useRef, useState } from "react";
import { Download, FileText, Plus, Trash2, Upload } from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import { CustomSelect } from "@/components/ui/custom-select";
import { DropArea } from "@/components/ui/drop-area";
import { TextAreaField, TextField } from "@/components/ui/text-field";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import { downloadBlob } from "@/lib/browser/download";
import { INTERVIEW_TYPES } from "../constants";
import {
  exportAnswersMarkdown,
  exportPracticeHistoryCsv,
  exportProjectJson,
  generatePreparationPackPdf,
  parseImportedProjectJson,
} from "../services/exports";
import { makeStudioId } from "../store/storage";
import type { InterviewProject, InterviewType, QuestionItem } from "../types";
import styles from "../styles.module.css";

type StudioDict = Dictionary["interviewStudio"];

export function ProgressTab({
  project,
  allQuestions,
  t,
  onUpdateProject,
  onImportProject,
  onClearRecordings,
}: {
  project: InterviewProject;
  allQuestions: QuestionItem[];
  t: StudioDict;
  onUpdateProject: (updater: (prev: InterviewProject) => InterviewProject) => void;
  onImportProject: (imported: InterviewProject) => void;
  onClearRecordings: () => Promise<void>;
}) {
  const [busyPdf, setBusyPdf] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const jsonInputRef = useRef<HTMLInputElement>(null);

  const qMap = new Map(allQuestions.map((q) => [q.id, q]));

  const totalRecordingBytes = project.mockSessions.reduce(
    (sum, s) => sum + s.attempts.reduce((acc, a) => acc + (a.recordingBytes ?? 0), 0),
    0
  );

  const handlePdfExport = async (mode: "full" | "cheatsheet") => {
    setBusyPdf(mode);
    try {
      const blob = await generatePreparationPackPdf(project, qMap, mode);
      downloadBlob(
        blob,
        `${project.companyName.toLowerCase().replace(/\s+/g, "-") || "interview"}-${mode}.pdf`
      );
    } finally {
      setBusyPdf(null);
    }
  };

  const handleImportJson = async (file: File) => {
    try {
      const raw = await file.text();
      const imported = parseImportedProjectJson(raw);
      onImportProject(imported);
      setStatusMsg("Project imported successfully.");
    } catch {
      setStatusMsg("Invalid project JSON file.");
    }
  };

  const addUnexpectedToBank = () => {
    const lines = project.reflection.unexpectedQuestions
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length === 0) return;

    const created: QuestionItem[] = lines.map((line) => ({
      id: makeStudioId("refl"),
      text: { en: line, id: line },
      category: "general",
      roles: ["general"],
      levels: [project.experienceLevel],
      difficulty: "medium",
      recommendedSeconds: 120,
      recommendedFramework: "star",
      competencies: ["communication"],
      intent: {
        en: "Added from post-interview reflection.",
        id: "Ditambahkan dari refleksi pasca-interview.",
      },
      structure: {
        en: ["Context", "Action", "Result"],
        id: ["Konteks", "Tindakan", "Hasil"],
      },
      keyPoints: { en: ["Be clear and direct"], id: ["Jawab jelas dan langsung"] },
      commonMistakes: { en: ["Vague answers"], id: ["Jawaban terlalu umum"] },
      illustrativeAnswer: { en: "", id: "" },
      followUps: { en: [], id: [] },
      isCustom: true,
    }));

    onUpdateProject((prev) => ({
      ...prev,
      customQuestions: [...created, ...prev.customQuestions],
    }));
    setStatusMsg(`Added ${created.length} question(s) to Question Bank.`);
  };

  return (
    <div className={styles.sectionStack}>
      <div className={styles.twoColGrid}>
        {/* Practice History */}
        <section className={styles.panelCard}>
          <h3 className={styles.cardTitle}>{t.progress.historyTitle}</h3>
          {project.mockSessions.length === 0 ? (
            <div className={styles.emptyBox}>
              <strong>{t.progress.noHistoryTitle}</strong>
              <p className={styles.smallMuted}>{t.progress.noHistoryDesc}</p>
            </div>
          ) : (
            <div className={styles.taskList}>
              {project.mockSessions.map((session) => {
                const avgConf =
                  session.attempts.length > 0
                    ? (
                        session.attempts.reduce((a, b) => a + b.confidenceAfter, 0) /
                        session.attempts.length
                      ).toFixed(1)
                    : "-";
                const totalDur = session.attempts.reduce(
                  (a, b) => a + b.durationSeconds,
                  0
                );
                return (
                  <div key={session.id} className={styles.historyCard}>
                    <div className={styles.cardHeader}>
                      <strong>{t.types[session.interviewType]}</strong>
                      <span className={styles.badge}>
                        {session.attempts.length} Q · {totalDur}s · Conf {avgConf}/5
                      </span>
                    </div>
                    <span className={styles.smallMuted}>
                      {new Date(session.createdAt).toLocaleString()} · {session.mode}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Exports & Storage */}
        <section className={styles.panelCard}>
          <h3 className={styles.cardTitle}>{t.progress.exportTitle}</h3>
          <p className={styles.smallMuted}>{t.progress.storageNote}</p>

          <div className={styles.actions}>
            <ActionButton
              variant="primary"
              size="sm"
              loading={busyPdf === "full"}
              onClick={() => void handlePdfExport("full")}
            >
              <FileText size={14} aria-hidden="true" />
              {t.actions.exportPdfPack}
            </ActionButton>
            <ActionButton
              size="sm"
              loading={busyPdf === "cheatsheet"}
              onClick={() => void handlePdfExport("cheatsheet")}
            >
              <FileText size={14} aria-hidden="true" />
              {t.actions.exportCheatSheet}
            </ActionButton>
            <ActionButton
              size="sm"
              onClick={() =>
                downloadBlob(
                  new Blob([exportAnswersMarkdown(project, qMap)], {
                    type: "text/markdown",
                  }),
                  `${project.companyName || "interview"}-answers.md`
                )
              }
            >
              <Download size={14} aria-hidden="true" />
              {t.actions.exportMarkdown}
            </ActionButton>
            <ActionButton
              size="sm"
              onClick={() =>
                downloadBlob(
                  new Blob([exportPracticeHistoryCsv(project)], { type: "text/csv" }),
                  `${project.companyName || "interview"}-history.csv`
                )
              }
            >
              <Download size={14} aria-hidden="true" />
              {t.actions.exportCsv}
            </ActionButton>
            <ActionButton
              size="sm"
              onClick={() =>
                downloadBlob(
                  new Blob([exportProjectJson(project)], { type: "application/json" }),
                  `${project.companyName || "interview"}-backup.json`
                )
              }
            >
              <Download size={14} aria-hidden="true" />
              {t.actions.exportJson}
            </ActionButton>
            <ActionButton size="sm" onClick={() => jsonInputRef.current?.click()}>
              <Upload size={14} aria-hidden="true" />
              {t.actions.importJson}
            </ActionButton>
            <DropArea
              hidden
              inputRef={jsonInputRef}
              accept=".json,application/json"
              title={t.actions.importJson}
              onFiles={([file]) => {
                if (file) void handleImportJson(file);
              }}
            />
          </div>

          <div className={styles.storageBar}>
            <span className={styles.smallMuted}>
              {t.progress.localRecordingsLabel.replace(
                "{mb}",
                (totalRecordingBytes / (1024 * 1024)).toFixed(2)
              )}
            </span>
            {totalRecordingBytes > 0 && (
              <ActionButton
                size="sm"
                dangerHover
                onClick={() => void onClearRecordings()}
              >
                <Trash2 size={14} aria-hidden="true" />
                {t.actions.clearRecordings}
              </ActionButton>
            )}
          </div>

          {statusMsg && <p className={styles.statusMsg}>{statusMsg}</p>}
        </section>
      </div>

      {/* Post-Interview Reflection */}
      <section className={styles.panelCard}>
        <h3 className={styles.cardTitle}>{t.progress.reflectionTitle}</h3>
        <div className={styles.fieldGrid}>
          <TextField
            label={t.progress.reflectionFields.interviewDate}
            type="date"
            value={project.reflection.interviewDate}
            onChange={(e) =>
              onUpdateProject((prev) => ({
                ...prev,
                reflection: { ...prev.reflection, interviewDate: e.target.value },
              }))
            }
          />
          <CustomSelect
            label={t.progress.reflectionFields.stage}
            layout="stacked"
            value={project.reflection.stage}
            onChange={(v) =>
              onUpdateProject((prev) => ({
                ...prev,
                reflection: { ...prev.reflection, stage: v as InterviewType },
              }))
            }
            options={INTERVIEW_TYPES.map((tp) => ({ value: tp, label: t.types[tp] }))}
          />
        </div>
        <div className={styles.fieldGrid}>
          <TextAreaField
            label={t.progress.reflectionFields.wentWell}
            rows={3}
            value={project.reflection.wentWell}
            onChange={(e) =>
              onUpdateProject((prev) => ({
                ...prev,
                reflection: { ...prev.reflection, wentWell: e.target.value },
              }))
            }
          />
          <TextAreaField
            label={t.progress.reflectionFields.needsImprovement}
            rows={3}
            value={project.reflection.needsImprovement}
            onChange={(e) =>
              onUpdateProject((prev) => ({
                ...prev,
                reflection: { ...prev.reflection, needsImprovement: e.target.value },
              }))
            }
          />
        </div>
        <TextAreaField
          label={t.progress.reflectionFields.unexpectedQuestions}
          rows={2}
          value={project.reflection.unexpectedQuestions}
          onChange={(e) =>
            onUpdateProject((prev) => ({
              ...prev,
              reflection: { ...prev.reflection, unexpectedQuestions: e.target.value },
            }))
          }
        />
        <div className={styles.actions}>
          <ActionButton
            size="sm"
            onClick={addUnexpectedToBank}
            disabled={!project.reflection.unexpectedQuestions.trim()}
          >
            <Plus size={14} aria-hidden="true" />
            {t.progress.addUnexpectedToBank}
          </ActionButton>
        </div>
        <TextAreaField
          label={t.progress.reflectionFields.followUpDraft}
          rows={3}
          value={
            project.reflection.followUpDraft ||
            `Hi ${project.research.interviewerName || "Team"},\n\nThank you for taking the time to speak with me today about the ${project.jobTitle} role at ${project.companyName}. I enjoyed learning more about your team and remain excited about the opportunity.\n\nBest regards,`
          }
          onChange={(e) =>
            onUpdateProject((prev) => ({
              ...prev,
              reflection: { ...prev.reflection, followUpDraft: e.target.value },
            }))
          }
        />
      </section>
    </div>
  );
}
