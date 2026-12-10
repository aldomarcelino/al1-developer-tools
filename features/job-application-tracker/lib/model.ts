import { BRAND_COLORS } from "../../../lib/brand-colors.ts";
import {
  SUBMITTED_STAGES,
  type ApplicationPriority,
  type ApplicationSource,
  type ApplicationStage,
  type ApplicationStageHistory,
  type EmploymentType,
  type EventCategory,
  type JobApplication,
  type OfferDetails,
  type PreparationTask,
  type RecruitmentEvent,
  type RecruitmentEventType,
  type SalaryPeriod,
  type TrackerFilters,
  type TrackerStoreData,
  type UserPreferences,
  type WorkArrangement,
} from "../types.ts";

export const STORE_VERSION = 1;

export const DEFAULT_VISIBLE_COLUMNS = [
  "company",
  "position",
  "stage",
  "appliedDate",
  "nextAction",
  "salary",
  "priority",
  "updatedAt",
];

export function createId(prefix = "id"): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 9)}`;
}

export function createDefaultPreferences(): UserPreferences {
  return {
    preferredView: "board",
    followUpDays: 7,
    followUpRemindersEnabled: true,
    hideTerminalStages: false,
    collapsedStages: [],
    visibleColumns: [...DEFAULT_VISIBLE_COLUMNS],
    weeklyGoal: {
      enabled: true,
      target: 8,
    },
  };
}

export function createEmptyStore(isDemoMode = false): TrackerStoreData {
  return {
    version: STORE_VERSION,
    applications: [],
    stageHistory: [],
    events: [],
    tasks: [],
    preferences: createDefaultPreferences(),
    isDemoMode,
  };
}

export function createDefaultFilters(): TrackerFilters {
  return {
    query: "",
    stages: [],
    employmentTypes: [],
    workArrangements: [],
    sources: [],
    priorities: [],
    attentionOnly: false,
    hasUpcomingEvent: false,
    archived: false,
  };
}

export interface CreateApplicationInput {
  companyName: string;
  jobTitle: string;
  stage?: ApplicationStage;
  jobUrl?: string;
  companyWebsite?: string;
  jobDescription?: string;
  employmentType?: EmploymentType;
  workArrangement?: WorkArrangement;
  location?: string;
  expectedSalary?: number;
  offeredSalary?: number;
  currency?: string;
  salaryPeriod?: SalaryPeriod;
  source?: ApplicationSource;
  appliedDate?: string;
  priority?: ApplicationPriority;
  recruiterName?: string;
  recruiterContact?: string;
  nextFollowUpDate?: string;
  tags?: string[];
  notes?: string;
  resumeRef?: string;
  portfolioLinks?: string[];
}

export function isSubmittedStage(stage: ApplicationStage): boolean {
  return SUBMITTED_STAGES.includes(stage);
}

export function todayIsoDate(now = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function createApplication(
  store: TrackerStoreData,
  input: CreateApplicationInput,
  now = new Date()
): { store: TrackerStoreData; application: JobApplication } {
  const nowIso = now.toISOString();
  const stage: ApplicationStage = input.stage ?? "applied";
  const stageApps = store.applications.filter((a) => a.stage === stage && !a.archived);
  const maxOrder = stageApps.reduce((max, a) => Math.max(max, a.order), -1);

  const appliedDate =
    input.appliedDate || (isSubmittedStage(stage) ? todayIsoDate(now) : undefined);

  const application: JobApplication = {
    id: createId("app"),
    companyName: input.companyName.trim(),
    jobTitle: input.jobTitle.trim(),
    jobUrl: input.jobUrl?.trim() || undefined,
    companyWebsite: input.companyWebsite?.trim() || undefined,
    jobDescription: input.jobDescription?.trim() || undefined,
    employmentType: input.employmentType,
    workArrangement: input.workArrangement,
    location: input.location?.trim() || undefined,
    expectedSalary: input.expectedSalary,
    offeredSalary: input.offeredSalary,
    currency: input.currency?.trim() || "IDR",
    salaryPeriod: input.salaryPeriod || "monthly",
    source: input.source,
    appliedDate,
    stage,
    stageUpdatedAt: nowIso,
    priority: input.priority ?? "medium",
    recruiterName: input.recruiterName?.trim() || undefined,
    recruiterContact: input.recruiterContact?.trim() || undefined,
    nextFollowUpDate: input.nextFollowUpDate || undefined,
    tags: (input.tags ?? []).map((t) => t.trim()).filter(Boolean),
    notes: input.notes?.trim() || undefined,
    resumeRef: input.resumeRef?.trim() || undefined,
    portfolioLinks: (input.portfolioLinks ?? []).map((l) => l.trim()).filter(Boolean),
    archived: false,
    order: maxOrder + 1,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  const initialHistory: ApplicationStageHistory = {
    id: createId("hist"),
    applicationId: application.id,
    toStage: stage,
    changedAt: appliedDate && isSubmittedStage(stage) ? `${appliedDate}T09:00:00.000Z` : nowIso,
  };

  return {
    application,
    store: {
      ...store,
      applications: [application, ...store.applications],
      stageHistory: [...store.stageHistory, initialHistory],
    },
  };
}

export function moveApplicationStage(
  store: TrackerStoreData,
  applicationId: string,
  toStage: ApplicationStage,
  now = new Date(),
  targetOrder?: number,
  note?: string
): TrackerStoreData {
  const existing = store.applications.find((a) => a.id === applicationId);
  if (!existing) return store;

  const nowIso = now.toISOString();
  const stageChanged = existing.stage !== toStage;

  const targetStageApps = store.applications.filter(
    (a) => a.stage === toStage && a.id !== applicationId && !a.archived
  );
  const nextOrder =
    targetOrder !== undefined
      ? targetOrder
      : targetStageApps.reduce((max, a) => Math.max(max, a.order), -1) + 1;

  const appliedDate =
    existing.appliedDate || (isSubmittedStage(toStage) ? todayIsoDate(now) : undefined);

  const updatedApp: JobApplication = {
    ...existing,
    stage: toStage,
    stageUpdatedAt: stageChanged ? nowIso : existing.stageUpdatedAt,
    appliedDate,
    order: nextOrder,
    updatedAt: nowIso,
    offer:
      toStage === "offer" && !existing.offer
        ? {
            amount: existing.offeredSalary ?? existing.expectedSalary,
            currency: existing.currency || "IDR",
            period: existing.salaryPeriod || "monthly",
            decision: "pending",
          }
        : existing.offer,
  };

  const nextHistory = stageChanged
    ? [
        ...store.stageHistory,
        {
          id: createId("hist"),
          applicationId,
          fromStage: existing.stage,
          toStage,
          changedAt: nowIso,
          note,
        } satisfies ApplicationStageHistory,
      ]
    : store.stageHistory;

  return {
    ...store,
    applications: store.applications.map((a) => (a.id === applicationId ? updatedApp : a)),
    stageHistory: nextHistory,
  };
}

export function reorderApplicationsInStage(
  store: TrackerStoreData,
  stage: ApplicationStage,
  orderedIds: string[],
  now = new Date()
): TrackerStoreData {
  const orderMap = new Map<string, number>();
  orderedIds.forEach((id, index) => orderMap.set(id, index));
  const nowIso = now.toISOString();

  return {
    ...store,
    applications: store.applications.map((app) => {
      if (app.stage !== stage || !orderMap.has(app.id)) return app;
      return {
        ...app,
        order: orderMap.get(app.id)!,
        updatedAt: nowIso,
      };
    }),
  };
}

export function updateApplication(
  store: TrackerStoreData,
  applicationId: string,
  patch: Partial<Omit<JobApplication, "id" | "createdAt">>,
  now = new Date()
): TrackerStoreData {
  const existing = store.applications.find((a) => a.id === applicationId);
  if (!existing) return store;

  let nextStore = store;
  if (patch.stage && patch.stage !== existing.stage) {
    nextStore = moveApplicationStage(nextStore, applicationId, patch.stage, now);
  }

  const current = nextStore.applications.find((a) => a.id === applicationId)!;
  const nowIso = now.toISOString();

  const updated: JobApplication = {
    ...current,
    ...patch,
    stage: patch.stage ?? current.stage,
    stageUpdatedAt: current.stageUpdatedAt,
    updatedAt: nowIso,
  };

  return {
    ...nextStore,
    applications: nextStore.applications.map((a) => (a.id === applicationId ? updated : a)),
  };
}

export function duplicateApplication(
  store: TrackerStoreData,
  applicationId: string,
  now = new Date()
): { store: TrackerStoreData; application?: JobApplication } {
  const existing = store.applications.find((a) => a.id === applicationId);
  if (!existing) return { store };

  return createApplication(
    store,
    {
      companyName: existing.companyName,
      jobTitle: `${existing.jobTitle} (Copy)`,
      stage: "saved",
      jobUrl: existing.jobUrl,
      companyWebsite: existing.companyWebsite,
      jobDescription: existing.jobDescription,
      employmentType: existing.employmentType,
      workArrangement: existing.workArrangement,
      location: existing.location,
      expectedSalary: existing.expectedSalary,
      currency: existing.currency,
      salaryPeriod: existing.salaryPeriod,
      source: existing.source,
      priority: existing.priority,
      recruiterName: existing.recruiterName,
      recruiterContact: existing.recruiterContact,
      tags: existing.tags,
      notes: existing.notes,
      resumeRef: existing.resumeRef,
      portfolioLinks: existing.portfolioLinks,
    },
    now
  );
}

export function archiveApplications(
  store: TrackerStoreData,
  applicationIds: string[],
  archived: boolean,
  now = new Date()
): TrackerStoreData {
  const idSet = new Set(applicationIds);
  const nowIso = now.toISOString();
  return {
    ...store,
    applications: store.applications.map((app) =>
      idSet.has(app.id) ? { ...app, archived, updatedAt: nowIso } : app
    ),
  };
}

export function bulkChangeStage(
  store: TrackerStoreData,
  applicationIds: string[],
  toStage: ApplicationStage,
  now = new Date()
): TrackerStoreData {
  return applicationIds.reduce(
    (acc, id) => moveApplicationStage(acc, id, toStage, now),
    store
  );
}

export function deleteApplication(store: TrackerStoreData, applicationId: string): TrackerStoreData {
  return {
    ...store,
    applications: store.applications.filter((a) => a.id !== applicationId),
    stageHistory: store.stageHistory.filter((h) => h.applicationId !== applicationId),
    events: store.events.filter((e) => e.applicationId !== applicationId),
    tasks: store.tasks.filter((t) => t.applicationId !== applicationId),
  };
}

export function addManualHistoryEntry(
  store: TrackerStoreData,
  entry: Omit<ApplicationStageHistory, "id">
): TrackerStoreData {
  const newEntry: ApplicationStageHistory = {
    ...entry,
    id: createId("hist"),
    isManual: true,
  };
  return {
    ...store,
    stageHistory: [...store.stageHistory, newEntry].sort((a, b) =>
      a.changedAt.localeCompare(b.changedAt)
    ),
  };
}

export function updateHistoryEntry(
  store: TrackerStoreData,
  historyId: string,
  patch: Partial<Omit<ApplicationStageHistory, "id" | "applicationId">>
): TrackerStoreData {
  return {
    ...store,
    stageHistory: store.stageHistory
      .map((h) => (h.id === historyId ? { ...h, ...patch } : h))
      .sort((a, b) => a.changedAt.localeCompare(b.changedAt)),
  };
}

export function deleteHistoryEntry(store: TrackerStoreData, historyId: string): TrackerStoreData {
  return {
    ...store,
    stageHistory: store.stageHistory.filter((h) => h.id !== historyId),
  };
}

export function inferEventCategory(type: RecruitmentEventType): EventCategory {
  if (
    type === "take-home" ||
    type === "coding-test" ||
    type === "aptitude-test" ||
    type === "case-study"
  ) {
    return "assessment";
  }
  if (type === "follow-up") return "follow-up";
  if (type === "offer-deadline") return "deadline";
  return "interview";
}

export function upsertRecruitmentEvent(
  store: TrackerStoreData,
  event: Omit<RecruitmentEvent, "id"> & { id?: string },
  now = new Date()
): TrackerStoreData {
  const nowIso = now.toISOString();
  const exists = event.id && store.events.some((e) => e.id === event.id);
  const fullEvent: RecruitmentEvent = {
    ...event,
    id: event.id || createId("evt"),
  };

  return {
    ...store,
    events: exists
      ? store.events.map((e) => (e.id === fullEvent.id ? fullEvent : e))
      : [...store.events, fullEvent],
    applications: store.applications.map((a) =>
      a.id === fullEvent.applicationId ? { ...a, updatedAt: nowIso } : a
    ),
  };
}

export function deleteRecruitmentEvent(store: TrackerStoreData, eventId: string): TrackerStoreData {
  return {
    ...store,
    events: store.events.filter((e) => e.id !== eventId),
  };
}

export function addPreparationTask(
  store: TrackerStoreData,
  applicationId: string,
  title: string,
  now = new Date()
): TrackerStoreData {
  const trimmed = title.trim();
  if (!trimmed) return store;
  const task: PreparationTask = {
    id: createId("task"),
    applicationId,
    title: trimmed,
    completed: false,
    createdAt: now.toISOString(),
  };
  return {
    ...store,
    tasks: [...store.tasks, task],
  };
}

export function togglePreparationTask(store: TrackerStoreData, taskId: string): TrackerStoreData {
  return {
    ...store,
    tasks: store.tasks.map((t) => (t.id === taskId ? { ...t, completed: !t.completed } : t)),
  };
}

export function deletePreparationTask(store: TrackerStoreData, taskId: string): TrackerStoreData {
  return {
    ...store,
    tasks: store.tasks.filter((t) => t.id !== taskId),
  };
}

export function updateOfferDetails(
  store: TrackerStoreData,
  applicationId: string,
  offer: OfferDetails,
  now = new Date()
): TrackerStoreData {
  const nowIso = now.toISOString();
  return {
    ...store,
    applications: store.applications.map((a) =>
      a.id === applicationId
        ? {
            ...a,
            offer,
            offeredSalary: offer.amount ?? a.offeredSalary,
            currency: offer.currency || a.currency,
            salaryPeriod: offer.period || a.salaryPeriod,
            updatedAt: nowIso,
          }
        : a
    ),
  };
}

export function markFollowUpCompleted(
  store: TrackerStoreData,
  applicationId: string,
  now = new Date()
): TrackerStoreData {
  const nowIso = now.toISOString();
  return {
    ...store,
    applications: store.applications.map((a) =>
      a.id === applicationId
        ? {
            ...a,
            nextFollowUpDate: undefined,
            followUpDismissedAt: nowIso,
            updatedAt: nowIso,
          }
        : a
    ),
    stageHistory: [
      ...store.stageHistory,
      {
        id: createId("hist"),
        applicationId,
        toStage: store.applications.find((a) => a.id === applicationId)?.stage ?? "applied",
        changedAt: nowIso,
        note: "Follow-up completed",
        isManual: true,
      },
    ],
  };
}

export function rescheduleFollowUp(
  store: TrackerStoreData,
  applicationId: string,
  nextDate: string,
  now = new Date()
): TrackerStoreData {
  const nowIso = now.toISOString();
  return {
    ...store,
    applications: store.applications.map((a) =>
      a.id === applicationId
        ? {
            ...a,
            nextFollowUpDate: nextDate,
            followUpDismissedAt: undefined,
            updatedAt: nowIso,
          }
        : a
    ),
  };
}

export function dismissFollowUpSuggestion(
  store: TrackerStoreData,
  applicationId: string,
  now = new Date()
): TrackerStoreData {
  const nowIso = now.toISOString();
  return {
    ...store,
    applications: store.applications.map((a) =>
      a.id === applicationId
        ? { ...a, followUpDismissedAt: nowIso, updatedAt: nowIso }
        : a
    ),
  };
}

export function getCompanyInitials(companyName: string): string {
  const words = companyName
    .trim()
    .split(/[\s\-_&.,]+/)
    .filter(Boolean);
  if (words.length === 0) return "?";
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[1][0]}`.toUpperCase();
}

const AVATAR_PALETTE = [
  BRAND_COLORS.orange, // Soft orange
  BRAND_COLORS.lilac, // Periwinkle
  BRAND_COLORS.lilac, // Lilac
  BRAND_COLORS.lime, // Lemon yellow
  BRAND_COLORS.green, // Mint
  BRAND_COLORS.error, // Soft coral
];

export function getCompanyAvatarColor(companyName: string): string {
  let hash = 0;
  for (let i = 0; i < companyName.length; i += 1) {
    hash = (hash * 31 + companyName.charCodeAt(i)) | 0;
  }
  return AVATAR_PALETTE[Math.abs(hash) % AVATAR_PALETTE.length];
}
