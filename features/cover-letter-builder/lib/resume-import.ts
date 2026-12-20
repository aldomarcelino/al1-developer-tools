import { extractCandidateKeywords } from "./analyzer.ts";

export interface ParsedResumeCandidate {
  fullName: string;
  email: string;
  phone: string;
  linkedin: string;
  skills: string[];
  education: string;
}

export function parseResumeTextForImport(rawText: string): ParsedResumeCandidate {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const emailMatch = rawText.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i);
  const phoneMatch = rawText.match(/(?:\+?\d[\d\s()-]{7,16}\d)/);
  const linkedinMatch = rawText.match(
    /(?:https?:\/\/)?(?:www\.)?linkedin\.com\/in\/[A-Za-z0-9_-]+/i
  );

  const firstLine = lines[0] ?? "";
  const fullName =
    firstLine.length > 2 && firstLine.length < 60 && !firstLine.includes("@")
      ? firstLine
      : "";

  const eduLine =
    lines.find((l) =>
      /\b(b\.?sc|b\.?a|m\.?sc|s1|s2|sarjana|bachelor|master|university|universitas|institut)\b/i.test(
        l
      )
    ) ?? "";

  const skills = extractCandidateKeywords(rawText);

  return {
    fullName,
    email: emailMatch?.[0] ?? "",
    phone: phoneMatch?.[0]?.trim() ?? "",
    linkedin: linkedinMatch?.[0] ?? "",
    skills,
    education: eduLine,
  };
}
