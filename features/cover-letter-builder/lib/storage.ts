import {
  COVER_LETTER_DOCUMENTS_KEY as DOCS_STORAGE_KEY,
  COVER_LETTER_PROFILE_KEY as PROFILE_STORAGE_KEY,
} from "@/lib/browser/tool-storage-keys";
import type { ApplicantProfile, CoverLetterDocument } from "./types.ts";

export function loadSavedCoverLetters(): CoverLetterDocument[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(DOCS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((doc): doc is CoverLetterDocument =>
      Boolean(doc && typeof doc.id === "string" && Array.isArray(doc.sections))
    );
  } catch {
    return [];
  }
}

export function persistCoverLetters(docs: CoverLetterDocument[]): boolean {
  if (typeof window === "undefined") return false;
  try {
    window.localStorage.setItem(DOCS_STORAGE_KEY, JSON.stringify(docs));
    return true;
  } catch {
    return false;
  }
}

export function loadApplicantProfile(): ApplicantProfile | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(PROFILE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && parsed.applicant && parsed.background) {
      return parsed as ApplicantProfile;
    }
    return null;
  } catch {
    return null;
  }
}

export function persistApplicantProfile(profile: ApplicantProfile): boolean {
  if (typeof window === "undefined") return false;
  try {
    window.localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile));
    return true;
  } catch {
    return false;
  }
}

export function clearAllCoverLetterStorage(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(DOCS_STORAGE_KEY);
    window.localStorage.removeItem(PROFILE_STORAGE_KEY);
  } catch {
    // Ignore
  }
}
