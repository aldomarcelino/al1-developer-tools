import {
  DEFAULT_READINESS_WEIGHTS,
  emptyCompanyResearch,
  emptyPostReflection,
} from "../constants";
import { buildDefaultChecklist } from "../data/checklists";
import { DEFAULT_INTERVIEWER_QUESTIONS } from "../data/interviewer-questions";
import { analyzeJobDescription } from "../services/jd-analyzer";
import { generatePrepSchedule } from "../services/prep-scheduler";
import type {
  InterviewLanguage,
  InterviewProject,
  InterviewStudioStoreData,
} from "../types";

const DB_NAME = "ramupod-interview-studio";
const DB_VERSION = 1;
const STORE_PROJECTS = "workspace";
const STORE_RECORDINGS = "recordings";
const WORKSPACE_KEY = "default";
const LOCAL_FALLBACK_KEY = "ramupod.interviewStudio.v1";

export function makeStudioId(prefix: string): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function createEmptyStore(): InterviewStudioStoreData {
  return {
    version: 1,
    activeProjectId: null,
    projects: [],
  };
}

export function createProject(
  partial: Partial<InterviewProject> & {
    companyName: string;
    jobTitle: string;
    language?: InterviewLanguage;
  }
): InterviewProject {
  const now = new Date().toISOString();
  const language: InterviewLanguage = partial.language ?? "en";
  const format = partial.interviewFormat ?? "online_video";
  const interviewType = partial.interviewType ?? "behavioral";
  const jd = partial.jobDescription ?? "";

  return {
    id: makeStudioId("proj"),
    companyName: partial.companyName.trim(),
    jobTitle: partial.jobTitle.trim(),
    jobDescription: jd,
    jdExtraction: partial.jdExtraction ?? analyzeJobDescription(jd, partial.jobTitle),
    interviewDateTime: partial.interviewDateTime ?? "",
    language,
    experienceLevel: partial.experienceLevel ?? "entry",
    interviewType,
    interviewFormat: format,
    interviewStage: partial.interviewStage ?? "",
    personalNotes: partial.personalNotes ?? "",
    speakingRateWpm: partial.speakingRateWpm ?? 130,
    archived: false,
    createdAt: now,
    updatedAt: now,
    roadmapProgress: {
      understand_role: jd.trim() ? "done" : "in_progress",
      research_company: "pending",
      prepare_core: "pending",
      practice_behavioral: "pending",
      practice_role: "pending",
      complete_mock: "pending",
      final_checklist: "pending",
    },
    answers: partial.answers ?? {},
    questionProgress: partial.questionProgress ?? {},
    customQuestions: partial.customQuestions ?? [],
    stories: partial.stories ?? [],
    mockSessions: partial.mockSessions ?? [],
    research: partial.research ?? emptyCompanyResearch(),
    interviewerQuestions:
      partial.interviewerQuestions ??
      DEFAULT_INTERVIEWER_QUESTIONS.map((q) => ({ ...q })),
    checklist: partial.checklist ?? buildDefaultChecklist(format, language),
    prepPlan: partial.prepPlan ?? {
      preset: "3_days",
      dailyMinutes: 60,
      tasks: generatePrepSchedule({
        preset: "3_days",
        dailyMinutes: 60,
        interviewType,
        language,
      }),
    },
    reflection: partial.reflection ?? emptyPostReflection(),
    readinessWeights: partial.readinessWeights ?? { ...DEFAULT_READINESS_WEIGHTS },
  };
}

export function createSampleProject(language: InterviewLanguage): InterviewProject {
  const isId = language === "id";
  const futureDate = new Date(Date.now() + 3 * 86400_000).toISOString().slice(0, 10);
  const jd = isId
    ? "Mencari Frontend Engineer untuk membangun antarmuka web aksesibel dengan React, TypeScript, dan optimasi Core Web Vitals. Berkolaborasi erat dengan tim produk dan desain."
    : "Looking for a Frontend Engineer to build accessible web interfaces with React, TypeScript, and strong Core Web Vitals. Collaborate closely with product and design teams.";

  const project = createProject({
    companyName: "NusaTech Labs",
    jobTitle: "Frontend Developer",
    jobDescription: jd,
    interviewDateTime: `${futureDate}T10:00`,
    language,
    experienceLevel: "mid",
    interviewType: "technical",
    interviewFormat: "online_video",
    interviewStage: isId ? "Interview Teknis & User" : "Technical & Hiring Manager",
  });

  project.stories = [
    {
      id: makeStudioId("story"),
      title: isId
        ? "Mempercepat waktu muat halaman checkout sebesar 38%"
        : "Improved checkout page loading performance by 38%",
      organization: "Previous Studio",
      context: isId
        ? "Halaman checkout melambat karena bundle script pihak ketiga dan re-render berulang."
        : "Our checkout flow slowed down due to heavy bundles and unnecessary re-renders.",
      challenge: isId
        ? "Rasio drop-off naik di perangkat mobile."
        : "Mobile drop-off was increasing ahead of a major campaign.",
      responsibility: isId
        ? "Saya memimpin audit performa frontend dan rencana optimasi."
        : "I owned the frontend performance audit and optimization rollout.",
      actions: isId
        ? "Melakukan profiling React DevTools, memecah kode dengan dynamic import, dan menstabilkan layout."
        : "Profiled with DevTools, code-split heavy modules, and eliminated layout shifts.",
      results: isId
        ? "LCP turun 38% dan konversi mobile naik 11% dalam 3 minggu."
        : "Cut LCP by 38% and lifted mobile completion by 11% over 3 weeks.",
      lessons: isId
        ? "Selalu ukur sebelum dan sesudah optimasi."
        : "Always benchmark before and after optimizing.",
      skills: ["React", "TypeScript", "Core Web Vitals"],
      competencies: ["problem_solving", "ownership", "technical_expertise"],
      evidence: "Lighthouse + analytics dashboard",
      notes: "",
      linkedQuestionIds: ["swe-06", "fe-01", "beh-02"],
      updatedAt: new Date().toISOString(),
    },
  ];

  project.answers["gen-01"] = {
    questionId: "gen-01",
    framework: "ppf",
    sections: {
      present: isId
        ? "Saat ini saya bekerja sebagai Frontend Developer yang berfokus pada UI aksesibel dan performa web dengan React dan TypeScript."
        : "I'm currently a Frontend Developer focused on building accessible, fast web interfaces with React and TypeScript.",
      past: isId
        ? "Sebelumnya saya memimpin optimasi halaman checkout yang menurunkan LCP sebesar 38%."
        : "Previously, I led a checkout performance initiative that cut LCP by 38%.",
      future: isId
        ? "Saya tertarik bergabung di NusaTech Labs untuk membantu tim membangun design system yang rapi dan terukur."
        : "I'm excited to join NusaTech Labs to help scale a reliable design system with your product team.",
    },
    notes: "",
    targetSeconds: 90,
    linkedStoryIds: [project.stories[0].id],
    updatedAt: new Date().toISOString(),
  };

  return project;
}

export function openStudioDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB unavailable"));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_PROJECTS)) {
        db.createObjectStore(STORE_PROJECTS);
      }
      if (!db.objectStoreNames.contains(STORE_RECORDINGS)) {
        db.createObjectStore(STORE_RECORDINGS);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error("Failed to open IndexedDB"));
  });
}

export function readLocalFallback(): InterviewStudioStoreData | null {
  try {
    const raw = window.localStorage.getItem(LOCAL_FALLBACK_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as InterviewStudioStoreData;
    if (parsed && Array.isArray(parsed.projects)) return parsed;
  } catch {
    // ignore
  }
  return null;
}

export function writeLocalFallback(data: InterviewStudioStoreData) {
  try {
    window.localStorage.setItem(LOCAL_FALLBACK_KEY, JSON.stringify(data));
  } catch {
    // ignore quota error
  }
}

export async function readStudioStore(
  db: IDBDatabase
): Promise<InterviewStudioStoreData | null> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_PROJECTS, "readonly");
    const store = tx.objectStore(STORE_PROJECTS);
    const req = store.get(WORKSPACE_KEY);
    req.onsuccess = () => resolve((req.result as InterviewStudioStoreData) ?? null);
    req.onerror = () => reject(req.error ?? new Error("Failed to read store"));
  });
}

export async function saveStudioStore(
  db: IDBDatabase,
  data: InterviewStudioStoreData
): Promise<void> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_PROJECTS, "readwrite");
    const store = tx.objectStore(STORE_PROJECTS);
    store.put(data, WORKSPACE_KEY);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error("Failed to save store"));
  });
}

export async function saveRecordingBlob(
  db: IDBDatabase,
  id: string,
  blob: Blob
): Promise<void> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_RECORDINGS, "readwrite");
    tx.objectStore(STORE_RECORDINGS).put(blob, id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error("Failed to save recording"));
  });
}

export async function readRecordingBlob(
  db: IDBDatabase,
  id: string
): Promise<Blob | null> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_RECORDINGS, "readonly");
    const req = tx.objectStore(STORE_RECORDINGS).get(id);
    req.onsuccess = () => resolve((req.result as Blob) ?? null);
    req.onerror = () => reject(req.error ?? new Error("Failed to read recording"));
  });
}

export async function deleteRecordingBlob(db: IDBDatabase, id: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_RECORDINGS, "readwrite");
    tx.objectStore(STORE_RECORDINGS).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error("Failed to delete recording"));
  });
}

export async function clearAllRecordingBlobs(db: IDBDatabase): Promise<void> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_RECORDINGS, "readwrite");
    tx.objectStore(STORE_RECORDINGS).clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error("Failed to clear recordings"));
  });
}
