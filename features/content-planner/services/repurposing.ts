import { FORMAT_DEFINITIONS } from "../data/format-templates.ts";
import { PLATFORM_SPECS } from "../data/platform-specs.ts";
import type {
  ContentFormat,
  ContentItem,
  IdeaItem,
  PlatformId,
  ProductionTask,
} from "../types";

export interface RepurposeTargetSpec {
  platform: PlatformId;
  format: ContentFormat;
  plannedDate?: string | null;
}

function makeChecklistForFormat(
  format: ContentFormat,
  locale: "en" | "id",
  idPrefix: string
): ProductionTask[] {
  const def = FORMAT_DEFINITIONS[format];
  const tasks = locale === "id" ? def.checklist.id : def.checklist.en;
  return tasks.map((title, idx) => ({
    id: `${idPrefix}-chk-${idx}-${Math.random().toString(36).slice(2, 6)}`,
    title,
    done: false,
  }));
}

/**
 * Builds structured derivative drafts from either an existing ContentItem or IdeaItem.
 * Uses deterministic template mapping and preserves source lineage via parentContentId / sourceIdeaId.
 * Never fabricates claims or rewrites prose automatically.
 */
export function buildRepurposedDrafts(params: {
  workspaceId: string;
  defaultStatusId: string;
  locale: "en" | "id";
  sourceContent?: ContentItem | null;
  sourceIdea?: IdeaItem | null;
  targets: RepurposeTargetSpec[];
  nowIso: string;
}): ContentItem[] {
  const {
    workspaceId,
    defaultStatusId,
    locale,
    sourceContent,
    sourceIdea,
    targets,
    nowIso,
  } = params;

  const baseTitle = sourceContent?.title ?? sourceIdea?.title ?? "Untitled";
  const hook =
    sourceContent?.sections.hook ??
    sourceContent?.sections.cover ??
    sourceContent?.sections.opening ??
    sourceIdea?.hook ??
    "";
  const coreInsight =
    sourceContent?.sections.insight ??
    sourceContent?.sections.explanation ??
    sourceContent?.sections.outline ??
    sourceContent?.sections.supporting ??
    sourceIdea?.description ??
    "";
  const proof =
    sourceContent?.sections.example ??
    sourceContent?.sections.context ??
    sourceIdea?.expectedValue ??
    "";
  const cta = sourceContent?.sections.cta ?? "";
  const researchNotes =
    sourceContent?.researchNotes ?? sourceIdea?.inspirationNotes ?? "";
  const sourceLinks = sourceContent?.sourceLinks ?? sourceIdea?.referenceUrl ?? "";
  const pillarId = sourceContent?.pillarId ?? sourceIdea?.pillarId ?? null;
  const campaignId = sourceContent?.campaignId ?? null;
  const targetAudience =
    sourceContent?.targetAudience ?? sourceIdea?.targetAudience ?? "";
  const tags = Array.from(new Set(sourceContent?.tags ?? sourceIdea?.tags ?? []));

  return targets.map((target, index) => {
    const id = `cnt-rep-${Date.now()}-${index}-${Math.random().toString(36).slice(2, 6)}`;
    const platformLabel = PLATFORM_SPECS[target.platform]?.name ?? target.platform;
    const sections: Record<string, string> = {};
    const def = FORMAT_DEFINITIONS[target.format];

    for (const field of def.sections) {
      if (field.key === "hook" || field.key === "cover" || field.key === "opening") {
        sections[field.key] = hook;
      } else if (
        field.key === "insight" ||
        field.key === "explanation" ||
        field.key === "script" ||
        field.key === "supporting" ||
        field.key === "slides" ||
        field.key === "outline"
      ) {
        sections[field.key] = coreInsight;
      } else if (
        field.key === "example" ||
        field.key === "context" ||
        field.key === "caption"
      ) {
        sections[field.key] = proof;
      } else if (field.key === "cta") {
        sections[field.key] = cta;
      } else {
        sections[field.key] = "";
      }
    }

    return {
      id,
      workspaceId,
      title: `${baseTitle} (${platformLabel})`,
      platform: target.platform,
      format: target.format,
      statusId: defaultStatusId,
      pillarId,
      campaignId,
      parentContentId: sourceContent?.id ?? null,
      sourceIdeaId: sourceIdea?.id ?? sourceContent?.sourceIdeaId ?? null,
      plannedDate: target.plannedDate ?? null,
      plannedTime: null,
      draftDeadline: null,
      productionDeadline: null,
      reviewDeadline: null,
      actualPublishedDate: null,
      publishedUrl: "",
      priority: sourceContent?.priority ?? sourceIdea?.priority ?? "medium",
      estimatedEffort:
        sourceContent?.estimatedEffort ?? sourceIdea?.estimatedEffort ?? "medium",
      estimatedMinutes: 45,
      targetAudience,
      objective: sourceContent?.objective ?? "",
      tags,
      evergreen: false,
      evergreenReviewMonths: 6,
      archived: false,
      sections,
      scenes:
        target.format === "short_video"
          ? [
              {
                id: `${id}-sc-1`,
                sceneNumber: 1,
                durationSeconds: 4,
                voiceOver: hook,
                visual: "",
                onScreenText: hook,
                done: false,
              },
              {
                id: `${id}-sc-2`,
                sceneNumber: 2,
                durationSeconds: 18,
                voiceOver: coreInsight,
                visual: "",
                onScreenText: "",
                done: false,
              },
              {
                id: `${id}-sc-3`,
                sceneNumber: 3,
                durationSeconds: 6,
                voiceOver: cta,
                visual: "",
                onScreenText: "",
                done: false,
              },
            ]
          : [],
      checklist: makeChecklistForFormat(target.format, locale, id),
      assets: [],
      snapshots: [],
      researchNotes,
      sourceLinks,
      visualDirection: sourceContent?.visualDirection ?? "",
      productionNotes: sourceContent?.productionNotes ?? "",
      postPubNotes: "",
      createdAt: nowIso,
      updatedAt: nowIso,
    };
  });
}

/**
 * Generates an optional, copyable prompt that the creator can paste into an external AI assistant.
 * Explicitly user-triggered and never sent automatically.
 */
export function buildExternalAdaptationPrompt(params: {
  sourceTitle: string;
  hook: string;
  coreMessage: string;
  researchNotes: string;
  targetPlatform: PlatformId;
  targetFormat: ContentFormat;
  targetAudience: string;
  locale: "en" | "id";
}): string {
  const {
    sourceTitle,
    hook,
    coreMessage,
    researchNotes,
    targetPlatform,
    targetFormat,
    targetAudience,
    locale,
  } = params;
  const platformName = PLATFORM_SPECS[targetPlatform]?.name ?? targetPlatform;
  const formatName = targetFormat.replace(/_/g, " ");

  if (locale === "id") {
    return [
      `Tolong adaptasi materi konten berikut menjadi format ${formatName} untuk ${platformName}.`,
      targetAudience ? `Target audiens: ${targetAudience}` : "",
      `Judul topik: ${sourceTitle}`,
      hook ? `Hook awal: ${hook}` : "",
      coreMessage ? `Pesan utama / draf:\n${coreMessage}` : "",
      researchNotes ? `Catatan riset & bukti pendukung:\n${researchNotes}` : "",
      "",
      "Aturan:",
      "- Pertahankan fakta dan pesan inti dari materi asli, jangan mengarang statistik baru.",
      "- Sesuaikan struktur pembuka, ritme baca/tonton, dan ajakan diskusi khas platform tersebut.",
    ]
      .filter(Boolean)
      .join("\n");
  }

  return [
    `Adapt the source material below into a ${formatName} draft for ${platformName}.`,
    targetAudience ? `Target audience: ${targetAudience}` : "",
    `Topic title: ${sourceTitle}`,
    hook ? `Working hook: ${hook}` : "",
    coreMessage ? `Core message / draft:\n${coreMessage}` : "",
    researchNotes ? `Research notes & supporting points:\n${researchNotes}` : "",
    "",
    "Constraints:",
    "- Keep all claims faithful to my notes above; do not invent statistics or outcomes.",
    "- Adapt structure, pacing, and call to action naturally for the target format.",
  ]
    .filter(Boolean)
    .join("\n");
}
