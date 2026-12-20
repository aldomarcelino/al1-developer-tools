import {
  calculateCumulativeMetrics,
  calculateSemesterMetrics,
  calculateTargetGpa,
} from "./calculators.ts";
import { formatGpa, gradePointsForLabel } from "./grading.ts";
import type {
  AcademicProfile,
  CourseRecord,
  GradingPolicy,
  RetakePolicy,
  ScenarioRecord,
} from "./types.ts";

export interface WhatIfResult {
  originalSemesterGpa: number | null;
  simulatedSemesterGpa: number | null;
  originalCumulativeGpa: number | null;
  simulatedCumulativeGpa: number | null;
  cumulativeDelta: number | null;
  earnedCreditsDelta: number;
}

export function simulateWhatIfScenario(
  profile: AcademicProfile,
  scenario: ScenarioRecord
): WhatIfResult {
  const originalCum = calculateCumulativeMetrics(profile.semesters, profile.policy, {
    includePlanned: true,
  });

  const targetSemId =
    scenario.semesterId ?? profile.semesters[profile.semesters.length - 1]?.id;
  const origSem = profile.semesters.find((s) => s.id === targetSemId);
  const origSemMetrics = origSem
    ? calculateSemesterMetrics(origSem, profile.policy)
    : null;

  const clonedSemesters = profile.semesters.map((s) => {
    if (s.id !== targetSemId) return s;
    return {
      ...s,
      entryMode: "courses" as const,
      courses: [
        ...s.courses.map((c) => ({
          ...c,
          grade: scenario.gradeOverrides[c.id] ?? c.grade,
        })),
        ...scenario.extraCourses,
      ],
    };
  });

  const simCum = calculateCumulativeMetrics(clonedSemesters, profile.policy, {
    includePlanned: true,
  });
  const simSem = clonedSemesters.find((s) => s.id === targetSemId);
  const simSemMetrics = simSem ? calculateSemesterMetrics(simSem, profile.policy) : null;

  const cumulativeDelta =
    originalCum.cumulativeGpa !== null && simCum.cumulativeGpa !== null
      ? simCum.cumulativeGpa - originalCum.cumulativeGpa
      : null;

  return {
    originalSemesterGpa: origSemMetrics?.gpa ?? null,
    simulatedSemesterGpa: simSemMetrics?.gpa ?? null,
    originalCumulativeGpa: originalCum.cumulativeGpa,
    simulatedCumulativeGpa: simCum.cumulativeGpa,
    cumulativeDelta,
    earnedCreditsDelta: simCum.totalEarnedCredits - originalCum.totalEarnedCredits,
  };
}

export interface RetakeSimulationResult {
  originalCumulativeGpa: number | null;
  projectedCumulativeGpa: number | null;
  gpaImprovement: number | null;
  gpaCreditsDelta: number;
  earnedCreditsDelta: number;
  weightedPointsDelta: number;
}

export function simulateCourseRetake(params: {
  currentGpa: number;
  completedGpaCredits: number;
  originalCredits: number;
  originalGrade: string;
  retakeCredits: number;
  retakeGrade: string;
  retakePolicy: RetakePolicy;
  policy: GradingPolicy;
}): RetakeSimulationResult {
  const {
    currentGpa,
    completedGpaCredits,
    originalCredits,
    originalGrade,
    retakeCredits,
    retakeGrade,
    retakePolicy,
    policy,
  } = params;

  const origPts = gradePointsForLabel(originalGrade, policy);
  const newPts = gradePointsForLabel(retakeGrade, policy);
  if (!origPts || !newPts || completedGpaCredits <= 0) {
    return {
      originalCumulativeGpa: completedGpaCredits > 0 ? currentGpa : null,
      projectedCumulativeGpa: completedGpaCredits > 0 ? currentGpa : null,
      gpaImprovement: null,
      gpaCreditsDelta: 0,
      earnedCreditsDelta: 0,
      weightedPointsDelta: 0,
    };
  }

  const origWeightedTotal = currentGpa * completedGpaCredits;
  let nextWeighted = origWeightedTotal;
  let nextCredits = completedGpaCredits;

  if (retakePolicy === "grade_replacement" || retakePolicy === "latest_attempt") {
    nextWeighted =
      origWeightedTotal -
      originalCredits * origPts.points +
      retakeCredits * newPts.points;
    nextCredits = completedGpaCredits - originalCredits + retakeCredits;
  } else if (retakePolicy === "highest_grade") {
    if (newPts.points > origPts.points) {
      nextWeighted =
        origWeightedTotal -
        originalCredits * origPts.points +
        retakeCredits * newPts.points;
      nextCredits = completedGpaCredits - originalCredits + retakeCredits;
    }
  } else {
    // both_counted
    nextWeighted = origWeightedTotal + retakeCredits * newPts.points;
    nextCredits = completedGpaCredits + retakeCredits;
  }

  const projectedCumulativeGpa = nextCredits > 0 ? nextWeighted / nextCredits : null;
  const earnedCreditsDelta = !origPts.passing && newPts.passing ? retakeCredits : 0;

  return {
    originalCumulativeGpa: currentGpa,
    projectedCumulativeGpa,
    gpaImprovement:
      projectedCumulativeGpa !== null ? projectedCumulativeGpa - currentGpa : null,
    gpaCreditsDelta: nextCredits - completedGpaCredits,
    earnedCreditsDelta,
    weightedPointsDelta: nextWeighted - origWeightedTotal,
  };
}

export interface RetakeOpportunity {
  course: CourseRecord;
  semesterName: string;
  projectedImprovementWithA: number;
}

export function rankRetakeOpportunities(profile: AcademicProfile): RetakeOpportunity[] {
  const cum = calculateCumulativeMetrics(profile.semesters, profile.policy);
  if (cum.cumulativeGpa === null || cum.totalGpaBearingCredits <= 0) return [];

  const bestGrade = profile.policy.scales[0]?.label ?? "A";
  const opportunities: RetakeOpportunity[] = [];

  for (const sem of profile.semesters) {
    if (sem.status !== "completed" || sem.entryMode !== "courses") continue;
    for (const c of sem.courses) {
      if (c.status !== "graded" || c.credits <= 0) continue;
      const gp = gradePointsForLabel(c.grade, profile.policy);
      if (!gp || gp.points >= profile.policy.maxGpa - 0.01) continue;
      const sim = simulateCourseRetake({
        currentGpa: cum.cumulativeGpa,
        completedGpaCredits: cum.totalGpaBearingCredits,
        originalCredits: c.credits,
        originalGrade: c.grade,
        retakeCredits: c.credits,
        retakeGrade: bestGrade,
        retakePolicy: profile.policy.retakePolicy,
        policy: profile.policy,
      });
      if ((sim.gpaImprovement ?? 0) > 0) {
        opportunities.push({
          course: c,
          semesterName: sem.name,
          projectedImprovementWithA: sim.gpaImprovement ?? 0,
        });
      }
    }
  }

  return opportunities
    .sort((a, b) => b.projectedImprovementWithA - a.projectedImprovementWithA)
    .slice(0, 5);
}

export interface GradeCombinationPlan {
  gradesByCourseId: Record<string, string>;
  semesterGpa: number;
  cumulativeGpa: number | null;
  highGradesCount: number;
  diffFromTarget: number;
}

/**
 * Bounded branch-and-bound planner that finds up to `maxResults` valid example
 * grade combinations reaching the target GPA without freezing the UI.
 */
export function planGradeCombinations(params: {
  courses: CourseRecord[];
  currentGpa: number;
  completedCredits: number;
  targetGpa: number;
  targetMode: "semester" | "cumulative";
  policy: GradingPolicy;
  lockedGrades: Record<string, string>;
  maxResults?: number;
}): {
  combinations: GradeCombinationPlan[];
  isApproximate: boolean;
} {
  const {
    courses,
    currentGpa,
    completedCredits,
    targetGpa,
    targetMode,
    policy,
    lockedGrades,
    maxResults = 6,
  } = params;

  const activeCourses = courses.filter((c) => c.credits > 0);
  if (activeCourses.length === 0) return { combinations: [], isApproximate: false };

  const passingScales = [...policy.scales]
    .filter((s) => s.passing)
    .sort((a, b) => b.points - a.points);
  if (passingScales.length === 0) return { combinations: [], isApproximate: false };

  const totalSemCredits = activeCourses.reduce((s, c) => s + c.credits, 0);
  const maxScalePts = passingScales[0].points;
  const highGradeThreshold = Math.max(0, maxScalePts - 0.35);

  const combinations: GradeCombinationPlan[] = [];
  let iterations = 0;
  const MAX_ITERATIONS = 15000;

  // Suffix max points for pruning
  const suffixMax = new Array<number>(activeCourses.length + 1).fill(0);
  for (let i = activeCourses.length - 1; i >= 0; i--) {
    const locked = lockedGrades[activeCourses[i].id];
    const pts = locked
      ? (gradePointsForLabel(locked, policy)?.points ?? maxScalePts)
      : maxScalePts;
    suffixMax[i] = suffixMax[i + 1] + activeCourses[i].credits * pts;
  }

  const currentChoice: Record<string, string> = {};

  function dfs(idx: number, accPoints: number, highCount: number) {
    if (combinations.length >= maxResults || iterations >= MAX_ITERATIONS) return;
    iterations++;

    if (idx === activeCourses.length) {
      const semGpa = accPoints / totalSemCredits;
      const cumGpa =
        completedCredits + totalSemCredits > 0
          ? (currentGpa * completedCredits + accPoints) /
            (completedCredits + totalSemCredits)
          : semGpa;
      const metric = targetMode === "semester" ? semGpa : cumGpa;
      if (metric + 1e-9 >= targetGpa) {
        combinations.push({
          gradesByCourseId: { ...currentChoice },
          semesterGpa: semGpa,
          cumulativeGpa: cumGpa,
          highGradesCount: highCount,
          diffFromTarget: metric - targetGpa,
        });
      }
      return;
    }

    // Upper-bound pruning
    const maxPossiblePoints = accPoints + suffixMax[idx];
    const maxPossibleMetric =
      targetMode === "semester"
        ? maxPossiblePoints / totalSemCredits
        : (currentGpa * completedCredits + maxPossiblePoints) /
          (completedCredits + totalSemCredits);
    if (maxPossibleMetric + 1e-9 < targetGpa) return;

    const course = activeCourses[idx];
    const locked = lockedGrades[course.id];
    if (locked) {
      const pts = gradePointsForLabel(locked, policy)?.points ?? 0;
      currentChoice[course.id] = locked;
      dfs(
        idx + 1,
        accPoints + course.credits * pts,
        highCount + (pts >= highGradeThreshold ? 1 : 0)
      );
      return;
    }

    // Try scales from lowest passing to highest to find realistic (non-all-A) solutions first
    for (let s = passingScales.length - 1; s >= 0; s--) {
      const scale = passingScales[s];
      currentChoice[course.id] = scale.label;
      dfs(
        idx + 1,
        accPoints + course.credits * scale.points,
        highCount + (scale.points >= highGradeThreshold ? 1 : 0)
      );
      if (combinations.length >= maxResults || iterations >= MAX_ITERATIONS) break;
    }
  }

  dfs(0, 0, 0);

  combinations.sort((a, b) => a.diffFromTarget - b.diffFromTarget);
  return {
    combinations,
    isApproximate: iterations >= MAX_ITERATIONS,
  };
}

export function generateAcademicInsights(
  profile: AcademicProfile,
  locale: "en" | "id"
): string[] {
  const id = locale === "id";
  const cum = calculateCumulativeMetrics(profile.semesters, profile.policy);
  const insights: string[] = [];

  if (cum.gpaDeltaFromPrevious !== null && Math.abs(cum.gpaDeltaFromPrevious) >= 0.01) {
    const dir =
      cum.gpaDeltaFromPrevious > 0
        ? id
          ? "meningkat"
          : "increased"
        : id
          ? "turun"
          : "decreased";
    const absStr = formatGpa(Math.abs(cum.gpaDeltaFromPrevious), locale);
    insights.push(
      id
        ? `IPK Anda ${dir} sebesar ${absStr} dibanding semester sebelumnya.`
        : `Your cumulative GPA ${dir} by ${absStr} compared to the previous semester.`
    );
  }

  if (
    cum.cumulativeGpa !== null &&
    profile.graduationCreditRequirement > cum.totalGpaBearingCredits
  ) {
    const rem = profile.graduationCreditRequirement - cum.totalGpaBearingCredits;
    const target = profile.targets[0];
    if (target) {
      const tRes = calculateTargetGpa({
        currentGpa: cum.cumulativeGpa,
        completedCredits: cum.totalGpaBearingCredits,
        futureCredits: rem,
        targetGpa: target.targetGpa,
        maxGpa: profile.policy.maxGpa,
      });
      if (tRes.maxAchievableGpa !== null) {
        insights.push(
          id
            ? `Dengan sisa ${rem} SKS hingga target kelulusan, IPK maksimum yang dapat dicapai adalah ${formatGpa(tRes.maxAchievableGpa, locale)}.`
            : `With ${rem} remaining credits, your maximum achievable graduation GPA is ${formatGpa(tRes.maxAchievableGpa, locale)}.`
        );
      }
      if (tRes.requiredFutureGpa !== null && tRes.feasibility === "achievable") {
        insights.push(
          id
            ? `Untuk mencapai "${target.label}" (${formatGpa(target.targetGpa, locale)}), Anda memerlukan rata-rata IPS ${formatGpa(tRes.requiredFutureGpa, locale)} pada sisa SKS.`
            : `To reach "${target.label}" (${formatGpa(target.targetGpa, locale)}), you need an average future GPA of ${formatGpa(tRes.requiredFutureGpa, locale)}.`
        );
      }
    }
  }

  return insights;
}
