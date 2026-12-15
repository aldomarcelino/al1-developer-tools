import {
  deletePlannerTasks,
  deleteTrackerApplications,
} from "@/lib/browser/delete-workspace-items";
import {
  deleteStoreItems,
  readRecord,
  readStoreItems,
  updateRecord,
  type RecordLocation,
} from "./indexed-db";
import {
  itemTimestamp,
  type ItemCollection,
  type LocalDataItem,
} from "./local-data-items";

type Document = Record<string, unknown>;
type ItemList = {
  field: string;
  title: (entry: Document) => unknown;
  remove?: (data: Document, ids: ReadonlySet<string>) => Document;
};

function object(value: unknown): Document | undefined {
  if (value && typeof value === "object" && !Array.isArray(value))
    return value as Document;
}

function records(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function listItems(entries: unknown[], title: ItemList["title"]): LocalDataItem[] {
  const items = new Map<string, LocalDataItem>();
  for (const value of entries) {
    const entry = object(value);
    if (!entry || typeof entry.id !== "string" || !entry.id) continue;
    if (items.has(entry.id)) throw new Error("Duplicate saved item ID");
    const name = title(entry);
    items.set(entry.id, {
      id: entry.id,
      title: typeof name === "string" ? name.trim() : "",
      updatedAt: itemTimestamp(entry.updatedAt ?? entry.updated ?? entry.timestamp),
    });
  }
  return [...items.values()];
}

function readLocal(key: string) {
  const raw = localStorage.getItem(key);
  return raw === null ? undefined : JSON.parse(raw);
}

function workspace(value: unknown, field: string): Document {
  const data = object(value);
  if (!data || !Array.isArray(data[field]))
    throw new Error("Invalid workspace item list");
  return data;
}

export function workspaceItems(
  source: { local?: string; record?: RecordLocation },
  list: ItemList
): ItemCollection {
  function items(value: unknown) {
    if (value === undefined) return [];
    return listItems(records(workspace(value, list.field)[list.field]), list.title);
  }

  function remove(value: unknown, ids: ReadonlySet<string>) {
    if (value === undefined) return value;
    const data = workspace(value, list.field);
    const previous = records(data[list.field]);
    listItems(previous, list.title);
    const remaining = previous.filter(
      (entry) => !ids.has(String(object(entry)?.id ?? ""))
    );
    if (remaining.length === previous.length) return value;
    return list.remove?.(data, ids) ?? { ...data, [list.field]: remaining };
  }

  return {
    async list() {
      const [primary, fallback] = await Promise.allSettled([
        (async () => {
          if (!source.record) return [];
          const value = await readRecord(source.record);
          return items(
            source.record.revisioned && value !== undefined ? object(value)?.data : value
          );
        })(),
        (async () => (source.local ? items(readLocal(source.local)) : []))(),
      ]);
      const primaryItems = primary.status === "fulfilled" ? primary.value : [];
      const fallbackItems = fallback.status === "fulfilled" ? fallback.value : [];
      if (primaryItems.length + fallbackItems.length === 0) {
        if (primary.status === "rejected") throw primary.reason;
        if (fallback.status === "rejected") throw fallback.reason;
      }
      return [
        ...new Map(
          [...fallbackItems, ...primaryItems].map((item) => [item.id, item])
        ).values(),
      ];
    },

    async deleteItems(ids) {
      const primary = source.record;
      if (primary) {
        await updateRecord(primary, (value) => {
          if (!primary.revisioned || value === undefined) return remove(value, ids);
          const entry = object(value);
          const revision = entry?.revision;
          if (
            typeof revision !== "number" ||
            !Number.isSafeInteger(revision) ||
            revision < 1
          ) {
            throw new Error("Invalid workspace revision");
          }
          const data = remove(entry?.data, ids);
          return data === entry?.data
            ? value
            : { ...entry, data, revision: revision + 1 };
        });
      }

      if (source.local) {
        const value = readLocal(source.local);
        const next = remove(value, ids);
        if (next !== value) localStorage.setItem(source.local, JSON.stringify(next));
      }
    },
  };
}

export const plannerTasks: ItemList = {
  field: "tasks",
  title: (entry) => entry.title,
  remove: (data, ids) => deletePlannerTasks({ ...data, tasks: data.tasks }, ids),
};

export const trackerApplications: ItemList = {
  field: "applications",
  title: ({ jobTitle, companyName }) =>
    [jobTitle, companyName]
      .filter((value) => typeof value === "string" && value.trim())
      .join(" · "),
  remove: (data, ids) =>
    deleteTrackerApplications({ ...data, applications: data.applications }, ids),
};

export const habitItems: ItemList = {
  field: "habits",
  title: (entry) => entry.name,
  remove: (data, ids) => ({
    ...data,
    habits: records(data.habits).filter(
      (entry) => !ids.has(String(object(entry)?.id ?? ""))
    ),
    records: Object.fromEntries(
      Object.entries(object(data.records) ?? {}).filter(([id]) => !ids.has(id))
    ),
    challenges: records(data.challenges)
      .map((value) => {
        const challenge = object(value);
        if (!challenge || !Array.isArray(challenge.habits)) return value;
        const habits = challenge.habits.filter((id: string) => !ids.has(id));
        return habits.length ? { ...challenge, habits } : null;
      })
      .filter((challenge) => challenge !== null),
  }),
};

export const flashcardDecks: ItemList = {
  field: "decks",
  title: (entry) => entry.title,
  remove: (data, ids) => {
    const result = { ...data };
    for (const field of ["decks", "cards", "reviewItems", "reviewLogs"]) {
      if (!Array.isArray(data[field])) continue;
      const property = field === "decks" ? "id" : "deckId";
      result[field] = data[field].filter(
        (entry: unknown) => !ids.has(String(object(entry)?.[property] ?? ""))
      );
    }
    if (Array.isArray(data.examPlans)) {
      result.examPlans = data.examPlans.map((value: unknown) => {
        const plan = object(value);
        if (!plan || !Array.isArray(plan.deckIds)) return value;
        return { ...plan, deckIds: plan.deckIds.filter((id: string) => !ids.has(id)) };
      });
    }
    return result;
  },
};

export function namedDocuments(
  field: string,
  activeField: string,
  title: ItemList["title"]
): ItemList {
  return {
    field,
    title,
    remove(data, ids) {
      const remaining = records(data[field]).filter(
        (entry) => !ids.has(String(object(entry)?.id ?? ""))
      );
      const current = data[activeField];
      const remainingIds = remaining.map((entry) => object(entry)?.id);
      const active = remainingIds.includes(current)
        ? current
        : (remainingIds.find((id) => typeof id === "string") ?? "");
      return { ...data, [field]: remaining, [activeField]: active };
    },
  };
}

export const classSchedules = namedDocuments(
  "schedules",
  "activeId",
  (entry) => object(entry.settings)?.name
);

export function indexedCollections(
  database: string,
  stores: Readonly<Record<string, NonNullable<LocalDataItem["kind"]>>>
): ItemCollection {
  return {
    async list() {
      const lists = await Promise.all(
        Object.entries(stores).map(async ([store, kind]) =>
          listItems(
            (await readStoreItems({ database, store })) ?? [],
            (entry) => entry.name
          ).map((item) => ({ ...item, id: `${store}:${item.id}`, kind }))
        )
      );
      return lists.flat();
    },
    async deleteItems(ids) {
      // A project and a brand kit may share an ID, so keep their store names in the selection.
      const byStore = new Map<string, string[]>();
      for (const selection of ids) {
        const separator = selection.indexOf(":");
        const store = selection.slice(0, separator);
        if (!Object.hasOwn(stores, store)) continue;
        const id = selection.slice(separator + 1);
        const existing = byStore.get(store);
        if (existing) existing.push(id);
        else byStore.set(store, [id]);
      }
      await deleteStoreItems(database, byStore);
    },
  };
}
