import { FORMAT_DEFAULT_PLATFORM } from "../constants/index.ts";
import type {
  ContentFormat,
  ContentPillar,
  ContentWorkspace,
  IdeaItem,
  PlatformId,
} from "../types";
import { addDaysIso } from "./scheduling-intelligence.ts";

export interface WeeklyPlanConfig {
  weekStartDate: string; // YYYY-MM-DD
  platforms: PlatformId[];
  postsPerPlatform: Record<PlatformId, number>;
  preferredDays: number[]; // 0-6
  availableMinutesPerWeek: number;
  campaignId: string | null;
  reuseExistingIdeas: boolean;
}

export interface PlannedSlotSuggestion {
  id: string;
  date: string;
  time: string;
  platform: PlatformId;
  format: ContentFormat;
  pillarId: string | null;
  campaignId: string | null;
  sourceIdeaId: string | null;
  title: string;
  isEmptySlot: boolean;
  estimatedMinutes: number;
  included: boolean;
}

const DEFAULT_FORMAT_FOR_PLATFORM: Record<PlatformId, ContentFormat> = {
  linkedin: "linkedin_text",
  instagram: "ig_image",
  tiktok: "short_video",
  youtube: "youtube_long",
  x: "x_thread",
  threads: "x_thread",
  blog: "educational",
  newsletter: "educational",
};

const DEFAULT_EFFORT_MINUTES: Record<ContentFormat, number> = {
  linkedin_text: 35,
  linkedin_carousel: 75,
  short_video: 90,
  youtube_long: 180,
  ig_image: 45,
  x_thread: 40,
  educational: 70,
  custom: 45,
};

function defaultTimeForPlatform(platform: PlatformId): string {
  switch (platform) {
    case "linkedin":
    case "newsletter":
      return "08:30";
    case "instagram":
    case "tiktok":
      return "18:00";
    case "youtube":
      return "17:00";
    case "x":
    case "threads":
      return "12:00";
    default:
      return "09:00";
  }
}

/**
 * Generates deterministic weekly publishing suggestions.
 * Never overwrites existing scheduled content: skips dates already occupied by the same platform.
 */
export function generateWeeklyPlan(
  workspace: ContentWorkspace,
  config: WeeklyPlanConfig
): PlannedSlotSuggestion[] {
  const suggestions: PlannedSlotSuggestion[] = [];
  const activePillars = workspace.pillars.filter((p) => !p.archived);
  const existingItems = workspace.items.filter((i) => !i.archived);

  // Build candidate dates within the 7-day window matching preferredDays
  const preferredDays =
    config.preferredDays.length > 0 ? config.preferredDays : [1, 3, 5];
  const candidateDates: string[] = [];
  for (let offset = 0; offset < 7; offset++) {
    const iso = addDaysIso(config.weekStartDate, offset);
    const [y, m, d] = iso.split("-").map(Number);
    const dow = new Date(y, m - 1, d).getDay();
    if (preferredDays.includes(dow)) {
      candidateDates.push(iso);
    }
  }
  if (candidateDates.length === 0) {
    for (let offset = 0; offset < 7; offset++) {
      candidateDates.push(addDaysIso(config.weekStartDate, offset));
    }
  }

  // Track existing scheduled slots to prevent overwrites or same-platform pileups
  const occupiedDatePlatform = new Set<string>();
  const existingMinutesUsed = existingItems
    .filter(
      (i) =>
        i.plannedDate &&
        i.plannedDate >= config.weekStartDate &&
        i.plannedDate <= addDaysIso(config.weekStartDate, 6)
    )
    .reduce((acc, i) => acc + (i.estimatedMinutes || 30), 0);

  for (const item of existingItems) {
    if (item.plannedDate) {
      occupiedDatePlatform.add(`${item.plannedDate}__${item.platform}`);
    }
  }

  // Pool of unscheduled shortlisted/saved ideas sorted by priority score
  const availableIdeas: IdeaItem[] = config.reuseExistingIdeas
    ? workspace.ideas
        .filter(
          (idea) =>
            (idea.bucket === "shortlisted" ||
              idea.bucket === "saved" ||
              idea.bucket === "inbox") &&
            !idea.convertedContentId
        )
        .sort((a, b) => {
          const scoreA =
            a.scores.impact * 2 +
            a.scores.relevance +
            (a.bucket === "shortlisted" ? 4 : 0);
          const scoreB =
            b.scores.impact * 2 +
            b.scores.relevance +
            (b.bucket === "shortlisted" ? 4 : 0);
          return scoreB - scoreA;
        })
    : [];

  const usedIdeaIds = new Set<string>();

  // Balance pillars proportional to targetPercent relative to existing scheduled items
  const pillarCounts = new Map<string, number>();
  for (const p of activePillars) {
    pillarCounts.set(p.id, 0);
  }
  for (const item of existingItems) {
    if (item.pillarId && pillarCounts.has(item.pillarId)) {
      pillarCounts.set(item.pillarId, (pillarCounts.get(item.pillarId) ?? 0) + 1);
    }
  }

  function pickBalancedPillar(): ContentPillar | null {
    if (activePillars.length === 0) return null;
    const total = Array.from(pillarCounts.values()).reduce((a, b) => a + b, 0) || 1;
    let best = activePillars[0];
    let bestDeficit = -Infinity;
    for (const pillar of activePillars) {
      const actualShare = ((pillarCounts.get(pillar.id) ?? 0) / total) * 100;
      const deficit = pillar.targetPercent - actualShare;
      if (deficit > bestDeficit) {
        bestDeficit = deficit;
        best = pillar;
      }
    }
    return best;
  }

  let runningMinutes = existingMinutesUsed;
  let slotSeq = 1;

  for (const platform of config.platforms) {
    const requestedCount = Math.max(0, config.postsPerPlatform[platform] ?? 0);
    let assigned = 0;

    for (let pass = 0; pass < 2 && assigned < requestedCount; pass++) {
      for (const date of candidateDates) {
        if (assigned >= requestedCount) break;
        const key = `${date}__${platform}`;
        // Pass 0 skips dates already containing a post for that platform; Pass 1 respects non-overwriting only if space remains
        if (pass === 0 && occupiedDatePlatform.has(key)) continue;

        // Pick matching reusable idea if available
        const ideaIndex = availableIdeas.findIndex(
          (idea) =>
            !usedIdeaIds.has(idea.id) &&
            (idea.platforms.length === 0 || idea.platforms.includes(platform))
        );
        const chosenIdea = ideaIndex >= 0 ? availableIdeas[ideaIndex] : null;
        if (chosenIdea) {
          usedIdeaIds.add(chosenIdea.id);
        }

        const chosenPillar = chosenIdea?.pillarId
          ? (activePillars.find((p) => p.id === chosenIdea.pillarId) ??
            pickBalancedPillar())
          : pickBalancedPillar();

        if (chosenPillar) {
          pillarCounts.set(chosenPillar.id, (pillarCounts.get(chosenPillar.id) ?? 0) + 1);
        }

        const format: ContentFormat = chosenIdea
          ? FORMAT_DEFAULT_PLATFORM[chosenIdea.format] === platform
            ? chosenIdea.format
            : DEFAULT_FORMAT_FOR_PLATFORM[platform]
          : DEFAULT_FORMAT_FOR_PLATFORM[platform];

        const estMinutes = DEFAULT_EFFORT_MINUTES[format] ?? 45;
        const withinBudget =
          config.availableMinutesPerWeek <= 0 ||
          runningMinutes + estMinutes <= config.availableMinutesPerWeek;

        runningMinutes += estMinutes;
        occupiedDatePlatform.add(key);
        assigned++;

        suggestions.push({
          id: `weekly-slot-${slotSeq++}-${platform}-${date}`,
          date,
          time: defaultTimeForPlatform(platform),
          platform,
          format,
          pillarId: chosenPillar?.id ?? null,
          campaignId: config.campaignId,
          sourceIdeaId: chosenIdea?.id ?? null,
          title: chosenIdea ? chosenIdea.title : "",
          isEmptySlot: !chosenIdea,
          estimatedMinutes: estMinutes,
          included: withinBudget,
        });
      }
    }
  }

  return suggestions.sort((a, b) => a.date.localeCompare(b.date));
}
