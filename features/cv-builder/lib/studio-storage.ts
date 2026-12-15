import { CV_DRAFT_KEY, CV_STUDIO_KEY } from "@/lib/browser/tool-storage-keys";
import { SETTINGS_CHANGE_EVENT } from "@/lib/browser/settings";
import { parseStudio, type Language, type Studio } from "./studio";

export function loadLibrary(locale: Language): Studio[] {
  const raw = localStorage.getItem(CV_STUDIO_KEY);
  const data: unknown = raw ? JSON.parse(raw) : [];
  if (!Array.isArray(data)) throw Error("Invalid CV library");
  const docs = data
    .map((value) => parseStudio(JSON.stringify(value), locale))
    .sort((a, b) => b.updated - a.updated);
  const legacy = localStorage.getItem(CV_DRAFT_KEY);
  if (!legacy) return docs;
  try {
    const migrated = parseStudio(legacy, locale);
    migrated.id = "legacy-cv-builder";
    if (docs.some((doc) => doc.id === migrated.id)) return docs;
    const next = [migrated, ...docs];
    saveLibrary(next);
    localStorage.removeItem(CV_DRAFT_KEY);
    return next;
  } catch {
    return docs;
  }
}

export function saveLibrary(documents: Studio[]) {
  if (documents.length) localStorage.setItem(CV_STUDIO_KEY, JSON.stringify(documents));
  else localStorage.removeItem(CV_STUDIO_KEY);
  window.dispatchEvent(new CustomEvent(SETTINGS_CHANGE_EVENT));
}

export function saveDocument(doc: Studio, locale: Language) {
  const docs = loadLibrary(locale);
  saveLibrary([doc, ...docs.filter((item) => item.id !== doc.id)]);
}
