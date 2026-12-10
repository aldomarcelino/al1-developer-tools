import { defaultGradingPolicy } from "./grading.ts";
import type { AcademicProfile, GpaWorkspaceData } from "./types.ts";

const STORAGE_KEY = "ramupod-gpa-ipk-simulator-v1";

export function makeId(prefix = "gpa"): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}_${crypto.randomUUID().slice(0, 10)}`;
  }
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

export function createDefaultProfile(
  name = "My Academic Profile",
  id = makeId("prof")
): AcademicProfile {
  const sem1Id = makeId("sem");
  return {
    id,
    name,
    graduationCreditRequirement: 144,
    policy: defaultGradingPolicy("id_4_0"),
    semesters: [
      {
        id: sem1Id,
        name: "Semester 1",
        academicYear: "2026/2027",
        status: "completed",
        entryMode: "courses",
        courses: [
          {
            id: makeId("crs"),
            code: "CS101",
            name: "Algorithms & Programming",
            credits: 3,
            grade: "A",
            status: "graded",
          },
          {
            id: makeId("crs"),
            code: "MA101",
            name: "Calculus I",
            credits: 3,
            grade: "B+",
            status: "graded",
          },
          {
            id: makeId("crs"),
            code: "EN101",
            name: "Academic Writing",
            credits: 2,
            grade: "A-",
            status: "graded",
          },
        ],
      },
    ],
    targets: [
      {
        id: makeId("tgt"),
        label: "Graduation Goal",
        targetGpa: 3.5,
        kind: "graduation",
      },
    ],
    scenarios: [
      {
        id: makeId("scn"),
        name: "Conservative",
        kind: "conservative",
        gradeOverrides: {},
        extraCourses: [],
      },
      {
        id: makeId("scn"),
        name: "Expected",
        kind: "expected",
        gradeOverrides: {},
        extraCourses: [],
      },
      {
        id: makeId("scn"),
        name: "Optimistic",
        kind: "optimistic",
        gradeOverrides: {},
        extraCourses: [],
      },
    ],
  };
}

export function createInitialGpaWorkspace(): GpaWorkspaceData {
  const profile = createDefaultProfile();
  return {
    schemaVersion: 1,
    activeProfileId: profile.id,
    profiles: [profile],
    autoSave: true,
  };
}

export function restoreGpaWorkspace(raw: unknown): GpaWorkspaceData {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    throw new Error("Invalid GPA workspace format.");
  }
  const obj = raw as Record<string, unknown>;
  if (!Array.isArray(obj.profiles) || obj.profiles.length === 0) {
    throw new Error("Workspace must contain at least one academic profile.");
  }
  const profiles = obj.profiles.filter(
    (p): p is AcademicProfile =>
      typeof p === "object" &&
      p !== null &&
      typeof (p as AcademicProfile).id === "string" &&
      typeof (p as AcademicProfile).name === "string" &&
      Array.isArray((p as AcademicProfile).semesters)
  );
  if (profiles.length === 0) {
    throw new Error("No valid academic profiles found.");
  }
  const activeId =
    typeof obj.activeProfileId === "string" &&
    profiles.some((p) => p.id === obj.activeProfileId)
      ? obj.activeProfileId
      : profiles[0].id;
  return {
    schemaVersion: 1,
    activeProfileId: activeId,
    profiles,
    autoSave: typeof obj.autoSave === "boolean" ? obj.autoSave : true,
  };
}

export function loadLocalGpaWorkspace(): GpaWorkspaceData | null {
  try {
    if (typeof localStorage === "undefined") return null;
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return restoreGpaWorkspace(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function saveLocalGpaWorkspace(data: GpaWorkspaceData): void {
  try {
    if (typeof localStorage === "undefined") return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // ignore storage quota errors
  }
}

export function clearLocalGpaWorkspace(): void {
  try {
    if (typeof localStorage === "undefined") return;
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
}
