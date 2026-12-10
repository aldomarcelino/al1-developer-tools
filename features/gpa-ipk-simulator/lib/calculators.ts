import { resolveCourseOutcome } from "./grading.ts";
import type {
  CourseRecord,
  CumulativeMetrics,
  GradingPolicy,
  SemesterMetrics,
  SemesterRecord,
  TargetFeasibility,
  TargetSimulationResult,
  TrajectoryPoint,
} from "./types.ts";

export function calculateSemesterMetrics(
  semester: SemesterRecord,
  policy: GradingPolicy
): SemesterMetrics {
  if (semester.entryMode === "summary") {
    const credits = Math.max(0, semester.summaryCredits ?? 0);
    const gpa =
      credits > 0 &&
      semester.summaryGpa !== undefined &&
      Number.isFinite(semester.summaryGpa)
        ? semester.summaryGpa
        : null;
    const earned = Math.max(0, semester.summaryEarnedCredits ?? credits);
    const weightedPoints = gpa !== null ? gpa * credits : 0;
    return {
      gpa,
      registeredCredits: credits,
      gpaBearingCredits: gpa !== null ? credits : 0,
      earnedCredits: earned,
      weightedPoints,
      courseCount: semester.courses.length,
    };
  }

  let registeredCredits = 0;
  let gpaBearingCredits = 0;
  let earnedCredits = 0;
  let weightedPoints = 0;

  for (const c of semester.courses) {
    const cr = Math.max(0, c.credits);
    registeredCredits += cr;
    const outcome = resolveCourseOutcome(c, policy);
    if (outcome.earned) earnedCredits += cr;
    if (outcome.gpaBearing) {
      gpaBearingCredits += cr;
      weightedPoints += cr * outcome.points;
    }
  }

  return {
    gpa: gpaBearingCredits > 0 ? weightedPoints / gpaBearingCredits : null,
    registeredCredits,
    gpaBearingCredits,
    earnedCredits,
    weightedPoints,
    courseCount: semester.courses.length,
  };
}

/**
 * Resolves effective courses across semesters when retake policies are active.
 * Ensures earned credits are never counted twice for repeated courses.
 */
function resolveRetakeFilteredCourses(
  semesters: SemesterRecord[],
  policy: GradingPolicy
): Map<string, { includeInGpa: boolean; includeInEarned: boolean }> {
  // Group retake chains by root course id
  const chains = new Map<string, Array<{ course: CourseRecord; semIdx: number }>>();
  const allCourseEntries: Array<{ course: CourseRecord; semIdx: number }> = [];

  semesters.forEach((sem, semIdx) => {
    if (sem.entryMode !== "courses") return;
    for (const c of sem.courses) {
      allCourseEntries.push({ course: c, semIdx });
    }
  });

  const parentOf = new Map<string, string>();
  for (const { course } of allCourseEntries) {
    if (course.retakeOfCourseId) {
      parentOf.set(course.id, course.retakeOfCourseId);
    }
  }
  const findRoot = (id: string): string => {
    let cur = id;
    const seen = new Set<string>();
    while (parentOf.has(cur) && !seen.has(cur)) {
      seen.add(cur);
      cur = parentOf.get(cur)!;
    }
    return cur;
  };

  for (const entry of allCourseEntries) {
    const root = findRoot(entry.course.id);
    const list = chains.get(root) ?? [];
    list.push(entry);
    chains.set(root, list);
  }

  const flags = new Map<string, { includeInGpa: boolean; includeInEarned: boolean }>();

  for (const group of chains.values()) {
    if (group.length === 1) {
      flags.set(group[0].course.id, { includeInGpa: true, includeInEarned: true });
      continue;
    }

    // Multiple attempts for the same course
    const outcomes = group.map((g) => ({
      ...g,
      outcome: resolveCourseOutcome(g.course, policy),
    }));

    // Highest attempt for earned credits (only count earned once)
    const firstPassing = outcomes.find((o) => o.outcome.earned);

    if (policy.retakePolicy === "both_counted") {
      for (const o of outcomes) {
        flags.set(o.course.id, {
          includeInGpa: true,
          includeInEarned: firstPassing ? o.course.id === firstPassing.course.id : false,
        });
      }
    } else if (
      policy.retakePolicy === "grade_replacement" ||
      policy.retakePolicy === "latest_attempt"
    ) {
      const latest = outcomes[outcomes.length - 1];
      for (const o of outcomes) {
        const isLatest = o.course.id === latest.course.id;
        flags.set(o.course.id, {
          includeInGpa: isLatest,
          includeInEarned: isLatest && o.outcome.earned,
        });
      }
    } else {
      // highest_grade
      let best = outcomes[0];
      for (const o of outcomes) {
        if (o.outcome.points > best.outcome.points) best = o;
      }
      for (const o of outcomes) {
        const isBest = o.course.id === best.course.id;
        flags.set(o.course.id, {
          includeInGpa: isBest,
          includeInEarned: isBest && o.outcome.earned,
        });
      }
    }
  }

  return flags;
}

export function calculateCumulativeMetrics(
  semesters: SemesterRecord[],
  policy: GradingPolicy,
  options?: { includePlanned?: boolean }
): CumulativeMetrics {
  const activeSemesters = options?.includePlanned
    ? semesters
    : semesters.filter((s) => s.status === "completed");

  const retakeFlags = resolveRetakeFilteredCourses(activeSemesters, policy);

  let totalRegisteredCredits = 0;
  let totalGpaBearingCredits = 0;
  let totalEarnedCredits = 0;
  let totalWeightedPoints = 0;

  const trajectory: TrajectoryPoint[] = [];
  const distMap = new Map<string, { courses: number; credits: number }>();

  for (const sem of activeSemesters) {
    const semMetrics = calculateSemesterMetrics(sem, policy);

    if (sem.entryMode === "summary") {
      totalRegisteredCredits += semMetrics.registeredCredits;
      totalGpaBearingCredits += semMetrics.gpaBearingCredits;
      totalEarnedCredits += semMetrics.earnedCredits;
      totalWeightedPoints += semMetrics.weightedPoints;
    } else {
      for (const c of sem.courses) {
        const cr = Math.max(0, c.credits);
        totalRegisteredCredits += cr;
        const f = retakeFlags.get(c.id) ?? {
          includeInGpa: true,
          includeInEarned: true,
        };
        const outcome = resolveCourseOutcome(c, policy);
        if (f.includeInEarned && outcome.earned) {
          totalEarnedCredits += cr;
        }
        if (f.includeInGpa && outcome.gpaBearing) {
          totalGpaBearingCredits += cr;
          totalWeightedPoints += cr * outcome.points;
        }
        if (c.status === "graded" && c.grade) {
          const prev = distMap.get(c.grade) ?? { courses: 0, credits: 0 };
          distMap.set(c.grade, {
            courses: prev.courses + 1,
            credits: prev.credits + cr,
          });
        }
      }
    }

    trajectory.push({
      semesterId: sem.id,
      semesterName: sem.name,
      status: sem.status,
      semesterGpa: semMetrics.gpa,
      cumulativeGpa:
        totalGpaBearingCredits > 0
          ? totalWeightedPoints / totalGpaBearingCredits
          : null,
      semesterCredits: semMetrics.registeredCredits,
      cumulativeCredits: totalGpaBearingCredits,
    });
  }

  const cumulativeGpa =
    totalGpaBearingCredits > 0
      ? totalWeightedPoints / totalGpaBearingCredits
      : null;

  const withGpa = trajectory.filter((t) => t.semesterGpa !== null);
  const latestSemesterGpa =
    withGpa.length >= 1 ? withGpa[withGpa.length - 1].semesterGpa : null;
  const previousSemesterGpa =
    withGpa.length >= 2 ? withGpa[withGpa.length - 2].semesterGpa : null;
  const gpaDeltaFromPrevious =
    trajectory.length >= 2 &&
    trajectory[trajectory.length - 1].cumulativeGpa !== null &&
    trajectory[trajectory.length - 2].cumulativeGpa !== null
      ? trajectory[trajectory.length - 1].cumulativeGpa! -
        trajectory[trajectory.length - 2].cumulativeGpa!
      : null;

  const gradeDistribution = [...distMap.entries()].map(([grade, v]) => ({
    grade,
    courses: v.courses,
    credits: v.credits,
  }));

  return {
    cumulativeGpa,
    totalRegisteredCredits,
    totalGpaBearingCredits,
    totalEarnedCredits,
    totalWeightedPoints,
    latestSemesterGpa,
    previousSemesterGpa,
    gpaDeltaFromPrevious,
    trajectory,
    gradeDistribution,
  };
}

/**
 * Computes required future GPA without artificially capping impossible values.
 */
export function calculateTargetGpa(params: {
  currentGpa: number;
  completedCredits: number;
  futureCredits: number;
  targetGpa: number;
  maxGpa: number;
}): TargetSimulationResult {
  const { currentGpa, completedCredits, futureCredits, targetGpa, maxGpa } = params;
  const comp = Math.max(0, completedCredits);
  const fut = Math.max(0, futureCredits);

  if (fut <= 0) {
    return {
      requiredFutureGpa: null,
      maxAchievableGpa: comp > 0 ? currentGpa : null,
      projectedGpaWithTarget: comp > 0 ? currentGpa : null,
      differenceFromTarget: comp > 0 ? currentGpa - targetGpa : -targetGpa,
      feasibility: "invalid_credits",
    };
  }

  const totalCredits = comp + fut;
  const maxAchievableGpa = (currentGpa * comp + maxGpa * fut) / totalCredits;
  const requiredFutureGpa =
    (targetGpa * totalCredits - currentGpa * comp) / fut;

  let feasibility: TargetFeasibility;
  if (comp > 0 && currentGpa >= targetGpa && requiredFutureGpa <= 0) {
    feasibility = "already_achieved";
  } else if (requiredFutureGpa > maxGpa + 1e-9) {
    feasibility = "impossible";
  } else {
    feasibility = "achievable";
  }

  return {
    requiredFutureGpa,
    maxAchievableGpa,
    projectedGpaWithTarget: targetGpa,
    differenceFromTarget: currentGpa - targetGpa,
    feasibility,
  };
}

export interface MultiSemesterStep {
  index: number;
  label: string;
  credits: number;
  assumedGpa: number;
  projectedCumulativeGpa: number;
  reachesTarget: boolean;
}

export function calculateMultiSemesterPlan(params: {
  currentGpa: number;
  completedCredits: number;
  remainingCredits: number;
  creditsPerSemester: number;
  targetGpa: number;
  maxGpa: number;
}): {
  overallRequiredAvgGpa: number | null;
  maxAchievableGraduationGpa: number | null;
  feasible: boolean;
  steps: MultiSemesterStep[];
  targetReachedAtStep: number | null;
} {
  const {
    currentGpa,
    completedCredits,
    remainingCredits,
    creditsPerSemester,
    targetGpa,
    maxGpa,
  } = params;

  const single = calculateTargetGpa({
    currentGpa,
    completedCredits,
    futureCredits: remainingCredits,
    targetGpa,
    maxGpa,
  });

  const stepCredits = Math.max(1, creditsPerSemester);
  const steps: MultiSemesterStep[] = [];
  let rem = Math.max(0, remainingCredits);
  let runningPoints = currentGpa * Math.max(0, completedCredits);
  let runningCredits = Math.max(0, completedCredits);
  let idx = 1;
  let targetReachedAtStep: number | null = null;

  const assumedGpa =
    single.requiredFutureGpa !== null
      ? Math.max(0, Math.min(maxGpa, single.requiredFutureGpa))
      : maxGpa;

  while (rem > 0 && idx <= 16) {
    const cr = Math.min(stepCredits, rem);
    runningPoints += cr * assumedGpa;
    runningCredits += cr;
    const proj = runningCredits > 0 ? runningPoints / runningCredits : 0;
    const reaches = proj + 1e-9 >= targetGpa;
    if (reaches && targetReachedAtStep === null) {
      targetReachedAtStep = idx;
    }
    steps.push({
      index: idx,
      label: `Sem +${idx}`,
      credits: cr,
      assumedGpa,
      projectedCumulativeGpa: proj,
      reachesTarget: reaches,
    });
    rem -= cr;
    idx++;
  }

  return {
    overallRequiredAvgGpa: single.requiredFutureGpa,
    maxAchievableGraduationGpa: single.maxAchievableGpa,
    feasible: single.feasibility === "achievable" || single.feasibility === "already_achieved",
    steps,
    targetReachedAtStep,
  };
}
