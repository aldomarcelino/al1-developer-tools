import type { Locale } from "../../../lib/i18n/config.ts";
import type { NoteRichDocument } from "../../../lib/notes/note-rich-text.ts";
import {
  BRAND_ACCENTS,
  COLLECTION_ICONS,
  JOURNAL_SCHEMA_VERSION,
  MOOD_IDS,
  SECONDARY_EMOTION_IDS,
  TEMPLATE_ICONS,
  type BrandAccent,
  type CollectionIconId,
  type JournalAttachment,
  type JournalBackup,
  type JournalCollection,
  type JournalEntry,
  type JournalPreferences,
  type JournalTemplate,
  type JournalWorkspaceData,
  type MoodCheckIn,
  type MoodId,
  type PixelGridStyle,
  type SecondaryEmotionId,
  type TemplateCategory,
  type TemplateIconId,
} from "../types/index.ts";
import { currentTimeKey, isValidDateKey, isValidTimeKey, todayDateKey } from "./dates.ts";
import {
  countWordsAndChars,
  emptyRichDocument,
  extractPlainText,
  safeValidateRichDocument,
} from "./rich-text.ts";
import { createDefaultCollections } from "./templates.ts";

const MOOD_SET = new Set<string>(MOOD_IDS);
const EMOTION_SET = new Set<string>(SECONDARY_EMOTION_IDS);
const ACCENT_SET = new Set<string>(BRAND_ACCENTS);
const TEMPLATE_ICON_SET = new Set<string>(TEMPLATE_ICONS);
const COLLECTION_ICON_SET = new Set<string>(COLLECTION_ICONS);
const GRID_STYLE_SET = new Set<string>(["classic", "rounded", "mosaic"]);
const TEMPLATE_CATEGORY_SET = new Set<string>([
  "daily",
  "reflection",
  "gratitude",
  "study",
  "career",
  "creative",
  "custom",
]);

export function createId(prefix: string): string {
  if (typeof globalThis.crypto?.randomUUID === "function") {
    return `${prefix}-${globalThis.crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function createDefaultPreferences(): JournalPreferences {
  return {
    hideContentPreviews: false,
    showMascot: true,
    defaultCollectionId: null,
    backupReminderDays: 14,
    lastBackupAt: null,
    autoLockMinutes: 15,
    skipMoodTracking: false,
    onboardingDismissed: false,
    pixelGridStyle: "mosaic",
    weekStartsOn: 1,
    editorWidth: "comfortable",
  };
}

export function createEmptyWorkspace(locale: Locale = "en"): JournalWorkspaceData {
  return {
    schemaVersion: JOURNAL_SCHEMA_VERSION,
    entries: [],
    moodCheckIns: [],
    customTemplates: [],
    collections: createDefaultCollections(locale),
    preferences: createDefaultPreferences(),
  };
}

export function createNewEntry(params?: {
  title?: string;
  content?: NoteRichDocument;
  journalDate?: string;
  journalTime?: string;
  mood?: MoodId | null;
  secondaryEmotions?: SecondaryEmotionId[];
  tags?: string[];
  collectionId?: string | null;
  templateId?: string | null;
  isDraft?: boolean;
}): JournalEntry {
  const nowIso = new Date().toISOString();
  const content = params?.content
    ? safeValidateRichDocument(params.content)
    : emptyRichDocument();
  const plainText = extractPlainText(content);
  const { wordCount, charCount } = countWordsAndChars(plainText);

  return {
    id: createId("entry"),
    title: params?.title?.trim() ?? "",
    content,
    plainText,
    wordCount,
    charCount,
    journalDate: isValidDateKey(params?.journalDate)
      ? params.journalDate
      : todayDateKey(),
    journalTime: isValidTimeKey(params?.journalTime)
      ? params.journalTime
      : currentTimeKey(),
    createdAt: nowIso,
    updatedAt: nowIso,
    mood: params?.mood ?? null,
    secondaryEmotions: params?.secondaryEmotions ? [...params.secondaryEmotions] : [],
    tags: normalizeTags(params?.tags ?? []),
    collectionId: params?.collectionId ?? null,
    templateId: params?.templateId ?? null,
    favorite: false,
    isDraft: params?.isDraft ?? true,
    attachments: [],
    deletedAt: null,
    schemaVersion: JOURNAL_SCHEMA_VERSION,
  };
}

export function createMoodCheckIn(params: {
  mood: MoodId;
  date?: string;
  secondaryEmotions?: SecondaryEmotionId[];
  note?: string;
}): MoodCheckIn {
  const nowIso = new Date().toISOString();
  return {
    id: createId("mood"),
    date: isValidDateKey(params.date) ? params.date : todayDateKey(),
    mood: params.mood,
    secondaryEmotions: normalizeSecondaryEmotions(params.secondaryEmotions ?? []),
    note: (params.note ?? "").trim().slice(0, 280),
    createdAt: nowIso,
    updatedAt: nowIso,
    schemaVersion: JOURNAL_SCHEMA_VERSION,
  };
}

export function normalizeTag(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/^#+/, "")
    .replace(/\s+/g, "-")
    .replace(/[^\p{L}\p{N}_-]/gu, "")
    .slice(0, 32);
}

export function normalizeTags(tags: readonly unknown[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const raw of tags) {
    if (typeof raw !== "string") continue;
    const clean = normalizeTag(raw);
    if (!clean || seen.has(clean)) continue;
    seen.add(clean);
    result.push(clean);
    if (result.length >= 20) break;
  }
  return result;
}

export function normalizeSecondaryEmotions(
  items: readonly unknown[]
): SecondaryEmotionId[] {
  const seen = new Set<SecondaryEmotionId>();
  const result: SecondaryEmotionId[] = [];
  for (const raw of items) {
    if (typeof raw !== "string" || !EMOTION_SET.has(raw)) continue;
    const val = raw as SecondaryEmotionId;
    if (seen.has(val)) continue;
    seen.add(val);
    result.push(val);
    if (result.length >= 6) break;
  }
  return result;
}

function normalizeAttachments(raw: unknown): JournalAttachment[] {
  if (!Array.isArray(raw)) return [];
  const list: JournalAttachment[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const obj = item as Record<string, unknown>;
    if (
      typeof obj.id !== "string" ||
      typeof obj.dataUrl !== "string" ||
      !obj.dataUrl.startsWith("data:image/")
    ) {
      continue;
    }
    list.push({
      id: obj.id,
      name: typeof obj.name === "string" ? obj.name.slice(0, 120) : "image",
      mimeType: typeof obj.mimeType === "string" ? obj.mimeType : "image/webp",
      sizeBytes:
        typeof obj.sizeBytes === "number" && obj.sizeBytes >= 0 ? obj.sizeBytes : 0,
      dataUrl: obj.dataUrl,
      width: typeof obj.width === "number" ? obj.width : undefined,
      height: typeof obj.height === "number" ? obj.height : undefined,
      createdAt:
        typeof obj.createdAt === "string" ? obj.createdAt : new Date().toISOString(),
    });
    if (list.length >= 8) break;
  }
  return list;
}

export function normalizeEntry(raw: unknown): JournalEntry | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;
  const id =
    typeof obj.id === "string" && obj.id.trim() ? obj.id.trim() : createId("entry");
  const content = safeValidateRichDocument(obj.content);
  const plainText = extractPlainText(content);
  const { wordCount, charCount } = countWordsAndChars(plainText);
  const nowIso = new Date().toISOString();

  return {
    id,
    title: typeof obj.title === "string" ? obj.title.slice(0, 180) : "",
    content,
    plainText,
    wordCount,
    charCount,
    journalDate: isValidDateKey(obj.journalDate) ? obj.journalDate : todayDateKey(),
    journalTime: isValidTimeKey(obj.journalTime) ? obj.journalTime : "09:00",
    createdAt: typeof obj.createdAt === "string" ? obj.createdAt : nowIso,
    updatedAt: typeof obj.updatedAt === "string" ? obj.updatedAt : nowIso,
    mood:
      typeof obj.mood === "string" && MOOD_SET.has(obj.mood)
        ? (obj.mood as MoodId)
        : null,
    secondaryEmotions: Array.isArray(obj.secondaryEmotions)
      ? normalizeSecondaryEmotions(obj.secondaryEmotions)
      : [],
    tags: Array.isArray(obj.tags) ? normalizeTags(obj.tags) : [],
    collectionId:
      typeof obj.collectionId === "string" && obj.collectionId.trim()
        ? obj.collectionId.trim()
        : null,
    templateId:
      typeof obj.templateId === "string" && obj.templateId.trim()
        ? obj.templateId.trim()
        : null,
    favorite: Boolean(obj.favorite),
    isDraft: Boolean(obj.isDraft),
    attachments: normalizeAttachments(obj.attachments),
    deletedAt: typeof obj.deletedAt === "string" && obj.deletedAt ? obj.deletedAt : null,
    schemaVersion: JOURNAL_SCHEMA_VERSION,
  };
}

export function normalizeCheckIn(raw: unknown): MoodCheckIn | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;
  if (typeof obj.mood !== "string" || !MOOD_SET.has(obj.mood)) return null;
  const nowIso = new Date().toISOString();
  return {
    id: typeof obj.id === "string" && obj.id.trim() ? obj.id.trim() : createId("mood"),
    date: isValidDateKey(obj.date) ? obj.date : todayDateKey(),
    mood: obj.mood as MoodId,
    secondaryEmotions: Array.isArray(obj.secondaryEmotions)
      ? normalizeSecondaryEmotions(obj.secondaryEmotions)
      : [],
    note: typeof obj.note === "string" ? obj.note.trim().slice(0, 280) : "",
    createdAt: typeof obj.createdAt === "string" ? obj.createdAt : nowIso,
    updatedAt: typeof obj.updatedAt === "string" ? obj.updatedAt : nowIso,
    schemaVersion: JOURNAL_SCHEMA_VERSION,
  };
}

export function normalizeTemplate(raw: unknown): JournalTemplate | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;
  if (typeof obj.name !== "string" || !obj.name.trim()) return null;
  const nowIso = new Date().toISOString();
  const rawQuestions = Array.isArray(obj.questions) ? obj.questions : [];
  const questions = rawQuestions
    .map((q, idx) => {
      if (!q || typeof q !== "object") return null;
      const qo = q as Record<string, unknown>;
      if (typeof qo.prompt !== "string" || !qo.prompt.trim()) return null;
      return {
        id: typeof qo.id === "string" && qo.id.trim() ? qo.id : `q-${idx + 1}`,
        prompt: qo.prompt.trim().slice(0, 240),
        placeholder:
          typeof qo.placeholder === "string" ? qo.placeholder.slice(0, 180) : undefined,
      };
    })
    .filter((q): q is NonNullable<typeof q> => q !== null);

  return {
    id: typeof obj.id === "string" && obj.id.trim() ? obj.id.trim() : createId("tpl"),
    name: obj.name.trim().slice(0, 80),
    description:
      typeof obj.description === "string" ? obj.description.trim().slice(0, 240) : "",
    estimatedMinutes:
      typeof obj.estimatedMinutes === "number" && obj.estimatedMinutes >= 1
        ? Math.min(60, Math.round(obj.estimatedMinutes))
        : 5,
    icon:
      obj.icon === "sparkles"
        ? "lightbulb"
        : typeof obj.icon === "string" && TEMPLATE_ICON_SET.has(obj.icon)
          ? (obj.icon as TemplateIconId)
          : "feather",
    accent:
      typeof obj.accent === "string" && ACCENT_SET.has(obj.accent)
        ? (obj.accent as BrandAccent)
        : "orange",
    category:
      typeof obj.category === "string" && TEMPLATE_CATEGORY_SET.has(obj.category)
        ? (obj.category as TemplateCategory)
        : "custom",
    questions,
    isBuiltIn: false,
    createdAt: typeof obj.createdAt === "string" ? obj.createdAt : nowIso,
    updatedAt: typeof obj.updatedAt === "string" ? obj.updatedAt : nowIso,
  };
}

export function normalizeCollection(raw: unknown): JournalCollection | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;
  if (typeof obj.name !== "string" || !obj.name.trim()) return null;
  const nowIso = new Date().toISOString();
  return {
    id: typeof obj.id === "string" && obj.id.trim() ? obj.id.trim() : createId("col"),
    name: obj.name.trim().slice(0, 50),
    icon:
      obj.icon === "sparkles"
        ? "lightbulb"
        : typeof obj.icon === "string" && COLLECTION_ICON_SET.has(obj.icon)
          ? (obj.icon as CollectionIconId)
          : "folder",
    accent:
      typeof obj.accent === "string" && ACCENT_SET.has(obj.accent)
        ? (obj.accent as BrandAccent)
        : "orange",
    archived: Boolean(obj.archived),
    isDefault: Boolean(obj.isDefault),
    createdAt: typeof obj.createdAt === "string" ? obj.createdAt : nowIso,
    updatedAt: typeof obj.updatedAt === "string" ? obj.updatedAt : nowIso,
  };
}

export function normalizePreferences(raw: unknown): JournalPreferences {
  const defaults = createDefaultPreferences();
  if (!raw || typeof raw !== "object") return defaults;
  const obj = raw as Record<string, unknown>;
  return {
    hideContentPreviews: Boolean(obj.hideContentPreviews),
    showMascot:
      typeof obj.showMascot === "boolean" ? obj.showMascot : defaults.showMascot,
    defaultCollectionId:
      typeof obj.defaultCollectionId === "string" && obj.defaultCollectionId
        ? obj.defaultCollectionId
        : null,
    backupReminderDays:
      typeof obj.backupReminderDays === "number" && obj.backupReminderDays >= 0
        ? Math.min(365, Math.round(obj.backupReminderDays))
        : defaults.backupReminderDays,
    lastBackupAt: typeof obj.lastBackupAt === "string" ? obj.lastBackupAt : null,
    autoLockMinutes:
      typeof obj.autoLockMinutes === "number" && obj.autoLockMinutes >= 0
        ? Math.min(240, Math.round(obj.autoLockMinutes))
        : defaults.autoLockMinutes,
    skipMoodTracking: Boolean(obj.skipMoodTracking),
    onboardingDismissed: Boolean(obj.onboardingDismissed),
    pixelGridStyle:
      typeof obj.pixelGridStyle === "string" && GRID_STYLE_SET.has(obj.pixelGridStyle)
        ? (obj.pixelGridStyle as PixelGridStyle)
        : defaults.pixelGridStyle,
    weekStartsOn: obj.weekStartsOn === 0 ? 0 : 1,
    editorWidth: obj.editorWidth === "wide" ? "wide" : "comfortable",
  };
}

export function restoreWorkspaceData(
  raw: unknown,
  locale: Locale = "en"
): JournalWorkspaceData {
  if (!raw || typeof raw !== "object") {
    throw new Error("Invalid journal workspace data.");
  }
  const obj = raw as Record<string, unknown>;
  const entries = Array.isArray(obj.entries)
    ? obj.entries.map(normalizeEntry).filter((e): e is JournalEntry => e !== null)
    : [];
  const moodCheckIns = Array.isArray(obj.moodCheckIns)
    ? obj.moodCheckIns.map(normalizeCheckIn).filter((c): c is MoodCheckIn => c !== null)
    : [];
  const customTemplates = Array.isArray(obj.customTemplates)
    ? obj.customTemplates
        .map(normalizeTemplate)
        .filter((t): t is JournalTemplate => t !== null)
    : [];
  const collections =
    Array.isArray(obj.collections) && obj.collections.length > 0
      ? obj.collections
          .map(normalizeCollection)
          .filter((c): c is JournalCollection => c !== null)
      : createDefaultCollections(locale);

  return {
    schemaVersion: JOURNAL_SCHEMA_VERSION,
    entries,
    moodCheckIns,
    customTemplates,
    collections,
    preferences: normalizePreferences(obj.preferences),
  };
}

export function parseBackupEnvelope(rawText: string): JournalBackup {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error("Backup file is not valid JSON.");
  }
  if (!parsed || typeof parsed !== "object") {
    throw new Error("Backup file structure is invalid.");
  }
  const obj = parsed as Record<string, unknown>;
  if (obj.format !== "ramupod-journal-backup") {
    throw new Error(
      "Unrecognized backup format. Expected a Ramupod Personal Journal backup."
    );
  }
  const schemaVersion = Number(obj.schemaVersion);
  if (
    !Number.isInteger(schemaVersion) ||
    schemaVersion < 1 ||
    schemaVersion > JOURNAL_SCHEMA_VERSION
  ) {
    throw new Error(`Unsupported backup schema version: ${String(obj.schemaVersion)}.`);
  }
  const encrypted = Boolean(obj.encrypted);
  if (encrypted) {
    if (
      typeof obj.iv !== "string" ||
      typeof obj.ciphertext !== "string" ||
      !obj.encryption ||
      typeof obj.encryption !== "object"
    ) {
      throw new Error("Encrypted backup is missing required cryptographic fields.");
    }
    return {
      format: "ramupod-journal-backup",
      schemaVersion,
      exportedAt:
        typeof obj.exportedAt === "string" ? obj.exportedAt : new Date().toISOString(),
      encrypted: true,
      encryption: obj.encryption as JournalBackup["encryption"],
      iv: obj.iv,
      ciphertext: obj.ciphertext,
    };
  }

  if (!obj.data || typeof obj.data !== "object") {
    throw new Error("Backup file is missing journal data.");
  }
  return {
    format: "ramupod-journal-backup",
    schemaVersion,
    exportedAt:
      typeof obj.exportedAt === "string" ? obj.exportedAt : new Date().toISOString(),
    encrypted: false,
    data: restoreWorkspaceData(obj.data),
  };
}

export function mergeWorkspaceData(
  current: JournalWorkspaceData,
  incoming: JournalWorkspaceData
): JournalWorkspaceData {
  const entryMap = new Map<string, JournalEntry>(current.entries.map((e) => [e.id, e]));
  for (const item of incoming.entries) {
    const existing = entryMap.get(item.id);
    if (!existing || item.updatedAt > existing.updatedAt) {
      entryMap.set(item.id, item);
    }
  }

  const checkInMap = new Map<string, MoodCheckIn>(
    current.moodCheckIns.map((c) => [c.id, c])
  );
  for (const item of incoming.moodCheckIns) {
    const existing = checkInMap.get(item.id);
    if (!existing || item.updatedAt > existing.updatedAt) {
      checkInMap.set(item.id, item);
    }
  }

  const templateMap = new Map<string, JournalTemplate>(
    current.customTemplates.map((t) => [t.id, t])
  );
  for (const item of incoming.customTemplates) {
    if (!templateMap.has(item.id)) {
      templateMap.set(item.id, item);
    }
  }

  const collectionMap = new Map<string, JournalCollection>(
    current.collections.map((c) => [c.id, c])
  );
  for (const item of incoming.collections) {
    if (!collectionMap.has(item.id)) {
      collectionMap.set(item.id, item);
    }
  }

  return {
    schemaVersion: JOURNAL_SCHEMA_VERSION,
    entries: Array.from(entryMap.values()),
    moodCheckIns: Array.from(checkInMap.values()),
    customTemplates: Array.from(templateMap.values()),
    collections: Array.from(collectionMap.values()),
    preferences: current.preferences,
  };
}
