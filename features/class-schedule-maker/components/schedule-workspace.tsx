"use client";

import { useToolFile, stageToolFile, type StagedToolFile } from "@/hooks/use-tool-file";
import { TextField } from "@/components/ui/text-field";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CheckCircle2, Copy, Plus, Redo2, Trash2, Undo2 } from "lucide-react";
import {
  clearScheduleStore,
  loadScheduleStore,
  saveScheduleStore,
  type StoredScheduleStore,
} from "../lib/storage";
import { createEmptySchedule, createExampleSchedule } from "../lib/templates";
import { createStableId } from "../lib/time";
import type { ClassSession, Course, ScheduleDocument, Weekday } from "../lib/types";
import { Alert } from "@/components/ui/alert";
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

type ScheduleState = {
  store: StoredScheduleStore;
  undoStack: ScheduleDocument[];
  redoStack: ScheduleDocument[];
};

export function ScheduleWorkspace({ children }: { children: React.ReactNode }) {
  const { t } = useI18n();
  const { landing, workspace: w, designer } = t.classScheduleMaker;
  const example = useMemo(
    () => createExampleSchedule(landing.example),
    [landing.example]
  );
  const [hasSchedule, setHasSchedule] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [{ store, undoStack, redoStack }, setScheduleState] = useState<ScheduleState>(
    () => {
      const empty = createEmptySchedule(w.resetScheduleName);
      return {
        store: { version: 1, activeId: empty.id, schedules: [empty] },
        undoStack: [],
        redoStack: [],
      };
    }
  );
  const [hydrated, setHydrated] = useState(false);
  const [workspace, setWorkspace] = useState<PrimaryWorkspace>("planner");
  const [studioTab, setStudioTab] = useState<StudioSubTab>("wallpaper");
  const [savedNotice, setSavedNotice] = useState(true);

  // Class Editor Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingSession, setEditingSession] = useState<ClassSession | undefined>(
    undefined
  );
  const [draftSlot, setDraftSlot] = useState<{
    day: Weekday;
    startMin: number;
    endMin: number;
  }>({
    day: 1,
    startMin: 8 * 60,
    endMin: 10 * 60,
  });

  const mainRef = useRef<HTMLDivElement>(null);
  const previousMode = useRef(false);
  const { snackbar, showSnackbar, dismissSnackbar } = useSnackbar();

  useEffect(() => {
    const existing = loadScheduleStore();
    if (existing) {
      setHasSchedule(true);
      setScheduleState({ store: existing, undoStack: [], redoStack: [] });
    }
    setHydrated(true);

    const readMode = () => {
      const editing = window.location.hash === "#edit";
      setIsEditing(editing);
      if (editing) {
        setHasSchedule(true);
        setWorkspace("planner");
      }
      setModalOpen(false);
      setEditingSession(undefined);
    };
    readMode();
    window.addEventListener("hashchange", readMode);
    return () => window.removeEventListener("hashchange", readMode);
  }, []);

  useEffect(() => {
    if (!hydrated || !hasSchedule) return;
    setSavedNotice(saveScheduleStore(store));
  }, [store, hydrated, hasSchedule]);

  const openEditor = (destination: PrimaryWorkspace = "planner") => {
    const url = new URL(window.location.href);
    url.hash = "edit";
    if (window.location.href !== url.href) window.history.pushState(null, "", url);
    setWorkspace(destination);
    setIsEditing(true);
    setHasSchedule(true);
  };

  useEffect(() => {
    if (previousMode.current === isEditing) return;
    previousMode.current = isEditing;
    mainRef.current?.focus();
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [isEditing]);

  const activeSchedule = useMemo(
    () => store.schedules.find((s) => s.id === store.activeId) ?? store.schedules[0],
    [store]
  );

  const changeSchedules = (
    update: (current: StoredScheduleStore) => StoredScheduleStore
  ) => {
    setScheduleState((state) => ({
      store: update(state.store),
      undoStack: [],
      redoStack: [],
    }));
  };

  const [stagedFile, setStagedFile] = useState<StagedToolFile>();
  useToolFile("class-schedule-maker", (file, mode) => {
    setStagedFile(stageToolFile(file, mode));
    setStudioTab("import");
    openEditor("export");
  });

  const updateActiveSchedule = useCallback(
    (updater: (prev: ScheduleDocument) => ScheduleDocument, recordUndo = true) => {
      setScheduleState((state) => {
        const current = state.store.schedules.find(
          (schedule) => schedule.id === state.store.activeId
        );
        if (!current) return state;
        const next = { ...updater(current), updatedAt: Date.now() };
        return {
          store: {
            ...state.store,
            schedules: state.store.schedules.map((schedule) =>
              schedule.id === current.id ? next : schedule
            ),
          },
          undoStack: recordUndo
            ? [...state.undoStack.slice(-24), current]
            : state.undoStack,
          redoStack: recordUndo ? [] : state.redoStack,
        };
      });
    },
    []
  );

  const restoreHistory = (direction: "undo" | "redo") => {
    setScheduleState((state) => {
      const stack = direction === "undo" ? state.undoStack : state.redoStack;
      const restored = stack.at(-1);
      const current = state.store.schedules.find(
        (schedule) => schedule.id === state.store.activeId
      );
      if (!restored || !current || restored.id !== current.id) return state;

      return {
        store: {
          ...state.store,
          schedules: state.store.schedules.map((schedule) =>
            schedule.id === restored.id ? restored : schedule
          ),
        },
        undoStack:
          direction === "undo" ? stack.slice(0, -1) : [...state.undoStack, current],
        redoStack:
          direction === "redo" ? stack.slice(0, -1) : [...state.redoStack, current],
      };
    });
  };

  const handleCreateSchedule = (
    fromExample = false,
    destination: PrimaryWorkspace = "planner"
  ) => {
    const append = hasSchedule;
    const next = fromExample
      ? createExampleSchedule(landing.example)
      : createEmptySchedule(
          append
            ? w.defaultScheduleName.replace("{num}", String(store.schedules.length + 1))
            : w.resetScheduleName
        );
    changeSchedules((prev) => ({
      ...prev,
      activeId: next.id,
      schedules: append ? [...prev.schedules, next] : [next],
    }));
    openEditor(destination);
    showSnackbar(fromExample ? w.loadedExample : w.createdSchedule, "success");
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
    changeSchedules((prev) => ({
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
    changeSchedules((prev) => {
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
    showSnackbar(w.savedClass, "success");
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

  if (!isEditing) {
    return (
      <>
        <div
          className={`workspace-page page-width ${styles.workspace}`}
          ref={mainRef}
          tabIndex={-1}
        >
          <ScheduleHero
            example={example}
            hasSchedule={hasSchedule}
            onOpenEditor={() => openEditor()}
            onCreateNew={() => handleCreateSchedule()}
            onTryExample={() => handleCreateSchedule(true)}
            onUseTemplate={() => {
              if (!hasSchedule) {
                handleCreateSchedule(true, "designer");
                return;
              }
              openEditor("designer");
            }}
            onImport={() => {
              setStudioTab("import");
              openEditor("export");
            }}
          />
          <ScheduleGuide />
          <Snackbar snackbar={snackbar} onDismiss={dismissSnackbar} />
        </div>
        {children}
      </>
    );
  }

  return (
    <div
      className={`workspace-page page-width ${styles.workspace} ${styles.editor}`}
      ref={mainRef}
      tabIndex={-1}
      role="region"
      aria-label={w.editorTitle}
    >
      {/* Primary Workspace Switcher & Multi-Schedule Toolbar */}
      <div className={`${styles.topToolbar} ${styles.noPrint}`}>
        <div className={styles.toolbarGroup}>
          <SegmentedTabs<PrimaryWorkspace>
            ariaLabel={w.tabsAria}
            idPrefix="schedule-editor"
            mobileSize="xs"
            value={workspace}
            onChange={(next) => {
              setWorkspace(next);
              if (next === "export") setStudioTab("wallpaper");
            }}
            options={[
              { value: "planner", label: w.tabPlanner },
              { value: "designer", label: w.tabDesigner },
              { value: "export", label: w.tabExport },
            ]}
          />
        </div>

        <div className={styles.toolbarGroup}>
          <CustomSelect
            variant="basic"
            ariaLabel={w.activeScheduleAria}
            value={activeSchedule.id}
            onChange={(id) => {
              changeSchedules((prev) => ({ ...prev, activeId: id }));
            }}
            options={store.schedules.map((s) => ({
              value: s.id,
              label: s.settings.name,
            }))}
          />
          <TextField
            variant="basic"
            className={styles.scheduleName}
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
          <ActionButton
            size="sm"
            iconOnly
            title={w.newScheduleTitle}
            onClick={() => handleCreateSchedule(false)}
          >
            <Plus size={14} />
          </ActionButton>
          <ActionButton
            size="sm"
            iconOnly
            title={w.duplicateScheduleTitle}
            onClick={handleDuplicateSchedule}
          >
            <Copy size={14} />
          </ActionButton>
          {store.schedules.length > 1 && (
            <ActionButton
              size="sm"
              iconOnly
              dangerHover
              title={w.deleteScheduleTitle}
              onClick={handleDeleteSchedule}
            >
              <Trash2 size={14} />
            </ActionButton>
          )}
          <ActionButton
            size="sm"
            iconOnly
            title={w.undoTitle}
            disabled={undoStack.length === 0}
            onClick={() => restoreHistory("undo")}
          >
            <Undo2 size={14} />
          </ActionButton>
          <ActionButton
            size="sm"
            iconOnly
            title={w.redoTitle}
            disabled={redoStack.length === 0}
            onClick={() => restoreHistory("redo")}
          >
            <Redo2 size={14} />
          </ActionButton>
          {savedNotice && (
            <span className={styles.savedPill} title={w.savedTitle} role="status">
              <CheckCircle2 size={13} aria-hidden="true" />
              {w.savedText}
            </span>
          )}
        </div>
      </div>

      <div
        className={styles.editorPanel}
        role="tabpanel"
        id={`schedule-editor-panel-${workspace}`}
        aria-labelledby={`schedule-editor-tab-${workspace}`}
      >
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
            onReset={() => showSnackbar(designer.resetDone, "success")}
          />
        )}

        {workspace === "export" && (
          <ExportShareStudio
            stagedFile={stagedFile}
            initialTab={studioTab}
            example={example}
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
              changeSchedules(() => ({
                version: 1,
                activeId: schedules[0].id,
                schedules,
              }));
              setWorkspace("planner");
            }}
            onDeleteAllData={() => {
              clearScheduleStore();
              const fresh = createEmptySchedule(w.resetScheduleName);
              changeSchedules(() => ({
                version: 1,
                activeId: fresh.id,
                schedules: [fresh],
              }));
              showSnackbar(w.allDeleted, "info");
            }}
            onNotify={showSnackbar}
          />
        )}
      </div>

      {!savedNotice && <Alert variant="warning">{w.saveFailed}</Alert>}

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
    </div>
  );
}
