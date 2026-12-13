"use client";

import { TextField } from "@/components/ui/text-field";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  BookOpen,
  CalendarDays,
  CheckCircle2,
  Copy,
  Download,
  Palette,
  Plus,
  Redo2,
  Trash2,
  Undo2,
} from "lucide-react";
import {
  clearScheduleStore,
  createInitialStore,
  saveScheduleStore,
  type StoredScheduleStore,
} from "../lib/storage";
import { createEmptySchedule, createExampleSchedule } from "../lib/templates";
import { createStableId } from "../lib/time";
import type { ClassSession, Course, ScheduleDocument, Weekday } from "../lib/types";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { CustomSelect } from "@/components/ui/custom-select";
import { ActionButton } from "@/components/ui/action-button";
import { Snackbar } from "@/components/ui/snackbar";
import { useSnackbar } from "@/hooks/use-snackbar";
import { trackToolUsed } from "@/lib/browser/analytics";
import { useI18n } from "@/lib/i18n/context";
import { ScheduleHero } from "./schedule-hero";
import { SchedulePlanner } from "./schedule-planner";
import { ScheduleDesigner } from "./schedule-designer";
import { ExportShareStudio, type StudioSubTab } from "./export-share-studio";
import { ClassEditorModal, type ClassEditorPayload } from "./class-editor-modal";
import { ScheduleGuide } from "./schedule-guide";
import styles from "../styles.module.css";

type PrimaryWorkspace = "planner" | "designer" | "export";

export function ScheduleWorkspace() {
  const { t } = useI18n();
  const w = t.classScheduleMaker.workspace;
  const [store, setStore] = useState<StoredScheduleStore>(() => {
    const empty = createEmptySchedule();
    return { version: 1, activeId: empty.id, schedules: [empty] };
  });
  const [hydrated, setHydrated] = useState(false);
  const [workspace, setWorkspace] = useState<PrimaryWorkspace>("planner");
  const [studioTab, setStudioTab] = useState<StudioSubTab>("wallpaper");
  const [savedNotice, setSavedNotice] = useState(true);

  // Undo/Redo stacks
  const [undoStack, setUndoStack] = useState<ScheduleDocument[]>([]);
  const [redoStack, setRedoStack] = useState<ScheduleDocument[]>([]);

  // Class Editor Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingSession, setEditingSession] = useState<ClassSession | undefined>(undefined);
  const [draftSlot, setDraftSlot] = useState<{ day: Weekday; startMin: number; endMin: number }>({
    day: 1,
    startMin: 8 * 60,
    endMin: 10 * 60,
  });

  const mainRef = useRef<HTMLDivElement>(null);
  const { snackbar, showSnackbar, dismissSnackbar } = useSnackbar();

  // Hydrate from localStorage on client
  useEffect(() => {
    setStore(createInitialStore());
    setHydrated(true);
  }, []);

  // Auto-save to localStorage
  useEffect(() => {
    if (!hydrated) return;
    const ok = saveScheduleStore(store);
    setSavedNotice(ok);
  }, [store, hydrated]);

  const activeSchedule = useMemo(
    () => store.schedules.find((s) => s.id === store.activeId) ?? store.schedules[0],
    [store]
  );

  const updateActiveSchedule = useCallback(
    (updater: (prev: ScheduleDocument) => ScheduleDocument, recordUndo = true) => {
      setStore((prevStore) => {
        const current = prevStore.schedules.find((s) => s.id === prevStore.activeId);
        if (!current) return prevStore;
        const next = { ...updater(current), updatedAt: Date.now() };
        if (recordUndo) {
          setUndoStack((u) => [...u.slice(-24), current]);
          setRedoStack([]);
        }
        return {
          ...prevStore,
          schedules: prevStore.schedules.map((s) => (s.id === current.id ? next : s)),
        };
      });
    },
    []
  );

  const handleUndo = () => {
    if (undoStack.length === 0) return;
    const previous = undoStack[undoStack.length - 1];
    setUndoStack((u) => u.slice(0, -1));
    setRedoStack((r) => [...r, activeSchedule]);
    setStore((prev) => ({
      ...prev,
      schedules: prev.schedules.map((s) => (s.id === previous.id ? previous : s)),
    }));
  };

  const handleRedo = () => {
    if (redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    setRedoStack((r) => r.slice(0, -1));
    setUndoStack((u) => [...u, activeSchedule]);
    setStore((prev) => ({
      ...prev,
      schedules: prev.schedules.map((s) => (s.id === next.id ? next : s)),
    }));
  };

  const handleCreateSchedule = (fromExample = false) => {
    const next = fromExample
      ? createExampleSchedule()
      : createEmptySchedule(
          w.defaultScheduleName.replace("{num}", String(store.schedules.length + 1))
        );
    setStore((prev) => ({
      ...prev,
      activeId: next.id,
      schedules: [...prev.schedules, next],
    }));
    setWorkspace("planner");
    showSnackbar(fromExample ? w.loadedExample : w.createdSchedule, "success");
    mainRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const handleDuplicateSchedule = () => {
    const copy: ScheduleDocument = {
      ...activeSchedule,
      id: createStableId("sched"),
      updatedAt: Date.now(),
      settings: {
        ...activeSchedule.settings,
        name: w.copyScheduleName.replace("{name}", activeSchedule.settings.name),
      },
    };
    setStore((prev) => ({
      ...prev,
      activeId: copy.id,
      schedules: [...prev.schedules, copy],
    }));
    showSnackbar(w.duplicatedSchedule, "success");
  };

  const handleDeleteSchedule = () => {
    if (store.schedules.length <= 1) {
      showSnackbar(w.keepOneSchedule, "info");
      return;
    }
    setStore((prev) => {
      const remaining = prev.schedules.filter((s) => s.id !== activeSchedule.id);
      return {
        ...prev,
        activeId: remaining[0].id,
        schedules: remaining,
      };
    });
    showSnackbar(w.deletedSchedule, "info");
  };

  const handleSaveClass = (payload: ClassEditorPayload) => {
    trackToolUsed("class-schedule-maker");
    updateActiveSchedule((prev) => {
      let courseId = payload.existingCourseId;
      let nextCourses = [...prev.courses];

      if (editingSession) {
        courseId = editingSession.courseId;
        nextCourses = nextCourses.map((c) =>
          c.id === courseId
            ? {
                ...c,
                name: payload.courseName,
                code: payload.courseCode,
                color: payload.color,
                credits: payload.credits,
                building: payload.building,
                campus: payload.campus,
                classGroup: payload.classGroup,
                meetingUrl: payload.meetingUrl,
              }
            : c
        );
        const nextSessions = prev.sessions.map((s) =>
          s.id === editingSession.id
            ? {
                ...s,
                day: payload.day,
                startMin: payload.startMin,
                endMin: payload.endMin,
                overnight: payload.overnight,
                allowOverlap: payload.allowOverlap,
                room: payload.room,
                lecturer: payload.lecturer,
                type: payload.type,
                notes: payload.notes,
              }
            : s
        );
        return { ...prev, courses: nextCourses, sessions: nextSessions };
      }

      if (!courseId) {
        const newCourse: Course = {
          id: createStableId("crs"),
          name: payload.courseName,
          code: payload.courseCode,
          lecturer: payload.lecturer,
          defaultRoom: payload.room,
          building: payload.building,
          campus: payload.campus,
          classGroup: payload.classGroup,
          credits: payload.credits,
          defaultType: payload.type,
          color: payload.color,
          meetingUrl: payload.meetingUrl,
          notes: payload.notes,
        };
        courseId = newCourse.id;
        nextCourses.push(newCourse);
      }

      const newSession: ClassSession = {
        id: createStableId("ses"),
        courseId,
        day: payload.day,
        startMin: payload.startMin,
        endMin: payload.endMin,
        overnight: payload.overnight,
        allowOverlap: payload.allowOverlap,
        room: payload.room,
        lecturer: payload.lecturer,
        type: payload.type,
        notes: payload.notes,
      };
      return { ...prev, courses: nextCourses, sessions: [...prev.sessions, newSession] };
    });

    setModalOpen(false);
    setEditingSession(undefined);
  };

  const handleDuplicateSession = (session: ClassSession, targetDay?: Weekday) => {
    updateActiveSchedule((prev) => ({
      ...prev,
      sessions: [
        ...prev.sessions,
        {
          ...session,
          id: createStableId("ses"),
          day: targetDay ?? session.day,
        },
      ],
    }));
    setModalOpen(false);
    setEditingSession(undefined);
    showSnackbar(w.sessionDuplicated, "success");
  };

  const handleDeleteSession = (sessionId: string) => {
    updateActiveSchedule((prev) => ({
      ...prev,
      sessions: prev.sessions.filter((s) => s.id !== sessionId),
    }));
    setModalOpen(false);
    setEditingSession(undefined);
    showSnackbar(w.sessionRemoved, "info");
  };

  const handleDeleteCourse = (courseId: string) => {
    updateActiveSchedule((prev) => ({
      ...prev,
      courses: prev.courses.filter((c) => c.id !== courseId),
      sessions: prev.sessions.filter((s) => s.courseId !== courseId),
    }));
    showSnackbar(w.subjectRemoved, "info");
  };

  const editingCourse = editingSession
    ? activeSchedule.courses.find((c) => c.id === editingSession.courseId)
    : undefined;

  return (
    <main className={`workspace-page page-width ${styles.workspace}`}>
      <ScheduleHero
        onCreateNew={() => handleCreateSchedule(false)}
        onUseTemplate={() => {
          setWorkspace("designer");
          mainRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
        }}
        onImport={() => {
          setWorkspace("export");
          setStudioTab("import");
          mainRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
        }}
        onTryExample={() => handleCreateSchedule(true)}
      />

      {/* Primary Workspace Switcher & Multi-Schedule Toolbar */}
      <div className={`${styles.topToolbar} ${styles.noPrint}`} ref={mainRef}>
        <div className={styles.toolbarGroup}>
          <SegmentedTabs<PrimaryWorkspace>
            ariaLabel={w.tabsAria}
            value={workspace}
            onChange={setWorkspace}
            options={[
              { value: "planner", label: w.tabPlanner },
              { value: "designer", label: w.tabDesigner },
              { value: "export", label: w.tabExport },
            ]}
          />
        </div>

        <div className={styles.toolbarGroup}>
          <CustomSelect
            ariaLabel={w.activeScheduleAria}
            value={activeSchedule.id}
            onChange={(id) => {
              setStore((prev) => ({ ...prev, activeId: id }));
              setUndoStack([]);
              setRedoStack([]);
            }}
            options={store.schedules.map((s) => ({
              value: s.id,
              label: s.settings.name,
            }))}
          />
          <TextField
            className={styles.input}
            style={{ width: "165px", height: "36px" }}
            aria-label={w.scheduleNameAria}
            value={activeSchedule.settings.name}
            onChange={(e) =>
              updateActiveSchedule(
                (prev) => ({
                  ...prev,
                  settings: { ...prev.settings, name: e.target.value },
                }),
                false
              )
            }
            standalone
          />
          <ActionButton size="sm" iconOnly title={w.newScheduleTitle} onClick={() => handleCreateSchedule(false)}>
            <Plus size={14} />
          </ActionButton>
          <ActionButton size="sm" iconOnly title={w.duplicateScheduleTitle} onClick={handleDuplicateSchedule}>
            <Copy size={14} />
          </ActionButton>
          {store.schedules.length > 1 && (
            <ActionButton size="sm" iconOnly dangerHover title={w.deleteScheduleTitle} onClick={handleDeleteSchedule}>
              <Trash2 size={14} />
            </ActionButton>
          )}
          <ActionButton size="sm" iconOnly title={w.undoTitle} disabled={undoStack.length === 0} onClick={handleUndo}>
            <Undo2 size={14} />
          </ActionButton>
          <ActionButton size="sm" iconOnly title={w.redoTitle} disabled={redoStack.length === 0} onClick={handleRedo}>
            <Redo2 size={14} />
          </ActionButton>
          <span className={styles.savedPill} title={w.savedTitle}>
            <CheckCircle2 size={13} />
            {savedNotice ? w.savedText : w.localText}
          </span>
        </div>
      </div>

      {workspace === "planner" && (
        <SchedulePlanner
          schedule={activeSchedule}
          allSchedules={store.schedules}
          onUpdateSchedule={updateActiveSchedule}
          onOpenAddClass={(day = 1, startMin = 8 * 60, endMin = 10 * 60) => {
            setEditingSession(undefined);
            setDraftSlot({ day, startMin, endMin });
            setModalOpen(true);
          }}
          onEditSession={(session) => {
            setEditingSession(session);
            setModalOpen(true);
          }}
          onDeleteCourse={handleDeleteCourse}
        />
      )}

      {workspace === "designer" && (
        <ScheduleDesigner
          schedule={activeSchedule}
          onUpdateSchedule={updateActiveSchedule}
        />
      )}

      {workspace === "export" && (
        <ExportShareStudio
          initialTab={studioTab}
          schedule={activeSchedule}
          allSchedules={store.schedules}
          onImportIntoSchedule={(courses, sessions) => {
            updateActiveSchedule((prev) => ({
              ...prev,
              courses,
              sessions: [...prev.sessions, ...sessions],
            }));
          }}
          onRestoreBackup={(schedules) => {
            setStore({ version: 1, activeId: schedules[0].id, schedules });
          }}
          onDeleteAllData={() => {
            clearScheduleStore();
            const fresh = createEmptySchedule(w.resetScheduleName);
            setStore({ version: 1, activeId: fresh.id, schedules: [fresh] });
            showSnackbar(w.allDeleted, "info");
          }}
          onNotify={showSnackbar}
        />
      )}

      <ScheduleGuide />

      {/* Mobile Bottom Navigation */}
      <nav className={`${styles.mobileBottomNav} ${styles.noPrint}`} aria-label={w.mobileNavAria}>
        <button
          type="button"
          className={`${styles.mobileNavBtn} ${workspace === "planner" ? styles.mobileNavBtnActive : ""}`}
          onClick={() => setWorkspace("planner")}
        >
          <CalendarDays size={16} />
          <span>{w.mobileSchedule}</span>
        </button>
        <button
          type="button"
          className={styles.mobileNavBtn}
          onClick={() => {
            setEditingSession(undefined);
            setModalOpen(true);
          }}
        >
          <BookOpen size={16} />
          <span>{w.mobileAddClass}</span>
        </button>
        <button
          type="button"
          className={`${styles.mobileNavBtn} ${workspace === "designer" ? styles.mobileNavBtnActive : ""}`}
          onClick={() => setWorkspace("designer")}
        >
          <Palette size={16} />
          <span>{w.mobileDesign}</span>
        </button>
        <button
          type="button"
          className={`${styles.mobileNavBtn} ${workspace === "export" ? styles.mobileNavBtnActive : ""}`}
          onClick={() => setWorkspace("export")}
        >
          <Download size={16} />
          <span>{w.mobileExport}</span>
        </button>
      </nav>

      {modalOpen && (
        <ClassEditorModal
          academicMode={activeSchedule.settings.academicMode}
          courses={activeSchedule.courses}
          editingSession={editingSession}
          editingCourse={editingCourse}
          initialDay={draftSlot.day}
          initialStartMin={draftSlot.startMin}
          initialEndMin={draftSlot.endMin}
          onSave={handleSaveClass}
          onDuplicate={handleDuplicateSession}
          onDelete={handleDeleteSession}
          onClose={() => {
            setModalOpen(false);
            setEditingSession(undefined);
          }}
        />
      )}

      <Snackbar snackbar={snackbar} onDismiss={dismissSnackbar} />
    </main>
  );
}
