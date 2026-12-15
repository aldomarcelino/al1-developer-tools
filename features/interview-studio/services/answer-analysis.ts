import { FRAMEWORK_SECTIONS } from "../constants";
import { FILLER_WORDS } from "../data/filler-words";
import type { AnswerFramework, InterviewLanguage } from "../types";

export interface AnswerCheckResult {
  wordCount: number;
  estimatedSeconds: number;
  missingSections: string[];
  lengthStatus: "too_short" | "good" | "too_long";
  hasConcreteExample: boolean;
  hasMeasurableResult: boolean;
  repeatedPhrases: Array<{ phrase: string; count: number }>;
  fillerMatches: Array<{ word: string; count: number }>;
  estimatedWpm: number;
}

export function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

export function estimateSpeakingSeconds(wordCount: number, wpm = 130): number {
  if (wordCount <= 0) return 0;
  const safeWpm = Math.max(80, Math.min(220, wpm));
  return Math.round((wordCount / safeWpm) * 60);
}

export function findRepeatedPhrases(
  text: string
): Array<{ phrase: string; count: number }> {
  const words = text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .split(/\s+/)
    .filter((w) => w.length > 2);
  if (words.length < 6) return [];

  const counts = new Map<string, number>();
  for (let i = 0; i <= words.length - 3; i++) {
    const trigram = `${words[i]} ${words[i + 1]} ${words[i + 2]}`;
    counts.set(trigram, (counts.get(trigram) ?? 0) + 1);
  }

  return Array.from(counts.entries())
    .filter(([, count]) => count >= 2)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([phrase, count]) => ({ phrase, count }));
}

export function findFillerMatches(
  text: string,
  language: InterviewLanguage
): Array<{ word: string; count: number }> {
  const lower = text.toLowerCase();
  if (!lower.trim()) return [];
  const results: Array<{ word: string; count: number }> = [];

  for (const filler of FILLER_WORDS[language]) {
    const escaped = filler.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(`\\b${escaped}\\b`, "gi");
    const matches = lower.match(regex);
    if (matches && matches.length > 0) {
      results.push({ word: filler, count: matches.length });
    }
  }

  return results.sort((a, b) => b.count - a.count);
}

export function analyzeAnswerDraft(params: {
  framework: AnswerFramework;
  sections: Record<string, string>;
  targetSeconds: number;
  wpm: number;
  language: InterviewLanguage;
}): AnswerCheckResult {
  const requiredSections = FRAMEWORK_SECTIONS[params.framework];
  const missingSections = requiredSections.filter(
    (key) => !(params.sections[key] ?? "").trim()
  );

  const combined = requiredSections
    .map((key) => (params.sections[key] ?? "").trim())
    .filter(Boolean)
    .join(" ");

  const wordCount = countWords(combined);
  const estimatedSeconds = estimateSpeakingSeconds(wordCount, params.wpm);

  let lengthStatus: AnswerCheckResult["lengthStatus"] = "good";
  if (estimatedSeconds < Math.max(20, params.targetSeconds * 0.45)) {
    lengthStatus = "too_short";
  } else if (estimatedSeconds > params.targetSeconds * 1.35) {
    lengthStatus = "too_long";
  }

  const hasConcreteExample =
    /\b(when|during|in my|last|project|team|client|built|led|fixed|designed|saat|ketika|proyek|tim|klien|membuat|memimpin)\b/i.test(
      combined
    );

  const hasMeasurableResult =
    /(\d+%|\d+\s*(days?|weeks?|months?|hours?|minutes?|users?|hari|minggu|bulan|jam|pengguna|x|kali)|\bimproved\b|\breduced\b|\bincreased\b|\bmeningkat\b|\bmenurun\b|\bmenghemat\b)/i.test(
      combined
    );

  return {
    wordCount,
    estimatedSeconds,
    missingSections,
    lengthStatus,
    hasConcreteExample,
    hasMeasurableResult,
    repeatedPhrases: findRepeatedPhrases(combined),
    fillerMatches: findFillerMatches(combined, params.language),
    estimatedWpm: params.wpm,
  };
}

export function analyzeSpeechTranscript(params: {
  transcript: string;
  durationSeconds: number;
  language: InterviewLanguage;
}): {
  wordCount: number;
  estimatedWpm: number;
  repeatedPhrases: Array<{ phrase: string; count: number }>;
  fillerMatches: Array<{ word: string; count: number }>;
} {
  const wordCount = countWords(params.transcript);
  const mins = Math.max(1 / 60, params.durationSeconds / 60);
  const estimatedWpm = wordCount > 0 ? Math.round(wordCount / mins) : 0;

  return {
    wordCount,
    estimatedWpm,
    repeatedPhrases: findRepeatedPhrases(params.transcript),
    fillerMatches: findFillerMatches(params.transcript, params.language),
  };
}
