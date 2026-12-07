import assert from "node:assert/strict";
import test from "node:test";
import { computeInsights, computeOverviewStats, filterApplications } from "./analytics.ts";
import { computeAttentionItems, diffCalendarDays, parseLocalDate } from "./attention.ts";
import {
  applyCsvImport,
  exportApplicationsToCsv,
  exportStoreToJson,
  generateIcsCalendar,
  guessCsvColumnMapping,
  parseCsvText,
  parseJsonBackup,
  validateCsvImport,
} from "./import-export.ts";
import {
  addPreparationTask,
  createApplication,
  createDefaultFilters,
  createEmptyStore,
  deleteApplication,
  dismissFollowUpSuggestion,
  markFollowUpCompleted,
  moveApplicationStage,
  togglePreparationTask,
  upsertRecruitmentEvent,
} from "./model.ts";
import { createSampleTrackerData } from "./sample-data.ts";
import { migrateTrackerData } from "./storage.ts";

test("createApplication records initial stage history and sets appliedDate for submitted stages", () => {
  const now = new Date("2026-12-07T10:00:00.000Z");
  const { store, application } = createApplication(
    createEmptyStore(),
    { companyName: "Acme Corp", jobTitle: "Frontend Engineer", stage: "applied" },
    now
  );

  assert.equal(store.applications.length, 1);
  assert.equal(application.companyName, "Acme Corp");
  assert.equal(application.appliedDate, "2026-12-07");
  assert.equal(store.stageHistory.length, 1);
  assert.equal(store.stageHistory[0].toStage, "applied");
});

test("moveApplicationStage appends stage history and initializes offer details when moving to offer", () => {
  const t1 = new Date("2026-12-01T10:00:00.000Z");
  const t2 = new Date("2026-12-05T14:00:00.000Z");
  const created = createApplication(
    createEmptyStore(),
    { companyName: "Linearity", jobTitle: "Design Engineer", stage: "saved" },
    t1
  );
  assert.equal(created.application.appliedDate, undefined);

  let store = moveApplicationStage(created.store, created.application.id, "interview", t2);
  assert.equal(store.applications[0].stage, "interview");
  assert.equal(store.applications[0].appliedDate, "2026-12-05");
  assert.equal(store.stageHistory.length, 2);
  assert.equal(store.stageHistory[1].fromStage, "saved");
  assert.equal(store.stageHistory[1].toStage, "interview");

  store = moveApplicationStage(store, created.application.id, "offer", t2);
  assert.equal(store.applications[0].offer?.decision, "pending");
  assert.equal(store.stageHistory.length, 3);
});

test("deleteApplication cascades to history, events, and tasks", () => {
  const now = new Date("2026-12-07T10:00:00.000Z");
  const { store: s1, application } = createApplication(
    createEmptyStore(),
    { companyName: "GoTo", jobTitle: "SWE" },
    now
  );
  let store = upsertRecruitmentEvent(
    s1,
    {
      applicationId: application.id,
      title: "HR Call",
      type: "hr-screening",
      category: "interview",
      dateTime: "2026-12-09T10:00:00.000Z",
      completed: false,
    },
    now
  );
  store = addPreparationTask(store, application.id, "Read tech blog", now);
  assert.equal(store.events.length, 1);
  assert.equal(store.tasks.length, 1);

  store = deleteApplication(store, application.id);
  assert.equal(store.applications.length, 0);
  assert.equal(store.stageHistory.length, 0);
  assert.equal(store.events.length, 0);
  assert.equal(store.tasks.length, 0);
});

test("attention engine detects 7-day follow-up suggestions, overdue assessments, and respects dismissals", () => {
  const now = new Date("2026-12-10T10:00:00");
  let store = createEmptyStore();

  // Applied 8 days ago with no response -> suggested follow-up
  const app1 = createApplication(
    store,
    {
      companyName: "Bibit",
      jobTitle: "Web Dev",
      stage: "applied",
      appliedDate: "2026-12-02",
    },
    now
  );
  store = app1.store;

  // Overdue assessment
  const app2 = createApplication(
    store,
    { companyName: "Traveloka", jobTitle: "Product Engineer", stage: "assessment" },
    now
  );
  store = app2.store;
  store = upsertRecruitmentEvent(
    store,
    {
      applicationId: app2.application.id,
      title: "Take-home UI",
      type: "take-home",
      category: "assessment",
      dateTime: "2026-12-08T17:00:00",
      deadline: "2026-12-08T23:59:00",
      completed: false,
    },
    now
  );

  const items = computeAttentionItems(store.applications, store.events, store.preferences, now);
  assert.equal(items.length, 2);
  assert.equal(items[0].kind, "overdue-assessment");
  assert.equal(items[0].isOverdue, true);
  assert.equal(items[0].isDeadline, true);
  assert.equal(items[1].kind, "follow-up-suggested");
  assert.equal(items[1].isDeadline, false);
  assert.equal(items[1].daysSinceApplied, 8);

  // Dismiss suggestion -> disappears
  store = dismissFollowUpSuggestion(store, app1.application.id, now);
  const afterDismiss = computeAttentionItems(
    store.applications,
    store.events,
    store.preferences,
    now
  );
  assert.equal(afterDismiss.length, 1);
  assert.equal(afterDismiss[0].applicationId, app2.application.id);

  // Mark follow-up completed records manual history
  store = markFollowUpCompleted(store, app1.application.id, now);
  assert.ok(store.stageHistory.some((h) => h.note === "Follow-up completed"));
});

test("analytics funnel counts unique applications from actual history without inventing skipped stages", () => {
  const t1 = new Date("2026-12-01T09:00:00.000Z");
  const t2 = new Date("2026-12-04T09:00:00.000Z");
  let store = createEmptyStore();

  // App 1: Saved only (must be excluded from submitted conversion denominator)
  store = createApplication(
    store,
    { companyName: "SavedCo", jobTitle: "Designer", stage: "saved" },
    t1
  ).store;

  // App 2: Applied -> skipped screening & assessment -> directly Interview -> Offer
  const a2 = createApplication(
    store,
    { companyName: "DirectCo", jobTitle: "Engineer", stage: "applied", source: "referral" },
    t1
  );
  store = moveApplicationStage(a2.store, a2.application.id, "interview", t2);
  store = moveApplicationStage(store, a2.application.id, "offer", t2);

  // App 3: Applied -> Rejected
  const a3 = createApplication(
    store,
    { companyName: "RejectCo", jobTitle: "Engineer", stage: "applied", source: "linkedin" },
    t1
  );
  store = moveApplicationStage(a3.store, a3.application.id, "rejected", t2);

  const insights = computeInsights(store.applications, store.stageHistory, store.events, t2);
  assert.equal(insights.conversions.submittedCount, 2);
  assert.equal(insights.conversions.interviewRate, 50);
  assert.equal(insights.conversions.offerRate, 50);
  assert.equal(insights.conversions.rejectionRate, 50);
  assert.equal(insights.conversions.avgDaysToFirstResponse, 3);

  const funnelMap = Object.fromEntries(insights.funnel.map((f) => [f.stage, f.count]));
  assert.equal(funnelMap.submitted, 2);
  assert.equal(funnelMap.screening, 0);
  assert.equal(funnelMap.assessment, 0);
  assert.equal(funnelMap.interview, 1);
  assert.equal(funnelMap.offer, 1);
});

test("JSON backup/restore, CSV import validation/dedupe, and ICS export work end-to-end", () => {
  const sample = createSampleTrackerData();
  const jsonText = exportStoreToJson(sample);
  const restored = parseJsonBackup(jsonText);
  assert.equal(restored.ok, true);
  if (restored.ok) {
    assert.equal(restored.data.applications.length, sample.applications.length);
    assert.equal(restored.data.stageHistory.length, sample.stageHistory.length);
    assert.equal(restored.data.isDemoMode, false);
  }

  const csvText = exportApplicationsToCsv(sample.applications);
  const parsedCsv = parseCsvText(csvText);
  assert.equal(parsedCsv.rows.length, sample.applications.length);
  const mapping = guessCsvColumnMapping(parsedCsv.headers);
  const validated = validateCsvImport(parsedCsv, mapping, sample.applications);
  assert.ok(validated.every((r) => r.isDuplicate && !r.error));

  // Importing all duplicates with skipDuplicates=true adds 0 rows
  const afterSkip = applyCsvImport(sample, validated, true);
  assert.equal(afterSkip.applications.length, sample.applications.length);

  // ICS export includes VCALENDAR and VEVENT
  const appMap = new Map(sample.applications.map((a) => [a.id, a]));
  const ics = generateIcsCalendar(sample.events, appMap);
  assert.ok(ics.includes("BEGIN:VCALENDAR"));
  assert.ok(ics.includes("BEGIN:VEVENT"));
  assert.ok(ics.includes("Technical Deep-Dive Interview"));
});

test("migrateTrackerData sanitizes invalid preferences and preserves valid records", () => {
  const migrated = migrateTrackerData({
    version: 1,
    applications: [
      { id: "a1", companyName: "Acme", jobTitle: "Dev", stage: "invalid-stage" },
      { bad: true },
    ],
    preferences: {
      preferredView: "unknown",
      followUpDays: 500,
    },
  });
  assert.ok(migrated);
  assert.equal(migrated.applications.length, 1);
  assert.equal(migrated.applications[0].stage, "applied");
  assert.equal(migrated.preferences.preferredView, "board");
  assert.equal(migrated.preferences.followUpDays, 90);
});

test("date helpers and overview stats + filters work accurately", () => {
  const d1 = parseLocalDate("2026-12-01");
  const d2 = parseLocalDate("2026-12-08");
  assert.equal(diffCalendarDays(d1, d2), 7);

  const sample = createSampleTrackerData();
  const attention = computeAttentionItems(
    sample.applications,
    sample.events,
    sample.preferences
  );
  const stats = computeOverviewStats(sample.applications, sample.events, attention);
  assert.equal(stats.total, 7);
  assert.equal(stats.offers, 1);

  const filters = { ...createDefaultFilters(), query: "goto" };
  const filtered = filterApplications(sample.applications, filters, new Set(), new Set());
  assert.equal(filtered.length, 1);
  assert.equal(filtered[0].companyName, "GoTo Financial");

  // Toggle task
  const firstTaskId = sample.tasks[0].id;
  const toggled = togglePreparationTask(sample, firstTaskId);
  assert.equal(toggled.tasks[0].completed, !sample.tasks[0].completed);
});
