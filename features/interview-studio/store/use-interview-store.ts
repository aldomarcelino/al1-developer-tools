"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type {
  InterviewLanguage,
  InterviewProject,
  InterviewStudioStoreData,
} from "../types";
import {
  clearAllRecordingBlobs,
  createEmptyStore,
  createProject,
  createSampleProject,
  deleteRecordingBlob,
  makeStudioId,
  openStudioDb,
  readLocalFallback,
  readRecordingBlob,
  readStudioStore,
  saveRecordingBlob,
  saveStudioStore,
  writeLocalFallback,
} from "./storage";

export function useInterviewStore(locale: InterviewLanguage) {
  const [store, setStore] = useState<InterviewStudioStoreData>(createEmptyStore);
  const [status, setStatus] = useState<"loading" | "ready">("loading");
  const [storageError, setStorageError] = useState<string | null>(null);
  const dbRef = useRef<IDBDatabase | null>(null);
  const saveTimerRef = useRef<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const db = await openStudioDb();
        if (cancelled) {
          db.close();
          return;
        }
        dbRef.current = db;
        const loaded = await readStudioStore(db);
        if (cancelled) return;
        if (loaded) {
          setStore(loaded);
        } else {
          const fallback = readLocalFallback();
          if (fallback) setStore(fallback);
        }
      } catch {
        const fallback = readLocalFallback();
        if (fallback) setStore(fallback);
      } finally {
        if (!cancelled) setStatus("ready");
      }
    })();
    return () => {
      cancelled = true;
      if (saveTimerRef.current !== null) window.clearTimeout(saveTimerRef.current);
      dbRef.current?.close();
    };
  }, []);

  const persist = useCallback((next: InterviewStudioStoreData) => {
    writeLocalFallback(next);
    if (saveTimerRef.current !== null) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(async () => {
      const db = dbRef.current;
      if (!db) return;
      try {
        await saveStudioStore(db, next);
        setStorageError(null);
      } catch (err) {
        setStorageError(err instanceof Error ? err.message : "Failed to save locally");
      }
    }, 150);
  }, []);

  const updateStore = useCallback(
    (updater: (prev: InterviewStudioStoreData) => InterviewStudioStoreData) => {
      setStore((prev) => {
        const next = updater(prev);
        if (next !== prev) persist(next);
        return next;
      });
    },
    [persist]
  );

  const activeProject = useMemo(() => {
    const visible = store.projects.filter((p) => !p.archived);
    if (store.activeProjectId) {
      const found = store.projects.find((p) => p.id === store.activeProjectId);
      if (found) return found;
    }
    return visible[0] ?? store.projects[0] ?? null;
  }, [store.activeProjectId, store.projects]);

  const updateActiveProject = useCallback(
    (updater: (prev: InterviewProject) => InterviewProject) => {
      if (!activeProject) return;
      const targetId = activeProject.id;
      updateStore((prev) => ({
        ...prev,
        projects: prev.projects.map((p) =>
          p.id === targetId ? { ...updater(p), updatedAt: new Date().toISOString() } : p
        ),
      }));
    },
    [activeProject, updateStore]
  );

  const addProject = useCallback(
    (project: InterviewProject) => {
      updateStore((prev) => ({
        ...prev,
        activeProjectId: project.id,
        projects: [project, ...prev.projects],
      }));
    },
    [updateStore]
  );

  const createAndActivateSample = useCallback(() => {
    const sample = createSampleProject(locale);
    addProject(sample);
    return sample;
  }, [addProject, locale]);

  const selectProject = useCallback(
    (id: string) => {
      updateStore((prev) => ({ ...prev, activeProjectId: id }));
    },
    [updateStore]
  );

  const duplicateProject = useCallback(
    (project: InterviewProject) => {
      const copy = createProject({
        ...project,
        companyName: `${project.companyName} (Copy)`,
      });
      copy.answers = { ...project.answers };
      copy.stories = [...project.stories];
      copy.research = { ...project.research };
      copy.checklist = project.checklist.map((c) => ({ ...c }));
      addProject(copy);
    },
    [addProject]
  );

  const archiveProject = useCallback(
    (id: string) => {
      updateStore((prev) => ({
        ...prev,
        projects: prev.projects.map((p) =>
          p.id === id ? { ...p, archived: !p.archived } : p
        ),
      }));
    },
    [updateStore]
  );

  const deleteProject = useCallback(
    async (id: string) => {
      const target = store.projects.find((p) => p.id === id);
      if (target && dbRef.current) {
        for (const session of target.mockSessions) {
          for (const attempt of session.attempts) {
            if (attempt.recordingId) {
              await deleteRecordingBlob(dbRef.current, attempt.recordingId).catch(
                () => {}
              );
            }
          }
        }
      }
      updateStore((prev) => {
        const remaining = prev.projects.filter((p) => p.id !== id);
        return {
          ...prev,
          activeProjectId:
            prev.activeProjectId === id
              ? (remaining[0]?.id ?? null)
              : prev.activeProjectId,
          projects: remaining,
        };
      });
    },
    [store.projects, updateStore]
  );

  const storeRecording = useCallback(async (blob: Blob): Promise<string> => {
    const id = makeStudioId("rec");
    if (dbRef.current) {
      await saveRecordingBlob(dbRef.current, id, blob);
    }
    return id;
  }, []);

  const loadRecording = useCallback(async (id: string): Promise<Blob | null> => {
    if (!dbRef.current) return null;
    return readRecordingBlob(dbRef.current, id);
  }, []);

  const removeRecording = useCallback(async (id: string) => {
    if (dbRef.current) {
      await deleteRecordingBlob(dbRef.current, id).catch(() => {});
    }
  }, []);

  const clearAllRecordings = useCallback(async () => {
    if (dbRef.current) {
      await clearAllRecordingBlobs(dbRef.current).catch(() => {});
    }
    updateStore((prev) => ({
      ...prev,
      projects: prev.projects.map((p) => ({
        ...p,
        mockSessions: p.mockSessions.map((s) => ({
          ...s,
          attempts: s.attempts.map((a) => ({
            ...a,
            recordingId: undefined,
            recordingBytes: undefined,
            recordingMimeType: undefined,
          })),
        })),
      })),
    }));
  }, [updateStore]);

  return {
    store,
    status,
    storageError,
    activeProject,
    updateStore,
    updateActiveProject,
    addProject,
    createAndActivateSample,
    selectProject,
    duplicateProject,
    archiveProject,
    deleteProject,
    storeRecording,
    loadRecording,
    removeRecording,
    clearAllRecordings,
  };
}
