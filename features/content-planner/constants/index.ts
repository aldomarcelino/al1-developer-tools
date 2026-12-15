import type {
  ContentFormat,
  PillarColorToken,
  PlatformId,
  PriorityLevel,
  WorkflowStatus,
} from "../types";

export const PLATFORMS: PlatformId[] = [
  "linkedin",
  "instagram",
  "tiktok",
  "youtube",
  "x",
  "threads",
  "blog",
  "newsletter",
];

export const CONTENT_FORMATS: ContentFormat[] = [
  "linkedin_text",
  "linkedin_carousel",
  "short_video",
  "youtube_long",
  "ig_image",
  "x_thread",
  "educational",
  "custom",
];

export const PILLAR_COLORS: PillarColorToken[] = [
  "orange",
  "lime",
  "lilac",
  "green",
  "neutral",
];

export const PRIORITIES: PriorityLevel[] = ["low", "medium", "high", "urgent"];

export const DEFAULT_WORKFLOW_STATUSES: WorkflowStatus[] = [
  { id: "ideas", label: "Ideas", category: "idea" },
  { id: "research", label: "Research", category: "in_progress" },
  { id: "drafting", label: "Drafting", category: "in_progress" },
  { id: "production", label: "Production", category: "in_progress" },
  { id: "review", label: "Review", category: "in_progress" },
  { id: "ready", label: "Ready", category: "ready" },
  { id: "scheduled", label: "Scheduled", category: "scheduled" },
  { id: "published", label: "Published", category: "published" },
];

export const DEFAULT_WORKFLOW_STATUSES_ID: WorkflowStatus[] = [
  { id: "ideas", label: "Ide", category: "idea" },
  { id: "research", label: "Riset", category: "in_progress" },
  { id: "drafting", label: "Draf", category: "in_progress" },
  { id: "production", label: "Produksi", category: "in_progress" },
  { id: "review", label: "Tinjau", category: "in_progress" },
  { id: "ready", label: "Siap", category: "ready" },
  { id: "scheduled", label: "Terjadwal", category: "scheduled" },
  { id: "published", label: "Terbit", category: "published" },
];

export const FORMAT_DEFAULT_PLATFORM: Record<ContentFormat, PlatformId> = {
  linkedin_text: "linkedin",
  linkedin_carousel: "linkedin",
  short_video: "tiktok",
  youtube_long: "youtube",
  ig_image: "instagram",
  x_thread: "x",
  educational: "linkedin",
  custom: "blog",
};
