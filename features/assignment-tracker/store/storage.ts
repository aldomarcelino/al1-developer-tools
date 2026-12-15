import { BREAKDOWN_TEMPLATES, DEFAULT_SUBMISSION_CHECKLIST } from "../data/templates.ts";
import { addDaysIso, formatIsoDate } from "../services/priority-engine.ts";
import type { ClassBusyWindow } from "../services/workload-heatmap.ts";
import type {
  AssignmentItem,
  AssignmentTrackerStoreData,
  AssignmentType,
  AssignmentWorkspace,
  Semester,
  Subject,
  SubjectColorToken,
  SubtaskItem,
} from "../types/index.ts";

const DB_NAME = "ramupod-assignment-tracker";
const DB_VERSION = 1;
const STORE_KV = "kv";
const STORE_ASSETS = "assets";
const STATE_KEY = "tracker-state-v1";
const LS_FALLBACK_KEY = "ramupod-assignment-tracker-state-v1";
const CLASS_SCHEDULE_KEY = "ramupod-class-schedules-v1";

export interface StoredAssignmentAsset {
  id: string;
  workspaceId: string;
  assignmentId: string;
  blob: Blob;
  mimeType: string;
  bytes: number;
  createdAt: string;
}

export interface AssignmentStorageStats {
  stateBytes: number;
  assetBytes: number;
  assetCount: number;
  usingIndexedDb: boolean;
}

function openDb(): Promise<IDBDatabase | null> {
  if (typeof window === "undefined" || !("indexedDB" in window)) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_KV)) {
          db.createObjectStore(STORE_KV);
        }
        if (!db.objectStoreNames.contains(STORE_ASSETS)) {
          const store = db.createObjectStore(STORE_ASSETS, { keyPath: "id" });
          store.createIndex("workspaceId", "workspaceId", { unique: false });
          store.createIndex("assignmentId", "assignmentId", { unique: false });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function loadTrackerStore(): Promise<AssignmentTrackerStoreData | null> {
  const db = await openDb();
  if (db) {
    try {
      const data = await new Promise<AssignmentTrackerStoreData | null>((resolve) => {
        const tx = db.transaction(STORE_KV, "readonly");
        const req = tx.objectStore(STORE_KV).get(STATE_KEY);
        req.onsuccess = () => resolve((req.result as AssignmentTrackerStoreData) ?? null);
        req.onerror = () => resolve(null);
      });
      if (data) return data;
    } catch {
      // Fall back to localStorage
    }
  }
  if (typeof window !== "undefined") {
    try {
      const raw = window.localStorage.getItem(LS_FALLBACK_KEY);
      if (raw) return JSON.parse(raw) as AssignmentTrackerStoreData;
    } catch {
      return null;
    }
  }
  return null;
}

export async function saveTrackerStore(
  data: AssignmentTrackerStoreData
): Promise<{ ok: boolean; quotaError?: boolean }> {
  const db = await openDb();
  if (db) {
    try {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_KV, "readwrite");
        tx.objectStore(STORE_KV).put(data, STATE_KEY);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    } catch {
      // Fall through
    }
  }
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(LS_FALLBACK_KEY, JSON.stringify(data));
    } catch (err) {
      const isQuota =
        err instanceof DOMException &&
        (err.name === "QuotaExceededError" || err.code === 22);
      if (!db) return { ok: false, quotaError: isQuota };
    }
  }
  return { ok: true };
}

export async function saveAssignmentAssetBlob(
  record: StoredAssignmentAsset
): Promise<boolean> {
  const db = await openDb();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_ASSETS, "readwrite");
      tx.objectStore(STORE_ASSETS).put(record);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

export async function getAssignmentAssetBlob(id: string): Promise<Blob | null> {
  const db = await openDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_ASSETS, "readonly");
      const req = tx.objectStore(STORE_ASSETS).get(id);
      req.onsuccess = () => {
        const rec = req.result as StoredAssignmentAsset | undefined;
        resolve(rec?.blob ?? null);
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function deleteAssignmentAssetBlob(id: string): Promise<void> {
  const db = await openDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_ASSETS, "readwrite");
      tx.objectStore(STORE_ASSETS).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function deleteAssignmentAssets(assignmentId: string): Promise<void> {
  const db = await openDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_ASSETS, "readwrite");
      const idx = tx.objectStore(STORE_ASSETS).index("assignmentId");
      const req = idx.openCursor(IDBKeyRange.only(assignmentId));
      req.onsuccess = () => {
        const cursor = req.result;
        if (cursor) {
          cursor.delete();
          cursor.continue();
        }
      };
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function deleteWorkspaceAssets(workspaceId: string): Promise<void> {
  const db = await openDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_ASSETS, "readwrite");
      const idx = tx.objectStore(STORE_ASSETS).index("workspaceId");
      const req = idx.openCursor(IDBKeyRange.only(workspaceId));
      req.onsuccess = () => {
        const cursor = req.result;
        if (cursor) {
          cursor.delete();
          cursor.continue();
        }
      };
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function getAssignmentStorageStats(
  data: AssignmentTrackerStoreData
): Promise<AssignmentStorageStats> {
  const stateBytes = new Blob([JSON.stringify(data)]).size;
  let assetBytes = 0;
  let assetCount = 0;
  const db = await openDb();
  if (db) {
    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction(STORE_ASSETS, "readonly");
        const req = tx.objectStore(STORE_ASSETS).getAll();
        req.onsuccess = () => {
          const all = (req.result as StoredAssignmentAsset[]) ?? [];
          assetCount = all.length;
          assetBytes = all.reduce((s, r) => s + (r.bytes || 0), 0);
          resolve();
        };
        req.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
  }
  return {
    stateBytes,
    assetBytes,
    assetCount,
    usingIndexedDb: Boolean(db),
  };
}

/**
 * Optional local integration with Class Schedule Maker (`ramupod-class-schedules-v1`).
 * Reads existing courses and weekly class hours without duplicating or mutating Class Schedule Maker data.
 */
export function readClassScheduleData(): {
  hasSchedule: boolean;
  courses: Array<{
    name: string;
    code: string;
    lecturer: string;
    credits: number | null;
  }>;
  busyWindows: ClassBusyWindow[];
} {
  if (typeof window === "undefined") {
    return { hasSchedule: false, courses: [], busyWindows: [] };
  }
  try {
    const raw = window.localStorage.getItem(CLASS_SCHEDULE_KEY);
    if (!raw) return { hasSchedule: false, courses: [], busyWindows: [] };
    const parsed = JSON.parse(raw) as {
      activeId?: string;
      schedules?: Array<{
        id?: string;
        courses?: Array<{
          name?: string;
          code?: string;
          lecturer?: string;
          credits?: number;
        }>;
        sessions?: Array<{
          day?: number;
          startMin?: number;
          endMin?: number;
        }>;
      }>;
    };
    const schedules = Array.isArray(parsed.schedules) ? parsed.schedules : [];
    const active = schedules.find((s) => s.id === parsed.activeId) ?? schedules[0];
    if (!active) return { hasSchedule: false, courses: [], busyWindows: [] };

    const courses = (active.courses ?? []).map((c) => ({
      name: String(c.name || "Untitled Course"),
      code: String(c.code || ""),
      lecturer: String(c.lecturer || ""),
      credits: typeof c.credits === "number" ? c.credits : null,
    }));
    const busyWindows: ClassBusyWindow[] = (active.sessions ?? [])
      .filter(
        (s) =>
          typeof s.day === "number" &&
          typeof s.startMin === "number" &&
          typeof s.endMin === "number"
      )
      .map((s) => ({
        day: s.day!,
        startMin: s.startMin!,
        endMin: s.endMin!,
      }));

    return {
      hasSchedule: courses.length > 0 || busyWindows.length > 0,
      courses,
      busyWindows,
    };
  } catch {
    return { hasSchedule: false, courses: [], busyWindows: [] };
  }
}

export function makeDefaultChecklist(locale: "en" | "id", prefix: string) {
  return DEFAULT_SUBMISSION_CHECKLIST[locale].map((title, idx) => ({
    id: `${prefix}-subchk-${idx}`,
    title,
    done: false,
  }));
}

export function makeBreakdownSubtasks(
  assignmentType: AssignmentType,
  locale: "en" | "id",
  prefix: string
): SubtaskItem[] {
  const steps = BREAKDOWN_TEMPLATES[assignmentType];
  if (!steps) return [];
  return steps.map((st, idx) => ({
    id: `${prefix}-subt-${idx}`,
    title: st.title[locale],
    description: "",
    estimatedMinutes: st.estimatedMinutes,
    deadline: null,
    done: false,
    dependsOnIds: [],
    notes: "",
    owner: "me",
  }));
}

export function createAcademicWorkspace(params: {
  locale: "en" | "id";
  name?: string;
  institution?: string;
  educationLevel?: AssignmentWorkspace["educationLevel"];
  semesterName?: string;
  academicYear?: string;
  dailyStudyMinutes?: number;
  studyDays?: number[];
  timeZone?: string;
}): AssignmentWorkspace {
  const isId = params.locale === "id";
  const nowIso = new Date().toISOString();
  const detectedTz =
    typeof Intl !== "undefined"
      ? Intl.DateTimeFormat().resolvedOptions().timeZone
      : "UTC";

  const semester: Semester = {
    id: `sem-${Date.now()}`,
    academicYear: params.academicYear?.trim() || "2025/2026",
    name: params.semesterName?.trim() || (isId ? "Semester Aktif" : "Current Semester"),
    isActive: true,
    archived: false,
    startDate: "",
    endDate: "",
  };

  return {
    id: `aws-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name:
      params.name?.trim() ||
      (isId ? "Workspace Tugas Kuliah" : "Academic Assignment Studio"),
    institution: params.institution?.trim() || "",
    educationLevel: params.educationLevel ?? "university",
    timeZone: params.timeZone || detectedTz || "UTC",
    gradingScaleMax: 100,
    targetAveragePercent: 85,
    studyPreferences: {
      studyDays: params.studyDays ?? [1, 2, 3, 4, 5],
      dailyStudyMinutes: params.dailyStudyMinutes ?? 180,
      preferredTimeWindow: "evening",
      maxSessionMinutes: 90,
      breakMinutes: 15,
      bufferMinutesPerDeadline: 12 * 60,
      respectClassSchedule: true,
    },
    reminders: {
      due7d: true,
      due3d: true,
      due1d: true,
      due2h: true,
      overdue: true,
      readyNotSubmitted: true,
      plannedSession: true,
      browserNotificationsEnabled: false,
    },
    semesters: [semester],
    subjects: [],
    assignments: [],
    studyLogs: [],
    plannedBlocks: [],
    customTemplates: [],
    weeklyReviews: {},
    archived: false,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
}

export function createSampleAcademicWorkspace(locale: "en" | "id"): AssignmentWorkspace {
  const isId = locale === "id";
  const todayIso = formatIsoDate(new Date());
  const ws = createAcademicWorkspace({
    locale,
    name: isId ? "Semester 5 - Teknik Informatika" : "Fall Semester - Computer Science",
    institution: isId ? "Universitas Nusantara" : "State University",
    semesterName: isId ? "Ganjil 2025/2026" : "Fall 2025",
    academicYear: "2025/2026",
    dailyStudyMinutes: 180,
  });

  const semId = ws.semesters[0].id;
  const colors: SubjectColorToken[] = ["orange", "lime", "lilac", "green", "neutral"];

  const subjects: Subject[] = [
    {
      id: "sub-alg",
      semesterId: semId,
      name: isId ? "Struktur Data & Algoritma" : "Data Structures & Algorithms",
      code: "CS204",
      lecturer: "Dr. Rina Kusuma",
      credits: 3,
      targetGrade: 88,
      gradingComponents: [
        { id: "cmp-alg-1", name: "Assignments", weightPercent: 30 },
        { id: "cmp-alg-2", name: "Midterm", weightPercent: 35 },
        { id: "cmp-alg-3", name: "Final Project", weightPercent: 35 },
      ],
      notes: "",
      colorToken: colors[0],
    },
    {
      id: "sub-hci",
      semesterId: semId,
      name: isId ? "Interaksi Manusia & Komputer" : "Human-Computer Interaction",
      code: "CS312",
      lecturer: "Prof. Hendra Wijaya",
      credits: 3,
      targetGrade: 90,
      gradingComponents: [
        { id: "cmp-hci-1", name: "Group Project", weightPercent: 40 },
        { id: "cmp-hci-2", name: "Essays & Critique", weightPercent: 30 },
        { id: "cmp-hci-3", name: "Final Exam", weightPercent: 30 },
      ],
      notes: "",
      colorToken: colors[1],
    },
    {
      id: "sub-db",
      semesterId: semId,
      name: isId ? "Sistem Basis Data" : "Database Systems",
      code: "CS220",
      lecturer: "Budi Santoso, M.Kom",
      credits: 3,
      targetGrade: 85,
      gradingComponents: [
        { id: "cmp-db-1", name: "Lab Reports", weightPercent: 40 },
        { id: "cmp-db-2", name: "Quizzes", weightPercent: 20 },
        { id: "cmp-db-3", name: "Final", weightPercent: 40 },
      ],
      notes: "",
      colorToken: colors[2],
    },
    {
      id: "sub-eth",
      semesterId: semId,
      name: isId ? "Etika Teknologi" : "Technology Ethics Seminar",
      code: "HUM205",
      lecturer: "Dr.Maya Pratiwi",
      credits: 2,
      targetGrade: 90,
      gradingComponents: [],
      notes: "",
      colorToken: colors[3],
    },
    {
      id: "sub-stat",
      semesterId: semId,
      name: isId ? "Statistika Terapan" : "Applied Statistics",
      code: "MTH210",
      lecturer: "Dr. Adi Nugroho",
      credits: 3,
      targetGrade: 82,
      gradingComponents: [],
      notes: "",
      colorToken: colors[4],
    },
  ];

  const nowIso = new Date().toISOString();
  const baseChecklist = (id: string) => makeDefaultChecklist(locale, id);

  const assignments: AssignmentItem[] = [
    {
      id: "asg-sample-1",
      workspaceId: ws.id,
      title: isId
        ? "Implementasi Graph Shortest Path (Dijkstra & A*)"
        : "Graph Shortest Path Implementation (Dijkstra & A*)",
      subjectId: "sub-alg",
      semesterId: semId,
      assignmentType: "programming",
      customTypeLabel: "",
      status: "in_progress",
      hasDeadline: true,
      dueDate: addDaysIso(todayIso, 1),
      dueTime: "23:59",
      dateAssigned: addDaysIso(todayIso, -5),
      personalTargetDate: addDaysIso(todayIso, 1),
      estimatedMinutes: 300,
      remainingMinutes: 240,
      difficulty: "hard",
      importanceRating: 5,
      manualPriority: null,
      gradeWeightPercent: 15,
      maxScore: 100,
      receivedScore: null,
      gradingComponentId: "cmp-alg-1",
      lecturerFeedback: "",
      gradeReflection: "",
      revisionOpportunity: false,
      description: isId
        ? "Bandingkan waktu eksekusi pada graf berbobot sparse dan dense."
        : "Benchmark runtime and memory on sparse vs dense weighted graphs.",
      instructions: "Submit ZIP containing source code, unit tests, and benchmark CSV.",
      lecturer: "Dr. Rina Kusuma",
      tags: ["graphs", "benchmark"],
      notes: "",
      referenceLinks: [],
      progressMode: "subtask_count",
      manualProgressPercent: 25,
      subtasks: [
        {
          id: "sub-a1-1",
          title: isId
            ? "Baca spesifikasi graf & format input"
            : "Parse weighted graph input format",
          description: "",
          estimatedMinutes: 45,
          deadline: null,
          done: true,
          dependsOnIds: [],
          notes: "",
          owner: "me",
        },
        {
          id: "sub-a1-2",
          title: isId
            ? "Implementasi priority queue min-heap"
            : "Implement binary min-heap priority queue",
          description: "",
          estimatedMinutes: 90,
          deadline: null,
          done: false,
          dependsOnIds: ["sub-a1-1"],
          notes: "",
          owner: "me",
        },
        {
          id: "sub-a1-3",
          title: isId
            ? "Jalankan pengujian benchmark & tulis README"
            : "Run benchmark suite and summarize results",
          description: "",
          estimatedMinutes: 105,
          deadline: null,
          done: false,
          dependsOnIds: ["sub-a1-2"],
          notes: "",
          owner: "me",
        },
      ],
      dependsOnAssignmentIds: [],
      isGroupProject: false,
      groupName: "",
      groupMembers: [],
      groupSharedLinks: "",
      groupMeetingNotes: "",
      submissionMethod: "LMS Portal",
      submissionUrl: "https://classroom.example.edu",
      requiredFileFormat: "ZIP",
      submissionInstructions: "Name file NIM_CS204_Lab3.zip",
      submissionChecklist: baseChecklist("asg-sample-1"),
      actualSubmittedAt: null,
      submissionConfirmed: false,
      submissionLateOverride: "auto",
      submissionNotes: "",
      attachments: [],
      activityLog: [{ id: "act-1", at: nowIso, summary: "Created assignment" }],
      archived: false,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: "asg-sample-2",
      workspaceId: ws.id,
      title: isId
        ? "Evaluasi Usability & Desain Ulang Checkout Kampus"
        : "Usability Evaluation & Redesign Case Study",
      subjectId: "sub-hci",
      semesterId: semId,
      assignmentType: "group_project",
      customTypeLabel: "",
      status: "in_progress",
      hasDeadline: true,
      dueDate: addDaysIso(todayIso, 4),
      dueTime: "18:00",
      dateAssigned: addDaysIso(todayIso, -7),
      personalTargetDate: addDaysIso(todayIso, 3),
      estimatedMinutes: 240,
      remainingMinutes: 150,
      difficulty: "moderate",
      importanceRating: 5,
      manualPriority: null,
      gradeWeightPercent: 25,
      maxScore: 100,
      receivedScore: null,
      gradingComponentId: "cmp-hci-1",
      lecturerFeedback: "",
      gradeReflection: "",
      revisionOpportunity: false,
      description: isId
        ? "Proyek kelompok 3 orang: audit heuristik Nielsen + prototipe perbaikan."
        : "3-person team project: heuristic evaluation plus redesigned wireframe flows.",
      instructions: "Note: Personal tracking workspace; coordinate file merges manually.",
      lecturer: "Prof. Hendra Wijaya",
      tags: ["ux", "team"],
      notes: "",
      referenceLinks: [],
      progressMode: "manual",
      manualProgressPercent: 45,
      subtasks: makeBreakdownSubtasks("group_project", locale, "asg-sample-2"),
      dependsOnAssignmentIds: [],
      isGroupProject: true,
      groupName: "Team Delta",
      groupMembers: [
        {
          id: "gm-1",
          name: "You",
          responsibility: "Heuristic scoring table + checkout screen flow",
          internalDeadline: addDaysIso(todayIso, 2),
          done: false,
        },
        {
          id: "gm-2",
          name: "Nadia",
          responsibility: "Recruit 4 student testers & record notes",
          internalDeadline: addDaysIso(todayIso, 2),
          done: true,
        },
      ],
      groupSharedLinks: "",
      groupMeetingNotes: "Sync Thursday afternoon to combine Figma screenshots.",
      submissionMethod: "PDF Upload",
      submissionUrl: "",
      requiredFileFormat: "PDF",
      submissionInstructions:
        "One member uploads PDF report with member contribution matrix.",
      submissionChecklist: baseChecklist("asg-sample-2"),
      actualSubmittedAt: null,
      submissionConfirmed: false,
      submissionLateOverride: "auto",
      submissionNotes: "",
      attachments: [],
      activityLog: [],
      archived: false,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: "asg-sample-3",
      workspaceId: ws.id,
      title: isId
        ? "Laporan Praktikum Normalisasi 3NF & Query Index"
        : "Lab Report 2: 3NF Normalization & Index Tuning",
      subjectId: "sub-db",
      semesterId: semId,
      assignmentType: "lab_report",
      customTypeLabel: "",
      status: "ready_to_submit",
      hasDeadline: true,
      dueDate: addDaysIso(todayIso, 2),
      dueTime: "23:59",
      dateAssigned: addDaysIso(todayIso, -4),
      personalTargetDate: todayIso,
      estimatedMinutes: 120,
      remainingMinutes: 15,
      difficulty: "moderate",
      importanceRating: 4,
      manualPriority: null,
      gradeWeightPercent: 10,
      maxScore: 100,
      receivedScore: null,
      gradingComponentId: "cmp-db-1",
      lecturerFeedback: "",
      gradeReflection: "",
      revisionOpportunity: false,
      description: isId
        ? "Selesai ditulis, tinggal cek nama file sebelum unggah ke portal."
        : "Draft finished; verify PDF naming format and screenshots before uploading.",
      instructions: "",
      lecturer: "Budi Santoso, M.Kom",
      tags: ["sql", "lab"],
      notes: "",
      referenceLinks: [],
      progressMode: "manual",
      manualProgressPercent: 95,
      subtasks: [],
      dependsOnAssignmentIds: [],
      isGroupProject: false,
      groupName: "",
      groupMembers: [],
      groupSharedLinks: "",
      groupMeetingNotes: "",
      submissionMethod: "LMS Portal",
      submissionUrl: "",
      requiredFileFormat: "PDF",
      submissionInstructions: "",
      submissionChecklist: baseChecklist("asg-sample-3").map((t, idx) => ({
        ...t,
        done: idx < 5,
      })),
      actualSubmittedAt: null,
      submissionConfirmed: false,
      submissionLateOverride: "auto",
      submissionNotes: "",
      attachments: [],
      activityLog: [],
      archived: false,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: "asg-sample-4",
      workspaceId: ws.id,
      title: isId
        ? "Esai Kritis: Privasi Data pada Kampus Digital"
        : "Critical Essay: Student Data Privacy in Digital Campuses",
      subjectId: "sub-eth",
      semesterId: semId,
      assignmentType: "essay",
      customTypeLabel: "",
      status: "not_started",
      hasDeadline: true,
      dueDate: addDaysIso(todayIso, -1),
      dueTime: "17:00",
      dateAssigned: addDaysIso(todayIso, -8),
      personalTargetDate: null,
      estimatedMinutes: 150,
      remainingMinutes: 150,
      difficulty: "moderate",
      importanceRating: 3,
      manualPriority: null,
      gradeWeightPercent: 15,
      maxScore: 100,
      receivedScore: null,
      gradingComponentId: null,
      lecturerFeedback: "",
      gradeReflection: "",
      revisionOpportunity: true,
      description: isId
        ? "1.200 kata dengan minimal 4 sitasi jurnal atau regulasi privasi."
        : "1,200 words referencing at least four peer-reviewed or policy sources.",
      instructions: "",
      lecturer: "Dr. Maya Pratiwi",
      tags: ["ethics", "essay"],
      notes: "",
      referenceLinks: [],
      progressMode: "subtask_count",
      manualProgressPercent: 0,
      subtasks: makeBreakdownSubtasks("essay", locale, "asg-sample-4"),
      dependsOnAssignmentIds: [],
      isGroupProject: false,
      groupName: "",
      groupMembers: [],
      groupSharedLinks: "",
      groupMeetingNotes: "",
      submissionMethod: "Email",
      submissionUrl: "",
      requiredFileFormat: "DOCX/PDF",
      submissionInstructions: "Ask lecturer regarding 24h extension.",
      submissionChecklist: baseChecklist("asg-sample-4"),
      actualSubmittedAt: null,
      submissionConfirmed: false,
      submissionLateOverride: "auto",
      submissionNotes: "",
      attachments: [],
      activityLog: [],
      archived: false,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: "asg-sample-5",
      workspaceId: ws.id,
      title: isId
        ? "Kuis 1: Kompleksitas Asimptotik & Rekursi"
        : "Assignment 1: Asymptotic Complexity & Recurrences",
      subjectId: "sub-alg",
      semesterId: semId,
      assignmentType: "homework",
      customTypeLabel: "",
      status: "graded",
      hasDeadline: true,
      dueDate: addDaysIso(todayIso, -6),
      dueTime: "23:59",
      dateAssigned: addDaysIso(todayIso, -12),
      personalTargetDate: null,
      estimatedMinutes: 90,
      remainingMinutes: 0,
      difficulty: "easy",
      importanceRating: 3,
      manualPriority: null,
      gradeWeightPercent: 15,
      maxScore: 100,
      receivedScore: 91,
      gradingComponentId: "cmp-alg-1",
      lecturerFeedback: "Clear proof on Master Theorem cases.",
      gradeReflection: "Review recurrence trees once more before midterm.",
      revisionOpportunity: false,
      description: "",
      instructions: "",
      lecturer: "Dr. Rina Kusuma",
      tags: ["big-o"],
      notes: "",
      referenceLinks: [],
      progressMode: "manual",
      manualProgressPercent: 100,
      subtasks: [],
      dependsOnAssignmentIds: [],
      isGroupProject: false,
      groupName: "",
      groupMembers: [],
      groupSharedLinks: "",
      groupMeetingNotes: "",
      submissionMethod: "LMS Portal",
      submissionUrl: "",
      requiredFileFormat: "PDF",
      submissionInstructions: "",
      submissionChecklist: baseChecklist("asg-sample-5").map((t) => ({
        ...t,
        done: true,
      })),
      actualSubmittedAt: `${addDaysIso(todayIso, -6)}T20:15`,
      submissionConfirmed: true,
      submissionLateOverride: "on_time",
      submissionNotes: "Submitted on time.",
      attachments: [],
      activityLog: [],
      archived: false,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: "asg-sample-6",
      workspaceId: ws.id,
      title: isId
        ? "Latihan Regresi Linear & Distribusi Probabilitas"
        : "Problem Set 3: Linear Regression & Hypothesis Testing",
      subjectId: "sub-stat",
      semesterId: semId,
      assignmentType: "homework",
      customTypeLabel: "",
      status: "in_progress",
      hasDeadline: true,
      dueDate: addDaysIso(todayIso, 6),
      dueTime: "23:59",
      dateAssigned: addDaysIso(todayIso, -2),
      personalTargetDate: null,
      estimatedMinutes: 120,
      remainingMinutes: 80,
      difficulty: "moderate",
      importanceRating: 3,
      manualPriority: null,
      gradeWeightPercent: 10,
      maxScore: 100,
      receivedScore: null,
      gradingComponentId: null,
      lecturerFeedback: "",
      gradeReflection: "",
      revisionOpportunity: false,
      description: "",
      instructions: "",
      lecturer: "Dr. Adi Nugroho",
      tags: ["regression"],
      notes: "",
      referenceLinks: [],
      progressMode: "manual",
      manualProgressPercent: 30,
      subtasks: [],
      dependsOnAssignmentIds: [],
      isGroupProject: false,
      groupName: "",
      groupMembers: [],
      groupSharedLinks: "",
      groupMeetingNotes: "",
      submissionMethod: "PDF Upload",
      submissionUrl: "",
      requiredFileFormat: "PDF",
      submissionInstructions: "",
      submissionChecklist: baseChecklist("asg-sample-6"),
      actualSubmittedAt: null,
      submissionConfirmed: false,
      submissionLateOverride: "auto",
      submissionNotes: "",
      attachments: [],
      activityLog: [],
      archived: false,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];

  ws.subjects = subjects;
  ws.assignments = assignments;
  ws.studyLogs = [
    {
      id: "slog-1",
      assignmentId: "asg-sample-1",
      startedAt: `${addDaysIso(todayIso, -1)}T19:00:00`,
      endedAt: `${addDaysIso(todayIso, -1)}T20:00:00`,
      durationMinutes: 60,
      completedSubtaskIds: ["sub-a1-1"],
      notes: "Completed input adjacency list parser.",
    },
    {
      id: "slog-2",
      assignmentId: "asg-sample-5",
      startedAt: `${addDaysIso(todayIso, -7)}T19:30:00`,
      endedAt: `${addDaysIso(todayIso, -7)}T21:10:00`,
      durationMinutes: 100,
      completedSubtaskIds: [],
      notes: "Completed proof exercises 1-6.",
    },
  ];
  ws.plannedBlocks = [
    {
      id: "pblk-1",
      assignmentId: "asg-sample-2",
      subtaskId: null,
      date: addDaysIso(todayIso, 1),
      startTime: "19:30",
      durationMinutes: 60,
      label: `${assignments[1].title} (Heuristic checklist)`,
      manual: true,
      done: false,
    },
  ];

  return ws;
}
