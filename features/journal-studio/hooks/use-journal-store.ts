"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Locale } from "@/lib/i18n/config";
import type {
  BackupPreviewSummary,
  EncryptionMetadata,
  JournalBackup,
  JournalCollection,
  JournalEntry,
  JournalPreferences,
  JournalTemplate,
  JournalWorkspaceData,
  MoodCheckIn,
} from "../types";
import {
  createVaultCredentials,
  decryptJsonPayload,
  isWebCryptoAvailable,
  verifyAndUnlockVault,
} from "../lib/crypto";
import {
  createEmptyWorkspace,
  mergeWorkspaceData,
  parseBackupEnvelope,
  restoreWorkspaceData,
} from "../lib/model";
import {
  classifyStorageError,
  clearAllJournalStorage,
  decodeWorkspaceRecord,
  JOURNAL_SYNC_CHANNEL,
  openJournalDb,
  readEncryptionMeta,
  readRawWorkspaceRecord,
  saveWorkspaceRecord,
  writeEncryptionMeta,
} from "../lib/storage";
import { buildIsolatedPreviewWorkspace, getBuiltInTemplates } from "../lib/templates";

export type SaveStatus = "idle" | "saving" | "saved" | "error";

interface WorkspaceSave {
  data: JournalWorkspaceData;
  vaultKey: CryptoKey | null;
  forceOverwrite?: boolean;
}

export interface JournalStoreState {
  ready: boolean;
  locked: boolean;
  previewMode: boolean;
  workspace: JournalWorkspaceData;
  encryptionMeta: EncryptionMetadata | null;
  saveStatus: SaveStatus;
  storageWarning: string | null;
  tabConflict: boolean;
  corruptRecovery: boolean;
  usingFallbackStorage: boolean;
  webCryptoSupported: boolean;
  allTemplates: JournalTemplate[];
}

export function useJournalStore(locale: Locale) {
  const [ready, setReady] = useState(false);
  const [locked, setLocked] = useState(false);
  const [localWorkspace, setWorkspace] = useState<JournalWorkspaceData>(() =>
    createEmptyWorkspace(locale)
  );
  const [previewWorkspace, setPreviewWorkspace] = useState<JournalWorkspaceData | null>(
    null
  );
  const previewMode = previewWorkspace !== null;
  const workspace = previewWorkspace ?? localWorkspace;
  const [encryptionMeta, setEncryptionMeta] = useState<EncryptionMetadata | null>(null);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("idle");
  const [storageWarning, setStorageWarning] = useState<string | null>(null);
  const [tabConflict, setTabConflict] = useState(false);
  const [corruptRecovery, setCorruptRecovery] = useState(false);
  const [usingFallbackStorage, setUsingFallbackStorage] = useState(false);

  const dbRef = useRef<IDBDatabase | null>(null);
  const revisionRef = useRef<number>(0);
  const vaultKeyRef = useRef<CryptoKey | null>(null);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const localWorkspaceRef = useRef(localWorkspace);
  const pendingSaveRef = useRef<WorkspaceSave | null>(null);
  const queuedSaveRef = useRef<{
    request: WorkspaceSave;
    result: Promise<boolean>;
  } | null>(null);
  const tabIdRef = useRef<string>("");
  const channelRef = useRef<BroadcastChannel | null>(null);

  const webCryptoSupported = useMemo(() => isWebCryptoAvailable(), []);

  const replaceLocalWorkspace = useCallback((data: JournalWorkspaceData) => {
    localWorkspaceRef.current = data;
    setWorkspace(data);
  }, []);

  const cancelSaveTimer = useCallback(() => {
    if (saveTimerRef.current !== null) {
      clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
  }, []);

  const broadcastUpdate = useCallback((revision: number) => {
    try {
      channelRef.current?.postMessage({
        type: "workspace-updated",
        tabId: tabIdRef.current,
        revision,
      });
    } catch {
      // BroadcastChannel unavailable
    }
  }, []);

  const hydrate = useCallback(async () => {
    setStorageWarning(null);
    setCorruptRecovery(false);
    setTabConflict(false);

    let db: IDBDatabase | null = null;
    try {
      db = dbRef.current ?? (await openJournalDb());
      dbRef.current = db;
      setUsingFallbackStorage(false);
    } catch (err) {
      dbRef.current = null;
      setUsingFallbackStorage(true);
      const classified = classifyStorageError(err);
      if (classified.kind === "unavailable") {
        setStorageWarning(classified.message);
      }
    }

    try {
      const meta = await readEncryptionMeta(db);
      setEncryptionMeta(meta);
      const rawRecord = await readRawWorkspaceRecord(db);

      if (!rawRecord) {
        revisionRef.current = 0;
        const fresh = createEmptyWorkspace(locale);
        replaceLocalWorkspace(fresh);
        setLocked(Boolean(meta?.enabled));
        setReady(true);
        return;
      }

      revisionRef.current = Number.isSafeInteger(rawRecord.revision)
        ? rawRecord.revision
        : 1;

      if (rawRecord.encrypted || meta?.enabled) {
        if (vaultKeyRef.current) {
          const decoded = await decodeWorkspaceRecord(
            rawRecord,
            vaultKeyRef.current,
            locale
          );
          replaceLocalWorkspace(decoded);
          setLocked(false);
        } else {
          setLocked(true);
        }
        setReady(true);
        return;
      }

      const decoded = await decodeWorkspaceRecord(rawRecord, null, locale);
      replaceLocalWorkspace(decoded);
      setLocked(false);
      setReady(true);
    } catch (err) {
      const classified = classifyStorageError(err);
      if (classified.kind === "corrupt") {
        setCorruptRecovery(true);
        setStorageWarning(classified.message);
      } else {
        setStorageWarning(classified.message);
      }
      replaceLocalWorkspace(createEmptyWorkspace(locale));
      setReady(true);
    }
  }, [locale, replaceLocalWorkspace]);

  useEffect(() => {
    void hydrate();
    return () => {
      cancelSaveTimer();
      dbRef.current?.close();
      dbRef.current = null;
    };
  }, [cancelSaveTimer, hydrate]);

  // Multi-tab awareness via BroadcastChannel
  useEffect(() => {
    if (!tabIdRef.current) {
      tabIdRef.current = `tab-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
    }
    if (typeof BroadcastChannel === "undefined") return;
    const channel = new BroadcastChannel(JOURNAL_SYNC_CHANNEL);
    channelRef.current = channel;
    channel.onmessage = (event: MessageEvent) => {
      const msg = event.data as {
        type?: string;
        tabId?: string;
        revision?: number;
      } | null;
      if (!msg || msg.tabId === tabIdRef.current) return;
      if (msg.type === "workspace-updated" && (msg.revision ?? 0) > revisionRef.current) {
        setTabConflict(true);
      }
    };
    return () => {
      channel.close();
      channelRef.current = null;
    };
  }, []);

  const persistNow = useCallback(
    (request: WorkspaceSave): Promise<boolean> => {
      const previous = queuedSaveRef.current;
      if (previous?.request === request) return previous.result;

      setSaveStatus("saving");
      const db = dbRef.current;
      // Assign the revision when the write starts, after any earlier write settles.
      const result = (previous?.result ?? Promise.resolve()).then(async () => {
        try {
          const nextRev = await saveWorkspaceRecord({
            db,
            data: request.data,
            expectedRevision: revisionRef.current,
            vaultKey: request.vaultKey,
            forceOverwrite: request.forceOverwrite,
          });
          revisionRef.current = nextRev;
          if (pendingSaveRef.current === request) pendingSaveRef.current = null;
          if (queuedSaveRef.current?.request === request) {
            setSaveStatus(pendingSaveRef.current ? "saving" : "saved");
            setStorageWarning(null);
            setTabConflict(false);
          }
          broadcastUpdate(nextRev);
          return true;
        } catch (err) {
          const classified = classifyStorageError(err);
          if (
            queuedSaveRef.current?.request === request &&
            (pendingSaveRef.current === request || classified.kind === "conflict")
          ) {
            setSaveStatus("error");
            setStorageWarning(classified.message);
            if (classified.kind === "conflict") setTabConflict(true);
          }
          if (request.forceOverwrite && pendingSaveRef.current === request) {
            pendingSaveRef.current = null;
          }
          return false;
        } finally {
          if (queuedSaveRef.current?.request === request) queuedSaveRef.current = null;
        }
      });

      queuedSaveRef.current = { request, result };
      return result;
    },
    [broadcastUpdate]
  );

  const scheduleSave = useCallback(
    (nextData: JournalWorkspaceData, immediate = false) => {
      const request = { data: nextData, vaultKey: vaultKeyRef.current };
      pendingSaveRef.current = request;
      cancelSaveTimer();
      if (immediate) {
        void persistNow(request);
        return;
      }
      setSaveStatus("saving");
      saveTimerRef.current = setTimeout(() => {
        saveTimerRef.current = null;
        if (pendingSaveRef.current) {
          void persistNow(pendingSaveRef.current);
        }
      }, 650);
    },
    [cancelSaveTimer, persistNow]
  );

  const persistReplacement = useCallback(
    (data: JournalWorkspaceData) => {
      cancelSaveTimer();
      const request = { data, vaultKey: vaultKeyRef.current, forceOverwrite: true };
      pendingSaveRef.current = request;
      return persistNow(request);
    },
    [cancelSaveTimer, persistNow]
  );

  const discardScheduledSave = useCallback(async () => {
    cancelSaveTimer();
    pendingSaveRef.current = null;
    await queuedSaveRef.current?.result;
  }, [cancelSaveTimer]);

  // Flush pending autosave on pagehide / visibilitychange so refreshes don't drop edits
  useEffect(() => {
    const flushPending = () => {
      if (pendingSaveRef.current) {
        void persistNow(pendingSaveRef.current);
      }
    };
    const onVisibility = () => {
      if (document.visibilityState === "hidden") flushPending();
    };
    window.addEventListener("pagehide", flushPending);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("pagehide", flushPending);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [persistNow]);

  // Inactivity auto-lock when encrypted vault is active
  const lockVault = useCallback(() => {
    if (previewMode || !encryptionMeta?.enabled) return;
    if (pendingSaveRef.current) {
      void persistNow(pendingSaveRef.current);
    }
    vaultKeyRef.current = null;
    replaceLocalWorkspace(createEmptyWorkspace(locale));
    setLocked(true);
  }, [encryptionMeta, locale, persistNow, previewMode, replaceLocalWorkspace]);

  useEffect(() => {
    if (!encryptionMeta?.enabled || locked || previewMode) return;
    const minutes = workspace.preferences.autoLockMinutes;
    if (!minutes || minutes <= 0) return;

    let timer: ReturnType<typeof setTimeout> | null = null;
    const resetTimer = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        lockVault();
      }, minutes * 60_000);
    };

    const events: Array<keyof WindowEventMap> = [
      "pointerdown",
      "keydown",
      "scroll",
      "touchstart",
    ];
    for (const ev of events) window.addEventListener(ev, resetTimer, { passive: true });
    resetTimer();

    return () => {
      if (timer) clearTimeout(timer);
      for (const ev of events) window.removeEventListener(ev, resetTimer);
    };
  }, [
    encryptionMeta,
    locked,
    lockVault,
    previewMode,
    workspace.preferences.autoLockMinutes,
  ]);

  const updateWorkspace = useCallback(
    (
      updater: (prev: JournalWorkspaceData) => JournalWorkspaceData,
      options?: { immediate?: boolean }
    ) => {
      if (previewMode) {
        setPreviewWorkspace((prev) => (prev ? updater(prev) : prev));
        return;
      }
      const next = updater(localWorkspaceRef.current);
      replaceLocalWorkspace(next);
      scheduleSave(next, options?.immediate ?? false);
    },
    [previewMode, replaceLocalWorkspace, scheduleSave]
  );

  // Entry actions
  const upsertEntry = useCallback(
    (entry: JournalEntry, immediate = false) => {
      updateWorkspace(
        (prev) => {
          const exists = prev.entries.some((e) => e.id === entry.id);
          const entries = exists
            ? prev.entries.map((e) => (e.id === entry.id ? entry : e))
            : [entry, ...prev.entries];
          return {
            ...prev,
            entries,
            preferences: prev.preferences.onboardingDismissed
              ? prev.preferences
              : { ...prev.preferences, onboardingDismissed: true },
          };
        },
        { immediate }
      );
    },
    [updateWorkspace]
  );

  const softDeleteEntry = useCallback(
    (entryId: string) => {
      const deletedAt = new Date().toISOString();
      updateWorkspace(
        (prev) => ({
          ...prev,
          entries: prev.entries.map((e) => (e.id === entryId ? { ...e, deletedAt } : e)),
        }),
        { immediate: true }
      );
    },
    [updateWorkspace]
  );

  const restoreEntry = useCallback(
    (entryId: string) => {
      updateWorkspace(
        (prev) => ({
          ...prev,
          entries: prev.entries.map((e) =>
            e.id === entryId
              ? { ...e, deletedAt: null, updatedAt: new Date().toISOString() }
              : e
          ),
        }),
        { immediate: true }
      );
    },
    [updateWorkspace]
  );

  const permanentlyDeleteEntry = useCallback(
    (entryId: string) => {
      updateWorkspace(
        (prev) => ({
          ...prev,
          entries: prev.entries.filter((e) => e.id !== entryId),
        }),
        { immediate: true }
      );
    },
    [updateWorkspace]
  );

  const emptyTrash = useCallback(() => {
    updateWorkspace(
      (prev) => ({
        ...prev,
        entries: prev.entries.filter((e) => e.deletedAt === null),
      }),
      { immediate: true }
    );
  }, [updateWorkspace]);

  // Mood check-in actions
  const upsertMoodCheckIn = useCallback(
    (checkIn: MoodCheckIn) => {
      updateWorkspace(
        (prev) => {
          const exists = prev.moodCheckIns.some((c) => c.id === checkIn.id);
          const moodCheckIns = exists
            ? prev.moodCheckIns.map((c) => (c.id === checkIn.id ? checkIn : c))
            : [checkIn, ...prev.moodCheckIns];
          return {
            ...prev,
            moodCheckIns,
            preferences: prev.preferences.onboardingDismissed
              ? prev.preferences
              : { ...prev.preferences, onboardingDismissed: true },
          };
        },
        { immediate: true }
      );
    },
    [updateWorkspace]
  );

  const deleteMoodCheckIn = useCallback(
    (checkInId: string) => {
      updateWorkspace(
        (prev) => ({
          ...prev,
          moodCheckIns: prev.moodCheckIns.filter((c) => c.id !== checkInId),
        }),
        { immediate: true }
      );
    },
    [updateWorkspace]
  );

  // Template actions
  const upsertCustomTemplate = useCallback(
    (template: JournalTemplate) => {
      updateWorkspace(
        (prev) => {
          const exists = prev.customTemplates.some((t) => t.id === template.id);
          const customTemplates = exists
            ? prev.customTemplates.map((t) => (t.id === template.id ? template : t))
            : [template, ...prev.customTemplates];
          return { ...prev, customTemplates };
        },
        { immediate: true }
      );
    },
    [updateWorkspace]
  );

  const deleteCustomTemplate = useCallback(
    (templateId: string) => {
      updateWorkspace(
        (prev) => ({
          ...prev,
          customTemplates: prev.customTemplates.filter((t) => t.id !== templateId),
        }),
        { immediate: true }
      );
    },
    [updateWorkspace]
  );

  // Collection actions
  const upsertCollection = useCallback(
    (collection: JournalCollection) => {
      updateWorkspace(
        (prev) => {
          const exists = prev.collections.some((c) => c.id === collection.id);
          const collections = exists
            ? prev.collections.map((c) => (c.id === collection.id ? collection : c))
            : [...prev.collections, collection];
          return { ...prev, collections };
        },
        { immediate: true }
      );
    },
    [updateWorkspace]
  );

  const archiveCollection = useCallback(
    (collectionId: string, archived: boolean) => {
      updateWorkspace(
        (prev) => ({
          ...prev,
          collections: prev.collections.map((c) =>
            c.id === collectionId
              ? { ...c, archived, updatedAt: new Date().toISOString() }
              : c
          ),
        }),
        { immediate: true }
      );
    },
    [updateWorkspace]
  );

  const updatePreferences = useCallback(
    (patch: Partial<JournalPreferences>) => {
      updateWorkspace(
        (prev) => ({
          ...prev,
          preferences: { ...prev.preferences, ...patch },
        }),
        { immediate: true }
      );
    },
    [updateWorkspace]
  );

  // Vault actions
  const enableVault = useCallback(
    async (passphrase: string): Promise<{ ok: boolean; error?: string }> => {
      if (previewMode) return { ok: false };
      if (!webCryptoSupported) {
        return { ok: false, error: "Web Crypto API is unavailable in this browser." };
      }
      try {
        const { metadata, key } = await createVaultCredentials(passphrase);
        vaultKeyRef.current = key;
        await writeEncryptionMeta(dbRef.current, metadata);
        setEncryptionMeta(metadata);
        const saved = await persistReplacement(localWorkspaceRef.current);
        if (!saved) {
          return { ok: false, error: "Could not save encrypted vault to storage." };
        }
        return { ok: true };
      } catch (err) {
        return {
          ok: false,
          error: err instanceof Error ? err.message : "Failed to enable vault.",
        };
      }
    },
    [persistReplacement, previewMode, webCryptoSupported]
  );

  const unlockVault = useCallback(
    async (passphrase: string): Promise<boolean> => {
      if (previewMode) return false;
      if (!encryptionMeta?.enabled) return true;
      const key = await verifyAndUnlockVault(passphrase, encryptionMeta);
      if (!key) return false;
      try {
        const rawRecord = await readRawWorkspaceRecord(dbRef.current);
        vaultKeyRef.current = key;
        if (rawRecord) {
          revisionRef.current = rawRecord.revision;
          const decoded = await decodeWorkspaceRecord(rawRecord, key, locale);
          replaceLocalWorkspace(decoded);
        } else {
          replaceLocalWorkspace(createEmptyWorkspace(locale));
        }
        setLocked(false);
        return true;
      } catch {
        vaultKeyRef.current = null;
        return false;
      }
    },
    [encryptionMeta, locale, previewMode, replaceLocalWorkspace]
  );

  const disableVault = useCallback(
    async (currentPassphrase: string): Promise<{ ok: boolean; error?: string }> => {
      if (previewMode) return { ok: false };
      if (!encryptionMeta?.enabled) return { ok: true };
      const verified = await verifyAndUnlockVault(currentPassphrase, encryptionMeta);
      if (!verified) {
        return { ok: false, error: "Current passphrase is incorrect." };
      }
      vaultKeyRef.current = null;
      await writeEncryptionMeta(dbRef.current, null);
      setEncryptionMeta(null);
      const saved = await persistReplacement(localWorkspaceRef.current);
      return saved
        ? { ok: true }
        : { ok: false, error: "Failed to save unencrypted data." };
    },
    [encryptionMeta, persistReplacement, previewMode]
  );

  const changeVaultPassphrase = useCallback(
    async (
      currentPassphrase: string,
      newPassphrase: string
    ): Promise<{ ok: boolean; error?: string }> => {
      if (previewMode) return { ok: false };
      if (!encryptionMeta?.enabled) {
        return enableVault(newPassphrase);
      }
      const verified = await verifyAndUnlockVault(currentPassphrase, encryptionMeta);
      if (!verified) {
        return { ok: false, error: "Current passphrase is incorrect." };
      }
      return enableVault(newPassphrase);
    },
    [enableVault, encryptionMeta, previewMode]
  );

  // Backup preview & restore
  const inspectBackupFile = useCallback(
    (rawText: string): BackupPreviewSummary => {
      const envelope = parseBackupEnvelope(rawText);
      if (envelope.encrypted) {
        return {
          encrypted: true,
          exportedAt: envelope.exportedAt,
          schemaVersion: envelope.schemaVersion,
          entryCount: 0,
          checkInCount: 0,
          customTemplateCount: 0,
          collectionCount: 0,
          duplicateEntryIds: [],
          duplicateCheckInIds: [],
          rawBackup: envelope,
        };
      }
      const data = envelope.data!;
      const existingEntryIds = new Set(workspace.entries.map((e) => e.id));
      const existingCheckInIds = new Set(workspace.moodCheckIns.map((c) => c.id));
      return {
        encrypted: false,
        exportedAt: envelope.exportedAt,
        schemaVersion: envelope.schemaVersion,
        entryCount: data.entries.length,
        checkInCount: data.moodCheckIns.length,
        customTemplateCount: data.customTemplates.length,
        collectionCount: data.collections.length,
        duplicateEntryIds: data.entries
          .filter((e) => existingEntryIds.has(e.id))
          .map((e) => e.id),
        duplicateCheckInIds: data.moodCheckIns
          .filter((c) => existingCheckInIds.has(c.id))
          .map((c) => c.id),
        data,
        rawBackup: envelope,
      };
    },
    [workspace.entries, workspace.moodCheckIns]
  );

  const decryptBackupPreview = useCallback(
    async (
      rawBackup: JournalBackup,
      passphrase: string
    ): Promise<BackupPreviewSummary | null> => {
      if (
        !rawBackup.encrypted ||
        !rawBackup.encryption ||
        !rawBackup.iv ||
        !rawBackup.ciphertext
      ) {
        return null;
      }
      const key = await verifyAndUnlockVault(passphrase, rawBackup.encryption);
      if (!key) return null;
      const decrypted = await decryptJsonPayload<unknown>(
        rawBackup.ciphertext,
        rawBackup.iv,
        key
      );
      const data = restoreWorkspaceData(decrypted, locale);
      const existingEntryIds = new Set(workspace.entries.map((e) => e.id));
      const existingCheckInIds = new Set(workspace.moodCheckIns.map((c) => c.id));
      return {
        encrypted: true,
        exportedAt: rawBackup.exportedAt,
        schemaVersion: rawBackup.schemaVersion,
        entryCount: data.entries.length,
        checkInCount: data.moodCheckIns.length,
        customTemplateCount: data.customTemplates.length,
        collectionCount: data.collections.length,
        duplicateEntryIds: data.entries
          .filter((e) => existingEntryIds.has(e.id))
          .map((e) => e.id),
        duplicateCheckInIds: data.moodCheckIns
          .filter((c) => existingCheckInIds.has(c.id))
          .map((c) => c.id),
        data,
        rawBackup,
      };
    },
    [locale, workspace.entries, workspace.moodCheckIns]
  );

  const applyBackupRestore = useCallback(
    async (
      incoming: JournalWorkspaceData,
      mode: "merge" | "replace"
    ): Promise<boolean> => {
      if (previewMode) {
        setPreviewWorkspace((prev) => {
          if (!prev) return prev;
          return mode === "merge" ? mergeWorkspaceData(prev, incoming) : incoming;
        });
        return true;
      }
      const next =
        mode === "merge"
          ? mergeWorkspaceData(localWorkspaceRef.current, incoming)
          : incoming;
      const ok = await persistReplacement(next);
      if (ok) {
        replaceLocalWorkspace(next);
      }
      return ok;
    },
    [persistReplacement, previewMode, replaceLocalWorkspace]
  );

  const resetCorruptStorage = useCallback(async () => {
    if (previewMode) return;
    await discardScheduledSave();
    await clearAllJournalStorage(dbRef.current);
    vaultKeyRef.current = null;
    revisionRef.current = 0;
    setEncryptionMeta(null);
    setCorruptRecovery(false);
    setStorageWarning(null);
    const fresh = createEmptyWorkspace(locale);
    replaceLocalWorkspace(fresh);
    await persistReplacement(fresh);
  }, [
    discardScheduledSave,
    locale,
    persistReplacement,
    previewMode,
    replaceLocalWorkspace,
  ]);

  // Isolated Preview Mode (never touches persisted storage)
  const enterPreviewMode = useCallback(() => {
    setPreviewWorkspace((prev) => prev ?? buildIsolatedPreviewWorkspace(locale));
  }, [locale]);

  const exitPreviewMode = useCallback(() => {
    setPreviewWorkspace(null);
  }, []);

  const reloadFromStorage = useCallback(async () => {
    await discardScheduledSave();
    await hydrate();
    setSaveStatus("idle");
  }, [discardScheduledSave, hydrate]);

  const getActiveVaultKey = useCallback(
    () => (previewMode ? null : vaultKeyRef.current),
    [previewMode]
  );

  const builtInTemplates = useMemo(() => getBuiltInTemplates(locale), [locale]);
  const allTemplates = useMemo(
    () => [...builtInTemplates, ...workspace.customTemplates],
    [builtInTemplates, workspace.customTemplates]
  );

  return {
    ready,
    locked: locked && !previewMode,
    previewMode,
    workspace,
    encryptionMeta: previewMode ? null : encryptionMeta,
    saveStatus,
    storageWarning,
    tabConflict,
    corruptRecovery,
    usingFallbackStorage,
    webCryptoSupported,
    allTemplates,
    builtInTemplates,
    upsertEntry,
    softDeleteEntry,
    restoreEntry,
    permanentlyDeleteEntry,
    emptyTrash,
    upsertMoodCheckIn,
    deleteMoodCheckIn,
    upsertCustomTemplate,
    deleteCustomTemplate,
    upsertCollection,
    archiveCollection,
    updatePreferences,
    enableVault,
    unlockVault,
    lockVault,
    disableVault,
    changeVaultPassphrase,
    inspectBackupFile,
    decryptBackupPreview,
    applyBackupRestore,
    resetCorruptStorage,
    enterPreviewMode,
    exitPreviewMode,
    reloadFromStorage,
    getActiveVaultKey,
    forceSaveNow: () =>
      previewMode ? Promise.resolve(true) : persistReplacement(localWorkspaceRef.current),
  };
}

export type JournalStore = ReturnType<typeof useJournalStore>;
