export interface ImportedJobApplication {
  id: string;
  companyName: string;
  jobTitle: string;
  jobDescription: string;
  interviewDateTime: string;
  stage: string;
}

const JOB_TRACKER_STORAGE_KEY = "ramupod:job-application-tracker:v1";

function extractApps(parsed: unknown): ImportedJobApplication[] {
  if (!parsed || typeof parsed !== "object") return [];
  const rawApps = (parsed as { applications?: unknown }).applications;
  if (!Array.isArray(rawApps)) return [];

  const list: ImportedJobApplication[] = [];
  for (const item of rawApps) {
    if (!item || typeof item !== "object") continue;
    const rec = item as Record<string, unknown>;
    const company = typeof rec.company === "string" ? rec.company.trim() : "";
    const role = typeof rec.role === "string" ? rec.role.trim() : "";
    if (!company && !role) continue;
    list.push({
      id: typeof rec.id === "string" ? rec.id : `jat-${list.length}`,
      companyName: company,
      jobTitle: role,
      jobDescription: typeof rec.notes === "string" ? rec.notes : "",
      interviewDateTime:
        typeof rec.nextInterviewDate === "string"
          ? rec.nextInterviewDate
          : typeof rec.followUpDate === "string"
            ? rec.followUpDate
            : "",
      stage: typeof rec.stage === "string" ? rec.stage : "",
    });
  }
  return list;
}

export async function readJobTrackerApplications(): Promise<ImportedJobApplication[]> {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(JOB_TRACKER_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as unknown;
      const items = extractApps(parsed);
      if (items.length > 0) return items;
    }
  } catch {
    // Ignore localStorage parse/access issues
  }
  return [];
}
