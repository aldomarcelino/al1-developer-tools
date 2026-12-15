"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSnackbar } from "@/hooks/use-snackbar";
import type { ClassBusyWindow } from "../services/workload-heatmap.ts";
import type {
  AssignmentAttachment,
  AssignmentItem,
  AssignmentTrackerStoreData,
  AssignmentType,
  AssignmentWorkspace,
  CustomBreakdownTemplate,
  PlannedStudyBlock,
  Semester,
  StudySessionLog,
  Subject,
  WeeklyReviewNote,
} from "../types/index.ts";
import {
  createAcademicWorkspace,
  createSampleAcademicWorkspace,
  deleteAssignmentAssetBlob,
  deleteAssignmentAssets,
  deleteWorkspaceAssets,
  getAssignmentStorageStats,
  loadTrackerStore,
  makeBreakdownSubtasks,
  makeDefaultChecklist,
  readClassScheduleData,
  saveAssignmentAssetBlob,
  saveTrackerStore,
  type AssignmentStorageStats,
} from "./storage.ts";

// Note: helper type alias kept internal to attachment uploads
type _AttachmentKind = AssignmentAttachment["kind"];
void (0 as unknown as _AttachmentKind);

const INITIAL_STORE: AssignmentTrackerStoreData = {
  version: 1,
  activeWorkspaceId: null,
  workspaces: [],
};

const ACTIVE_TIMER_LS_KEY = "ramupod-assignment-active-timer-v1";

export interface ActiveStudyTimer {
  assignmentId: string;
  subtaskId: string | null;
  startedAtMs: number;
  pausedAccumulatedMs: number;
  running: boolean;
  lastResumedAtMs: number | null;
  notes: string;
}

export function getTimerElapsedMs(timer: ActiveStudyTimer, nowMs = Date.now()): number {
  if (!timer.running || timer.lastResumedAtMs === null) {
    return timer.pausedAccumulatedMs;
  }
  return timer.pausedAccumulatedMs + Math.max(0, nowMs - timer.lastResumedAtMs);
}

export function useAssignmentTrackerStore(locale: "en" | "id") {
  const [store, setStore] = useState<AssignmentTrackerStoreData>(INITIAL_STORE);
  const [hydrated, setHydrated] = useState(false);
  const [quotaWarning, setQuotaWarning] = useState(false);
  const [storageStats, setStorageStats] = useState<AssignmentStorageStats | null>(null);
  const [activeTimer, setActiveTimer] = useState<ActiveStudyTimer | null>(null);
  const { snackbar, showSnackbar, dismissSnackbar } = useSnackbar();

  const undoRef = useRef<AssignmentTrackerStoreData | null>(null);
  const saveTimerRef = useRef<number | null>(null);

  useEffect(() => {
    let mounted = true;
    loadTrackerStore().then((loaded) => {
      if (!mounted) return;
      if (loaded && Array.isArray(loaded.workspaces)) {
        setStore(loaded);
      }
      setHydrated(true);
    });
    if (typeof window !== "undefined") {
      try {
        const rawTimer = window.localStorage.getItem(ACTIVE_TIMER_LS_KEY);
        if (rawTimer) {
          setActiveTimer(JSON.parse(rawTimer) as ActiveStudyTimer);
        }
      } catch {
        // Ignore timer parse errors
      }
    }
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    if (saveTimerRef.current) {
      window.clearTimeout(saveTimerRef.current);
    }
    saveTimerRef.current = window.setTimeout(() => {
      saveTrackerStore(store).then((res) => {
        if (res.quotaError) setQuotaWarning(true);
      });
    }, 280);
    return () => {
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    };
  }, [store, hydrated]);

  useEffect(() => {
    if (typeof window === "undefined" || !hydrated) return;
    try {
      if (activeTimer) {
        window.localStorage.setItem(ACTIVE_TIMER_LS_KEY, JSON.stringify(activeTimer));
      } else {
        window.localStorage.removeItem(ACTIVE_TIMER_LS_KEY);
      }
    } catch {
      // Ignore storage failures
    }
  }, [activeTimer, hydrated]);

  const refreshStorageStats = useCallback(async () => {
    const stats = await getAssignmentStorageStats(store);
    setStorageStats(stats);
  }, [store]);

  useEffect(() => {
    if (hydrated) refreshStorageStats();
  }, [hydrated, refreshStorageStats]);

  const activeWorkspace = useMemo(
    () =>
      store.workspaces.find((w) => w.id === store.activeWorkspaceId) ??
      store.workspaces.find((w) => !w.archived) ??
      store.workspaces[0] ??
      null,
    [store]
  );

  const classScheduleInfo = useMemo(() => {
    if (!hydrated)
      return { hasSchedule: false, courses: [], busyWindows: [] as ClassBusyWindow[] };
    return readClassScheduleData();
  }, [hydrated]);

  const commitStore = useCallback(
    (
      updater: (prev: AssignmentTrackerStoreData) => AssignmentTrackerStoreData,
      notice?: string
    ) => {
      setStore((prev) => {
        undoRef.current = prev;
        return updater(prev);
      });
      if (notice) showSnackbar(notice);
    },
    [showSnackbar]
  );

  const undoLastChange = useCallback(() => {
    if (!undoRef.current) return;
    const snap = undoRef.current;
    undoRef.current = null;
    setStore(snap);
    dismissSnackbar();
  }, [dismissSnackbar]);

  const mutateActiveWorkspace = useCallback(
    (updater: (ws: AssignmentWorkspace) => AssignmentWorkspace, notice?: string) => {
      commitStore((prev) => {
        const targetId =
          prev.activeWorkspaceId ??
          prev.workspaces.find((w) => !w.archived)?.id ??
          prev.workspaces[0]?.id;
        if (!targetId) return prev;
        const now = new Date().toISOString();
        return {
          ...prev,
          workspaces: prev.workspaces.map((ws) =>
            ws.id === targetId ? { ...updater(ws), updatedAt: now } : ws
          ),
        };
      }, notice);
    },
    [commitStore]
  );

  // Quick Start helper: silently creates a minimal default workspace on first assignment capture
  const ensureWorkspaceForQuickStart = useCallback((): AssignmentWorkspace => {
    if (activeWorkspace) return activeWorkspace;
    const created = createAcademicWorkspace({ locale });
    setStore((prev) => ({
      ...prev,
      activeWorkspaceId: created.id,
      workspaces: [created, ...prev.workspaces],
    }));
    return created;
  }, [activeWorkspace, locale]);

  const createWorkspace = useCallback(
    (params: Parameters<typeof createAcademicWorkspace>[0]) => {
      const ws = createAcademicWorkspace(params);
      commitStore((prev) => ({
        ...prev,
        activeWorkspaceId: ws.id,
        workspaces: [ws, ...prev.workspaces],
      }));
      return ws;
    },
    [commitStore]
  );

  const loadSampleWorkspace = useCallback(() => {
    const sample = createSampleAcademicWorkspace(locale);
    commitStore((prev) => ({
      ...prev,
      activeWorkspaceId: sample.id,
      workspaces: [sample, ...prev.workspaces],
    }));
    return sample;
  }, [commitStore, locale]);

  const selectWorkspace = useCallback(
    (id: string) => commitStore((prev) => ({ ...prev, activeWorkspaceId: id })),
    [commitStore]
  );

  const updateWorkspace = useCallback(
    (patch: Partial<AssignmentWorkspace>, notice?: string) =>
      mutateActiveWorkspace((ws) => ({ ...ws, ...patch }), notice),
    [mutateActiveWorkspace]
  );

  const deleteWorkspace = useCallback(
    async (id: string) => {
      await deleteWorkspaceAssets(id);
      commitStore((prev) => {
        const rest = prev.workspaces.filter((w) => w.id !== id);
        const nextActive =
          prev.activeWorkspaceId === id ? (rest[0]?.id ?? null) : prev.activeWorkspaceId;
        return { ...prev, activeWorkspaceId: nextActive, workspaces: rest };
      });
    },
    [commitStore]
  );

  // Assignments CRUD
  const addAssignment = useCallback(
    (
      partial: Partial<AssignmentItem> & { title: string },
      options: { applyBreakdownTemplate?: boolean; notice?: string } = {}
    ): AssignmentItem => {
      const targetWs = ensureWorkspaceForQuickStart();
      const id = `asg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const nowIso = new Date().toISOString();
      const type: AssignmentType = partial.assignmentType ?? "homework";
      const activeSem =
        targetWs.semesters.find((s) => s.isActive && !s.archived)?.id ??
        targetWs.semesters[0]?.id ??
        null;

      const newItem: AssignmentItem = {
        id,
        workspaceId: targetWs.id,
        title: partial.title.trim(),
        subjectId: partial.subjectId ?? null,
        semesterId: partial.semesterId ?? activeSem,
        assignmentType: type,
        customTypeLabel: partial.customTypeLabel ?? "",
        status: partial.status ?? "not_started",
        hasDeadline: partial.hasDeadline ?? Boolean(partial.dueDate),
        dueDate: partial.dueDate ?? null,
        dueTime: partial.dueTime ?? (partial.dueDate ? "23:59" : null),
        dateAssigned: partial.dateAssigned ?? null,
        personalTargetDate: partial.personalTargetDate ?? null,
        estimatedMinutes: partial.estimatedMinutes ?? null,
        remainingMinutes: partial.remainingMinutes ?? partial.estimatedMinutes ?? null,
        difficulty: partial.difficulty ?? "moderate",
        importanceRating: partial.importanceRating ?? 3,
        manualPriority: partial.manualPriority ?? null,
        gradeWeightPercent: partial.gradeWeightPercent ?? null,
        maxScore: partial.maxScore ?? 100,
        receivedScore: partial.receivedScore ?? null,
        gradingComponentId: partial.gradingComponentId ?? null,
        lecturerFeedback: partial.lecturerFeedback ?? "",
        gradeReflection: partial.gradeReflection ?? "",
        revisionOpportunity: partial.revisionOpportunity ?? false,
        description: partial.description ?? "",
        instructions: partial.instructions ?? "",
        lecturer: partial.lecturer ?? "",
        tags: partial.tags ?? [],
        notes: partial.notes ?? "",
        referenceLinks: partial.referenceLinks ?? [],
        progressMode: partial.progressMode ?? "manual",
        manualProgressPercent: partial.manualProgressPercent ?? 0,
        subtasks:
          partial.subtasks ??
          (options.applyBreakdownTemplate ? makeBreakdownSubtasks(type, locale, id) : []),
        dependsOnAssignmentIds: partial.dependsOnAssignmentIds ?? [],
        isGroupProject: partial.isGroupProject ?? type === "group_project",
        groupName: partial.groupName ?? "",
        groupMembers: partial.groupMembers ?? [],
        groupSharedLinks: partial.groupSharedLinks ?? "",
        groupMeetingNotes: partial.groupMeetingNotes ?? "",
        submissionMethod: partial.submissionMethod ?? "",
        submissionUrl: partial.submissionUrl ?? "",
        requiredFileFormat: partial.requiredFileFormat ?? "",
        submissionInstructions: partial.submissionInstructions ?? "",
        submissionChecklist:
          partial.submissionChecklist ?? makeDefaultChecklist(locale, id),
        actualSubmittedAt: partial.actualSubmittedAt ?? null,
        submissionConfirmed: partial.submissionConfirmed ?? false,
        submissionLateOverride: partial.submissionLateOverride ?? "auto",
        submissionNotes: partial.submissionNotes ?? "",
        attachments: partial.attachments ?? [],
        activityLog: [
          {
            id: `act-${Date.now()}`,
            at: nowIso,
            summary: locale === "id" ? "Tugas ditambahkan" : "Assignment created",
          },
        ],
        archived: false,
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      setStore((prev) => {
        const exists = prev.workspaces.some((w) => w.id === targetWs.id);
        const list = exists ? prev.workspaces : [targetWs, ...prev.workspaces];
        return {
          ...prev,
          activeWorkspaceId: targetWs.id,
          workspaces: list.map((w) =>
            w.id === targetWs.id
              ? { ...w, assignments: [newItem, ...w.assignments], updatedAt: nowIso }
              : w
          ),
        };
      });

      if (options.notice) showSnackbar(options.notice);
      return newItem;
    },
    [ensureWorkspaceForQuickStart, locale, showSnackbar]
  );

  const updateAssignment = useCallback(
    (id: string, patch: Partial<AssignmentItem>, activityNote?: string) => {
      const nowIso = new Date().toISOString();
      mutateActiveWorkspace((ws) => ({
        ...ws,
        assignments: ws.assignments.map((a) => {
          if (a.id !== id) return a;
          const nextLog = activityNote
            ? [
                {
                  id: `act-${Date.now()}`,
                  at: nowIso,
                  summary: activityNote,
                },
                ...a.activityLog.slice(0, 29),
              ]
            : a.activityLog;
          return { ...a, ...patch, activityLog: nextLog, updatedAt: nowIso };
        }),
      }));
    },
    [mutateActiveWorkspace]
  );

  const duplicateAssignment = useCallback(
    (id: string, suffix: string): AssignmentItem | null => {
      if (!activeWorkspace) return null;
      const src = activeWorkspace.assignments.find((a) => a.id === id);
      if (!src) return null;
      const nowIso = new Date().toISOString();
      const copyId = `asg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const copy: AssignmentItem = {
        ...JSON.parse(JSON.stringify(src)),
        id: copyId,
        title: `${src.title} (${suffix})`,
        status: "not_started",
        submissionConfirmed: false,
        actualSubmittedAt: null,
        receivedScore: null,
        attachments: [],
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      mutateActiveWorkspace((ws) => ({
        ...ws,
        assignments: [copy, ...ws.assignments],
      }));
      return copy;
    },
    [activeWorkspace, mutateActiveWorkspace]
  );

  const deleteAssignment = useCallback(
    async (id: string) => {
      await deleteAssignmentAssets(id);
      mutateActiveWorkspace((ws) => ({
        ...ws,
        assignments: ws.assignments
          .filter((a) => a.id !== id)
          .map((a) => ({
            ...a,
            dependsOnAssignmentIds: a.dependsOnAssignmentIds.filter((dep) => dep !== id),
          })),
        plannedBlocks: ws.plannedBlocks.filter((b) => b.assignmentId !== id),
        studyLogs: ws.studyLogs.filter((l) => l.assignmentId !== id),
      }));
    },
    [mutateActiveWorkspace]
  );

  // Attachments
  const attachFile = useCallback(
    async (
      assignmentId: string,
      file: File,
      kind: "submission_proof" | "reference_file" = "reference_file"
    ): Promise<AssignmentAttachment | null> => {
      if (!activeWorkspace) return null;
      const astId = `aast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const nowIso = new Date().toISOString();
      const ok = await saveAssignmentAssetBlob({
        id: astId,
        workspaceId: activeWorkspace.id,
        assignmentId,
        blob: file,
        mimeType: file.type,
        bytes: file.size,
        createdAt: nowIso,
      });
      if (!ok) return null;
      const attachment: AssignmentAttachment = {
        id: astId,
        kind,
        title: file.name,
        urlOrBlobId: astId,
        mimeType: file.type,
        bytes: file.size,
        createdAt: nowIso,
      };
      mutateActiveWorkspace((ws) => ({
        ...ws,
        assignments: ws.assignments.map((a) =>
          a.id === assignmentId
            ? { ...a, attachments: [...a.attachments, attachment], updatedAt: nowIso }
            : a
        ),
      }));
      refreshStorageStats();
      return attachment;
    },
    [activeWorkspace, mutateActiveWorkspace, refreshStorageStats]
  );

  const removeAttachment = useCallback(
    async (assignmentId: string, att: AssignmentAttachment) => {
      if (att.kind !== "link") {
        await deleteAssignmentAssetBlob(att.urlOrBlobId);
      }
      mutateActiveWorkspace((ws) => ({
        ...ws,
        assignments: ws.assignments.map((a) =>
          a.id === assignmentId
            ? {
                ...a,
                attachments: a.attachments.filter((x) => x.id !== att.id),
                updatedAt: new Date().toISOString(),
              }
            : a
        ),
      }));
      refreshStorageStats();
    },
    [mutateActiveWorkspace, refreshStorageStats]
  );

  // Study Planner Blocks & Logs
  const savePlannedBlocks = useCallback(
    (blocks: PlannedStudyBlock[], notice?: string) => {
      mutateActiveWorkspace((ws) => ({ ...ws, plannedBlocks: blocks }), notice);
    },
    [mutateActiveWorkspace]
  );

  const addManualStudyBlock = useCallback(
    (block: Omit<PlannedStudyBlock, "id" | "manual">) => {
      const next: PlannedStudyBlock = {
        ...block,
        id: `pblk-${Date.now()}`,
        manual: true,
      };
      mutateActiveWorkspace((ws) => ({
        ...ws,
        plannedBlocks: [...ws.plannedBlocks, next],
      }));
    },
    [mutateActiveWorkspace]
  );

  const togglePlannedBlockDone = useCallback(
    (blockId: string) => {
      mutateActiveWorkspace((ws) => ({
        ...ws,
        plannedBlocks: ws.plannedBlocks.map((b) =>
          b.id === blockId ? { ...b, done: !b.done } : b
        ),
      }));
    },
    [mutateActiveWorkspace]
  );

  const addStudyLog = useCallback(
    (log: Omit<StudySessionLog, "id">, updateRemainingMinutes?: number | null) => {
      const next: StudySessionLog = {
        ...log,
        id: `slog-${Date.now()}`,
      };
      mutateActiveWorkspace((ws) => ({
        ...ws,
        studyLogs: [next, ...ws.studyLogs],
        assignments: ws.assignments.map((a) => {
          if (a.id !== log.assignmentId) return a;
          const nextRem =
            typeof updateRemainingMinutes === "number"
              ? Math.max(0, updateRemainingMinutes)
              : typeof a.remainingMinutes === "number"
                ? Math.max(0, a.remainingMinutes - log.durationMinutes)
                : a.remainingMinutes;
          return {
            ...a,
            remainingMinutes: nextRem,
            status: a.status === "not_started" ? "in_progress" : a.status,
            updatedAt: new Date().toISOString(),
          };
        }),
      }));
    },
    [mutateActiveWorkspace]
  );

  // Reliable Focus Timer Controls
  const startFocusTimer = useCallback(
    (assignmentId: string, subtaskId: string | null = null) => {
      const now = Date.now();
      setActiveTimer({
        assignmentId,
        subtaskId,
        startedAtMs: now,
        pausedAccumulatedMs: 0,
        running: true,
        lastResumedAtMs: now,
        notes: "",
      });
    },
    []
  );

  const pauseFocusTimer = useCallback(() => {
    setActiveTimer((prev) => {
      if (!prev || !prev.running || prev.lastResumedAtMs === null) return prev;
      return {
        ...prev,
        pausedAccumulatedMs:
          prev.pausedAccumulatedMs + Math.max(0, Date.now() - prev.lastResumedAtMs),
        running: false,
        lastResumedAtMs: null,
      };
    });
  }, []);

  const resumeFocusTimer = useCallback(() => {
    setActiveTimer((prev) => {
      if (!prev || prev.running) return prev;
      return { ...prev, running: true, lastResumedAtMs: Date.now() };
    });
  }, []);

  const finishFocusTimer = useCallback(
    (notesOverride?: string, remainingOverride?: number | null) => {
      if (!activeTimer) return;
      const totalMs = getTimerElapsedMs(activeTimer, Date.now());
      const mins = Math.max(1, Math.round(totalMs / 60000));
      addStudyLog(
        {
          assignmentId: activeTimer.assignmentId,
          startedAt: new Date(activeTimer.startedAtMs).toISOString(),
          endedAt: new Date().toISOString(),
          durationMinutes: mins,
          completedSubtaskIds: [],
          notes: notesOverride ?? activeTimer.notes,
        },
        remainingOverride
      );
      setActiveTimer(null);
    },
    [activeTimer, addStudyLog]
  );

  // Subjects & Semesters
  const saveSemester = useCallback(
    (semester: Semester) => {
      mutateActiveWorkspace((ws) => {
        const exists = ws.semesters.some((s) => s.id === semester.id);
        let updated = exists
          ? ws.semesters.map((s) => (s.id === semester.id ? semester : s))
          : [...ws.semesters, semester];
        if (semester.isActive) {
          updated = updated.map((s) =>
            s.id === semester.id ? s : { ...s, isActive: false }
          );
        }
        return { ...ws, semesters: updated };
      });
    },
    [mutateActiveWorkspace]
  );

  const saveSubject = useCallback(
    (subject: Subject) => {
      mutateActiveWorkspace((ws) => {
        const exists = ws.subjects.some((s) => s.id === subject.id);
        return {
          ...ws,
          subjects: exists
            ? ws.subjects.map((s) => (s.id === subject.id ? subject : s))
            : [...ws.subjects, subject],
        };
      });
    },
    [mutateActiveWorkspace]
  );

  const deleteSubject = useCallback(
    (subjectId: string) => {
      mutateActiveWorkspace((ws) => ({
        ...ws,
        subjects: ws.subjects.filter((s) => s.id !== subjectId),
        assignments: ws.assignments.map((a) =>
          a.subjectId === subjectId ? { ...a, subjectId: null } : a
        ),
      }));
    },
    [mutateActiveWorkspace]
  );

  const importCoursesFromClassSchedule = useCallback(() => {
    const data = readClassScheduleData();
    if (data.courses.length === 0) return 0;
    const ws = ensureWorkspaceForQuickStart();
    const semId =
      ws.semesters.find((s) => s.isActive)?.id ?? ws.semesters[0]?.id ?? "sem-1";
    const colors: Subject["colorToken"][] = [
      "orange",
      "lime",
      "lilac",
      "green",
      "neutral",
    ];
    const existingNames = new Set(ws.subjects.map((s) => s.name.toLowerCase()));
    const freshSubjects: Subject[] = [];

    data.courses.forEach((c, idx) => {
      if (existingNames.has(c.name.toLowerCase())) return;
      freshSubjects.push({
        id: `sub-imp-${Date.now()}-${idx}`,
        semesterId: semId,
        name: c.name,
        code: c.code,
        lecturer: c.lecturer,
        credits: c.credits,
        targetGrade: null,
        gradingComponents: [],
        notes: "",
        colorToken: colors[idx % colors.length],
      });
    });

    if (freshSubjects.length > 0) {
      mutateActiveWorkspace((w) => ({
        ...w,
        subjects: [...w.subjects, ...freshSubjects],
      }));
    }
    return freshSubjects.length;
  }, [ensureWorkspaceForQuickStart, mutateActiveWorkspace]);

  const saveCustomTemplate = useCallback(
    (tpl: CustomBreakdownTemplate) => {
      mutateActiveWorkspace((ws) => ({
        ...ws,
        customTemplates: [...ws.customTemplates.filter((t) => t.id !== tpl.id), tpl],
      }));
    },
    [mutateActiveWorkspace]
  );

  const saveWeeklyReview = useCallback(
    (review: WeeklyReviewNote) => {
      mutateActiveWorkspace((ws) => ({
        ...ws,
        weeklyReviews: {
          ...ws.weeklyReviews,
          [review.weekStart]: review,
        },
      }));
    },
    [mutateActiveWorkspace]
  );

  const importWorkspaces = useCallback(
    (imported: AssignmentWorkspace[], mode: "merge" | "replace") => {
      commitStore((prev) => {
        if (mode === "replace") {
          return {
            version: 1,
            activeWorkspaceId: imported[0]?.id ?? null,
            workspaces: imported,
          };
        }
        const existingIds = new Set(prev.workspaces.map((w) => w.id));
        const normalized = imported.map((w) =>
          existingIds.has(w.id)
            ? { ...w, id: `${w.id}-imp-${Date.now().toString(36)}` }
            : w
        );
        return {
          version: 1,
          activeWorkspaceId: normalized[0]?.id ?? prev.activeWorkspaceId,
          workspaces: [...normalized, ...prev.workspaces],
        };
      });
    },
    [commitStore]
  );

  return {
    store,
    hydrated,
    activeWorkspace,
    quotaWarning,
    storageStats,
    classScheduleInfo,
    activeTimer,
    setActiveTimer,
    snackbar,
    dismissSnackbar,
    undoLastChange,
    createWorkspace,
    loadSampleWorkspace,
    selectWorkspace,
    updateWorkspace,
    deleteWorkspace,
    addAssignment,
    updateAssignment,
    duplicateAssignment,
    deleteAssignment,
    attachFile,
    removeAttachment,
    savePlannedBlocks,
    addManualStudyBlock,
    togglePlannedBlockDone,
    addStudyLog,
    startFocusTimer,
    pauseFocusTimer,
    resumeFocusTimer,
    finishFocusTimer,
    saveSemester,
    saveSubject,
    deleteSubject,
    importCoursesFromClassSchedule,
    saveCustomTemplate,
    saveWeeklyReview,
    importWorkspaces,
  };
}
