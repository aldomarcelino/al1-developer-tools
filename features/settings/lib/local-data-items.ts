import { extractNoteTitle, loadNotes, persistNotes } from "@/lib/notes/notes";

export type LocalDataItem = {
  id: string;
  title: string;
  kind?: "project" | "brandKit";
  updatedAt?: number;
};

export type ItemCollection = {
  list: () => LocalDataItem[] | Promise<LocalDataItem[]>;
  deleteItems: (ids: ReadonlySet<string>) => void | Promise<void>;
};

export const noteItems: ItemCollection = {
  list() {
    return loadNotes(localStorage).notes.map((note) => ({
      id: note.id,
      title: extractNoteTitle(note.content, note.title),
      updatedAt: note.updatedAt,
    }));
  },
  deleteItems(ids) {
    const { notes, folders, raw } = loadNotes(localStorage);
    const remaining = notes.filter(({ id }) => !ids.has(id));
    if (remaining.length !== notes.length)
      persistNotes(localStorage, remaining, raw, folders);
  },
};

export function savedArrayItems(key: string, titleField: string): ItemCollection {
  function read() {
    const raw = localStorage.getItem(key);
    const records: unknown = raw === null ? [] : JSON.parse(raw);
    if (!Array.isArray(records)) throw new Error("Invalid saved items");

    const byId = new Map<string, LocalDataItem>();
    for (const entry of records) {
      if (!entry || typeof entry.id !== "string" || !entry.id) continue;
      if (byId.has(entry.id)) throw new Error("Duplicate saved item ID");

      const timestamp = itemTimestamp(entry.updatedAt ?? entry.timestamp);
      byId.set(entry.id, {
        id: entry.id,
        title: typeof entry[titleField] === "string" ? entry[titleField].trim() : "",
        updatedAt: timestamp,
      });
    }
    return { records, byId };
  }

  return {
    list: () => [...read().byId.values()],
    deleteItems(ids) {
      const { records, byId } = read();
      const remaining = records.filter(
        (entry) => !byId.has(entry?.id) || !ids.has(entry.id)
      );
      if (remaining.length === records.length) return;
      if (remaining.length) localStorage.setItem(key, JSON.stringify(remaining));
      else localStorage.removeItem(key);
    },
  };
}

export function itemTimestamp(value: unknown): number | undefined {
  const time = typeof value === "string" ? Date.parse(value) : value;
  return typeof time === "number" && Number.isFinite(time) && Math.abs(time) <= 8.64e15
    ? time
    : undefined;
}
