"use client";

import { TextField, TextAreaField } from "@/components/ui/text-field";
import { useEffect, useState } from "react";
import {
  Award,
  CalendarPlus,
  CheckCircle2,
  Copy,
  Download,
  Edit3,
  ExternalLink,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import { Checkbox } from "@/components/ui/checkbox";
import { CustomSelect } from "@/components/ui/custom-select";
import { DatePicker } from "@/components/ui/date-picker";
import { DateTimePicker } from "@/components/ui/date-time-picker";
import { NumberInput } from "@/components/ui/number-input";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { downloadBlob } from "@/lib/browser/download";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/dictionaries";

type TrackerCopy = Dictionary["jobApplicationTracker"];
import { parseLocalDate } from "../lib/attention";
import { generateIcsCalendar } from "../lib/import-export";
import {
  getCompanyAvatarColor,
  getCompanyInitials,
  inferEventCategory,
} from "../lib/model";
import {
  APPLICATION_STAGES,
  OFFER_DECISIONS,
  RECRUITMENT_EVENT_TYPES,
  SALARY_PERIODS,
  type ApplicationStage,
  type ApplicationStageHistory,
  type JobApplication,
  type OfferDecision,
  type OfferDetails,
  type PreparationTask,
  type RecruitmentEvent,
  type RecruitmentEventType,
  type SalaryPeriod,
} from "../types";
import styles from "../tracker.module.css";

interface ApplicationDetailDrawerProps {
  application: JobApplication | null;
  history: ApplicationStageHistory[];
  events: RecruitmentEvent[];
  tasks: PreparationTask[];
  copy: TrackerCopy;
  locale: Locale;
  onClose: () => void;
  onEdit: (app: JobApplication) => void;
  onDuplicate: (id: string) => void;
  onDelete: (app: JobApplication) => void;
  onMoveStage: (id: string, toStage: ApplicationStage) => void;
  onUpdateNotes: (id: string, notes: string) => void;
  onAddManualHistory: (entry: Omit<ApplicationStageHistory, "id">) => void;
  onDeleteHistory: (historyId: string) => void;
  onUpsertEvent: (event: Omit<RecruitmentEvent, "id"> & { id?: string }) => void;
  onDeleteEvent: (eventId: string) => void;
  onAddTask: (applicationId: string, title: string) => void;
  onToggleTask: (taskId: string) => void;
  onDeleteTask: (taskId: string) => void;
  onUpdateOffer: (applicationId: string, offer: OfferDetails) => void;
}

type DetailTab = "overview" | "timeline" | "events" | "checklist" | "notes" | "offer";

export function ApplicationDetailDrawer({
  application,
  history,
  events,
  tasks,
  copy,
  locale,
  onClose,
  onEdit,
  onDuplicate,
  onDelete,
  onMoveStage,
  onUpdateNotes,
  onAddManualHistory,
  onDeleteHistory,
  onUpsertEvent,
  onDeleteEvent,
  onAddTask,
  onToggleTask,
  onDeleteTask,
  onUpdateOffer,
}: ApplicationDetailDrawerProps) {
  const [tab, setTab] = useState<DetailTab>("overview");
  const [newTask, setNewTask] = useState("");
  const [addingHist, setAddingHist] = useState(false);
  const [histStage, setHistStage] = useState<ApplicationStage>("screening");
  const [histDate, setHistDate] = useState("");
  const [histNote, setHistNote] = useState("");

  const [addingEvent, setAddingEvent] = useState(false);
  const [evtTitle, setEvtTitle] = useState("");
  const [evtType, setEvtType] = useState<RecruitmentEventType>("technical-interview");
  const [evtDate, setEvtDate] = useState("");
  const [evtDeadline, setEvtDeadline] = useState("");
  const [evtLocation, setEvtLocation] = useState("");
  const [evtInterviewer, setEvtInterviewer] = useState("");
  const [evtPrep, setEvtPrep] = useState("");

  useEffect(() => {
    if (!application) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [application, onClose]);

  if (!application) return null;

  const sortedHistory = [...history].sort((a, b) =>
    a.changedAt.localeCompare(b.changedAt)
  );
  const sortedEvents = [...events].sort((a, b) => a.dateTime.localeCompare(b.dateTime));

  const formatDateTime = (iso: string) => {
    const d = parseLocalDate(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return new Intl.DateTimeFormat(locale === "id" ? "id-ID" : "en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: iso.includes("T") ? "2-digit" : undefined,
      minute: iso.includes("T") ? "2-digit" : undefined,
    }).format(d);
  };

  const tabOptions: Array<{ value: DetailTab; label: string }> = [
    { value: "overview", label: copy.detail.overview },
    { value: "timeline", label: copy.detail.timeline },
    { value: "events", label: `${copy.detail.events} (${events.length})` },
    { value: "checklist", label: `${copy.detail.checklist} (${tasks.length})` },
    { value: "notes", label: copy.detail.notes },
    ...(application.stage === "offer" || application.offer
      ? [{ value: "offer" as const, label: copy.detail.offer }]
      : []),
  ];

  const handleExportEventIcs = (evt: RecruitmentEvent) => {
    const map = new Map([[application.id, application]]);
    const ics = generateIcsCalendar([evt], map);
    downloadBlob(
      new Blob([ics], { type: "text/calendar;charset=utf-8" }),
      `${application.companyName.toLowerCase().replace(/\s+/g, "-")}-${evt.id}.ics`
    );
  };

  const currentOffer: OfferDetails = application.offer ?? {
    amount: application.offeredSalary ?? application.expectedSalary,
    currency: application.currency || "IDR",
    period: application.salaryPeriod || "monthly",
    decision: "pending",
  };

  return (
    <div
      className={styles.backdrop}
      role="dialog"
      aria-modal="true"
      aria-label={application.companyName}
    >
      <aside className={styles.drawer}>
        <header className={styles.modalHeader}>
          <div style={{ display: "flex", alignItems: "center", gap: 12, minWidth: 0 }}>
            <span
              className={styles.avatar}
              style={{
                width: 40,
                height: 40,
                background: getCompanyAvatarColor(application.companyName),
              }}
            >
              {getCompanyInitials(application.companyName)}
            </span>
            <div style={{ minWidth: 0 }}>
              <h2 style={{ margin: 0, fontSize: 18, fontWeight: 800 }}>
                {application.companyName}
              </h2>
              <div className={styles.attentionMeta}>{application.jobTitle}</div>
            </div>
          </div>
          <button
            type="button"
            className={styles.miniBtn}
            onClick={onClose}
            aria-label={copy.detail.close}
          >
            <X size={16} />
          </button>
        </header>

        <div
          style={{
            padding: "10px 20px",
            borderBottom: "1px solid var(--border)",
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 8,
            background: "var(--surface-inset)",
          }}
        >
          <CustomSelect
            ariaLabel={copy.board.moveToStage}
            value={application.stage}
            onChange={(val) => onMoveStage(application.id, val as ApplicationStage)}
            options={APPLICATION_STAGES.map((s) => ({
              value: s,
              label: copy.stages[s],
            }))}
          />

          <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
            {application.jobUrl && (
              <a
                href={application.jobUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={styles.miniBtn}
                style={{ textDecoration: "none" }}
              >
                <ExternalLink size={12} /> {copy.detail.openUrl}
              </a>
            )}
            <button
              type="button"
              className={styles.miniBtn}
              onClick={() => onEdit(application)}
            >
              <Edit3 size={12} /> {copy.board.edit}
            </button>
            <button
              type="button"
              className={styles.miniBtn}
              onClick={() => onDuplicate(application.id)}
            >
              <Copy size={12} /> {copy.board.duplicate}
            </button>
            <button
              type="button"
              className={styles.miniBtn}
              style={{ color: "var(--error)" }}
              onClick={() => onDelete(application)}
            >
              <Trash2 size={12} /> {copy.board.delete}
            </button>
          </div>
        </div>

        <div style={{ padding: "10px 20px 0" }}>
          <SegmentedTabs
            size="sm"
            value={tab}
            onChange={setTab}
            options={tabOptions}
            ariaLabel="Application detail sections"
          />
        </div>

        <div className={styles.modalBody}>
          {application.stage === "offer" && (
            <div className={styles.offerBanner}>
              <Award size={18} />
              <span>{copy.detail.offerCelebration}</span>
            </div>
          )}

          {tab === "overview" && (
            <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              <div className={styles.metricGrid}>
                <div className={styles.metricBox}>
                  <span className={styles.statLabel}>{copy.form.employmentType}</span>
                  <strong>
                    {application.employmentType
                      ? copy.employmentTypes[application.employmentType]
                      : "-"}
                  </strong>
                </div>
                <div className={styles.metricBox}>
                  <span className={styles.statLabel}>{copy.form.workArrangement}</span>
                  <strong>
                    {application.workArrangement
                      ? copy.workArrangements[application.workArrangement]
                      : "-"}
                  </strong>
                </div>
                <div className={styles.metricBox}>
                  <span className={styles.statLabel}>{copy.form.location}</span>
                  <strong>{application.location || "-"}</strong>
                </div>
                <div className={styles.metricBox}>
                  <span className={styles.statLabel}>{copy.form.source}</span>
                  <strong>
                    {application.source ? copy.sources[application.source] : "-"}
                  </strong>
                </div>
                <div className={styles.metricBox}>
                  <span className={styles.statLabel}>{copy.form.appliedDate}</span>
                  <strong>
                    {application.appliedDate
                      ? formatDateTime(application.appliedDate)
                      : "-"}
                  </strong>
                </div>
                <div className={styles.metricBox}>
                  <span className={styles.statLabel}>{copy.form.recruiterName}</span>
                  <strong>
                    {application.recruiterName || "-"}
                    {application.recruiterContact
                      ? ` (${application.recruiterContact})`
                      : ""}
                  </strong>
                </div>
              </div>

              {application.tags.length > 0 && (
                <div className={styles.cardTags}>
                  {application.tags.map((tag) => (
                    <span key={tag} className={styles.tagPill}>
                      {tag}
                    </span>
                  ))}
                </div>
              )}

              {application.jobDescription && (
                <div>
                  <h3 style={{ fontSize: 13, fontWeight: 800, margin: "0 0 6px" }}>
                    {copy.form.jobDescription}
                  </h3>
                  <p
                    style={{
                      margin: 0,
                      fontSize: 13,
                      whiteSpace: "pre-wrap",
                      color: "var(--muted)",
                    }}
                  >
                    {application.jobDescription}
                  </p>
                </div>
              )}
            </div>
          )}

          {tab === "timeline" && (
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <div style={{ display: "flex", justifyContent: "flex-end" }}>
                <ActionButton
                  size="sm"
                  variant="secondary"
                  onClick={() => setAddingHist((a) => !a)}
                >
                  <Plus size={14} /> {copy.detail.addManualEvent}
                </ActionButton>
              </div>

              {addingHist && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    onAddManualHistory({
                      applicationId: application.id,
                      toStage: histStage,
                      changedAt: histDate
                        ? new Date(histDate).toISOString()
                        : new Date().toISOString(),
                      note: histNote.trim() || undefined,
                      isManual: true,
                    });
                    setHistNote("");
                    setAddingHist(false);
                  }}
                  className={styles.formGrid}
                  style={{
                    padding: 12,
                    borderRadius: 12,
                    border: "1px solid var(--border-strong)",
                    background: "var(--surface-inset)",
                  }}
                >
                  <div className={styles.field}>
                    <span className={styles.fieldLabel}>{copy.form.stage}</span>
                    <CustomSelect
                      ariaLabel={copy.form.stage}
                      value={histStage}
                      onChange={(val) => setHistStage(val as ApplicationStage)}
                      options={APPLICATION_STAGES.map((s) => ({
                        value: s,
                        label: copy.stages[s],
                      }))}
                    />
                  </div>
                  <div className={styles.field}>
                    <DateTimePicker
                      label={copy.detail.dateTime}
                      value={histDate}
                      onChange={setHistDate}
                      locale={locale}
                      variant="basic"
                    />
                  </div>
                  <TextField
                    className={styles.input}
                    value={histNote}
                    onChange={(e) => setHistNote(e.target.value)}
                    label={copy.form.notes}
                    fieldClassName={`${styles.field} ${styles.fieldFull}`}
                  />
                  <div
                    className={styles.fieldFull}
                    style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}
                  >
                    <ActionButton size="sm" variant="primary" type="submit">
                      {copy.form.save}
                    </ActionButton>
                  </div>
                </form>
              )}

              <div className={styles.timeline}>
                {sortedHistory.map((item) => (
                  <div key={item.id} className={styles.timelineItem}>
                    <span className={styles.timelineNode} />
                    <div
                      style={{ display: "flex", justifyContent: "space-between", gap: 8 }}
                    >
                      <div>
                        <strong style={{ fontSize: 13 }}>
                          {copy.stages[item.toStage]}
                        </strong>
                        <div className={styles.attentionMeta}>
                          {formatDateTime(item.changedAt)}
                        </div>
                        {item.note && (
                          <div style={{ fontSize: 12, marginTop: 4 }}>{item.note}</div>
                        )}
                      </div>
                      {item.isManual && (
                        <button
                          type="button"
                          className={styles.miniBtn}
                          onClick={() => onDeleteHistory(item.id)}
                          aria-label={copy.board.delete}
                        >
                          <Trash2 size={12} />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === "events" && (
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <div style={{ display: "flex", justifyContent: "flex-end" }}>
                <ActionButton
                  size="sm"
                  variant="primary"
                  onClick={() => setAddingEvent((a) => !a)}
                >
                  <CalendarPlus size={14} /> {copy.detail.addScheduleEvent}
                </ActionButton>
              </div>

              {addingEvent && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!evtTitle.trim() || !evtDate) return;
                    onUpsertEvent({
                      applicationId: application.id,
                      title: evtTitle.trim(),
                      type: evtType,
                      category: inferEventCategory(evtType),
                      dateTime: new Date(evtDate).toISOString(),
                      deadline: evtDeadline
                        ? new Date(evtDeadline).toISOString()
                        : undefined,
                      locationOrUrl: evtLocation.trim() || undefined,
                      interviewer: evtInterviewer.trim() || undefined,
                      prepNotes: evtPrep.trim() || undefined,
                      completed: false,
                    });
                    setEvtTitle("");
                    setEvtDate("");
                    setEvtDeadline("");
                    setEvtLocation("");
                    setEvtInterviewer("");
                    setEvtPrep("");
                    setAddingEvent(false);
                  }}
                  className={styles.formGrid}
                  style={{
                    padding: 12,
                    borderRadius: 12,
                    border: "1px solid var(--border-strong)",
                    background: "var(--surface-inset)",
                  }}
                >
                  <label className={styles.field}>
                    <span className={styles.fieldLabel}>{copy.detail.eventTitle} *</span>
                    <TextField
                      className={styles.input}
                      required
                      value={evtTitle}
                      onChange={(e) => setEvtTitle(e.target.value)}
                      standalone
                    />
                  </label>
                  <div className={styles.field}>
                    <span className={styles.fieldLabel}>{copy.detail.eventType}</span>
                    <CustomSelect
                      ariaLabel={copy.detail.eventType}
                      value={evtType}
                      onChange={(val) => setEvtType(val as RecruitmentEventType)}
                      options={RECRUITMENT_EVENT_TYPES.map((t) => ({
                        value: t,
                        label: copy.eventTypes[t],
                      }))}
                    />
                  </div>
                  <div className={styles.field}>
                    <DateTimePicker
                      label={copy.detail.dateTime}
                      required
                      value={evtDate}
                      onChange={setEvtDate}
                      locale={locale}
                      variant="basic"
                    />
                  </div>
                  <div className={styles.field}>
                    <DateTimePicker
                      label={copy.detail.deadline}
                      value={evtDeadline}
                      onChange={setEvtDeadline}
                      locale={locale}
                      variant="basic"
                    />
                  </div>
                  <TextField
                    className={styles.input}
                    value={evtLocation}
                    onChange={(e) => setEvtLocation(e.target.value)}
                    label={copy.detail.locationOrUrl}
                    fieldClassName={styles.field}
                  />
                  <TextField
                    className={styles.input}
                    value={evtInterviewer}
                    onChange={(e) => setEvtInterviewer(e.target.value)}
                    label={copy.detail.interviewer}
                    fieldClassName={styles.field}
                  />
                  <TextAreaField
                    className={styles.textarea}
                    value={evtPrep}
                    onChange={(e) => setEvtPrep(e.target.value)}
                    label={copy.detail.prepNotes}
                    fieldClassName={`${styles.field} ${styles.fieldFull}`}
                  />
                  <div
                    className={styles.fieldFull}
                    style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}
                  >
                    <ActionButton size="sm" variant="primary" type="submit">
                      {copy.form.save}
                    </ActionButton>
                  </div>
                </form>
              )}

              {sortedEvents.length === 0 ? (
                <p className={styles.attentionMeta}>{copy.calendar.noEvents}</p>
              ) : (
                sortedEvents.map((evt) => (
                  <div key={evt.id} className={styles.attentionCard}>
                    <div className={styles.attentionCardTop}>
                      <div>
                        <strong style={{ fontSize: 13 }}>{evt.title}</strong>
                        <div className={styles.attentionMeta}>
                          {copy.eventTypes[evt.type]} · {formatDateTime(evt.dateTime)}
                          {evt.interviewer ? ` · ${evt.interviewer}` : ""}
                        </div>
                        {evt.locationOrUrl && (
                          <div className={styles.attentionMeta}>{evt.locationOrUrl}</div>
                        )}
                        {evt.prepNotes && (
                          <p style={{ margin: "6px 0 0", fontSize: 12 }}>
                            {evt.prepNotes}
                          </p>
                        )}
                      </div>
                      <button
                        type="button"
                        className={styles.miniBtn}
                        onClick={() => onDeleteEvent(evt.id)}
                        aria-label={copy.board.delete}
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                    <div className={styles.attentionActions}>
                      <button
                        type="button"
                        className={styles.miniBtn}
                        onClick={() =>
                          onUpsertEvent({ ...evt, completed: !evt.completed })
                        }
                      >
                        <CheckCircle2 size={12} />
                        {evt.completed
                          ? copy.calendar.completed
                          : copy.detail.markCompleted}
                      </button>
                      <button
                        type="button"
                        className={styles.miniBtn}
                        onClick={() => handleExportEventIcs(evt)}
                      >
                        <Download size={12} /> {copy.calendar.exportEventIcs}
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === "checklist" && (
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!newTask.trim()) return;
                  onAddTask(application.id, newTask);
                  setNewTask("");
                }}
                style={{ display: "flex", gap: 8 }}
              >
                <TextField
                  className={styles.input}
                  placeholder={copy.detail.addTaskPlaceholder}
                  value={newTask}
                  onChange={(e) => setNewTask(e.target.value)}
                  standalone
                  aria-label={copy.detail.addTaskPlaceholder}
                />
                <ActionButton size="sm" variant="primary" type="submit">
                  <Plus size={14} />
                </ActionButton>
              </form>

              {tasks.length === 0 && (
                <ActionButton
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    for (const title of copy.detail.starterTasks) {
                      onAddTask(application.id, title);
                    }
                  }}
                >
                  {copy.detail.addStarterTasks}
                </ActionButton>
              )}

              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {tasks.map((task) => (
                  <div
                    key={task.id}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 8,
                      padding: "9px 12px",
                      borderRadius: 10,
                      border: "1px solid var(--border)",
                      background: "var(--surface-elevated)",
                    }}
                  >
                    <label
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 8,
                        fontSize: 13,
                        cursor: "pointer",
                        textDecoration: task.completed ? "line-through" : "none",
                        opacity: task.completed ? 0.6 : 1,
                      }}
                    >
                      <Checkbox
                        checked={task.completed}
                        onChange={() => onToggleTask(task.id)}
                      />
                      <span>{task.title}</span>
                    </label>
                    <button
                      type="button"
                      className={styles.miniBtn}
                      onClick={() => onDeleteTask(task.id)}
                      aria-label={copy.board.delete}
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === "notes" && (
            <div className={styles.field}>
              <span className={styles.fieldLabel}>{copy.detail.notes}</span>
              <TextAreaField
                className={styles.textarea}
                style={{ minHeight: 220 }}
                placeholder={copy.detail.notesPlaceholder}
                value={application.notes ?? ""}
                onChange={(e) => onUpdateNotes(application.id, e.target.value)}
                standalone
                aria-label={copy.detail.notesPlaceholder}
              />
            </div>
          )}

          {tab === "offer" && (
            <div className={styles.formGrid}>
              <label className={styles.field}>
                <span className={styles.fieldLabel}>{copy.detail.offerAmount}</span>
                <NumberInput
                  className={styles.input}
                  value={currentOffer.amount ?? ""}
                  onChange={(e) =>
                    onUpdateOffer(application.id, {
                      ...currentOffer,
                      amount: e.target.value ? Number(e.target.value) : undefined,
                    })
                  }
                />
              </label>

              <TextField
                className={styles.input}
                value={currentOffer.currency}
                onChange={(e) =>
                  onUpdateOffer(application.id, {
                    ...currentOffer,
                    currency: e.target.value,
                  })
                }
                label={copy.form.currency}
                fieldClassName={styles.field}
              />

              <div className={styles.field}>
                <span className={styles.fieldLabel}>{copy.form.salaryPeriod}</span>
                <CustomSelect
                  ariaLabel={copy.form.salaryPeriod}
                  value={currentOffer.period}
                  onChange={(val) =>
                    onUpdateOffer(application.id, {
                      ...currentOffer,
                      period: val as SalaryPeriod,
                    })
                  }
                  options={SALARY_PERIODS.map((p) => ({
                    value: p,
                    label: copy.salaryPeriods[p],
                  }))}
                />
              </div>

              <div className={styles.field}>
                <span className={styles.fieldLabel}>{copy.detail.offerDecision}</span>
                <CustomSelect
                  ariaLabel={copy.detail.offerDecision}
                  value={currentOffer.decision}
                  onChange={(val) =>
                    onUpdateOffer(application.id, {
                      ...currentOffer,
                      decision: val as OfferDecision,
                    })
                  }
                  options={OFFER_DECISIONS.map((d) => ({
                    value: d,
                    label: copy.offerDecisions[d],
                  }))}
                />
              </div>

              <DatePicker
                label={copy.detail.offerStartDate}
                locale={locale}
                variant="basic"
                value={currentOffer.startDate ?? ""}
                onChange={(val) =>
                  onUpdateOffer(application.id, { ...currentOffer, startDate: val })
                }
              />

              <DatePicker
                label={copy.detail.offerExpiration}
                locale={locale}
                variant="basic"
                value={currentOffer.expirationDate ?? ""}
                onChange={(val) =>
                  onUpdateOffer(application.id, {
                    ...currentOffer,
                    expirationDate: val,
                  })
                }
              />

              <TextAreaField
                className={styles.textarea}
                value={currentOffer.benefits ?? ""}
                onChange={(e) =>
                  onUpdateOffer(application.id, {
                    ...currentOffer,
                    benefits: e.target.value,
                  })
                }
                label={copy.detail.offerBenefits}
                fieldClassName={`${styles.field} ${styles.fieldFull}`}
              />

              <TextAreaField
                className={styles.textarea}
                value={currentOffer.negotiationNotes ?? ""}
                onChange={(e) =>
                  onUpdateOffer(application.id, {
                    ...currentOffer,
                    negotiationNotes: e.target.value,
                  })
                }
                label={copy.detail.offerNegotiation}
                fieldClassName={`${styles.field} ${styles.fieldFull}`}
              />
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
