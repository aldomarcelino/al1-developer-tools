import type {
  CourseRecord,
  GradeDefinition,
  GradingPolicy,
  GradingScalePresetId,
} from "./types.ts";

export const GRADE_PRESETS: Record<
  Exclude<GradingScalePresetId, "custom">,
  {
    name: string;
    nameId: string;
    maxGpa: number;
    minPassingGrade: string;
    scales: GradeDefinition[];
  }
> = {
  id_4_0: {
    name: "Indonesian 4.0 (Example Preset)",
    nameId: "Skala Indonesia 4.0 (Preset Contoh)",
    maxGpa: 4.0,
    minPassingGrade: "D",
    scales: [
      { label: "A", points: 4.0, passing: true },
      { label: "A-", points: 3.7, passing: true },
      { label: "B+", points: 3.3, passing: true },
      { label: "B", points: 3.0, passing: true },
      { label: "B-", points: 2.7, passing: true },
      { label: "C+", points: 2.3, passing: true },
      { label: "C", points: 2.0, passing: true },
      { label: "D", points: 1.0, passing: true },
      { label: "E", points: 0.0, passing: false },
    ],
  },
  id_ab_bc: {
    name: "Indonesian AB / BC Scale",
    nameId: "Skala Indonesia AB / BC",
    maxGpa: 4.0,
    minPassingGrade: "D",
    scales: [
      { label: "A", points: 4.0, passing: true },
      { label: "AB", points: 3.5, passing: true },
      { label: "B", points: 3.0, passing: true },
      { label: "BC", points: 2.5, passing: true },
      { label: "C", points: 2.0, passing: true },
      { label: "D", points: 1.0, passing: true },
      { label: "E", points: 0.0, passing: false },
    ],
  },
  standard_4_0: {
    name: "Standard 4.0 Scale",
    nameId: "Skala Standar 4.0",
    maxGpa: 4.0,
    minPassingGrade: "D",
    scales: [
      { label: "A", points: 4.0, passing: true },
      { label: "B", points: 3.0, passing: true },
      { label: "C", points: 2.0, passing: true },
      { label: "D", points: 1.0, passing: true },
      { label: "F", points: 0.0, passing: false },
    ],
  },
  us_plus_minus: {
    name: "International 4.0 (+/-)",
    nameId: "Skala Internasional 4.0 (+/-)",
    maxGpa: 4.0,
    minPassingGrade: "D",
    scales: [
      { label: "A", points: 4.0, passing: true },
      { label: "A-", points: 3.7, passing: true },
      { label: "B+", points: 3.3, passing: true },
      { label: "B", points: 3.0, passing: true },
      { label: "B-", points: 2.7, passing: true },
      { label: "C+", points: 2.3, passing: true },
      { label: "C", points: 2.0, passing: true },
      { label: "C-", points: 1.7, passing: true },
      { label: "D+", points: 1.3, passing: true },
      { label: "D", points: 1.0, passing: true },
      { label: "F", points: 0.0, passing: false },
    ],
  },
};

export function defaultGradingPolicy(
  presetId: Exclude<GradingScalePresetId, "custom"> = "id_4_0"
): GradingPolicy {
  const p = GRADE_PRESETS[presetId];
  return {
    presetId,
    maxGpa: p.maxGpa,
    minPassingGrade: p.minPassingGrade,
    countFailedInGpa: true,
    retakePolicy: "grade_replacement",
    scales: p.scales.map((s) => ({ ...s })),
  };
}

/**
 * Parses numbers supporting both dot ("3.75") and Indonesian decimal comma ("3,75").
 */
export function parseLocaleNumber(raw: string | number): number | null {
  if (typeof raw === "number") {
    return Number.isFinite(raw) ? raw : null;
  }
  const cleaned = raw.trim().replace(/\s+/g, "").replace(",", ".");
  if (!cleaned) return null;
  const parsed = Number(cleaned);
  return Number.isFinite(parsed) ? parsed : null;
}

export function formatGpa(
  value: number | null,
  locale: "en" | "id" = "en",
  decimals = 2
): string {
  if (value === null || !Number.isFinite(value)) return "-";
  const fixed = value.toFixed(decimals);
  return locale === "id" ? fixed.replace(".", ",") : fixed;
}

export function gradePointsForLabel(
  gradeLabel: string,
  policy: GradingPolicy
): { points: number; passing: boolean } | null {
  const norm = gradeLabel.trim().toUpperCase();
  const found = policy.scales.find((s) => s.label.toUpperCase() === norm);
  if (!found) return null;
  return { points: found.points, passing: found.passing };
}

export function resolveCourseOutcome(
  course: CourseRecord,
  policy: GradingPolicy
): { gpaBearing: boolean; earned: boolean; points: number } {
  if (course.credits <= 0) {
    return { gpaBearing: false, earned: false, points: 0 };
  }
  switch (course.status) {
    case "pass":
      return { gpaBearing: false, earned: true, points: 0 };
    case "fail":
      return { gpaBearing: policy.countFailedInGpa, earned: false, points: 0 };
    case "withdrawn":
    case "incomplete":
    case "audit":
    case "ungraded":
      return { gpaBearing: false, earned: false, points: 0 };
    case "graded": {
      const def = gradePointsForLabel(course.grade, policy);
      if (!def) return { gpaBearing: false, earned: false, points: 0 };
      const gpaBearing = def.passing || policy.countFailedInGpa;
      return {
        gpaBearing,
        earned: def.passing,
        points: def.points,
      };
    }
  }
}
