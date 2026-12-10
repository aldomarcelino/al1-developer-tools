import assert from "node:assert/strict";
import test from "node:test";
import { tools } from "../../../config/tools.ts";
import { toolIcons } from "../../../components/cummon/tool-icons.ts";
import { toolGuides } from "../../../lib/seo/tool-guides.ts";
import { toolSeo } from "../../../lib/seo/tool-metadata.ts";
import {
  calculateCumulativeMetrics,
  calculateMultiSemesterPlan,
  calculateSemesterMetrics,
  calculateTargetGpa,
} from "./calculators.ts";
import {
  defaultGradingPolicy,
  formatGpa,
  parseLocaleNumber,
} from "./grading.ts";
import {
  exportGpaJson,
  parseGpaBackupJson,
  generateAcademicSummaryPdf,
} from "./reports.ts";
import {
  planGradeCombinations,
  simulateCourseRetake,
  simulateWhatIfScenario,
} from "./simulators.ts";
import { createDefaultProfile, createInitialGpaWorkspace } from "./storage.ts";
import type { SemesterRecord } from "./types.ts";

test("Fixture 1: single-semester GPA uses full precision and rounds only for display", () => {
  const policy = defaultGradingPolicy("id_4_0");
  policy.scales.push({ label: "AB", points: 3.5, passing: true });

  const sem: SemesterRecord = {
    id: "s1",
    name: "Semester 1",
    academicYear: "2026/2027",
    status: "completed",
    entryMode: "courses",
    courses: [
      { id: "c1", name: "Course A", credits: 3, grade: "A", status: "graded" }, // 12
      { id: "c2", name: "Course B", credits: 2, grade: "B", status: "graded" }, // 6
      { id: "c3", name: "Course C", credits: 4, grade: "AB", status: "graded" }, // 14
    ],
  };

  const m = calculateSemesterMetrics(sem, policy);
  assert.ok(m.gpa !== null);
  assert.ok(Math.abs(m.gpa - 32 / 9) < 1e-12);
  assert.equal(formatGpa(m.gpa, "en"), "3.56");
  assert.equal(formatGpa(m.gpa, "id"), "3,56");
});

test("Fixture 2: cumulative GPA weights semester GPAs by credits", () => {
  const policy = defaultGradingPolicy("id_4_0");
  const semesters: SemesterRecord[] = [
    {
      id: "s1",
      name: "Sem 1",
      academicYear: "2025/2026",
      status: "completed",
      entryMode: "summary",
      courses: [],
      summaryGpa: 3.5,
      summaryCredits: 20,
    },
    {
      id: "s2",
      name: "Sem 2",
      academicYear: "2025/2026",
      status: "completed",
      entryMode: "summary",
      courses: [],
      summaryGpa: 3.8,
      summaryCredits: 24,
    },
  ];

  const cum = calculateCumulativeMetrics(semesters, policy);
  assert.ok(cum.cumulativeGpa !== null);
  assert.ok(Math.abs(cum.cumulativeGpa - (3.5 * 20 + 3.8 * 24) / 44) < 1e-12);
  assert.equal(formatGpa(cum.cumulativeGpa, "en"), "3.66");
});

test("Fixture 3: impossible target GPA is never capped and reports max achievable GPA", () => {
  const res = calculateTargetGpa({
    currentGpa: 3.25,
    completedCredits: 60,
    futureCredits: 24,
    targetGpa: 3.5,
    maxGpa: 4.0,
  });

  assert.equal(res.feasibility, "impossible");
  assert.ok(res.requiredFutureGpa !== null && Math.abs(res.requiredFutureGpa - 4.125) < 1e-9);
  assert.ok(res.maxAchievableGpa !== null && Math.abs(res.maxAchievableGpa - 3.4642857142857) < 1e-9);

  // Zero future credits
  const zero = calculateTargetGpa({
    currentGpa: 3.25,
    completedCredits: 60,
    futureCredits: 0,
    targetGpa: 3.5,
    maxGpa: 4.0,
  });
  assert.equal(zero.feasibility, "invalid_credits");

  // Already achieved
  const achieved = calculateTargetGpa({
    currentGpa: 3.8,
    completedCredits: 60,
    futureCredits: 20,
    targetGpa: 2.0,
    maxGpa: 4.0,
  });
  assert.equal(achieved.feasibility, "already_achieved");
});

test("handles non-GPA-bearing statuses, zero-credit courses, and Indonesian decimal commas", () => {
  assert.equal(parseLocaleNumber("3,75"), 3.75);
  assert.equal(parseLocaleNumber("3.50"), 3.5);

  const policy = defaultGradingPolicy("id_4_0");
  const sem: SemesterRecord = {
    id: "s1",
    name: "Sem 1",
    academicYear: "2026",
    status: "completed",
    entryMode: "courses",
    courses: [
      { id: "c1", name: "Core", credits: 3, grade: "A", status: "graded" },
      { id: "c2", name: "Seminar", credits: 0, grade: "A", status: "graded" },
      { id: "c3", name: "P/F", credits: 2, grade: "A", status: "pass" },
      { id: "c4", name: "Dropped", credits: 3, grade: "E", status: "withdrawn" },
      { id: "c5", name: "Audit", credits: 2, grade: "A", status: "audit" },
    ],
  };
  const m = calculateSemesterMetrics(sem, policy);
  assert.equal(m.gpa, 4.0);
  assert.equal(m.gpaBearingCredits, 3);
  assert.equal(m.earnedCredits, 5); // Core (3) + Pass (2)
});

test("multi-semester plan, retake policies, and scenario isolation work accurately", () => {
  const plan = calculateMultiSemesterPlan({
    currentGpa: 3.25,
    completedCredits: 60,
    remainingCredits: 40,
    creditsPerSemester: 20,
    targetGpa: 3.5,
    maxGpa: 4.0,
  });
  assert.equal(plan.feasible, true);
  assert.equal(plan.steps.length, 2);

  const policy = defaultGradingPolicy("id_4_0");
  const retakeReplace = simulateCourseRetake({
    currentGpa: 3.0,
    completedGpaCredits: 40,
    originalCredits: 4,
    originalGrade: "C", // 2.0
    retakeCredits: 4,
    retakeGrade: "A", // 4.0
    retakePolicy: "grade_replacement",
    policy,
  });
  // (120 - 8 + 16) / 40 = 128 / 40 = 3.20
  assert.equal(retakeReplace.projectedCumulativeGpa, 3.2);
  assert.equal(retakeReplace.gpaCreditsDelta, 0);

  const retakeBoth = simulateCourseRetake({
    currentGpa: 3.0,
    completedGpaCredits: 40,
    originalCredits: 4,
    originalGrade: "C",
    retakeCredits: 4,
    retakeGrade: "A",
    retakePolicy: "both_counted",
    policy,
  });
  // (120 + 16) / 44 = 3.0909...
  assert.ok(retakeBoth.projectedCumulativeGpa !== null && Math.abs(retakeBoth.projectedCumulativeGpa - 136 / 44) < 1e-9);
  assert.equal(retakeBoth.gpaCreditsDelta, 4);

  // Scenario isolation
  const profile = createDefaultProfile();
  const origFirstGrade = profile.semesters[0].courses[1].grade;
  const sim = simulateWhatIfScenario(profile, {
    id: "scn1",
    name: "Optimistic",
    kind: "optimistic",
    semesterId: profile.semesters[0].id,
    gradeOverrides: { [profile.semesters[0].courses[1].id]: "A" },
    extraCourses: [],
  });
  assert.ok((sim.cumulativeDelta ?? 0) > 0);
  assert.equal(profile.semesters[0].courses[1].grade, origFirstGrade);
});

test("grade combination planner respects locked grades and finds valid plans", () => {
  const profile = createDefaultProfile();
  const courses = profile.semesters[0].courses;
  const locked = { [courses[0].id]: "A" };
  const plan = planGradeCombinations({
    courses,
    currentGpa: 3.5,
    completedCredits: 20,
    targetGpa: 3.7,
    targetMode: "semester",
    policy: profile.policy,
    lockedGrades: locked,
  });
  assert.ok(plan.combinations.length > 0);
  for (const c of plan.combinations) {
    assert.equal(c.gradesByCourseId[courses[0].id], "A");
    assert.ok(c.semesterGpa + 1e-9 >= 3.7);
  }
});

test("JSON backup round-trip and unofficial PDF summary generation work", async () => {
  const ws = createInitialGpaWorkspace();
  const json = exportGpaJson(ws);
  const restored = parseGpaBackupJson(json);
  assert.equal(restored.profiles.length, 1);

  const pdfBlob = await generateAcademicSummaryPdf(ws.profiles[0], "en");
  assert.ok(pdfBlob.size > 500);
  assert.equal(pdfBlob.type, "application/pdf");
});

test("gpa-ipk-simulator is registered with unique icon, SEO metadata, and guide without em-dashes", () => {
  const entry = tools.find((t) => t.slug === "gpa-ipk-simulator");
  assert.ok(entry);
  assert.equal(entry.status, "available");
  assert.ok(toolIcons[entry.icon]);

  const seo = toolSeo["gpa-ipk-simulator"];
  assert.ok(seo.title.length > 0);
  assert.ok(!seo.title.includes("—") && !seo.description.includes("—") && !seo.note.includes("—"));

  const guide = toolGuides["gpa-ipk-simulator"];
  assert.equal(guide.steps.length, 3);
  assert.ok(!guide.steps.some((s) => s.includes("—")));
});
