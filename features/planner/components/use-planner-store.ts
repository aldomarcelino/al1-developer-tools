"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { deletePlannerTasks } from "@/lib/browser/delete-workspace-items";
import { subscribeToWorkspaceItemDeletion } from "@/lib/browser/workspace-item-deletions";
import { todayPlainDate } from "../lib/dates";
import { emptyWorkspace, type PlannerWorkspaceData } from "../lib/model";
import {
  clearLocalFallback,
  createInitialWorkspace,
  openPlannerStore,
  readLocalFallback,
  readPlannerStore,
  savePlannerStore,
  writeLocalFallback,
} from "../lib/storage";
import { createSampleWorkspace } from "../lib/templates";

export type StoreStatus = "loading" | "ready" | "error";

export function usePlannerStore(locale: "en" | "id") {
  const [data, setData] = useState<PlannerWorkspaceData>(createInitialWorkspace);
  const [status, setStatus] = useState<StoreStatus>("loading");
  const [storageError, setStorageError] = useState<string | null>(null);
  const [isDemoMode, setIsDemoMode] = useState(false);

  const dbRef = useRef<IDBDatabase | null>(null);
  const revisionRef = useRef(0);
  const replaceCorruptRef = useRef(false);
  const saveTimerRef = useRef<number | null>(null);
  const undoSnapshotRef = useRef<PlannerWorkspaceData | null>(null);
  const [undoLabel, setUndoLabel] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const db = await openPlannerStore();
        if (cancelled) {
          db.close();
          return;
        }
        dbRef.current = db;
        const entry = await readPlannerStore(db);
        if (cancelled) return;
        if (entry) {
          revisionRef.current = entry.revision;
          setData(entry.data);
        } else {
          const fallback = readLocalFallback();
          if (fallback) {
            setData(fallback);
          }
        }
        setStatus("ready");
      } catch (err) {
        if (cancelled) return;
        const fallback = readLocalFallback();
        if (fallback) {
          setData(fallback);
          setStatus("ready");
        } else {
          replaceCorruptRef.current = true;
          setStorageError(err instanceof Error ? err.message : "Storage error");
          setStatus("ready");
        }
      }
    })();

    return () => {
      cancelled = true;
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
      }
      dbRef.current?.close();
    };
  }, []);

  const persist = useCallback((next: PlannerWorkspaceData) => {
    writeLocalFallback(next);
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
    }
    saveTimerRef.current = window.setTimeout(async () => {
      const db = dbRef.current;
      if (!db) return;
      const nextRev = revisionRef.current + 1;
      try {
        await savePlannerStore(
          db,
          { revision: nextRev, data: next },
          replaceCorruptRef.current
        );
        revisionRef.current = nextRev;
        replaceCorruptRef.current = false;
        setStorageError(null);
      } catch (err) {
        if (err instanceof Error && err.message === "conflict") {
          try {
            const latest = await readPlannerStore(db);
            if (latest) {
              revisionRef.current = latest.revision;
              await savePlannerStore(db, {
                revision: latest.revision + 1,
                data: next,
              });
              revisionRef.current = latest.revision + 1;
            }
          } catch {
            setStorageError("Failed to sync storage revision.");
          }
        } else {
          setStorageError(err instanceof Error ? err.message : "Save failed");
        }
      }
    }, 120);
  }, []);

  const update = useCallback(
    (
      updater: (prev: PlannerWorkspaceData) => PlannerWorkspaceData,
      options?: { undoMessage?: string }
    ) => {
      setData((prev) => {
        if (options?.undoMessage) {
          undoSnapshotRef.current = prev;
          setUndoLabel(options.undoMessage);
        }
        const next = updater(prev);
        if (!isDemoMode && next !== prev) {
          persist(next);
        }
        return next;
      });
    },
    [isDemoMode, persist]
  );

  const undo = useCallback(() => {
    const snap = undoSnapshotRef.current;
    if (!snap) return;
    undoSnapshotRef.current = null;
    setUndoLabel(null);
    setData(snap);
    if (!isDemoMode) {
      persist(snap);
    }
  }, [isDemoMode, persist]);

  const dismissUndo = useCallback(() => {
    undoSnapshotRef.current = null;
    setUndoLabel(null);
  }, []);

  useEffect(() => {
    if (status !== "ready" || isDemoMode) return;
    return subscribeToWorkspaceItemDeletion("planner", (ids) => {
      dismissUndo();
      update((previous) =>
        previous.tasks.some(({ id }) => ids.has(id))
          ? deletePlannerTasks(previous, ids)
          : previous
      );
    });
  }, [dismissUndo, isDemoMode, status, update]);

  const enterDemoMode = useCallback(() => {
    const today = todayPlainDate(data.preferences.timeZone);
    setIsDemoMode(true);
    setData(createSampleWorkspace(today, locale));
  }, [data.preferences.timeZone, locale]);

  const exitDemoMode = useCallback(async () => {
    setIsDemoMode(false);
    const db = dbRef.current;
    if (db) {
      try {
        const entry = await readPlannerStore(db);
        if (entry) {
          revisionRef.current = entry.revision;
          setData(entry.data);
          return;
        }
      } catch {
        // fallback below
      }
    }
    setData(readLocalFallback() ?? emptyWorkspace());
  }, []);

  const clearAllData = useCallback(() => {
    const fresh = emptyWorkspace();
    undoSnapshotRef.current = null;
    setUndoLabel(null);
    setIsDemoMode(false);
    setData(fresh);
    clearLocalFallback();
    persist(fresh);
  }, [persist]);

  return {
    data,
    status,
    storageError,
    isDemoMode,
    undoLabel,
    update,
    undo,
    dismissUndo,
    enterDemoMode,
    exitDemoMode,
    clearAllData,
  };
}
