import {
  APPLICATION_SOURCES,
  TERMINAL_STAGES,
  type ApplicationSource,
  type ApplicationStage,
  type ApplicationStageHistory,
  type AttentionItem,
  type JobApplication,
  type OverviewStats,
  type RecruitmentEvent,
  type TrackerFilters,
} from "../types.ts";
import { diffCalendarDays, parseLocalDate } from "./attention.ts";

export interface FunnelStep {
  stage: "submitted" | "screening" | "assessment" | "interview" | "offer";
  count: number;
  percentageOfSubmitted: number;
}

export interface ConversionMetrics {
  submittedCount: number;
  responseRate: number;
  respondedCount: number;
  interviewRate: number;
  interviewedCount: number;
  offerRate: number;
  offerCount: number;
  rejectionRate: number;
  rejectedCount: number;
  avgDaysToFirstResponse: number | null;
  firstResponseSampleSize: number;
}

export interface WeeklyActivityPoint {
  weekStart: string;
  label: string;
  count: number;
}

export interface SourcePerformanceRow {
  source: ApplicationSource;
  submitted: number;
  interviews: number;
  offers: number;
  lowSample: boolean;
}

export interface InsightsSummary {
  submittedThisWeek: number;
  submittedThisMonth: number;
  avgPerWeek: number;
  weeklySeries: WeeklyActivityPoint[];
  funnel: FunnelStep[];
  conversions: ConversionMetrics;
  sourcePerformance: SourcePerformanceRow[];
}

export function computeOverviewStats(
  applications: JobApplication[],
  events: RecruitmentEvent[],
  attentionItems: AttentionItem[],
  now = new Date()
): OverviewStats {
  const nonArchived = applications.filter((a) => !a.archived);
  const active = nonArchived.filter((a) => !TERMINAL_STAGES.includes(a.stage));
  const upcomingInterviewAppIds = new Set(
    events
      .filter(
        (e) =>
          !e.completed &&
          e.category === "interview" &&
          parseLocalDate(e.dateTime).getTime() >= now.getTime() - 12 * 60 * 60 * 1000
      )
      .map((e) => e.applicationId)
  );
  const interviews = nonArchived.filter(
    (a) => a.stage === "interview" || upcomingInterviewAppIds.has(a.id)
  );
  const offers = nonArchived.filter((a) => a.stage === "offer");
  const attentionAppIds = new Set(attentionItems.map((i) => i.applicationId));

  return {
    total: nonArchived.length,
    active: active.length,
    interviews: interviews.length,
    offers: offers.length,
    attention: attentionAppIds.size,
  };
}

export function startOfWeekMonday(date: Date): Date {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const day = d.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  return d;
}

function getSubmittedApplicationIds(
  applications: JobApplication[],
  stageHistory: ApplicationStageHistory[]
): Set<string> {
  const submitted = new Set<string>();
  for (const app of applications) {
    if (app.stage !== "saved" || app.appliedDate) {
      submitted.add(app.id);
    }
  }
  for (const entry of stageHistory) {
    if (entry.toStage !== "saved") {
      submitted.add(entry.applicationId);
    }
  }
  return submitted;
}

export function computeInsights(
  applications: JobApplication[],
  stageHistory: ApplicationStageHistory[],
  _events: RecruitmentEvent[],
  now = new Date()
): InsightsSummary {
  const submittedIds = getSubmittedApplicationIds(applications, stageHistory);
  const submittedApps = applications.filter((a) => submittedIds.has(a.id));

  // History grouped by application
  const historyByApp = new Map<string, ApplicationStageHistory[]>();
  for (const h of stageHistory) {
    const list = historyByApp.get(h.applicationId) ?? [];
    list.push(h);
    historyByApp.set(h.applicationId, list);
  }
  for (const list of historyByApp.values()) {
    list.sort((a, b) => a.changedAt.localeCompare(b.changedAt));
  }

  // Weekly activity (last 8 weeks including current)
  const currentWeekStart = startOfWeekMonday(now);
  const weeklySeries: WeeklyActivityPoint[] = [];
  for (let i = 7; i >= 0; i -= 1) {
    const start = new Date(currentWeekStart);
    start.setDate(start.getDate() - i * 7);
    const end = new Date(start);
    end.setDate(end.getDate() + 7);

    const count = submittedApps.filter((app) => {
      const ref = app.appliedDate || app.createdAt;
      const d = parseLocalDate(ref);
      return d >= start && d < end;
    }).length;

    const label = `${start.getMonth() + 1}/${start.getDate()}`;
    weeklySeries.push({
      weekStart: start.toISOString().slice(0, 10),
      label,
      count,
    });
  }

  const submittedThisWeek = weeklySeries[weeklySeries.length - 1]?.count ?? 0;
  const submittedThisMonth = submittedApps.filter((app) => {
    const d = parseLocalDate(app.appliedDate || app.createdAt);
    return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
  }).length;

  const activeWeeks = Math.max(1, weeklySeries.filter((w) => w.count > 0).length);
  const totalLast8 = weeklySeries.reduce((sum, w) => sum + w.count, 0);
  const avgPerWeek = Math.round((totalLast8 / activeWeeks) * 10) / 10;

  // Funnel using historical stage events (no invented skipped stages)
  const reachedStage = (appId: string, stage: ApplicationStage): boolean => {
    const app = applications.find((a) => a.id === appId);
    if (app?.stage === stage) return true;
    const hist = historyByApp.get(appId) ?? [];
    return hist.some((h) => h.toStage === stage);
  };

  const submittedCount = submittedApps.length;
  const screeningCount = submittedApps.filter((a) =>
    reachedStage(a.id, "screening")
  ).length;
  const assessmentCount = submittedApps.filter((a) =>
    reachedStage(a.id, "assessment")
  ).length;
  const interviewCount = submittedApps.filter((a) =>
    reachedStage(a.id, "interview")
  ).length;
  const offerCount = submittedApps.filter((a) => reachedStage(a.id, "offer")).length;

  const pct = (n: number) =>
    submittedCount > 0 ? Math.round((n / submittedCount) * 100) : 0;

  const funnel: FunnelStep[] = [
    {
      stage: "submitted",
      count: submittedCount,
      percentageOfSubmitted: submittedCount > 0 ? 100 : 0,
    },
    {
      stage: "screening",
      count: screeningCount,
      percentageOfSubmitted: pct(screeningCount),
    },
    {
      stage: "assessment",
      count: assessmentCount,
      percentageOfSubmitted: pct(assessmentCount),
    },
    {
      stage: "interview",
      count: interviewCount,
      percentageOfSubmitted: pct(interviewCount),
    },
    { stage: "offer", count: offerCount, percentageOfSubmitted: pct(offerCount) },
  ];

  // Conversion metrics
  const responseStages = new Set<ApplicationStage>([
    "screening",
    "assessment",
    "interview",
    "offer",
    "rejected",
  ]);
  const respondedApps = submittedApps.filter((a) => {
    if (responseStages.has(a.stage)) return true;
    const hist = historyByApp.get(a.id) ?? [];
    return hist.some((h) => responseStages.has(h.toStage));
  });

  const rejectedCount = submittedApps.filter((a) => a.stage === "rejected").length;

  // Average days to first recorded response
  const responseDays: number[] = [];
  for (const app of respondedApps) {
    const baseStr = app.appliedDate || app.createdAt;
    const baseDate = parseLocalDate(baseStr);
    const hist = historyByApp.get(app.id) ?? [];
    const firstResp = hist.find((h) => responseStages.has(h.toStage));
    if (firstResp) {
      const respDate = parseLocalDate(firstResp.changedAt);
      const diff = diffCalendarDays(baseDate, respDate);
      if (diff >= 0 && diff <= 365) {
        responseDays.push(diff);
      }
    }
  }
  const avgDaysToFirstResponse =
    responseDays.length > 0
      ? Math.round((responseDays.reduce((s, d) => s + d, 0) / responseDays.length) * 10) /
        10
      : null;

  const conversions: ConversionMetrics = {
    submittedCount,
    respondedCount: respondedApps.length,
    responseRate: pct(respondedApps.length),
    interviewedCount: interviewCount,
    interviewRate: pct(interviewCount),
    offerCount,
    offerRate: pct(offerCount),
    rejectedCount,
    rejectionRate: pct(rejectedCount),
    avgDaysToFirstResponse,
    firstResponseSampleSize: responseDays.length,
  };

  // Source performance
  const sourcePerformance: SourcePerformanceRow[] = APPLICATION_SOURCES.map((source) => {
    const group = submittedApps.filter((a) => (a.source ?? "other") === source);
    return {
      source,
      submitted: group.length,
      interviews: group.filter((a) => reachedStage(a.id, "interview")).length,
      offers: group.filter((a) => reachedStage(a.id, "offer")).length,
      lowSample: group.length > 0 && group.length < 5,
    };
  }).filter((row) => row.submitted > 0);

  return {
    submittedThisWeek,
    submittedThisMonth,
    avgPerWeek,
    weeklySeries,
    funnel,
    conversions,
    sourcePerformance,
  };
}

export function filterApplications(
  applications: JobApplication[],
  filters: TrackerFilters,
  attentionAppIds: Set<string>,
  upcomingEventAppIds: Set<string>
): JobApplication[] {
  const q = filters.query.trim().toLowerCase();

  return applications.filter((app) => {
    if (Boolean(app.archived) !== Boolean(filters.archived)) return false;

    if (filters.statFilter) {
      if (filters.statFilter === "active" && TERMINAL_STAGES.includes(app.stage))
        return false;
      if (
        filters.statFilter === "interviews" &&
        app.stage !== "interview" &&
        !upcomingEventAppIds.has(app.id)
      ) {
        return false;
      }
      if (filters.statFilter === "offers" && app.stage !== "offer") return false;
      if (filters.statFilter === "attention" && !attentionAppIds.has(app.id))
        return false;
    }

    if (filters.stages.length > 0 && !filters.stages.includes(app.stage)) return false;
    if (
      filters.employmentTypes.length > 0 &&
      (!app.employmentType || !filters.employmentTypes.includes(app.employmentType))
    ) {
      return false;
    }
    if (
      filters.workArrangements.length > 0 &&
      (!app.workArrangement || !filters.workArrangements.includes(app.workArrangement))
    ) {
      return false;
    }
    if (
      filters.sources.length > 0 &&
      (!app.source || !filters.sources.includes(app.source))
    ) {
      return false;
    }
    if (filters.priorities.length > 0 && !filters.priorities.includes(app.priority))
      return false;
    if (filters.attentionOnly && !attentionAppIds.has(app.id)) return false;
    if (filters.hasUpcomingEvent && !upcomingEventAppIds.has(app.id)) return false;

    if (filters.dateFrom && (!app.appliedDate || app.appliedDate < filters.dateFrom)) {
      return false;
    }
    if (filters.dateTo && (!app.appliedDate || app.appliedDate > filters.dateTo)) {
      return false;
    }

    if (q) {
      const haystack = [
        app.companyName,
        app.jobTitle,
        app.location ?? "",
        app.notes ?? "",
        ...app.tags,
      ]
        .join(" ")
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }

    return true;
  });
}
