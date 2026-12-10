"use client";

import React, { useState } from "react";
import { Copy, Trash2, X } from "lucide-react";
import { COURSE_PALETTE } from "../lib/templates";
import { formatMinutes, parseTimeToMinutes } from "../lib/time";
import { useI18n } from "@/lib/i18n/context";
import type {
  AcademicMode,
  ClassSession,
  ClassType,
  Course,
  Weekday,
} from "../lib/types";
import { CustomSelect } from "@/components/ui/custom-select";
import { TimePicker } from "@/components/ui/time-picker";
import { NumberInput } from "@/components/ui/number-input";
import { Checkbox } from "@/components/ui/checkbox";
import { Accordion } from "@/components/ui/accordion";
import { ActionButton } from "@/components/ui/action-button";
import styles from "../styles.module.css";

const CLASS_TYPE_KEYS: ClassType[] = [
  "lecture",
  "lab",
  "tutorial",
  "seminar",
  "workshop",
  "online",
  "hybrid",
  "exam",
  "study",
  "other",
];

export interface ClassEditorPayload {
  existingCourseId?: string;
  courseName: string;
  courseCode?: string;
  lecturer?: string;
  room?: string;
  building?: string;
  campus?: string;
  classGroup?: string;
  credits?: number;
  type: ClassType;
  color: string;
  meetingUrl?: string;
  notes?: string;
  day: Weekday;
  startMin: number;
  endMin: number;
  overnight: boolean;
  allowOverlap: boolean;
}

interface ClassEditorModalProps {
  academicMode: AcademicMode;
  courses: Course[];
  editingSession?: ClassSession;
  editingCourse?: Course;
  initialDay?: Weekday;
  initialStartMin?: number;
  initialEndMin?: number;
  onSave: (payload: ClassEditorPayload) => void;
  onDuplicate?: (session: ClassSession, targetDay?: Weekday) => void;
  onDelete?: (sessionId: string) => void;
  onClose: () => void;
}

export function ClassEditorModal({
  academicMode,
  courses,
  editingSession,
  editingCourse,
  initialDay = 1,
  initialStartMin = 8 * 60,
  initialEndMin = 10 * 60,
  onSave,
  onDuplicate,
  onDelete,
  onClose,
}: ClassEditorModalProps) {
  const { t } = useI18n();
  const ed = t.classScheduleMaker.editor;
  const wd = t.classScheduleMaker.weekdays;
  const isEditing = Boolean(editingSession);
  const [linkCourseId, setLinkCourseId] = useState<string>(
    editingCourse?.id ?? "__new__"
  );
  const [courseName, setCourseName] = useState(editingCourse?.name ?? "");
  const [day, setDay] = useState<Weekday>(editingSession?.day ?? initialDay);
  const [startStr, setStartStr] = useState(
    formatMinutes(editingSession?.startMin ?? initialStartMin, "24h")
  );
  const [endStr, setEndStr] = useState(
    formatMinutes(editingSession?.endMin ?? initialEndMin, "24h")
  );
  const [color, setColor] = useState(
    editingCourse?.color ?? COURSE_PALETTE[courses.length % COURSE_PALETTE.length]
  );

  // Optional fields
  const [courseCode, setCourseCode] = useState(editingCourse?.code ?? "");
  const [lecturer, setLecturer] = useState(
    editingSession?.lecturer ?? editingCourse?.lecturer ?? ""
  );
  const [room, setRoom] = useState(
    editingSession?.room ?? editingCourse?.defaultRoom ?? ""
  );
  const [building, setBuilding] = useState(editingCourse?.building ?? "");
  const [campus, setCampus] = useState(editingCourse?.campus ?? "");
  const [classGroup, setClassGroup] = useState(editingCourse?.classGroup ?? "");
  const [credits, setCredits] = useState<string>(
    editingCourse?.credits !== undefined ? String(editingCourse.credits) : "3"
  );
  const [type, setType] = useState<ClassType>(
    editingSession?.type ?? editingCourse?.defaultType ?? "lecture"
  );
  const [meetingUrl, setMeetingUrl] = useState(editingCourse?.meetingUrl ?? "");
  const [notes, setNotes] = useState(editingSession?.notes ?? editingCourse?.notes ?? "");
  const [overnight, setOvernight] = useState(Boolean(editingSession?.overnight));
  const [allowOverlap, setAllowOverlap] = useState(Boolean(editingSession?.allowOverlap));
  const [copyDay, setCopyDay] = useState<Weekday>(((day + 1) % 7) as Weekday);
  const [error, setError] = useState("");

  const handleLinkCourse = (id: string) => {
    setLinkCourseId(id);
    if (id !== "__new__") {
      const found = courses.find((c) => c.id === id);
      if (found) {
        setCourseName(found.name);
        setCourseCode(found.code ?? "");
        setLecturer(found.lecturer ?? "");
        setRoom(found.defaultRoom ?? "");
        setBuilding(found.building ?? "");
        setCampus(found.campus ?? "");
        setClassGroup(found.classGroup ?? "");
        setCredits(found.credits !== undefined ? String(found.credits) : "");
        setType(found.defaultType);
        setColor(found.color);
      }
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = courseName.trim();
    if (!trimmedName) {
      setError(ed.errEnterName);
      return;
    }
    const startMin = parseTimeToMinutes(startStr);
    const endMin = parseTimeToMinutes(endStr);
    if (startMin === null || endMin === null) {
      setError(ed.errValidTime);
      return;
    }
    if (startMin === endMin || (!overnight && endMin < startMin)) {
      setError(ed.errEndAfterStart);
      return;
    }

    const parsedCredits = Number(credits);
    onSave({
      existingCourseId: linkCourseId !== "__new__" ? linkCourseId : undefined,
      courseName: trimmedName,
      courseCode: courseCode.trim() || undefined,
      lecturer: lecturer.trim() || undefined,
      room: room.trim() || undefined,
      building: building.trim() || undefined,
      campus: campus.trim() || undefined,
      classGroup: classGroup.trim() || undefined,
      credits:
        academicMode !== "school" && credits.trim() && Number.isFinite(parsedCredits)
          ? Math.max(0, parsedCredits)
          : undefined,
      type,
      color,
      meetingUrl: meetingUrl.trim() || undefined,
      notes: notes.trim() || undefined,
      day,
      startMin,
      endMin,
      overnight,
      allowOverlap,
    });
  };

  return (
    <div
      className={styles.modalBackdrop}
      role="dialog"
      aria-modal="true"
      aria-label={isEditing ? ed.editAria : ed.addAria}
      onClick={onClose}
    >
      <form
        className={styles.modalCard}
        onClick={(e) => e.stopPropagation()}
        onSubmit={handleSubmit}
      >
        <div className={styles.panelHeader}>
          <h2 className={styles.panelTitle}>
            <span className={styles.geoSquare} aria-hidden="true" />
            {isEditing ? ed.editTitle : ed.addTitle}
          </h2>
          <ActionButton size="sm" iconOnly title={ed.closeTitle} onClick={onClose}>
            <X size={16} />
          </ActionButton>
        </div>

        {!isEditing && courses.length > 0 && (
          <CustomSelect
            label={ed.courseSubject}
            layout="stacked"
            value={linkCourseId}
            onChange={handleLinkCourse}
            options={[
              { value: "__new__", label: ed.newSubjectOption },
              ...courses.map((c) => ({
                value: c.id,
                label: c.code
                  ? `${c.code} - ${c.name} ${ed.addSessionSuffix}`
                  : `${c.name} ${ed.addSessionSuffix}`,
              })),
            ]}
          />
        )}

        <div className={styles.field}>
          <label className={styles.label} htmlFor="cls-name">
            {academicMode === "school" ? ed.subjectNameRequired : ed.courseNameRequired}
          </label>
          <input
            id="cls-name"
            type="text"
            className={styles.input}
            placeholder={ed.namePlaceholder}
            value={courseName}
            onChange={(e) => {
              setCourseName(e.target.value);
              setError("");
            }}
            autoFocus
          />
        </div>

        <div className={styles.grid3}>
          <CustomSelect
            label={ed.day}
            layout="stacked"
            value={String(day)}
            onChange={(v) => setDay(Number(v) as Weekday)}
            options={([1, 2, 3, 4, 5, 6, 0] as Weekday[]).map((d) => ({
              value: String(d),
              label: wd.full[d],
            }))}
          />
          <TimePicker
            id="cls-start"
            label={ed.startTime}
            value={startStr}
            onChange={(val) => {
              setStartStr(val);
              setError("");
            }}
          />
          <TimePicker
            id="cls-end"
            label={ed.endTime}
            value={endStr}
            onChange={(val) => {
              setEndStr(val);
              setError("");
            }}
          />
        </div>

        <div className={styles.field}>
          <span className={styles.label}>{ed.color}</span>
          <div className={styles.paletteDots} style={{ gap: "8px", flexWrap: "wrap" }}>
            {COURSE_PALETTE.map((hex) => (
              <button
                key={hex}
                type="button"
                aria-label={ed.selectColorAria.replace("{hex}", hex)}
                onClick={() => setColor(hex)}
                style={{
                  width: 24,
                  height: 24,
                  borderRadius: "999px",
                  background: hex,
                  border: color === hex ? "2.5px solid var(--ink)" : "1px solid var(--outline)",
                  cursor: "pointer",
                }}
              />
            ))}
          </div>
        </div>

        <Accordion title={ed.additionalDetails} description={ed.additionalDesc}>
          <div className={styles.field} style={{ gap: "10px" }}>
            <div className={styles.grid2}>
              <div className={styles.field}>
                <label className={styles.label} htmlFor="cls-room">{ed.room}</label>
                <input
                  id="cls-room"
                  type="text"
                  className={styles.input}
                  placeholder={ed.roomPlaceholder}
                  value={room}
                  onChange={(e) => setRoom(e.target.value)}
                />
              </div>
              <div className={styles.field}>
                <label className={styles.label} htmlFor="cls-lecturer">
                  {academicMode === "school" ? ed.teacher : ed.lecturer}
                </label>
                <input
                  id="cls-lecturer"
                  type="text"
                  className={styles.input}
                  placeholder={ed.lecturerPlaceholder}
                  value={lecturer}
                  onChange={(e) => setLecturer(e.target.value)}
                />
              </div>

              {academicMode !== "school" && (
                <>
                  <div className={styles.field}>
                    <label className={styles.label} htmlFor="cls-code">{ed.courseCode}</label>
                    <input
                      id="cls-code"
                      type="text"
                      className={styles.input}
                      placeholder={ed.courseCodePlaceholder}
                      value={courseCode}
                      onChange={(e) => setCourseCode(e.target.value)}
                    />
                  </div>
                  <div className={styles.field}>
                    <label className={styles.label} htmlFor="cls-credits">{ed.credits}</label>
                    <NumberInput
                      id="cls-credits"
                      className={styles.input}
                      min={0}
                      max={12}
                      value={credits}
                      onChange={(e) => setCredits(e.target.value)}
                    />
                  </div>
                </>
              )}

              <CustomSelect
                label={ed.classType}
                layout="stacked"
                value={type}
                onChange={(v) => setType(v as ClassType)}
                options={CLASS_TYPE_KEYS.map((k) => ({
                  value: k,
                  label: ed.classTypes[k],
                }))}
              />
              <div className={styles.field}>
                <label className={styles.label} htmlFor="cls-group">{ed.classGroup}</label>
                <input
                  id="cls-group"
                  type="text"
                  className={styles.input}
                  placeholder={ed.classGroupPlaceholder}
                  value={classGroup}
                  onChange={(e) => setClassGroup(e.target.value)}
                />
              </div>
              <div className={styles.field}>
                <label className={styles.label} htmlFor="cls-building">{ed.building}</label>
                <input
                  id="cls-building"
                  type="text"
                  className={styles.input}
                  placeholder={ed.buildingPlaceholder}
                  value={building}
                  onChange={(e) => setBuilding(e.target.value)}
                />
              </div>
              <div className={styles.field}>
                <label className={styles.label} htmlFor="cls-campus">{ed.campus}</label>
                <input
                  id="cls-campus"
                  type="text"
                  className={styles.input}
                  value={campus}
                  onChange={(e) => setCampus(e.target.value)}
                />
              </div>
            </div>

            <div className={styles.field}>
              <label className={styles.label} htmlFor="cls-url">{ed.meetingUrl}</label>
              <input
                id="cls-url"
                type="url"
                className={styles.input}
                placeholder="https://..."
                value={meetingUrl}
                onChange={(e) => setMeetingUrl(e.target.value)}
              />
            </div>

            <div className={styles.field}>
              <label className={styles.label} htmlFor="cls-notes">{ed.notes}</label>
              <input
                id="cls-notes"
                type="text"
                className={styles.input}
                placeholder={ed.notesPlaceholder}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>

            <div className={styles.grid2}>
              <label className={styles.checkboxLabel}>
                <Checkbox checked={overnight} onChange={(e) => setOvernight(e.target.checked)} />
                <span>{ed.overnight}</span>
              </label>
              <label className={styles.checkboxLabel}>
                <Checkbox
                  checked={allowOverlap}
                  onChange={(e) => setAllowOverlap(e.target.checked)}
                />
                <span>{ed.allowOverlap}</span>
              </label>
            </div>
          </div>
        </Accordion>

        {error && (
          <div className={`${styles.alertBox} ${styles.errorBox}`} role="alert">
            <span>{error}</span>
          </div>
        )}

        <div className={styles.toolbarGroup} style={{ justifyContent: "space-between", paddingTop: "6px" }}>
          <div className={styles.toolbarGroup}>
            {isEditing && editingSession && onDelete && (
              <ActionButton
                size="sm"
                variant="danger"
                onClick={() => onDelete(editingSession.id)}
              >
                <Trash2 size={14} />
                {ed.deleteBtn}
              </ActionButton>
            )}
            {isEditing && editingSession && onDuplicate && (
              <>
                <ActionButton
                  size="sm"
                  onClick={() => onDuplicate(editingSession, copyDay)}
                  title={ed.copyToTitle}
                >
                  <Copy size={14} />
                  {ed.copyToBtn.replace("{day}", wd.short[copyDay])}
                </ActionButton>
                <CustomSelect
                  ariaLabel={ed.copyTargetAria}
                  value={String(copyDay)}
                  onChange={(v) => setCopyDay(Number(v) as Weekday)}
                  options={([1, 2, 3, 4, 5, 6, 0] as Weekday[]).map((d) => ({
                    value: String(d),
                    label: wd.short[d],
                  }))}
                />
              </>
            )}
          </div>
          <div className={styles.toolbarGroup}>
            <ActionButton size="sm" variant="ghost" onClick={onClose}>
              {ed.cancel}
            </ActionButton>
            <ActionButton size="sm" variant="primary" type="submit">
              {isEditing ? ed.saveChanges : ed.addClass}
            </ActionButton>
          </div>
        </div>
      </form>
    </div>
  );
}
