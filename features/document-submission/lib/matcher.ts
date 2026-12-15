import type {
  DocumentRequirement,
  FileFormat,
  NamingVariables,
  UploadedDocument,
} from "./types.ts";

function sanitizeFilenameToken(value: string): string {
  return value
    .trim()
    .replace(/[<>:"/\\|?*\x00-\x1f]/g, "")
    .replace(/\s+/g, "_");
}

export function resolveFilename(
  pattern: string,
  req: DocumentRequirement,
  vars: NamingVariables,
  extension: FileFormat | "unknown",
  sequence = 1
): string {
  const docToken = sanitizeFilenameToken(req.name.replace(/[/\\]+/g, "_"));
  const base = (pattern || "{document_type}_{full_name}")
    .replace(/\{full_name\}/gi, sanitizeFilenameToken(vars.fullName || "Applicant"))
    .replace(/\{document_type\}/gi, docToken || "Document")
    .replace(/\{organization\}/gi, sanitizeFilenameToken(vars.organization || "Org"))
    .replace(/\{application_id\}/gi, sanitizeFilenameToken(vars.applicationId || "App"))
    .replace(
      /\{date\}/gi,
      sanitizeFilenameToken(vars.date || new Date().toISOString().slice(0, 10))
    )
    .replace(/\{sequence\}/gi, String(sequence));

  const cleanBase = base.replace(/^_+|_+$/g, "").replace(/__+/g, "_") || "Document";
  const ext = extension === "unknown" ? "pdf" : extension;
  return cleanBase.toLowerCase().endsWith(`.${ext}`) ? cleanBase : `${cleanBase}.${ext}`;
}

/**
 * Attempts to match an uploaded filename to a requirement using EN/ID aliases
 * and token overlap. Returns null when ambiguous.
 */
export function suggestRequirementForDocument(
  doc: UploadedDocument,
  requirements: DocumentRequirement[]
): { requirementId: string; confidence: "high" | "medium" } | null {
  const stem = doc.originalName.replace(/\.[^.]+$/, "").toLowerCase();
  const normalized = stem.replace(/[_-]+/g, " ");

  let best: { id: string; score: number } | null = null;

  for (const req of requirements) {
    let score = 0;
    const aliases = [
      req.name.toLowerCase(),
      ...(req.nameId ? [req.nameId.toLowerCase()] : []),
      ...req.aliases,
    ];
    for (const alias of aliases) {
      const a = alias.trim().toLowerCase();
      if (!a) continue;
      if (normalized === a) {
        score = Math.max(score, 100);
      } else if (normalized.includes(a) || a.includes(normalized)) {
        score = Math.max(score, 75);
      } else {
        const aWords = a.split(/\s+/).filter((w) => w.length >= 2);
        const hits = aWords.filter((w) => normalized.includes(w)).length;
        if (hits > 0 && aWords.length > 0) {
          score = Math.max(score, Math.round((hits / aWords.length) * 60));
        }
      }
    }

    if (doc.format !== "unknown" && req.acceptedFormats.includes(doc.format)) {
      score += 10;
    }

    if (score >= 45 && (!best || score > best.score)) {
      best = { id: req.id, score };
    }
  }

  if (!best) return null;
  return {
    requirementId: best.id,
    confidence: best.score >= 75 ? "high" : "medium",
  };
}
