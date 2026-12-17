import type { Locale } from "@/lib/i18n/config";
import type {
  EncryptionMetadata,
  JournalWorkspaceData,
  StoredWorkspaceRecord,
} from "../types";
import { decryptJsonPayload, encryptJsonPayload } from "./crypto";
import { restoreWorkspaceData } from "./model";

const DB_NAME = "ramupod-journal-studio";
const DB_VERSION = 1;
const STORE_WORKSPACE = "workspace";
const STORE_META = "meta";
const WORKSPACE_KEY = "current";
const ENCRYPTION_META_KEY = "encryption";
const LS_FALLBACK_KEY = "ramupod:personal-journal-studio:fallback:v1";
const LS_META_FALLBACK_KEY = "ramupod:personal-journal-studio:meta:v1";
export const JOURNAL_SYNC_CHANNEL = "ramupod-journal-studio-sync-v1";

export type StorageErrorKind =
  "quota" | "corrupt" | "conflict" | "unavailable" | "crypto" | "unknown";

export class JournalStorageError extends Error {
  readonly kind: StorageErrorKind;
  constructor(kind: StorageErrorKind, message: string) {
    super(message);
    this.name = "JournalStorageError";
    this.kind = kind;
  }
}

export function classifyStorageError(error: unknown): JournalStorageError {
  if (error instanceof JournalStorageError) return error;
  if (error instanceof DOMException) {
    if (
      error.name === "QuotaExceededError" ||
      error.name === "NS_ERROR_DOM_QUOTA_REACHED"
    ) {
      return new JournalStorageError(
        "quota",
        "Browser storage is full. Export a backup and remove large attachments or unused data."
      );
    }
    if (error.name === "SecurityError" || error.name === "InvalidStateError") {
      return new JournalStorageError(
        "unavailable",
        "Browser storage is restricted in this browsing mode."
      );
    }
  }
  const msg = error instanceof Error ? error.message : "Storage error";
  if (msg === "conflict") {
    return new JournalStorageError(
      "conflict",
      "Your journal was updated in another tab. Reload to stay in sync."
    );
  }
  return new JournalStorageError("unknown", msg);
}

export function openJournalDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new JournalStorageError("unavailable", "IndexedDB is unavailable."));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_WORKSPACE)) {
        db.createObjectStore(STORE_WORKSPACE);
      }
      if (!db.objectStoreNames.contains(STORE_META)) {
        db.createObjectStore(STORE_META);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(classifyStorageError(request.error));
    request.onblocked = () =>
      reject(
        new JournalStorageError(
          "unavailable",
          "Storage upgrade is blocked by another tab."
        )
      );
  });
}

export async function readEncryptionMeta(
  db?: IDBDatabase | null
): Promise<EncryptionMetadata | null> {
  if (db) {
    const record = await new Promise<EncryptionMetadata | null>((resolve, reject) => {
      const req = db
        .transaction(STORE_META)
        .objectStore(STORE_META)
        .get(ENCRYPTION_META_KEY);
      req.onsuccess = () =>
        resolve((req.result as EncryptionMetadata | undefined) ?? null);
      req.onerror = () => reject(classifyStorageError(req.error));
    });
    if (record) return record;
  }
  try {
    if (typeof localStorage === "undefined") return null;
    const raw = localStorage.getItem(LS_META_FALLBACK_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as EncryptionMetadata;
  } catch {
    return null;
  }
}

export async function writeEncryptionMeta(
  db: IDBDatabase | null,
  meta: EncryptionMetadata | null
): Promise<void> {
  if (db) {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_META, "readwrite");
      const store = tx.objectStore(STORE_META);
      if (meta) {
        store.put(meta, ENCRYPTION_META_KEY);
      } else {
        store.delete(ENCRYPTION_META_KEY);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(classifyStorageError(tx.error));
      tx.onabort = () => reject(classifyStorageError(tx.error));
    });
  }
  try {
    if (typeof localStorage === "undefined") return;
    if (meta) {
      localStorage.setItem(LS_META_FALLBACK_KEY, JSON.stringify(meta));
    } else {
      localStorage.removeItem(LS_META_FALLBACK_KEY);
    }
  } catch {
    // Ignore fallback quota failures
  }
}

export async function readRawWorkspaceRecord(
  db?: IDBDatabase | null
): Promise<StoredWorkspaceRecord | null> {
  if (db) {
    const record = await new Promise<StoredWorkspaceRecord | null>((resolve, reject) => {
      const req = db
        .transaction(STORE_WORKSPACE)
        .objectStore(STORE_WORKSPACE)
        .get(WORKSPACE_KEY);
      req.onsuccess = () =>
        resolve((req.result as StoredWorkspaceRecord | undefined) ?? null);
      req.onerror = () => reject(classifyStorageError(req.error));
    });
    if (record) return record;
  }

  try {
    if (typeof localStorage === "undefined") return null;
    const raw = localStorage.getItem(LS_FALLBACK_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as StoredWorkspaceRecord;
  } catch {
    throw new JournalStorageError(
      "corrupt",
      "Saved local journal record could not be parsed."
    );
  }
}

export async function decodeWorkspaceRecord(
  record: StoredWorkspaceRecord,
  key: CryptoKey | null,
  locale: Locale
): Promise<JournalWorkspaceData> {
  if (record.encrypted) {
    if (!key || !record.iv || !record.ciphertext) {
      throw new JournalStorageError("crypto", "Vault is locked.");
    }
    try {
      const decrypted = await decryptJsonPayload<unknown>(
        record.ciphertext,
        record.iv,
        key
      );
      return restoreWorkspaceData(decrypted, locale);
    } catch {
      throw new JournalStorageError("crypto", "Failed to decrypt journal workspace.");
    }
  }
  if (!record.data) {
    throw new JournalStorageError(
      "corrupt",
      "Saved journal record is missing workspace data."
    );
  }
  try {
    return restoreWorkspaceData(record.data, locale);
  } catch {
    throw new JournalStorageError("corrupt", "Saved journal record appears corrupted.");
  }
}

export async function saveWorkspaceRecord(params: {
  db: IDBDatabase | null;
  data: JournalWorkspaceData;
  expectedRevision: number;
  vaultKey: CryptoKey | null;
  forceOverwrite?: boolean;
}): Promise<number> {
  const { db, data, expectedRevision, vaultKey, forceOverwrite = false } = params;
  const nextRevision = expectedRevision + 1;

  let record: StoredWorkspaceRecord;
  if (vaultKey) {
    const encrypted = await encryptJsonPayload(data, vaultKey);
    record = {
      revision: nextRevision,
      encrypted: true,
      iv: encrypted.iv,
      ciphertext: encrypted.ciphertext,
      updatedAt: new Date().toISOString(),
    };
  } else {
    record = {
      revision: nextRevision,
      encrypted: false,
      data,
      updatedAt: new Date().toISOString(),
    };
  }

  if (db) {
    const savedRevision = await new Promise<number>((resolve, reject) => {
      const tx = db.transaction(STORE_WORKSPACE, "readwrite");
      const store = tx.objectStore(STORE_WORKSPACE);
      const readReq = store.get(WORKSPACE_KEY);
      let conflict = false;
      let finalRevision = nextRevision;

      readReq.onsuccess = () => {
        const existing = readReq.result as StoredWorkspaceRecord | undefined;
        const currentRev =
          existing && Number.isSafeInteger(existing.revision) ? existing.revision : 0;
        if (!forceOverwrite && currentRev !== expectedRevision) {
          conflict = true;
          tx.abort();
          return;
        }
        if (forceOverwrite) {
          finalRevision = Math.max(nextRevision, currentRev + 1);
          record.revision = finalRevision;
        }
        store.put(record, WORKSPACE_KEY);
      };

      tx.oncomplete = () => resolve(finalRevision);
      tx.onabort = () =>
        reject(
          conflict
            ? new JournalStorageError(
                "conflict",
                "Your journal was updated in another tab. Reload to stay in sync."
              )
            : classifyStorageError(tx.error)
        );
      tx.onerror = () => reject(classifyStorageError(tx.error));
    });

    // Mirror compact fallback only when under ~2 MB so localStorage stays healthy
    writeFallbackSafely(record);
    return savedRevision;
  }

  // Fallback-only mode when IndexedDB is unavailable
  const written = writeFallbackSafely(record);
  if (!written) {
    throw new JournalStorageError(
      "quota",
      "Unable to save journal in browser storage. Try exporting a backup."
    );
  }
  return nextRevision;
}

function writeFallbackSafely(record: StoredWorkspaceRecord): boolean {
  try {
    if (typeof localStorage === "undefined") return false;
    const serialized = JSON.stringify(record);
    if (serialized.length > 2_400_000) return false;
    localStorage.setItem(LS_FALLBACK_KEY, serialized);
    return true;
  } catch {
    return false;
  }
}

export async function clearAllJournalStorage(db: IDBDatabase | null): Promise<void> {
  if (db) {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction([STORE_WORKSPACE, STORE_META], "readwrite");
      tx.objectStore(STORE_WORKSPACE).clear();
      tx.objectStore(STORE_META).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(classifyStorageError(tx.error));
    });
  }
  try {
    if (typeof localStorage !== "undefined") {
      localStorage.removeItem(LS_FALLBACK_KEY);
      localStorage.removeItem(LS_META_FALLBACK_KEY);
    }
  } catch {
    // Ignore
  }
}
