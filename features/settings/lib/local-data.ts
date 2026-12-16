import {
  FAVORITE_TOOLS_KEY,
  KEEP_FILE_COPIES_KEY,
  RECENT_FILES_DATA_KEY,
  RECENT_FILES_ENABLED_KEY,
  RECENT_TOOLS_KEY,
  SETTINGS_CHANGE_EVENT,
  THEME_STORAGE_KEY,
} from "@/lib/browser/settings";
import {
  LOCALE_COOKIE_NAME,
  LOCALE_RESET_EVENT,
  LOCALE_STORAGE_KEY,
} from "@/lib/i18n/config";

import { NOTES_STORAGE_KEY } from "@/lib/notes/notes";
import {
  COVER_LETTER_DOCUMENTS_KEY,
  COVER_LETTER_PROFILE_KEY,
  CV_DRAFT_KEY,
  CV_STUDIO_KEY,
  SALARY_SESSIONS_KEY,
  SUBTITLE_PROJECTS_KEY,
} from "@/lib/browser/tool-storage-keys";
import { notifyWorkspaceItemDeletion } from "@/lib/browser/workspace-item-deletions";
import { accessDatabase, type Database } from "./indexed-db";
import {
  noteItems,
  savedArrayItems,
  type LocalDataItem,
  type ItemCollection,
} from "./local-data-items";

import {
  classSchedules,
  flashcardDecks,
  habitItems,
  indexedCollections,
  namedDocuments,
  plannerTasks,
  trackerApplications,
  workspaceItems,
} from "./workspace-items";

const citationData = {
  local: "ramupod-citations-fallback-v1",
  record: { database: "ramupod-citations-v1", store: "store", key: "projects" },
};
const flashcardData = {
  local: "ramupod-flashcards-fallback-v1",
  record: { database: "ramupod-flashcards-v1", store: "store", key: "root" },
};
const habitData = {
  record: {
    database: "ramupod-habit-tracker",
    store: "workspace",
    key: "current",
    revisioned: true,
  },
};
const trackerData = {
  local: "ramupod:job-application-tracker:v1",
  record: { database: "ramupod-job-tracker", store: "workspace", key: "state" },
};
const plannerData = {
  local: "ramupod-planner-fallback-v1",
  record: {
    database: "ramupod-planner",
    store: "workspace",
    key: "current",
    revisioned: true,
  },
};
const carouselDatabase = "ramupod-carousel";
const carouselStores = { projects: "project", kits: "brandKit" } as const;
const scheduleStorageKey = "ramupod-class-schedules-v1";
const submissionStorageKey = "ramupod-document-submission-v1";
const researchStorageKey = "ramupod-research-manager-v1";
const scientificHistoryKey = "ramupod_calc_history";
const gpaStorageKey = "ramupod-gpa-ipk-simulator-v1";
const costStorageKey = "ramupod-real-cost-v1";
const graphingStorageKey = "ramupod-graphing-workspace-v1";
const teleprompterStorageKey = "ramupod-teleprompter-v1";

type PreferenceGroup =
  | "recentFiles"
  | "recentTools"
  | "favoriteTools"
  | "theme"
  | "language"
  | "filePreferences"
  | "timeTools"
  | "studentDashboard";

type LocalDataGroup = {
  id: string;
  keys?: readonly string[];
  keyPrefix?: string;
  database?: Database;
  items?: ItemCollection;
  itemDeletionNote?: "planner" | "tracker" | "flashcards" | "habits";
} & ({ label: PreferenceGroup } | { tool: string });

// Include each tool's current and fallback storage in the same group.
export const localDataGroups: readonly LocalDataGroup[] = [
  { id: "recent-files", label: "recentFiles", keys: [RECENT_FILES_DATA_KEY] },
  { id: "recent-tools", label: "recentTools", keys: [RECENT_TOOLS_KEY] },
  { id: "favorite-tools", label: "favoriteTools", keys: [FAVORITE_TOOLS_KEY] },
  { id: "theme", label: "theme", keys: [THEME_STORAGE_KEY] },
  { id: "language", label: "language", keys: [LOCALE_STORAGE_KEY] },
  {
    id: "file-preferences",
    label: "filePreferences",
    keys: [RECENT_FILES_ENABLED_KEY, KEEP_FILE_COPIES_KEY],
  },
  { id: "notes", tool: "notes", keys: [NOTES_STORAGE_KEY], items: noteItems },
  {
    id: "barcode",
    tool: "barcode-generator",
    keys: ["ramupod-barcode-prefs"],
  },
  {
    id: "citations",
    tool: "citation-generator",
    keys: [citationData.local],
    database: { name: citationData.record.database, stores: [citationData.record.store] },
    items: workspaceItems(
      citationData,
      namedDocuments("projects", "activeProjectId", (entry) => entry.name)
    ),
  },
  {
    id: "class-schedules",
    tool: "class-schedule-maker",
    keys: [scheduleStorageKey],
    items: workspaceItems({ local: scheduleStorageKey }, classSchedules),
  },
  {
    id: "cover-letter",
    tool: "cover-letter-builder",
    keys: [COVER_LETTER_DOCUMENTS_KEY, COVER_LETTER_PROFILE_KEY],
    items: savedArrayItems(COVER_LETTER_DOCUMENTS_KEY, "title"),
  },
  {
    id: "cv-builder",
    tool: "cv-builder",
    keys: [CV_DRAFT_KEY, CV_STUDIO_KEY],
    items: savedArrayItems(CV_STUDIO_KEY, "title"),
  },
  {
    id: "database-schema",
    tool: "database-schema-designer",
    keys: ["ramupod_db_schema_designer_v1"],
  },
  {
    id: "document-submission",
    tool: "document-submission-assistant",
    keys: [submissionStorageKey],
    items: workspaceItems(
      { local: submissionStorageKey },
      namedDocuments("projects", "activeProjectId", (entry) => entry.title)
    ),
  },
  {
    id: "flashcards",
    tool: "flashcard-maker",
    keys: [flashcardData.local],
    database: {
      name: flashcardData.record.database,
      stores: [flashcardData.record.store],
    },
    items: workspaceItems(flashcardData, flashcardDecks),
    itemDeletionNote: "flashcards",
  },
  {
    id: "gpa",
    tool: "gpa-ipk-simulator",
    keys: [gpaStorageKey],
    items: workspaceItems(
      { local: gpaStorageKey },
      namedDocuments("profiles", "activeProfileId", (entry) => entry.name)
    ),
  },
  {
    id: "graduation",
    tool: "graduation-thesis-planner",
    keys: ["ramupod:graduation-planner:v1"],
  },
  {
    id: "graphing",
    tool: "graphing-calculator",
    keys: [graphingStorageKey],
    items: workspaceItems(
      { local: graphingStorageKey },
      { field: "expressions", title: (entry) => entry.raw }
    ),
  },
  {
    id: "habits",
    tool: "habit-tracker",
    database: { name: habitData.record.database, stores: [habitData.record.store] },
    items: workspaceItems(habitData, habitItems),
    itemDeletionNote: "habits",
  },
  {
    id: "holiday-leave",
    tool: "holiday-leave-planner",
    keys: ["ramupod-holiday-leave-planner-v1"],
  },
  {
    id: "job-applications",
    tool: "job-application-tracker",
    keys: [trackerData.local],
    database: { name: trackerData.record.database, stores: [trackerData.record.store] },
    items: workspaceItems(trackerData, trackerApplications),
    itemDeletionNote: "tracker",
  },
  {
    id: "linkedin-carousel",
    tool: "linkedin-carousel-maker",
    keys: ["ramupod-carousel-favorite", "ramupod-carousel-recent"],
    database: { name: carouselDatabase, stores: Object.keys(carouselStores) },
    items: indexedCollections(carouselDatabase, carouselStores),
  },
  {
    id: "planner",
    tool: "planner",
    keys: [plannerData.local],
    database: { name: plannerData.record.database, stores: [plannerData.record.store] },
    items: workspaceItems(plannerData, plannerTasks),
    itemDeletionNote: "planner",
  },
  {
    id: "api-client",
    tool: "api-client",
    keys: ["ramupod.api-client.history.v1"],
  },
  {
    id: "real-cost",
    tool: "real-cost-calculator",
    keys: [costStorageKey],
    items: workspaceItems(
      { local: costStorageKey },
      namedDocuments("scenarios", "activeId", (entry) => entry.name)
    ),
  },
  {
    id: "research",
    tool: "research-citation-manager",
    keys: [researchStorageKey],
    items: workspaceItems(
      { local: researchStorageKey },
      namedDocuments("projects", "activeProjectId", (entry) => entry.title)
    ),
    database: { name: "ramupod-research-pdfs", stores: ["attachments"] },
  },
  {
    id: "salary",
    tool: "salary-offer-comparator",
    keys: [SALARY_SESSIONS_KEY],
    items: savedArrayItems(SALARY_SESSIONS_KEY, "name"),
  },
  {
    id: "scientific",
    tool: "scientific-calculator",
    keys: [scientificHistoryKey],
    items: savedArrayItems(scientificHistoryKey, "expression"),
  },
  {
    id: "student-dashboard",
    label: "studentDashboard",
    keys: ["ramupod-student-dashboard-prefs-v1"],
  },
  {
    id: "subtitle",
    tool: "subtitle-studio",
    keys: [SUBTITLE_PROJECTS_KEY],
    items: savedArrayItems(SUBTITLE_PROJECTS_KEY, "name"),
  },
  {
    id: "teleprompter",
    tool: "teleprompter",
    keys: [teleprompterStorageKey],
    items: workspaceItems(
      { local: teleprompterStorageKey },
      namedDocuments("scripts", "activeScriptId", (entry) => entry.title)
    ),
  },
  {
    id: "time-tools",
    label: "timeTools",
    keys: ["ramupod-time-tools-v1"],
    keyPrefix: "ramupod-time-claim-",
  },
  { id: "video-studio", tool: "video-studio", keys: ["ramupod_video_studio_project_v1"] },
];

function groupKeys(group: LocalDataGroup): string[] {
  const keys = [...(group.keys ?? [])];
  const { keyPrefix } = group;
  if (keyPrefix) {
    for (let index = 0; index < localStorage.length; index += 1) {
      const key = localStorage.key(index);
      if (key?.startsWith(keyPrefix)) keys.push(key);
    }
  }
  return keys;
}

function hasLocaleCookie() {
  return document.cookie
    .split(";")
    .some((part) => part.trim().startsWith(`${LOCALE_COOKIE_NAME}=`));
}

export type LocalDataEntry = {
  group: LocalDataGroup;
  status: "saved" | "unavailable";
  items?: LocalDataItem[];
};

export type LocalDataSelection = {
  group: LocalDataGroup;
  items?: LocalDataItem[];
};

export async function listLocalData(): Promise<LocalDataEntry[]> {
  const entries = await Promise.all(
    localDataGroups.map(async (group): Promise<LocalDataEntry | null> => {
      try {
        const saved =
          (group.id === "language" && hasLocaleCookie()) ||
          groupKeys(group).some((key) => localStorage.getItem(key) !== null) ||
          (group.database && (await accessDatabase(group.database, "count")));
        if (!saved) return null;
        const items = await group.items?.list();
        if (group.id === "notes" && items?.length === 0) return null;
        return { group, status: "saved", items };
      } catch {
        return { group, status: "unavailable" };
      }
    })
  );
  return entries.filter((entry): entry is LocalDataEntry => entry !== null);
}

export async function deleteLocalData(selections: readonly LocalDataSelection[]) {
  const results = await Promise.allSettled(
    selections.map(async ({ group, items }) => {
      if (items) {
        if (!group.items) throw new Error("Item deletion unavailable");
        const ids = new Set(items.map(({ id }) => id));
        await group.items.deleteItems(ids);
        notifyWorkspaceItemDeletion(group.id, ids);
        return;
      }

      // Keep the local fallback if deleting the primary store fails.
      if (group.database) await accessDatabase(group.database, "clear");
      for (const key of groupKeys(group)) localStorage.removeItem(key);

      if (group.id === "language") {
        document.cookie = `${LOCALE_COOKIE_NAME}=; path=/; max-age=0; SameSite=Lax`;
        if (hasLocaleCookie()) throw new Error("Language cookie could not be removed");
        window.dispatchEvent(new Event(LOCALE_RESET_EVENT));
      }
    })
  );
  window.dispatchEvent(new CustomEvent(SETTINGS_CHANGE_EVENT));
  return selections.filter((_, index) => results[index].status === "rejected");
}
