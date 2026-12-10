export type GradingScalePresetId =
  | "id_4_0"
  | "id_ab_bc"
  | "standard_4_0"
  | "us_plus_minus"
  | "custom";

export type RetakePolicy =
  | "grade_replacement"
  | "latest_attempt"
  | "highest_grade"
  | "both_counted";

export type CourseStatus =
  | "graded"
  | "pass"
  | "fail"
  | "withdrawn"
  | "incomplete"
  | "audit"
  | "ungraded";

export interface GradeDefinition {
  label: string;
  points: number;
  passing: boolean;
}

export interface GradingPolicy {
  presetId: GradingScalePresetId;
  maxGpa: number;
  minPassingGrade: string;
  countFailedInGpa: boolean;
  retakePolicy: RetakePolicy;
  scales: GradeDefinition[];
}

export interface CourseRecord {
  id: string;
  code?: string;
  name: string;
  credits: number;
  grade: string;
  status: CourseStatus;
  /** References an earlier CourseRecord.id if this is a retake attempt */
  retakeOfCourseId?: string;
}

export interface SemesterRecord {
  id: string;
  name: string;
  academicYear: string;
  status: "completed" | "planned";
  entryMode: "courses" | "summary";
  courses: CourseRecord[];
  summaryGpa?: number;
  summaryCredits?: number;
  summaryEarnedCredits?: number;
}

export interface AcademicTarget {
  id: string;
  label: string;
  targetGpa: number;
  kind: "graduation" | "scholarship" | "honors" | "custom";
}

export interface ScenarioRecord {
  id: string;
  name: string;
  kind: "conservative" | "expected" | "optimistic" | "custom";
  semesterId?: string;
  gradeOverrides: Record<string, string>;
  extraCourses: CourseRecord[];
}

export interface AcademicProfile {
  id: string;
  name: string;
  graduationCreditRequirement: number;
  policy: GradingPolicy;
  semesters: SemesterRecord[];
  targets: AcademicTarget[];
  scenarios: ScenarioRecord[];
}

export interface GpaWorkspaceData {
  schemaVersion: 1;
  activeProfileId: string;
  profiles: AcademicProfile[];
  autoSave: boolean;
}

export interface SemesterMetrics {
  gpa: number | null;
  registeredCredits: number;
  gpaBearingCredits: number;
  earnedCredits: number;
  weightedPoints: number;
  courseCount: number;
}

export interface TrajectoryPoint {
  semesterId: string;
  semesterName: string;
  status: "completed" | "planned";
  semesterGpa: number | null;
  cumulativeGpa: number | null;
  semesterCredits: number;
  cumulativeCredits: number;
}

export interface CumulativeMetrics {
  cumulativeGpa: number | null;
  totalRegisteredCredits: number;
  totalGpaBearingCredits: number;
  totalEarnedCredits: number;
  totalWeightedPoints: number;
  latestSemesterGpa: number | null;
  previousSemesterGpa: number | null;
  gpaDeltaFromPrevious: number | null;
  trajectory: TrajectoryPoint[];
  gradeDistribution: Array<{ grade: string; courses: number; credits: number }>;
}

export type TargetFeasibility =
  | "already_achieved"
  | "achievable"
  | "impossible"
  | "invalid_credits";

export interface TargetSimulationResult {
  requiredFutureGpa: number | null;
  maxAchievableGpa: number | null;
  projectedGpaWithTarget: number | null;
  differenceFromTarget: number;
  feasibility: TargetFeasibility;
}
