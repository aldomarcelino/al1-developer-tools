import type { NoteRichDocument } from "@/lib/notes/note-rich-text";

export const JOURNAL_SCHEMA_VERSION = 1 as const;

export const MOOD_IDS = [
  "amazing",
  "happy",
  "calm",
  "neutral",
  "sad",
  "anxious",
  "frustrated",
] as const;

export type MoodId = (typeof MOOD_IDS)[number];

export const SECONDARY_EMOTION_IDS = [
  "grateful",
  "hopeful",
  "energized",
  "proud",
  "peaceful",
  "curious",
  "focused",
  "reflective",
  "relieved",
  "inspired",
  "tender",
  "tired",
  "overwhelmed",
  "lonely",
  "restless",
  "uncertain",
] as const;

export type SecondaryEmotionId = (typeof SECONDARY_EMOTION_IDS)[number];

export const BRAND_ACCENTS = ["orange", "lime", "green", "lilac", "ink"] as const;
export type BrandAccent = (typeof BRAND_ACCENTS)[number];

export const TEMPLATE_ICONS = [
  "sun",
  "heart",
  "sunrise",
  "moon",
  "wind",
  "calendar",
  "book",
  "briefcase",
  "sprout",
  "lightbulb",
  "compass",
  "feather",
] as const;

export type TemplateIconId = (typeof TEMPLATE_ICONS)[number];

export const COLLECTION_ICONS = [
  "user",
  "book",
  "briefcase",
  "heart",
  "lightbulb",
  "folder",
  "compass",
  "star",
] as const;

export type CollectionIconId = (typeof COLLECTION_ICONS)[number];

export type TemplateCategory =
  "daily" | "reflection" | "gratitude" | "study" | "career" | "creative" | "custom";

export type PixelGridStyle = "classic" | "rounded" | "mosaic";

export type JournalView = "overview" | "write" | "entries" | "calendar" | "insights";

export type EntriesDisplayMode = "timeline" | "list" | "grid";

export type EntriesSortMode = "newest" | "oldest" | "updated";

export type InsightsRange = "7d" | "30d" | "90d" | "year" | "all";

export interface JournalAttachment {
  id: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  dataUrl: string;
  width?: number;
  height?: number;
  createdAt: string;
}

export interface JournalEntry {
  id: string;
  title: string;
  content: NoteRichDocument;
  plainText: string;
  wordCount: number;
  charCount: number;
  /** Location-agnostic local calendar date: YYYY-MM-DD */
  journalDate: string;
  /** Local wall-clock time: HH:mm */
  journalTime: string;
  createdAt: string;
  updatedAt: string;
  mood: MoodId | null;
  secondaryEmotions: SecondaryEmotionId[];
  tags: string[];
  collectionId: string | null;
  templateId: string | null;
  favorite: boolean;
  isDraft: boolean;
  attachments: JournalAttachment[];
  deletedAt: string | null;
  schemaVersion: number;
}

export interface MoodCheckIn {
  id: string;
  /** Location-agnostic local calendar date: YYYY-MM-DD */
  date: string;
  mood: MoodId;
  secondaryEmotions: SecondaryEmotionId[];
  note: string;
  createdAt: string;
  updatedAt: string;
  schemaVersion: number;
}

export interface TemplateQuestion {
  id: string;
  prompt: string;
  placeholder?: string;
}

export interface JournalTemplate {
  id: string;
  name: string;
  description: string;
  estimatedMinutes: number;
  icon: TemplateIconId;
  accent: BrandAccent;
  category: TemplateCategory;
  questions: TemplateQuestion[];
  isBuiltIn: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface JournalCollection {
  id: string;
  name: string;
  icon: CollectionIconId;
  accent: BrandAccent;
  archived: boolean;
  isDefault?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface JournalTag {
  name: string;
  count: number;
  lastUsedAt: string;
}

export interface JournalPreferences {
  hideContentPreviews: boolean;
  showMascot: boolean;
  defaultCollectionId: string | null;
  backupReminderDays: number;
  lastBackupAt: string | null;
  autoLockMinutes: number;
  skipMoodTracking: boolean;
  onboardingDismissed: boolean;
  pixelGridStyle: PixelGridStyle;
  weekStartsOn: 0 | 1;
  editorWidth: "comfortable" | "wide";
}

export interface EncryptionMetadata {
  enabled: boolean;
  algorithm: "AES-GCM";
  kdf: "PBKDF2";
  hash: "SHA-256";
  iterations: number;
  salt: string;
  verifierIv: string;
  verifierCiphertext: string;
  updatedAt: string;
}

export interface JournalWorkspaceData {
  schemaVersion: number;
  entries: JournalEntry[];
  moodCheckIns: MoodCheckIn[];
  customTemplates: JournalTemplate[];
  collections: JournalCollection[];
  preferences: JournalPreferences;
}

export interface JournalBackup {
  format: "ramupod-journal-backup";
  schemaVersion: number;
  exportedAt: string;
  encrypted: boolean;
  encryption?: EncryptionMetadata;
  iv?: string;
  ciphertext?: string;
  data?: JournalWorkspaceData;
}

export interface ExportMetadataOptions {
  includeDate: boolean;
  includeMood: boolean;
  includeSecondaryEmotions: boolean;
  includeTags: boolean;
  includeCollection: boolean;
}

export type YearPixelAspect = "square" | "portrait" | "story";
export type YearPixelBackground = "surface" | "ink" | "soft" | "limeTint";

export interface YearPixelExportConfig {
  aspect: YearPixelAspect;
  title: string;
  year: number;
  gridStyle: PixelGridStyle;
  showLegend: boolean;
  background: YearPixelBackground;
  showBranding: boolean;
}

export interface StoredWorkspaceRecord {
  revision: number;
  encrypted: boolean;
  iv?: string;
  ciphertext?: string;
  data?: JournalWorkspaceData;
  updatedAt: string;
}

export interface BackupPreviewSummary {
  encrypted: boolean;
  exportedAt: string;
  schemaVersion: number;
  entryCount: number;
  checkInCount: number;
  customTemplateCount: number;
  collectionCount: number;
  duplicateEntryIds: string[];
  duplicateCheckInIds: string[];
  data?: JournalWorkspaceData;
  rawBackup: JournalBackup;
}
