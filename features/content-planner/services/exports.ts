import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { BRAND_COLORS } from "../../../lib/brand-colors.ts";
import { PLATFORM_SPECS } from "../data/platform-specs.ts";
import { FORMAT_DEFINITIONS } from "../data/format-templates.ts";
import type {
  ContentItem,
  ContentWorkspace,
  IdeaItem,
  PerformanceSnapshot,
} from "../types";
import {
  computeDerivedMetrics,
  computeWorkspaceAnalytics,
  getLatestSnapshot,
} from "./analytics.ts";

function hexToRgb(hex: string) {
  const clean = hex.replace("#", "");
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  return rgb(r, g, b);
}

function safePdfText(input: string): string {
  return input
    .replace(/[\u2014\u2013]/g, "-")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\u2026/g, "...")
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, " ");
}

function csvCell(value: string | number | boolean | null | undefined): string {
  if (value === null || value === undefined) return "";
  const str = String(value);
  // Protect CSV formulas from spreadsheet execution
  const formulaSafe = /^[=+\-@]/.test(str) ? `'${str}` : str;
  if (/[",\n\r]/.test(formulaSafe)) {
    return `"${formulaSafe.replace(/"/g, '""')}"`;
  }
  return formulaSafe;
}

function toCsv(
  headers: string[],
  rows: Array<Array<string | number | null | undefined>>
): string {
  const headLine = headers.map(csvCell).join(",");
  const bodyLines = rows.map((row) => row.map(csvCell).join(","));
  return [headLine, ...bodyLines].join("\n");
}

export function exportCalendarCsv(workspace: ContentWorkspace): string {
  const pillarMap = new Map(workspace.pillars.map((p) => [p.id, p.name]));
  const campaignMap = new Map(workspace.campaigns.map((c) => [c.id, c.name]));
  const statusMap = new Map(workspace.statuses.map((s) => [s.id, s.label]));

  const headers = [
    "Title",
    "Platform",
    "Format",
    "Status",
    "Pillar",
    "Campaign",
    "Planned Date",
    "Planned Time",
    "Draft Deadline",
    "Production Deadline",
    "Review Deadline",
    "Actual Published Date",
    "Priority",
    "Published URL",
  ];

  const rows = workspace.items
    .filter((i) => !i.archived)
    .sort((a, b) => (a.plannedDate ?? "9999").localeCompare(b.plannedDate ?? "9999"))
    .map((item) => [
      item.title,
      PLATFORM_SPECS[item.platform]?.name ?? item.platform,
      item.format,
      statusMap.get(item.statusId) ?? item.statusId,
      item.pillarId ? (pillarMap.get(item.pillarId) ?? "") : "",
      item.campaignId ? (campaignMap.get(item.campaignId) ?? "") : "",
      item.plannedDate ?? "",
      item.plannedTime ?? "",
      item.draftDeadline ?? "",
      item.productionDeadline ?? "",
      item.reviewDeadline ?? "",
      item.actualPublishedDate ?? "",
      item.priority,
      item.publishedUrl,
    ]);

  return toCsv(headers, rows);
}

export function exportIdeasCsv(workspace: ContentWorkspace): string {
  const pillarMap = new Map(workspace.pillars.map((p) => [p.id, p.name]));
  const headers = [
    "Title",
    "Bucket",
    "Platforms",
    "Format",
    "Pillar",
    "Hook",
    "Description",
    "Priority",
    "Impact (1-5)",
    "Effort (1-5)",
    "Relevance (1-5)",
    "Confidence (1-5)",
    "Reference URL",
  ];
  const rows = workspace.ideas.map((idea) => [
    idea.title,
    idea.bucket,
    idea.platforms.map((p) => PLATFORM_SPECS[p]?.name ?? p).join("; "),
    idea.format,
    idea.pillarId ? (pillarMap.get(idea.pillarId) ?? "") : "",
    idea.hook,
    idea.description,
    idea.priority,
    idea.scores.impact,
    idea.scores.effort,
    idea.scores.relevance,
    idea.scores.confidence,
    idea.referenceUrl,
  ]);
  return toCsv(headers, rows);
}

export function exportMetricsCsv(workspace: ContentWorkspace): string {
  const headers = [
    "Content Title",
    "Platform",
    "Format",
    "Published Date",
    "Snapshot Label",
    "Snapshot Date",
    "Impressions",
    "Reach",
    "Views",
    "Likes",
    "Comments",
    "Shares",
    "Saves",
    "Clicks",
    "Followers Gained",
    "ER by Impressions (%)",
    "ER by Reach (%)",
    "CTR (%)",
  ];

  const rows: Array<Array<string | number | null | undefined>> = [];
  for (const item of workspace.items) {
    for (const snap of item.snapshots) {
      const derived = computeDerivedMetrics(snap);
      rows.push([
        item.title,
        PLATFORM_SPECS[item.platform]?.name ?? item.platform,
        item.format,
        item.actualPublishedDate ?? "",
        snap.label,
        snap.recordedAt,
        snap.impressions ?? "",
        snap.reach ?? "",
        snap.views ?? "",
        snap.likes ?? "",
        snap.comments ?? "",
        snap.shares ?? "",
        snap.saves ?? "",
        snap.clicks ?? "",
        snap.followersGained ?? "",
        derived.engagementRateByImpressions ?? "",
        derived.engagementRateByReach ?? "",
        derived.clickThroughRate ?? "",
      ]);
    }
  }
  return toCsv(headers, rows);
}

export function exportCampaignsCsv(workspace: ContentWorkspace): string {
  const headers = [
    "Campaign",
    "Objective",
    "Start Date",
    "End Date",
    "Platforms",
    "Publishing Target",
    "Linked Items",
    "Key Message",
  ];
  const rows = workspace.campaigns.map((camp) => {
    const linked = workspace.items.filter(
      (i) => !i.archived && i.campaignId === camp.id
    ).length;
    return [
      camp.name,
      camp.objective,
      camp.startDate,
      camp.endDate,
      camp.platforms.map((p) => PLATFORM_SPECS[p]?.name ?? p).join("; "),
      camp.publishingTarget,
      linked,
      camp.keyMessage,
    ];
  });
  return toCsv(headers, rows);
}

export function exportContentItemMarkdown(
  item: ContentItem,
  locale: "en" | "id"
): string {
  const def = FORMAT_DEFINITIONS[item.format];
  const lines: string[] = [
    `# ${item.title || "Untitled Content"}`,
    "",
    `- Platform: ${PLATFORM_SPECS[item.platform]?.name ?? item.platform}`,
    `- Format: ${item.format.replace(/_/g, " ")}`,
    item.plannedDate
      ? `- Planned publish: ${item.plannedDate}${item.plannedTime ? ` ${item.plannedTime}` : ""}`
      : "",
    item.actualPublishedDate ? `- Published date: ${item.actualPublishedDate}` : "",
    item.publishedUrl ? `- Published URL: ${item.publishedUrl}` : "",
    "",
  ];

  for (const field of def.sections) {
    const val = item.sections[field.key]?.trim();
    if (!val) continue;
    lines.push(`## ${locale === "id" ? field.label.id : field.label.en}`);
    lines.push(val);
    lines.push("");
  }

  if (item.scenes.length > 0) {
    lines.push("## Scenes");
    for (const sc of item.scenes) {
      lines.push(
        `- Scene ${sc.sceneNumber} (${sc.durationSeconds}s): VO "${sc.voiceOver}" | Visual: ${sc.visual} | Text: ${sc.onScreenText}`
      );
    }
    lines.push("");
  }

  if (item.researchNotes.trim()) {
    lines.push("## Research Notes");
    lines.push(item.researchNotes.trim());
    lines.push("");
  }

  if (item.checklist.length > 0) {
    lines.push("## Checklist");
    for (const task of item.checklist) {
      lines.push(`- [${task.done ? "x" : " "}] ${task.title}`);
    }
  }

  return lines.filter((l) => l !== undefined).join("\n");
}

function escapeIcsText(text: string): string {
  return text
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r?\n/g, "\\n");
}

function toIcsDateTime(dateIso: string, timeHhMm: string | null): string {
  const ymd = dateIso.replace(/-/g, "");
  if (!timeHhMm || !/^\d{2}:\d{2}$/.test(timeHhMm)) {
    return "";
  }
  const hm = timeHhMm.replace(":", "");
  return `${ymd}T${hm}00`;
}

/**
 * Generates a static RFC 5545 ICS calendar file containing planned publish events
 * and optional production deadlines. Does not set up live calendar synchronization.
 */
export function exportWorkspaceIcs(
  workspace: ContentWorkspace,
  options: { includeProductionDeadlines?: boolean } = {}
): string {
  const tz = workspace.timeZone || "UTC";
  const nowStamp = new Date()
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d{3}Z$/, "Z");

  const lines: string[] = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Ramupod//Content Planner//EN",
    "CALSCALE:GREGORIAN",
    `X-WR-CALNAME:${escapeIcsText(workspace.name)}`,
    `X-WR-TIMEZONE:${escapeIcsText(tz)}`,
  ];

  for (const item of workspace.items) {
    if (item.archived) continue;
    if (item.plannedDate) {
      const dtStart = toIcsDateTime(item.plannedDate, item.plannedTime);
      lines.push("BEGIN:VEVENT");
      lines.push(`UID:pub-${item.id}@ramupod.local`);
      lines.push(`DTSTAMP:${nowStamp}`);
      if (dtStart) {
        lines.push(`DTSTART;TZID=${tz}:${dtStart}`);
      } else {
        lines.push(`DTSTART;VALUE=DATE:${item.plannedDate.replace(/-/g, "")}`);
      }
      const platformName = PLATFORM_SPECS[item.platform]?.name ?? item.platform;
      lines.push(
        `SUMMARY:${escapeIcsText(`[${platformName}] ${item.title || "Planned Post"}`)}`
      );
      lines.push(
        `DESCRIPTION:${escapeIcsText(
          `Workspace: ${workspace.name}\\nFormat: ${item.format}\\nNote: Exported static calendar snapshot from Ramupod Content Planner.`
        )}`
      );
      lines.push("END:VEVENT");
    }

    if (options.includeProductionDeadlines && item.productionDeadline) {
      lines.push("BEGIN:VEVENT");
      lines.push(`UID:prod-${item.id}@ramupod.local`);
      lines.push(`DTSTAMP:${nowStamp}`);
      lines.push(`DTSTART;VALUE=DATE:${item.productionDeadline.replace(/-/g, "")}`);
      lines.push(
        `SUMMARY:${escapeIcsText(`[Production Due] ${item.title || "Content Draft"}`)}`
      );
      lines.push("END:VEVENT");
    }
  }

  lines.push("END:VCALENDAR");
  return lines.join("\r\n");
}

export async function generateWorkspacePdf(
  workspace: ContentWorkspace,
  kind: "calendar" | "weekly" | "campaign" | "performance",
  locale: "en" | "id"
): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const fontRegular = await doc.embedFont(StandardFonts.Helvetica);
  const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);

  const ink = hexToRgb(BRAND_COLORS.ink);
  const orange = hexToRgb(BRAND_COLORS.orange);
  const muted = hexToRgb(BRAND_COLORS.muted);
  const surface = hexToRgb(BRAND_COLORS.surface);

  let page = doc.addPage([595.28, 841.89]); // A4 portrait
  let y = 790;

  const titleByKind = {
    calendar: locale === "id" ? "Kalender Konten" : "Content Calendar",
    weekly: locale === "id" ? "Rencana Produksi Mingguan" : "Weekly Production Plan",
    campaign: locale === "id" ? "Ringkasan Kampanye" : "Campaign Summary",
    performance:
      locale === "id" ? "Laporan Performa Konten" : "Content Performance Report",
  };

  const drawHeader = () => {
    page.drawRectangle({
      x: 40,
      y: 775,
      width: 515,
      height: 38,
      color: orange,
      borderColor: ink,
      borderWidth: 1.5,
    });
    page.drawText(safePdfText(`Ramupod Content Planner - ${titleByKind[kind]}`), {
      x: 52,
      y: 790,
      size: 13,
      font: fontBold,
      color: ink,
    });
    page.drawText(safePdfText(`${workspace.name} | TZ: ${workspace.timeZone}`), {
      x: 52,
      y: 758,
      size: 9,
      font: fontRegular,
      color: muted,
    });
    y = 735;
  };

  const ensureSpace = (needed: number) => {
    if (y - needed < 50) {
      page = doc.addPage([595.28, 841.89]);
      y = 790;
    }
  };

  drawHeader();

  const statusMap = new Map(workspace.statuses.map((s) => [s.id, s.label]));
  const items = workspace.items
    .filter((i) => !i.archived)
    .sort((a, b) => (a.plannedDate ?? "9999").localeCompare(b.plannedDate ?? "9999"));

  if (kind === "calendar" || kind === "weekly") {
    const slice = kind === "weekly" ? items.slice(0, 14) : items;
    if (slice.length === 0) {
      page.drawText(safePdfText("No scheduled or active content items yet."), {
        x: 40,
        y,
        size: 10,
        font: fontRegular,
        color: muted,
      });
    }
    for (const item of slice) {
      ensureSpace(36);
      const dateStr = item.plannedDate || "Unscheduled";
      const platformName = PLATFORM_SPECS[item.platform]?.name ?? item.platform;
      const statusLabel = statusMap.get(item.statusId) ?? item.statusId;
      page.drawRectangle({
        x: 40,
        y: y - 22,
        width: 515,
        height: 28,
        color: surface,
        borderColor: ink,
        borderWidth: 0.8,
      });
      page.drawText(
        safePdfText(`${dateStr} | ${platformName} | ${item.title || "Untitled"}`),
        { x: 48, y: y - 10, size: 9.5, font: fontBold, color: ink }
      );
      page.drawText(safePdfText(`Status: ${statusLabel} | Format: ${item.format}`), {
        x: 48,
        y: y - 20,
        size: 8,
        font: fontRegular,
        color: muted,
      });
      y -= 34;
    }
  } else if (kind === "campaign") {
    for (const camp of workspace.campaigns) {
      ensureSpace(58);
      const linked = items.filter((i) => i.campaignId === camp.id);
      page.drawText(safePdfText(`${camp.name} (${camp.startDate} to ${camp.endDate})`), {
        x: 40,
        y,
        size: 11,
        font: fontBold,
        color: ink,
      });
      y -= 14;
      page.drawText(
        safePdfText(
          `Objective: ${camp.objective || "-"} | Target posts: ${camp.publishingTarget} | Linked items: ${linked.length}`
        ),
        { x: 40, y, size: 9, font: fontRegular, color: muted }
      );
      y -= 24;
    }
    if (workspace.campaigns.length === 0) {
      page.drawText(safePdfText("No campaigns created yet."), {
        x: 40,
        y,
        size: 10,
        font: fontRegular,
        color: muted,
      });
    }
  } else {
    const analytics = computeWorkspaceAnalytics(workspace);
    page.drawText(
      safePdfText(
        `Items: ${analytics.totalItems} | Published: ${analytics.publishedCount} | With Snapshots: ${analytics.itemsWithSnapshots}`
      ),
      { x: 40, y, size: 10, font: fontBold, color: ink }
    );
    y -= 22;
    for (const row of analytics.topPosts) {
      ensureSpace(34);
      const imp = row.snapshot.impressions ?? "-";
      const er = row.derived.engagementRateByImpressions ?? "-";
      page.drawText(
        safePdfText(
          `${row.item.title || "Untitled"} (${PLATFORM_SPECS[row.item.platform]?.name ?? row.item.platform}) - Snapshot: ${row.snapshot.label}`
        ),
        { x: 40, y, size: 9.5, font: fontBold, color: ink }
      );
      y -= 12;
      page.drawText(
        safePdfText(
          `Impressions: ${imp} | Total Engagements: ${row.derived.totalEngagements ?? "-"} | ER(Imp): ${er}%`
        ),
        { x: 48, y, size: 8.5, font: fontRegular, color: muted }
      );
      y -= 18;
    }
  }

  return doc.save();
}

export interface BackupImportValidationResult {
  valid: boolean;
  error?: string;
  workspaces: ContentWorkspace[];
  itemCount: number;
  ideaCount: number;
  campaignCount: number;
}

function sanitizePlainText(input: unknown, maxLen = 12000): string {
  if (typeof input !== "string") return "";
  // Strip script/html tags without altering valid plain prose characters
  return input
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, "")
    .replace(/<[^>]+>/g, "")
    .slice(0, maxLen);
}

function sanitizeSnapshot(raw: unknown): PerformanceSnapshot | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const numOrNull = (val: unknown): number | null =>
    typeof val === "number" && Number.isFinite(val) && val >= 0 ? val : null;

  return {
    id: sanitizePlainText(r.id, 80) || `snap-${Date.now()}`,
    recordedAt: sanitizePlainText(r.recordedAt, 20) || "2026-01-01",
    label: sanitizePlainText(r.label, 40) || "Snapshot",
    impressions: numOrNull(r.impressions),
    reach: numOrNull(r.reach),
    views: numOrNull(r.views),
    likes: numOrNull(r.likes),
    comments: numOrNull(r.comments),
    shares: numOrNull(r.shares),
    saves: numOrNull(r.saves),
    clicks: numOrNull(r.clicks),
    watchTimeMinutes: numOrNull(r.watchTimeMinutes),
    avgViewDurationSeconds: numOrNull(r.avgViewDurationSeconds),
    followersGained: numOrNull(r.followersGained),
  };
}

/**
 * Validates and sanitizes an imported JSON workspace backup prior to applying changes.
 */
export function validateWorkspaceBackupJson(
  rawJson: string
): BackupImportValidationResult {
  try {
    const parsed = JSON.parse(rawJson) as unknown;
    if (!parsed || typeof parsed !== "object") {
      return {
        valid: false,
        error: "Backup file must be a JSON object.",
        workspaces: [],
        itemCount: 0,
        ideaCount: 0,
        campaignCount: 0,
      };
    }

    const obj = parsed as Record<string, unknown>;
    const rawWorkspaces = Array.isArray(obj.workspaces)
      ? obj.workspaces
      : obj.name && Array.isArray(obj.items)
        ? [obj]
        : null;

    if (!rawWorkspaces || rawWorkspaces.length === 0) {
      return {
        valid: false,
        error: "No valid content workspace records found in JSON.",
        workspaces: [],
        itemCount: 0,
        ideaCount: 0,
        campaignCount: 0,
      };
    }

    let itemCount = 0;
    let ideaCount = 0;
    let campaignCount = 0;

    const sanitized: ContentWorkspace[] = rawWorkspaces.map((wRaw, idx) => {
      const w = (wRaw ?? {}) as Record<string, unknown>;
      const itemsRaw = Array.isArray(w.items) ? w.items : [];
      const ideasRaw = Array.isArray(w.ideas) ? w.ideas : [];
      const campaignsRaw = Array.isArray(w.campaigns) ? w.campaigns : [];

      itemCount += itemsRaw.length;
      ideaCount += ideasRaw.length;
      campaignCount += campaignsRaw.length;

      const items: ContentItem[] = itemsRaw.map((iRaw) => {
        const i = (iRaw ?? {}) as Record<string, unknown>;
        const sectionsObj =
          i.sections && typeof i.sections === "object"
            ? Object.fromEntries(
                Object.entries(i.sections as Record<string, unknown>).map(([k, v]) => [
                  k,
                  sanitizePlainText(v),
                ])
              )
            : {};
        const snaps = Array.isArray(i.snapshots)
          ? i.snapshots
              .map(sanitizeSnapshot)
              .filter((s): s is PerformanceSnapshot => s !== null)
          : [];
        return {
          ...(i as unknown as ContentItem),
          id: sanitizePlainText(i.id, 80) || `cnt-${Date.now()}`,
          title: sanitizePlainText(i.title, 240) || "Untitled",
          sections: sectionsObj,
          snapshots: snaps,
          researchNotes: sanitizePlainText(i.researchNotes),
          sourceLinks: sanitizePlainText(i.sourceLinks),
          visualDirection: sanitizePlainText(i.visualDirection),
          productionNotes: sanitizePlainText(i.productionNotes),
          postPubNotes: sanitizePlainText(i.postPubNotes),
        };
      });

      const ideas: IdeaItem[] = ideasRaw.map((dRaw) => {
        const d = (dRaw ?? {}) as Record<string, unknown>;
        return {
          ...(d as unknown as IdeaItem),
          id: sanitizePlainText(d.id, 80) || `idea-${Date.now()}`,
          title: sanitizePlainText(d.title, 240) || "Untitled idea",
          description: sanitizePlainText(d.description),
          hook: sanitizePlainText(d.hook, 500),
          inspirationNotes: sanitizePlainText(d.inspirationNotes),
        };
      });

      return {
        ...(w as unknown as ContentWorkspace),
        id: sanitizePlainText(w.id, 80) || `ws-imp-${Date.now()}-${idx}`,
        name: sanitizePlainText(w.name, 140) || `Imported Workspace ${idx + 1}`,
        description: sanitizePlainText(w.description, 1000),
        brandName: sanitizePlainText(w.brandName, 140),
        targetAudience: sanitizePlainText(w.targetAudience, 500),
        objectives: sanitizePlainText(w.objectives, 1000),
        items,
        ideas,
        campaigns: Array.isArray(w.campaigns)
          ? (w.campaigns as ContentWorkspace["campaigns"])
          : [],
        pillars: Array.isArray(w.pillars)
          ? (w.pillars as ContentWorkspace["pillars"])
          : [],
        statuses: Array.isArray(w.statuses)
          ? (w.statuses as ContentWorkspace["statuses"])
          : [],
        goals: Array.isArray(w.goals) ? (w.goals as ContentWorkspace["goals"]) : [],
        customTemplates: Array.isArray(w.customTemplates)
          ? (w.customTemplates as ContentWorkspace["customTemplates"])
          : [],
        weeklyReviews:
          w.weeklyReviews && typeof w.weeklyReviews === "object"
            ? (w.weeklyReviews as ContentWorkspace["weeklyReviews"])
            : {},
      };
    });

    return {
      valid: true,
      workspaces: sanitized,
      itemCount,
      ideaCount,
      campaignCount,
    };
  } catch (err) {
    return {
      valid: false,
      error: err instanceof Error ? err.message : "Invalid JSON syntax.",
      workspaces: [],
      itemCount: 0,
      ideaCount: 0,
      campaignCount: 0,
    };
  }
}

export { getLatestSnapshot };
