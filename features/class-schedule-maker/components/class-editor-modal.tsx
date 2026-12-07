"use client";

import React, { useState } from "react";
import { Copy, Trash2, X } from "lucide-react";
import { COURSE_PALETTE } from "../lib/templates";
import { formatMinutes, parseTimeToMinutes, WEEKDAY_NAMES_EN } from "../lib/time";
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

const CLASS_TYPE_OPTIONS: Array<{ value: ClassType; label: string }> = [
  { value: "lecture", label: "Lecture" },
  { value: "lab", label: "Laboratory" },
  { value: "tutorial", label: "Tutorial" },
  { value: "seminar", label: "Seminar" },
  { value: "workshop", label: "Workshop" },
  { value: "online", label: "Online Class" },
  { value: "hybrid", label: "Hybrid Class" },
  { value: "exam", label: "Examination" },
  { value: "study", label: "Study Session" },
  { value: "other", label: "Other" },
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
      setError("Enter a subject or course name.");
      return;
    }
    const startMin = parseTimeToMinutes(startStr);
    const endMin = parseTimeToMinutes(endStr);
    if (startMin === null || endMin === null) {
      setError("Enter valid start and end times (HH:MM).");
      return;
    }
    if (startMin === endMin || (!overnight && endMin < startMin)) {
      setError("End time must be after start time (or enable Overnight class).");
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
      aria-label={isEditing ? "Edit class session" : "Add class session"}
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
            {isEditing ? "Edit Class Session" : "Add Class"}
          </h2>
          <ActionButton size="sm" iconOnly title="Close" onClick={onClose}>
            <X size={16} />
          </ActionButton>
        </div>

        {!isEditing && courses.length > 0 && (
          <CustomSelect
            label="Course / Subject"
            layout="stacked"
            value={linkCourseId}
            onChange={handleLinkCourse}
            options={[
              { value: "__new__", label: "+ New Subject / Course" },
              ...courses.map((c) => ({
                value: c.id,
                label: c.code ? `${c.code} - ${c.name} (Add session)` : `${c.name} (Add session)`,
              })),
            ]}
          />
        )}

        <div className={styles.field}>
          <label className={styles.label} htmlFor="cls-name">
            {academicMode === "school" ? "Subject Name *" : "Course / Subject Name *"}
          </label>
          <input
            id="cls-name"
            type="text"
            className={styles.input}
            placeholder="e.g. Pemrograman Web"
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
            label="Day"
            layout="stacked"
            value={String(day)}
            onChange={(v) => setDay(Number(v) as Weekday)}
            options={([1, 2, 3, 4, 5, 6, 0] as Weekday[]).map((d) => ({
              value: String(d),
              label: WEEKDAY_NAMES_EN[d],
            }))}
          />
          <TimePicker
            id="cls-start"
            label="Start Time"
            value={startStr}
            onChange={(val) => {
              setStartStr(val);
              setError("");
            }}
          />
          <TimePicker
            id="cls-end"
            label="End Time"
            value={endStr}
            onChange={(val) => {
              setEndStr(val);
              setError("");
            }}
          />
        </div>

        <div className={styles.field}>
          <span className={styles.label}>Color</span>
          <div className={styles.paletteDots} style={{ gap: "8px", flexWrap: "wrap" }}>
            {COURSE_PALETTE.map((hex) => (
              <button
                key={hex}
                type="button"
                aria-label={`Select color ${hex}`}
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

        <Accordion title="Additional Details" description="Room, lecturer, credits, class type, and notes">
          <div className={styles.field} style={{ gap: "10px" }}>
            <div className={styles.grid2}>
              <div className={styles.field}>
                <label className={styles.label} htmlFor="cls-room">Room</label>
                <input
                  id="cls-room"
                  type="text"
                  className={styles.input}
                  placeholder="e.g. Lab R.301"
                  value={room}
                  onChange={(e) => setRoom(e.target.value)}
                />
              </div>
              <div className={styles.field}>
                <label className={styles.label} htmlFor="cls-lecturer">
                  {academicMode === "school" ? "Teacher" : "Lecturer / Instructor"}
                </label>
                <input
                  id="cls-lecturer"
                  type="text"
                  className={styles.input}
                  placeholder="e.g. Dr. Rina Kusuma"
                  value={lecturer}
                  onChange={(e) => setLecturer(e.target.value)}
                />
              </div>

              {academicMode !== "school" && (
                <>
                  <div className={styles.field}>
                    <label className={styles.label} htmlFor="cls-code">Course Code</label>
                    <input
                      id="cls-code"
                      type="text"
                      className={styles.input}
                      placeholder="e.g. IF204"
                      value={courseCode}
                      onChange={(e) => setCourseCode(e.target.value)}
                    />
                  </div>
                  <div className={styles.field}>
                    <label className={styles.label} htmlFor="cls-credits">Credits / SKS</label>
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
                label="Class Type"
                layout="stacked"
                value={type}
                onChange={(v) => setType(v as ClassType)}
                options={CLASS_TYPE_OPTIONS}
              />
              <div className={styles.field}>
                <label className={styles.label} htmlFor="cls-group">Class Group</label>
                <input
                  id="cls-group"
                  type="text"
                  className={styles.input}
                  placeholder="e.g. Class A"
                  value={classGroup}
                  onChange={(e) => setClassGroup(e.target.value)}
                />
              </div>
              <div className={styles.field}>
                <label className={styles.label} htmlFor="cls-building">Building</label>
                <input
                  id="cls-building"
                  type="text"
                  className={styles.input}
                  placeholder="e.g. Gedung A"
                  value={building}
                  onChange={(e) => setBuilding(e.target.value)}
                />
              </div>
              <div className={styles.field}>
                <label className={styles.label} htmlFor="cls-campus">Campus</label>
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
              <label className={styles.label} htmlFor="cls-url">Online Meeting URL</label>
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
              <label className={styles.label} htmlFor="cls-notes">Notes</label>
              <input
                id="cls-notes"
                type="text"
                className={styles.input}
                placeholder="Optional session notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>

            <div className={styles.grid2}>
              <label className={styles.checkboxLabel}>
                <Checkbox checked={overnight} onChange={(e) => setOvernight(e.target.checked)} />
                <span>Overnight class (crosses midnight)</span>
              </label>
              <label className={styles.checkboxLabel}>
                <Checkbox
                  checked={allowOverlap}
                  onChange={(e) => setAllowOverlap(e.target.checked)}
                />
                <span>Retain intentional overlap</span>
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
                Delete
              </ActionButton>
            )}
            {isEditing && editingSession && onDuplicate && (
              <>
                <ActionButton
                  size="sm"
                  onClick={() => onDuplicate(editingSession, copyDay)}
                  title="Copy session to selected day"
                >
                  <Copy size={14} />
                  Copy to {WEEKDAY_NAMES_EN[copyDay].slice(0, 3)}
                </ActionButton>
                <CustomSelect
                  ariaLabel="Target day for copy"
                  value={String(copyDay)}
                  onChange={(v) => setCopyDay(Number(v) as Weekday)}
                  options={([1, 2, 3, 4, 5, 6, 0] as Weekday[]).map((d) => ({
                    value: String(d),
                    label: WEEKDAY_NAMES_EN[d].slice(0, 3),
                  }))}
                />
              </>
            )}
          </div>
          <div className={styles.toolbarGroup}>
            <ActionButton size="sm" variant="ghost" onClick={onClose}>
              Cancel
            </ActionButton>
            <ActionButton size="sm" variant="primary" type="submit">
              {isEditing ? "Save Changes" : "Add Class"}
            </ActionButton>
          </div>
        </div>
      </form>
    </div>
  );
}
