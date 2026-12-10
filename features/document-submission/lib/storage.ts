import { makeReqId, SUBMISSION_TEMPLATES } from "./templates.ts";
import type { SubmissionProject } from "./types.ts";

const STORAGE_KEY = "ramupod-document-submission-v1";

export interface SubmissionWorkspaceConfig {
  schemaVersion: 1;
  activeProjectId: string;
  privateSessionMode: boolean;
  /** Note: sensitive UploadedDocument files are NEVER persisted by default. */
  projects: Array<Omit<SubmissionProject, "documents" | "assignments">>;
}

export function createProjectFromTemplate(
  templateId: string,
  title?: string,
  organization = ""
): SubmissionProject {
  const tpl =
    SUBMISSION_TEMPLATES.find((t) => t.id === templateId) ?? SUBMISSION_TEMPLATES[0];
  return {
    id: makeReqId("prj"),
    title: title ?? tpl.name.replace(/\s*\([^)]*\)/, ""),
    organization,
    category: tpl.category,
    deadline: "",
    submissionUrl: "",
    instructions: "",
    status: "preparing",
    namingVars: {
      fullName: "Applicant",
      organization: organization || "Organization",
      applicationId: "APP01",
      date: new Date().toISOString().slice(0, 10),
    },
    requirements: tpl.buildRequirements(),
    documents: [],
    assignments: {},
    updatedAt: new Date().toISOString(),
  };
}

export function saveProjectConfigs(
  projects: SubmissionProject[],
  activeProjectId: string,
  privateSessionMode: boolean
): void {
  if (privateSessionMode || typeof localStorage === "undefined") return;
  try {
    const payload: SubmissionWorkspaceConfig = {
      schemaVersion: 1,
      activeProjectId,
      privateSessionMode,
      projects: projects.map((p) => {
        const { documents: _d, assignments: _a, ...rest } = p;
        return rest;
      }),
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // ignore quota errors
  }
}

export function loadProjectConfigs(): {
  projects: SubmissionProject[];
  activeProjectId: string;
} | null {
  try {
    if (typeof localStorage === "undefined") return null;
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SubmissionWorkspaceConfig;
    if (!Array.isArray(parsed.projects) || parsed.projects.length === 0) return null;
    const projects: SubmissionProject[] = parsed.projects.map((p) => ({
      ...p,
      documents: [],
      assignments: {},
    }));
    return {
      projects,
      activeProjectId: parsed.activeProjectId || projects[0].id,
    };
  } catch {
    return null;
  }
}

export function clearAllProjectConfigs(): void {
  try {
    if (typeof localStorage === "undefined") return;
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
}
