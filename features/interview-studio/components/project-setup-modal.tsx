"use client";

import { useEffect, useId, useState } from "react";
import { Download, ScanText } from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import { CustomSelect } from "@/components/ui/custom-select";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { TextAreaField, TextField } from "@/components/ui/text-field";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import { EXPERIENCE_LEVELS, INTERVIEW_FORMATS, INTERVIEW_TYPES } from "../constants";
import { analyzeJobDescription } from "../services/jd-analyzer";
import {
  readJobTrackerApplications,
  type ImportedJobApplication,
} from "../services/job-tracker-bridge";
import { createProject } from "../store/storage";
import type {
  ExperienceLevel,
  InterviewFormat,
  InterviewLanguage,
  InterviewProject,
  InterviewType,
} from "../types";
import styles from "../styles.module.css";

type StudioDict = Dictionary["interviewStudio"];

export function ProjectSetupModal({
  t,
  locale,
  existingProject,
  onSave,
  onClose,
}: {
  t: StudioDict;
  locale: InterviewLanguage;
  existingProject?: InterviewProject | null;
  onSave: (project: InterviewProject) => void;
  onClose: () => void;
}) {
  const formId = useId();
  const [companyName, setCompanyName] = useState(existingProject?.companyName ?? "");
  const [jobTitle, setJobTitle] = useState(existingProject?.jobTitle ?? "");
  const [jobDescription, setJobDescription] = useState(
    existingProject?.jobDescription ?? ""
  );
  const [interviewDateTime, setInterviewDateTime] = useState(
    existingProject?.interviewDateTime ?? ""
  );
  const [language, setLanguage] = useState<InterviewLanguage>(
    existingProject?.language ?? locale
  );
  const [experienceLevel, setExperienceLevel] = useState<ExperienceLevel>(
    existingProject?.experienceLevel ?? "entry"
  );
  const [interviewType, setInterviewType] = useState<InterviewType>(
    existingProject?.interviewType ?? "behavioral"
  );
  const [interviewFormat, setInterviewFormat] = useState<InterviewFormat>(
    existingProject?.interviewFormat ?? "online_video"
  );
  const [interviewStage, setInterviewStage] = useState(
    existingProject?.interviewStage ?? ""
  );
  const [personalNotes, setPersonalNotes] = useState(
    existingProject?.personalNotes ?? ""
  );
  const [trackerApps, setTrackerApps] = useState<ImportedJobApplication[]>([]);
  const [showTrackerList, setShowTrackerList] = useState(false);

  useEffect(() => {
    void readJobTrackerApplications().then(setTrackerApps);
  }, []);

  const jdSignals = analyzeJobDescription(jobDescription, jobTitle);

  const handleImportTracker = (app: ImportedJobApplication) => {
    setCompanyName(app.companyName);
    setJobTitle(app.jobTitle);
    if (app.jobDescription) setJobDescription(app.jobDescription);
    if (app.interviewDateTime) setInterviewDateTime(app.interviewDateTime.slice(0, 16));
    if (app.stage) setInterviewStage(app.stage);
    setShowTrackerList(false);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!companyName.trim() || !jobTitle.trim()) return;

    if (existingProject) {
      onSave({
        ...existingProject,
        companyName: companyName.trim(),
        jobTitle: jobTitle.trim(),
        jobDescription,
        jdExtraction: jdSignals,
        interviewDateTime,
        language,
        experienceLevel,
        interviewType,
        interviewFormat,
        interviewStage,
        personalNotes,
        updatedAt: new Date().toISOString(),
      });
    } else {
      onSave(
        createProject({
          companyName,
          jobTitle,
          jobDescription,
          jdExtraction: jdSignals,
          interviewDateTime,
          language,
          experienceLevel,
          interviewType,
          interviewFormat,
          interviewStage,
          personalNotes,
        })
      );
    }
    onClose();
  };

  return (
    <ModalDialog
      open
      onClose={onClose}
      maxWidth={720}
      title={
        existingProject
          ? locale === "id"
            ? "Edit Proyek Interview"
            : "Edit Interview Project"
          : t.setup.modalTitle
      }
      footer={
        <div className={styles.modalFooter}>
          <ActionButton size="sm" onClick={onClose}>
            {t.actions.cancel}
          </ActionButton>
          <ActionButton
            type="submit"
            form={formId}
            variant="primary"
            size="sm"
            disabled={!companyName.trim() || !jobTitle.trim()}
          >
            {t.actions.save}
          </ActionButton>
        </div>
      }
    >
      <form id={formId} className={styles.modalForm} onSubmit={handleSubmit}>
        {!existingProject && trackerApps.length > 0 && (
          <div className={styles.trackerBanner}>
            <ActionButton size="sm" onClick={() => setShowTrackerList((v) => !v)}>
              <Download size={14} aria-hidden="true" />
              {t.actions.importTracker} ({trackerApps.length})
            </ActionButton>
            {showTrackerList && (
              <div className={styles.trackerList}>
                {trackerApps.map((app) => (
                  <button
                    key={app.id}
                    type="button"
                    className={styles.trackerItemBtn}
                    onClick={() => handleImportTracker(app)}
                  >
                    <strong>{app.companyName}</strong> · {app.jobTitle}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        <div className={styles.fieldGrid}>
          <TextField
            label={t.setup.companyName}
            placeholder={t.setup.placeholders.companyName}
            required
            autoFocus
            value={companyName}
            onChange={(e) => setCompanyName(e.target.value)}
          />
          <TextField
            label={t.setup.jobTitle}
            placeholder={t.setup.placeholders.jobTitle}
            required
            value={jobTitle}
            onChange={(e) => setJobTitle(e.target.value)}
          />
          <TextField
            label={t.setup.interviewDate}
            type="datetime-local"
            value={interviewDateTime}
            onChange={(e) => setInterviewDateTime(e.target.value)}
          />
          <CustomSelect
            label={t.setup.language}
            layout="stacked"
            value={language}
            onChange={(val) => setLanguage(val as InterviewLanguage)}
            options={[
              { value: "en", label: "English" },
              { value: "id", label: "Bahasa Indonesia" },
            ]}
          />
          <CustomSelect
            label={t.setup.experienceLevel}
            layout="stacked"
            value={experienceLevel}
            onChange={(val) => setExperienceLevel(val as ExperienceLevel)}
            options={EXPERIENCE_LEVELS.map((lv) => ({
              value: lv,
              label: t.levels[lv],
            }))}
          />
          <CustomSelect
            label={t.setup.interviewType}
            layout="stacked"
            value={interviewType}
            onChange={(val) => setInterviewType(val as InterviewType)}
            options={INTERVIEW_TYPES.map((tp) => ({
              value: tp,
              label: t.types[tp],
            }))}
          />
          <CustomSelect
            label={t.setup.interviewFormat}
            layout="stacked"
            value={interviewFormat}
            onChange={(val) => setInterviewFormat(val as InterviewFormat)}
            options={INTERVIEW_FORMATS.map((fmt) => ({
              value: fmt,
              label: t.formats[fmt],
            }))}
          />
          <TextField
            label={t.setup.interviewStage}
            placeholder={t.setup.placeholders.interviewStage}
            value={interviewStage}
            onChange={(e) => setInterviewStage(e.target.value)}
          />
        </div>

        <TextAreaField
          label={t.setup.jobDescription}
          placeholder={t.setup.placeholders.jobDescription}
          rows={4}
          value={jobDescription}
          onChange={(e) => setJobDescription(e.target.value)}
        />

        {(jdSignals.technicalKeywords.length > 0 ||
          jdSignals.skills.length > 0 ||
          jdSignals.detectedRoles.length > 0) && (
          <div className={styles.jdSignalsBox}>
            <div className={styles.jdSignalsTitle}>
              <ScanText size={14} aria-hidden="true" />
              {t.setup.jdSignalsTitle}
            </div>
            <div className={styles.tagWrap}>
              {jdSignals.detectedRoles.map((r) => (
                <span key={r} className={styles.badgeAccent}>
                  {t.roles[r]}
                </span>
              ))}
              {jdSignals.technicalKeywords.slice(0, 8).map((kw) => (
                <span key={kw} className={styles.badge}>
                  {kw}
                </span>
              ))}
              {jdSignals.skills.slice(0, 6).map((sk) => (
                <span key={sk} className={styles.badge}>
                  {sk}
                </span>
              ))}
            </div>
          </div>
        )}

        <TextAreaField
          label={t.setup.notes}
          placeholder={t.setup.placeholders.notes}
          rows={2}
          value={personalNotes}
          onChange={(e) => setPersonalNotes(e.target.value)}
        />
      </form>
    </ModalDialog>
  );
}
