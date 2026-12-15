export type PlatformId =
  | "linkedin"
  | "instagram"
  | "tiktok"
  | "youtube"
  | "x"
  | "threads"
  | "blog"
  | "newsletter";

export type ContentFormat =
  | "linkedin_text"
  | "linkedin_carousel"
  | "short_video"
  | "youtube_long"
  | "ig_image"
  | "x_thread"
  | "educational"
  | "custom";

export type PriorityLevel = "low" | "medium" | "high" | "urgent";

export type EffortLevel = "low" | "medium" | "high";

export type StatusCategory = "idea" | "in_progress" | "ready" | "scheduled" | "published";

export type PillarColorToken = "orange" | "lime" | "lilac" | "green" | "neutral";

export type PlannerTab =
  "overview" | "calendar" | "board" | "ideas" | "library" | "strategy" | "analytics";

export interface WorkflowStatus {
  id: string;
  label: string;
  category: StatusCategory;
  wipLimit?: number;
}

export interface ContentPillar {
  id: string;
  name: string;
  description: string;
  targetAudience: string;
  objective: string;
  exampleTopics: string;
  targetPercent: number;
  colorToken: PillarColorToken;
  archived: boolean;
}

export interface ContentCampaign {
  id: string;
  name: string;
  objective: string;
  startDate: string;
  endDate: string;
  targetAudience: string;
  keyMessage: string;
  platforms: PlatformId[];
  publishingTarget: number;
  notes: string;
}

export interface SceneRow {
  id: string;
  sceneNumber: number;
  durationSeconds: number;
  voiceOver: string;
  visual: string;
  onScreenText: string;
  done: boolean;
}

export interface ProductionTask {
  id: string;
  title: string;
  done: boolean;
  deadline?: string;
}

export interface ContentAsset {
  id: string;
  kind: "image" | "link" | "doc";
  title: string;
  urlOrBlobId: string;
  mimeType?: string;
  bytes?: number;
  createdAt: string;
}

export interface PerformanceSnapshot {
  id: string;
  recordedAt: string; // YYYY-MM-DD
  label: string; // e.g. "24h", "7d", "30d"
  impressions?: number | null;
  reach?: number | null;
  views?: number | null;
  likes?: number | null;
  comments?: number | null;
  shares?: number | null;
  saves?: number | null;
  clicks?: number | null;
  watchTimeMinutes?: number | null;
  avgViewDurationSeconds?: number | null;
  followersGained?: number | null;
}

export interface ContentItem {
  id: string;
  workspaceId: string;
  title: string;
  platform: PlatformId;
  format: ContentFormat;
  statusId: string;
  pillarId: string | null;
  campaignId: string | null;
  parentContentId: string | null;
  sourceIdeaId: string | null;
  plannedDate: string | null; // YYYY-MM-DD
  plannedTime: string | null; // HH:mm
  draftDeadline: string | null;
  productionDeadline: string | null;
  reviewDeadline: string | null;
  actualPublishedDate: string | null;
  publishedUrl: string;
  priority: PriorityLevel;
  estimatedEffort: EffortLevel;
  estimatedMinutes: number;
  targetAudience: string;
  objective: string;
  tags: string[];
  evergreen: boolean;
  evergreenReviewMonths: number;
  archived: boolean;
  sections: Record<string, string>;
  scenes: SceneRow[];
  checklist: ProductionTask[];
  assets: ContentAsset[];
  snapshots: PerformanceSnapshot[];
  researchNotes: string;
  sourceLinks: string;
  visualDirection: string;
  productionNotes: string;
  postPubNotes: string;
  createdAt: string;
  updatedAt: string;
}

export type IdeaBucket = "inbox" | "saved" | "shortlisted" | "in_production" | "archived";

export interface IdeaScores {
  relevance: number; // 1-5
  impact: number; // 1-5
  timeliness: number; // 1-5
  effort: number; // 1-5 (5 = highest effort)
  confidence: number; // 1-5
}

export interface IdeaItem {
  id: string;
  workspaceId: string;
  title: string;
  description: string;
  hook: string;
  pillarId: string | null;
  targetAudience: string;
  platforms: PlatformId[];
  format: ContentFormat;
  referenceUrl: string;
  inspirationNotes: string;
  priority: PriorityLevel;
  estimatedEffort: EffortLevel;
  expectedValue: string;
  tags: string[];
  bucket: IdeaBucket;
  favorite: boolean;
  scores: IdeaScores;
  convertedContentId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ContentTemplate {
  id: string;
  name: string;
  format: ContentFormat;
  sections: Array<{ key: string; label: string; placeholder: string }>;
  defaultChecklist: string[];
  isCustom?: boolean;
}

export interface PublishingGoal {
  id: string;
  title: string;
  kind: "activity" | "outcome";
  period: "weekly" | "monthly";
  platform: PlatformId | "all";
  targetCount: number;
  currentOutcomeValue?: number;
}

export interface WeeklyReview {
  weekStart: string; // YYYY-MM-DD
  plannedSummary: string;
  publishedSummary: string;
  wentWell: string;
  needsWork: string;
  improveNext: string;
  updatedAt: string;
}

export interface ContentWorkspace {
  id: string;
  name: string;
  description: string;
  brandName: string;
  targetAudience: string;
  objectives: string;
  activePlatforms: PlatformId[];
  publishingFrequencyPerWeek: number;
  preferredDays: number[]; // 0 (Sun) - 6 (Sat)
  timeZone: string;
  statuses: WorkflowStatus[];
  pillars: ContentPillar[];
  campaigns: ContentCampaign[];
  items: ContentItem[];
  ideas: IdeaItem[];
  customTemplates: ContentTemplate[];
  goals: PublishingGoal[];
  weeklyReviews: Record<string, WeeklyReview>;
  archived: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ContentPlannerStoreData {
  version: 1;
  activeWorkspaceId: string | null;
  workspaces: ContentWorkspace[];
}
