import type {
  ContentFormat,
  ContentItem,
  ContentPillar,
  ContentWorkspace,
  PerformanceSnapshot,
  PlatformId,
} from "../types";

export interface DerivedMetricsResult {
  totalEngagements: number | null;
  engagementRateByImpressions: number | null;
  engagementRateByReach: number | null;
  clickThroughRate: number | null;
  formulas: {
    erImpressions: string;
    erReach: string;
    ctr: string;
  };
}

function isMetricNumber(val: number | null | undefined): val is number {
  return typeof val === "number" && Number.isFinite(val) && val >= 0;
}

/**
 * Returns the latest PerformanceSnapshot sorted chronologically by recordedAt without mutating history.
 */
export function getLatestSnapshot(item: ContentItem): PerformanceSnapshot | null {
  if (!item.snapshots || item.snapshots.length === 0) return null;
  return [...item.snapshots].sort((a, b) => b.recordedAt.localeCompare(a.recordedAt))[0];
}

/**
 * Computes derived engagement and CTR metrics strictly when denominators (> 0) and inputs are provided.
 * Missing inputs (`null` or `undefined`) are NEVER coerced into zero.
 */
export function computeDerivedMetrics(
  snapshot: PerformanceSnapshot | null
): DerivedMetricsResult {
  const formulas = {
    erImpressions: "(likes + comments + shares + saves) / impressions * 100",
    erReach: "(likes + comments + shares + saves) / reach * 100",
    ctr: "clicks / impressions * 100",
  };

  if (!snapshot) {
    return {
      totalEngagements: null,
      engagementRateByImpressions: null,
      engagementRateByReach: null,
      clickThroughRate: null,
      formulas,
    };
  }

  const components = [snapshot.likes, snapshot.comments, snapshot.shares, snapshot.saves];
  const hasAnyEngagementInput = components.some(isMetricNumber);
  const totalEngagements = hasAnyEngagementInput
    ? components.reduce<number>((acc, v) => acc + (isMetricNumber(v) ? v : 0), 0)
    : null;

  const impressions = isMetricNumber(snapshot.impressions) ? snapshot.impressions : null;
  const reach = isMetricNumber(snapshot.reach) ? snapshot.reach : null;
  const clicks = isMetricNumber(snapshot.clicks) ? snapshot.clicks : null;

  const engagementRateByImpressions =
    totalEngagements !== null && impressions !== null && impressions > 0
      ? Number(((totalEngagements / impressions) * 100).toFixed(2))
      : null;

  const engagementRateByReach =
    totalEngagements !== null && reach !== null && reach > 0
      ? Number(((totalEngagements / reach) * 100).toFixed(2))
      : null;

  const clickThroughRate =
    clicks !== null && impressions !== null && impressions > 0
      ? Number(((clicks / impressions) * 100).toFixed(2))
      : null;

  return {
    totalEngagements,
    engagementRateByImpressions,
    engagementRateByReach,
    clickThroughRate,
    formulas,
  };
}

export interface PillarMixRow {
  pillar: ContentPillar;
  targetPercent: number;
  plannedCount: number;
  plannedPercent: number;
  publishedCount: number;
  publishedPercent: number;
  underrepresented: boolean;
}

export function computePillarMix(workspace: ContentWorkspace): PillarMixRow[] {
  const activePillars = workspace.pillars.filter((p) => !p.archived);
  const items = workspace.items.filter((i) => !i.archived);
  const statusMap = new Map(workspace.statuses.map((s) => [s.id, s]));

  const isPublished = (i: ContentItem) =>
    statusMap.get(i.statusId)?.category === "published" || Boolean(i.actualPublishedDate);

  const plannedTotal = items.length;
  const publishedItems = items.filter(isPublished);
  const publishedTotal = publishedItems.length;

  return activePillars.map((pillar) => {
    const plannedCount = items.filter((i) => i.pillarId === pillar.id).length;
    const publishedCount = publishedItems.filter((i) => i.pillarId === pillar.id).length;

    const plannedPercent =
      plannedTotal > 0 ? Math.round((plannedCount / plannedTotal) * 100) : 0;
    const publishedPercent =
      publishedTotal > 0 ? Math.round((publishedCount / publishedTotal) * 100) : 0;

    const comparePercent = publishedTotal > 0 ? publishedPercent : plannedPercent;
    const underrepresented =
      (plannedTotal > 0 || publishedTotal > 0) &&
      pillar.targetPercent - comparePercent >= 10;

    return {
      pillar,
      targetPercent: pillar.targetPercent,
      plannedCount,
      plannedPercent,
      publishedCount,
      publishedPercent,
      underrepresented,
    };
  });
}

export interface FormatPerformanceSummary {
  format: ContentFormat;
  itemCount: number;
  snapshotSampleSize: number;
  avgImpressions: number | null;
  avgSaves: number | null;
  avgErByImpressions: number | null;
}

export interface AnalyticsInsight {
  id: string;
  key:
    | "planned_vs_published"
    | "saves_by_format"
    | "impressions_by_pillar"
    | "concentration"
    | "insufficient_data";
  sampleSize: number;
  params: Record<string, string | number>;
}

export interface AnalyticsSummary {
  totalItems: number;
  publishedCount: number;
  plannedCount: number;
  itemsWithSnapshots: number;
  byPlatform: Array<{
    platform: PlatformId;
    publishedCount: number;
    snapshotCount: number;
    avgImpressions: number | null;
    avgErImpressions: number | null;
  }>;
  byFormat: FormatPerformanceSummary[];
  topPosts: Array<{
    item: ContentItem;
    snapshot: PerformanceSnapshot;
    derived: DerivedMetricsResult;
  }>;
  insights: AnalyticsInsight[];
}

export function computeWorkspaceAnalytics(
  workspace: ContentWorkspace,
  filters?: {
    platform?: PlatformId | "all";
    campaignId?: string | "all";
    pillarId?: string | "all";
    dateFrom?: string;
    dateTo?: string;
  }
): AnalyticsSummary {
  const statusMap = new Map(workspace.statuses.map((s) => [s.id, s]));
  const items = workspace.items.filter((item) => {
    if (item.archived) return false;
    if (
      filters?.platform &&
      filters.platform !== "all" &&
      item.platform !== filters.platform
    ) {
      return false;
    }
    if (
      filters?.campaignId &&
      filters.campaignId !== "all" &&
      item.campaignId !== filters.campaignId
    ) {
      return false;
    }
    if (
      filters?.pillarId &&
      filters.pillarId !== "all" &&
      item.pillarId !== filters.pillarId
    ) {
      return false;
    }
    const refDate = item.actualPublishedDate ?? item.plannedDate;
    if (filters?.dateFrom && refDate && refDate < filters.dateFrom) return false;
    if (filters?.dateTo && refDate && refDate > filters.dateTo) return false;
    return true;
  });

  const publishedItems = items.filter(
    (i) =>
      statusMap.get(i.statusId)?.category === "published" ||
      Boolean(i.actualPublishedDate)
  );
  const plannedItems = items.filter((i) => Boolean(i.plannedDate));

  const latestEntries = items
    .map((item) => {
      const snapshot = getLatestSnapshot(item);
      if (!snapshot) return null;
      return {
        item,
        snapshot,
        derived: computeDerivedMetrics(snapshot),
      };
    })
    .filter((entry): entry is NonNullable<typeof entry> => entry !== null);

  // Platform breakdown
  const platformSet = Array.from(new Set(items.map((i) => i.platform)));
  const byPlatform = platformSet.map((platform) => {
    const pItems = items.filter((i) => i.platform === platform);
    const pPublished = pItems.filter(
      (i) =>
        statusMap.get(i.statusId)?.category === "published" ||
        Boolean(i.actualPublishedDate)
    );
    const pSnaps = latestEntries.filter((e) => e.item.platform === platform);
    const impValues = pSnaps.map((e) => e.snapshot.impressions).filter(isMetricNumber);
    const erValues = pSnaps
      .map((e) => e.derived.engagementRateByImpressions)
      .filter((v): v is number => v !== null);

    return {
      platform,
      publishedCount: pPublished.length,
      snapshotCount: pSnaps.length,
      avgImpressions:
        impValues.length > 0
          ? Math.round(impValues.reduce((a, b) => a + b, 0) / impValues.length)
          : null,
      avgErImpressions:
        erValues.length > 0
          ? Number((erValues.reduce((a, b) => a + b, 0) / erValues.length).toFixed(2))
          : null,
    };
  });

  // Format breakdown
  const formatSet = Array.from(new Set(items.map((i) => i.format)));
  const byFormat: FormatPerformanceSummary[] = formatSet.map((format) => {
    const fItems = items.filter((i) => i.format === format);
    const fSnaps = latestEntries.filter((e) => e.item.format === format);
    const impValues = fSnaps.map((e) => e.snapshot.impressions).filter(isMetricNumber);
    const saveValues = fSnaps.map((e) => e.snapshot.saves).filter(isMetricNumber);
    const erValues = fSnaps
      .map((e) => e.derived.engagementRateByImpressions)
      .filter((v): v is number => v !== null);

    return {
      format,
      itemCount: fItems.length,
      snapshotSampleSize: fSnaps.length,
      avgImpressions:
        impValues.length > 0
          ? Math.round(impValues.reduce((a, b) => a + b, 0) / impValues.length)
          : null,
      avgSaves:
        saveValues.length > 0
          ? Number((saveValues.reduce((a, b) => a + b, 0) / saveValues.length).toFixed(1))
          : null,
      avgErByImpressions:
        erValues.length > 0
          ? Number((erValues.reduce((a, b) => a + b, 0) / erValues.length).toFixed(2))
          : null,
    };
  });

  const topPosts = [...latestEntries]
    .sort((a, b) => {
      const aScore = a.derived.totalEngagements ?? a.snapshot.impressions ?? 0;
      const bScore = b.derived.totalEngagements ?? b.snapshot.impressions ?? 0;
      return bScore - aScore;
    })
    .slice(0, 5);

  const insights: AnalyticsInsight[] = [];

  if (plannedItems.length > 0) {
    insights.push({
      id: "insight-planned-published",
      key: "planned_vs_published",
      sampleSize: plannedItems.length,
      params: {
        published: publishedItems.length,
        planned: plannedItems.length,
      },
    });
  }

  // Format save comparison (only when >=2 formats have >=2 snapshots each)
  const formatsWithSaves = byFormat
    .filter((f) => f.snapshotSampleSize >= 2 && f.avgSaves !== null)
    .sort((a, b) => (b.avgSaves ?? 0) - (a.avgSaves ?? 0));
  if (formatsWithSaves.length >= 2) {
    const topF = formatsWithSaves[0];
    const nextF = formatsWithSaves[1];
    if ((topF.avgSaves ?? 0) > (nextF.avgSaves ?? 0)) {
      insights.push({
        id: "insight-saves-format",
        key: "saves_by_format",
        sampleSize: topF.snapshotSampleSize + nextF.snapshotSampleSize,
        params: {
          topFormat: topF.format,
          topAvgSaves: topF.avgSaves ?? 0,
          otherFormat: nextF.format,
          otherAvgSaves: nextF.avgSaves ?? 0,
        },
      });
    }
  }

  // Pillar impressions comparison (only when >=2 pillars have >=2 snapshots)
  const pillarMap = new Map(workspace.pillars.map((p) => [p.id, p]));
  const pillarImps = workspace.pillars
    .map((pillar) => {
      const snaps = latestEntries.filter((e) => e.item.pillarId === pillar.id);
      const imps = snaps.map((e) => e.snapshot.impressions).filter(isMetricNumber);
      if (imps.length < 2) return null;
      return {
        pillar,
        count: imps.length,
        avgImp: Math.round(imps.reduce((a, b) => a + b, 0) / imps.length),
      };
    })
    .filter((v): v is NonNullable<typeof v> => v !== null)
    .sort((a, b) => b.avgImp - a.avgImp);

  if (pillarImps.length >= 2) {
    insights.push({
      id: "insight-pillar-impressions",
      key: "impressions_by_pillar",
      sampleSize: pillarImps[0].count + pillarImps[1].count,
      params: {
        topPillar: pillarMap.get(pillarImps[0].pillar.id)?.name ?? "",
        topAvg: pillarImps[0].avgImp,
        otherPillar: pillarMap.get(pillarImps[1].pillar.id)?.name ?? "",
        otherAvg: pillarImps[1].avgImp,
      },
    });
  }

  // Engagement concentration check
  if (latestEntries.length >= 4) {
    const engagements = latestEntries
      .map((e) => e.derived.totalEngagements ?? 0)
      .sort((a, b) => b - a);
    const total = engagements.reduce((a, b) => a + b, 0);
    if (total > 0) {
      const top2Share = Math.round(((engagements[0] + engagements[1]) / total) * 100);
      if (top2Share >= 50) {
        insights.push({
          id: "insight-concentration",
          key: "concentration",
          sampleSize: latestEntries.length,
          params: { sharePercent: top2Share, count: 2, totalCount: latestEntries.length },
        });
      }
    }
  }

  if (latestEntries.length < 2) {
    insights.push({
      id: "insight-insufficient",
      key: "insufficient_data",
      sampleSize: latestEntries.length,
      params: { count: latestEntries.length },
    });
  }

  return {
    totalItems: items.length,
    publishedCount: publishedItems.length,
    plannedCount: plannedItems.length,
    itemsWithSnapshots: latestEntries.length,
    byPlatform,
    byFormat,
    topPosts,
    insights,
  };
}
