"use client";

import { useEffect, useState } from "react";
import { ChevronDown, ChevronUp, X } from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import { CustomSelect } from "@/components/ui/custom-select";
import { DatePicker } from "@/components/ui/date-picker";
import { NumberInput } from "@/components/ui/number-input";
import { useI18n } from "@/lib/i18n/context";
import type { Dictionary } from "@/lib/i18n/dictionaries";

type TrackerCopy = Dictionary["jobApplicationTracker"];
import type { CreateApplicationInput } from "../lib/model";
import {
  APPLICATION_PRIORITIES,
  APPLICATION_SOURCES,
  APPLICATION_STAGES,
  EMPLOYMENT_TYPES,
  SALARY_PERIODS,
  WORK_ARRANGEMENTS,
  type ApplicationPriority,
  type ApplicationSource,
  type ApplicationStage,
  type EmploymentType,
  type JobApplication,
  type SalaryPeriod,
  type WorkArrangement,
} from "../types";
import styles from "../tracker.module.css";

interface ApplicationFormModalProps {
  open: boolean;
  initialStage?: ApplicationStage;
  editingApp?: JobApplication | null;
  copy: TrackerCopy;
  onClose: () => void;
  onSubmit: (input: CreateApplicationInput) => void;
}

export function ApplicationFormModal({
  open,
  initialStage = "applied",
  editingApp,
  copy,
  onClose,
  onSubmit,
}: ApplicationFormModalProps) {
  const { locale } = useI18n();
  const [companyName, setCompanyName] = useState(editingApp?.companyName ?? "");
  const [jobTitle, setJobTitle] = useState(editingApp?.jobTitle ?? "");
  const [stage, setStage] = useState<ApplicationStage>(editingApp?.stage ?? initialStage);
  const [jobUrl, setJobUrl] = useState(editingApp?.jobUrl ?? "");
  const [appliedDate, setAppliedDate] = useState(editingApp?.appliedDate ?? "");
  const [showMore, setShowMore] = useState(Boolean(editingApp));

  const [companyWebsite, setCompanyWebsite] = useState(editingApp?.companyWebsite ?? "");
  const [jobDescription, setJobDescription] = useState(editingApp?.jobDescription ?? "");
  const [employmentType, setEmploymentType] = useState<EmploymentType | "">(
    editingApp?.employmentType ?? ""
  );
  const [workArrangement, setWorkArrangement] = useState<WorkArrangement | "">(
    editingApp?.workArrangement ?? ""
  );
  const [location, setLocation] = useState(editingApp?.location ?? "");
  const [expectedSalary, setExpectedSalary] = useState(
    editingApp?.expectedSalary ? String(editingApp.expectedSalary) : ""
  );
  const [offeredSalary, setOfferedSalary] = useState(
    editingApp?.offeredSalary ? String(editingApp.offeredSalary) : ""
  );
  const [currency, setCurrency] = useState(editingApp?.currency ?? "IDR");
  const [salaryPeriod, setSalaryPeriod] = useState<SalaryPeriod>(
    editingApp?.salaryPeriod ?? "monthly"
  );
  const [source, setSource] = useState<ApplicationSource | "">(editingApp?.source ?? "");
  const [priority, setPriority] = useState<ApplicationPriority>(
    editingApp?.priority ?? "medium"
  );
  const [recruiterName, setRecruiterName] = useState(editingApp?.recruiterName ?? "");
  const [recruiterContact, setRecruiterContact] = useState(editingApp?.recruiterContact ?? "");
  const [nextFollowUpDate, setNextFollowUpDate] = useState(editingApp?.nextFollowUpDate ?? "");
  const [tagsText, setTagsText] = useState((editingApp?.tags ?? []).join(", "));
  const [resumeRef, setResumeRef] = useState(editingApp?.resumeRef ?? "");
  const [portfolioText, setPortfolioText] = useState(
    (editingApp?.portfolioLinks ?? []).join(", ")
  );
  const [notes, setNotes] = useState(editingApp?.notes ?? "");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!companyName.trim() || !jobTitle.trim()) {
      setError(copy.form.requiredError);
      return;
    }

    const expNum = expectedSalary ? Number(expectedSalary) : undefined;
    const offNum = offeredSalary ? Number(offeredSalary) : undefined;

    onSubmit({
      companyName: companyName.trim(),
      jobTitle: jobTitle.trim(),
      stage,
      jobUrl: jobUrl.trim() || undefined,
      appliedDate: appliedDate || undefined,
      companyWebsite: companyWebsite.trim() || undefined,
      jobDescription: jobDescription.trim() || undefined,
      employmentType: employmentType || undefined,
      workArrangement: workArrangement || undefined,
      location: location.trim() || undefined,
      expectedSalary: expNum && Number.isFinite(expNum) ? expNum : undefined,
      offeredSalary: offNum && Number.isFinite(offNum) ? offNum : undefined,
      currency: currency.trim() || "IDR",
      salaryPeriod,
      source: source || undefined,
      priority,
      recruiterName: recruiterName.trim() || undefined,
      recruiterContact: recruiterContact.trim() || undefined,
      nextFollowUpDate: nextFollowUpDate || undefined,
      tags: tagsText
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean),
      resumeRef: resumeRef.trim() || undefined,
      portfolioLinks: portfolioText
        .split(",")
        .map((l) => l.trim())
        .filter(Boolean),
      notes: notes.trim() || undefined,
    });
  };

  return (
    <div
      className={`${styles.backdrop} ${styles.backdropCenter}`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="app-form-title"
    >
      <form className={styles.modal} onSubmit={handleSubmit}>
        <div className={styles.modalHeader}>
          <h2 id="app-form-title" style={{ margin: 0, fontSize: 18, fontWeight: 800 }}>
            {editingApp ? copy.form.editTitle : copy.form.quickAddTitle}
          </h2>
          <button
            type="button"
            className={styles.miniBtn}
            onClick={onClose}
            aria-label={copy.detail.close}
          >
            <X size={16} />
          </button>
        </div>

        <div className={styles.modalBody}>
          {error && (
            <div
              role="alert"
              style={{
                padding: "8px 12px",
                borderRadius: 10,
                background: "var(--error)",
                color: "var(--ink)",
                fontSize: 12,
                fontWeight: 700,
              }}
            >
              {error}
            </div>
          )}

          <div className={styles.formGrid}>
            <label className={styles.field}>
              <span className={styles.fieldLabel}>{copy.form.companyName} *</span>
              <input
                className={styles.input}
                required
                autoFocus
                placeholder={copy.form.companyPlaceholder}
                value={companyName}
                onChange={(e) => {
                  setCompanyName(e.target.value);
                  setError("");
                }}
              />
            </label>

            <label className={styles.field}>
              <span className={styles.fieldLabel}>{copy.form.jobTitle} *</span>
              <input
                className={styles.input}
                required
                placeholder={copy.form.jobTitlePlaceholder}
                value={jobTitle}
                onChange={(e) => {
                  setJobTitle(e.target.value);
                  setError("");
                }}
              />
            </label>

            <div className={styles.field}>
              <span className={styles.fieldLabel}>{copy.form.stage}</span>
              <CustomSelect
                ariaLabel={copy.form.stage}
                value={stage}
                onChange={(val) => setStage(val as ApplicationStage)}
                options={APPLICATION_STAGES.map((s) => ({
                  value: s,
                  label: copy.stages[s],
                }))}
              />
            </div>

            <DatePicker
              label={copy.form.appliedDate}
              locale={locale}
              variant="basic"
              value={appliedDate}
              onChange={setAppliedDate}
            />

            <label className={`${styles.field} ${styles.fieldFull}`}>
              <span className={styles.fieldLabel}>{copy.form.jobUrl}</span>
              <input
                type="url"
                className={styles.input}
                placeholder="https://..."
                value={jobUrl}
                onChange={(e) => setJobUrl(e.target.value)}
              />
            </label>
          </div>

          <button
            type="button"
            className={styles.miniBtn}
            style={{ alignSelf: "flex-start", padding: "6px 12px" }}
            onClick={() => setShowMore((m) => !m)}
            aria-expanded={showMore}
          >
            {showMore ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
            {showMore ? copy.form.lessDetails : copy.form.moreDetails}
          </button>

          {showMore && (
            <div className={styles.formGrid}>
              <div className={styles.field}>
                <span className={styles.fieldLabel}>{copy.form.employmentType}</span>
                <CustomSelect
                  ariaLabel={copy.form.employmentType}
                  value={employmentType}
                  onChange={(val) => setEmploymentType(val as EmploymentType | "")}
                  options={[
                    { value: "", label: "—" },
                    ...EMPLOYMENT_TYPES.map((t) => ({
                      value: t,
                      label: copy.employmentTypes[t],
                    })),
                  ]}
                />
              </div>

              <div className={styles.field}>
                <span className={styles.fieldLabel}>{copy.form.workArrangement}</span>
                <CustomSelect
                  ariaLabel={copy.form.workArrangement}
                  value={workArrangement}
                  onChange={(val) => setWorkArrangement(val as WorkArrangement | "")}
                  options={[
                    { value: "", label: "—" },
                    ...WORK_ARRANGEMENTS.map((w) => ({
                      value: w,
                      label: copy.workArrangements[w],
                    })),
                  ]}
                />
              </div>

              <label className={styles.field}>
                <span className={styles.fieldLabel}>{copy.form.location}</span>
                <input
                  className={styles.input}
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                />
              </label>

              <div className={styles.field}>
                <span className={styles.fieldLabel}>{copy.form.source}</span>
                <CustomSelect
                  ariaLabel={copy.form.source}
                  value={source}
                  onChange={(val) => setSource(val as ApplicationSource | "")}
                  options={[
                    { value: "", label: "—" },
                    ...APPLICATION_SOURCES.map((s) => ({
                      value: s,
                      label: copy.sources[s],
                    })),
                  ]}
                />
              </div>

              <div className={styles.field}>
                <span className={styles.fieldLabel}>{copy.form.priority}</span>
                <CustomSelect
                  ariaLabel={copy.form.priority}
                  value={priority}
                  onChange={(val) => setPriority(val as ApplicationPriority)}
                  options={APPLICATION_PRIORITIES.map((p) => ({
                    value: p,
                    label: copy.priorities[p],
                  }))}
                />
              </div>

              <DatePicker
                label={copy.form.nextFollowUpDate}
                locale={locale}
                variant="basic"
                value={nextFollowUpDate}
                onChange={setNextFollowUpDate}
              />

              <label className={styles.field}>
                <span className={styles.fieldLabel}>{copy.form.expectedSalary}</span>
                <NumberInput
                  min={0}
                  className={styles.input}
                  value={expectedSalary}
                  onChange={(e) => setExpectedSalary(e.target.value)}
                />
              </label>

              <label className={styles.field}>
                <span className={styles.fieldLabel}>{copy.form.offeredSalary}</span>
                <NumberInput
                  min={0}
                  className={styles.input}
                  value={offeredSalary}
                  onChange={(e) => setOfferedSalary(e.target.value)}
                />
              </label>

              <label className={styles.field}>
                <span className={styles.fieldLabel}>{copy.form.currency}</span>
                <input
                  className={styles.input}
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value)}
                />
              </label>

              <div className={styles.field}>
                <span className={styles.fieldLabel}>{copy.form.salaryPeriod}</span>
                <CustomSelect
                  ariaLabel={copy.form.salaryPeriod}
                  value={salaryPeriod}
                  onChange={(val) => setSalaryPeriod(val as SalaryPeriod)}
                  options={SALARY_PERIODS.map((p) => ({
                    value: p,
                    label: copy.salaryPeriods[p],
                  }))}
                />
              </div>

              <label className={styles.field}>
                <span className={styles.fieldLabel}>{copy.form.recruiterName}</span>
                <input
                  className={styles.input}
                  value={recruiterName}
                  onChange={(e) => setRecruiterName(e.target.value)}
                />
              </label>

              <label className={styles.field}>
                <span className={styles.fieldLabel}>{copy.form.recruiterContact}</span>
                <input
                  className={styles.input}
                  value={recruiterContact}
                  onChange={(e) => setRecruiterContact(e.target.value)}
                />
              </label>

              <label className={styles.field}>
                <span className={styles.fieldLabel}>{copy.form.companyWebsite}</span>
                <input
                  type="url"
                  className={styles.input}
                  placeholder="https://..."
                  value={companyWebsite}
                  onChange={(e) => setCompanyWebsite(e.target.value)}
                />
              </label>

              <label className={styles.field}>
                <span className={styles.fieldLabel}>{copy.form.resumeRef}</span>
                <input
                  className={styles.input}
                  value={resumeRef}
                  onChange={(e) => setResumeRef(e.target.value)}
                />
              </label>

              <label className={`${styles.field} ${styles.fieldFull}`}>
                <span className={styles.fieldLabel}>{copy.form.tags}</span>
                <input
                  className={styles.input}
                  placeholder={copy.form.tagsPlaceholder}
                  value={tagsText}
                  onChange={(e) => setTagsText(e.target.value)}
                />
              </label>

              <label className={`${styles.field} ${styles.fieldFull}`}>
                <span className={styles.fieldLabel}>{copy.form.portfolioLinks}</span>
                <input
                  className={styles.input}
                  value={portfolioText}
                  onChange={(e) => setPortfolioText(e.target.value)}
                />
              </label>

              <label className={`${styles.field} ${styles.fieldFull}`}>
                <span className={styles.fieldLabel}>{copy.form.jobDescription}</span>
                <textarea
                  className={styles.textarea}
                  value={jobDescription}
                  onChange={(e) => setJobDescription(e.target.value)}
                />
              </label>

              <label className={`${styles.field} ${styles.fieldFull}`}>
                <span className={styles.fieldLabel}>{copy.form.notes}</span>
                <textarea
                  className={styles.textarea}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </label>
            </div>
          )}
        </div>

        <div className={styles.modalFooter}>
          <ActionButton variant="secondary" onClick={onClose}>
            {copy.form.cancel}
          </ActionButton>
          <ActionButton variant="primary" type="submit">
            {editingApp ? copy.form.save : copy.form.create}
          </ActionButton>
        </div>
      </form>
    </div>
  );
}
