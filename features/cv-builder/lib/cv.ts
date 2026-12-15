export const entrySections = [
  "experience",
  "education",
  "projects",
  "certifications",
] as const;
export const textSections = ["skills", "languages"] as const;
export const cvSections = ["summary", ...entrySections, ...textSections] as const;
export const profileFields = [
  "name",
  "headline",
  "email",
  "phone",
  "location",
  "website",
] as const;
export const entryFields = ["title", "organization", "period", "details"] as const;

export type EntrySection = (typeof entrySections)[number];
export type TextSection = (typeof textSections)[number];
export type CvSection = (typeof cvSections)[number];
export type ProfileField = (typeof profileFields)[number];
export type EntryField = (typeof entryFields)[number];
export type CvEntry = Record<EntryField, string> & { id: string };
export type CvDraft = {
  version: 1;
  language: "en" | "id" | null;
  profile: Record<ProfileField, string>;
  summary: string;
  entries: Record<EntrySection, CvEntry[]>;
  text: Record<TextSection, string>;
};

export const fieldLimits = {
  name: 100,
  headline: 120,
  email: 160,
  phone: 80,
  location: 100,
  website: 200,
};
export const entryLimits = { title: 160, organization: 160, period: 80, details: 2000 };
export const maxEntries = 30;
export const maxBackupBytes = 2 * 1024 * 1024;

export function emptyDraft(): CvDraft {
  return {
    version: 1,
    language: null,
    profile: { name: "", headline: "", email: "", phone: "", location: "", website: "" },
    summary: "",
    entries: { experience: [], education: [], projects: [], certifications: [] },
    text: { skills: "", languages: "" },
  };
}

export function newEntry(values?: Partial<Record<EntryField, string>>): CvEntry {
  return {
    id: crypto.randomUUID(),
    title: "",
    organization: "",
    period: "",
    details: "",
    ...values,
  };
}

function object(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw new Error("Invalid CV data");
  return value as Record<string, unknown>;
}

function text(value: unknown, max: number): string {
  if (typeof value !== "string" || value.length > max)
    throw new Error("Invalid CV field");
  return value;
}

export function parseDraft(raw: string): CvDraft {
  if (new TextEncoder().encode(raw).byteLength > maxBackupBytes)
    throw new Error("CV backup too large");
  const value = object(JSON.parse(raw));
  if (
    value.version !== 1 ||
    (value.language !== null && value.language !== "en" && value.language !== "id")
  ) {
    throw new Error("Unsupported CV version");
  }
  const draft = emptyDraft();
  draft.language = value.language;
  const profile = object(value.profile);
  for (const field of profileFields)
    draft.profile[field] = text(profile[field], fieldLimits[field]);
  draft.summary = text(value.summary, 2000);
  const entries = object(value.entries);
  for (const section of entrySections) {
    const list = entries[section];
    if (!Array.isArray(list) || list.length > maxEntries)
      throw new Error("Invalid CV entries");
    const ids = new Set<string>();
    draft.entries[section] = list.map((item: unknown) => {
      const entry = object(item);
      const id = text(entry.id, 100);
      if (!id || ids.has(id)) throw new Error("Invalid CV entry ID");
      ids.add(id);
      return {
        id,
        title: text(entry.title, entryLimits.title),
        organization: text(entry.organization, entryLimits.organization),
        period: text(entry.period, entryLimits.period),
        details: text(entry.details, entryLimits.details),
      };
    });
  }
  const detail = object(value.text);
  for (const section of textSections) draft.text[section] = text(detail[section], 2000);
  return draft;
}
