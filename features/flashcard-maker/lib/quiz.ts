import { renderClozeAnswer, renderClozePrompt } from "./formatting.ts";
import type { Flashcard } from "./types.ts";

export interface MultipleChoiceQuestion {
  id: string;
  cardId: string;
  prompt: string;
  correctAnswer: string;
  options: string[];
  explanation?: string;
}

export function generateMultipleChoiceQuiz(
  cards: Flashcard[],
  count = 10,
  maxOptions = 4,
  shuffle = true
): MultipleChoiceQuestion[] {
  const usable = cards.filter((c) => c.front.trim() && c.back.trim());
  if (usable.length === 0) return [];

  const pool = shuffle ? [...usable].sort(() => Math.random() - 0.5) : usable;
  const selected = pool.slice(0, Math.min(count, pool.length));

  return selected.map((card) => {
    const prompt = card.type === "cloze" ? renderClozePrompt(card.front) : card.front;
    const correct =
      card.type === "cloze" ? renderClozeAnswer(card.back || card.front) : card.back;
    const normCorrect = correct.trim().toLowerCase();

    const distractorCandidates = usable
      .filter((other) => other.id !== card.id)
      .map((other) =>
        other.type === "cloze" ? renderClozeAnswer(other.back || other.front) : other.back
      )
      .filter((ans) => {
        const norm = ans.trim().toLowerCase();
        return norm.length > 0 && norm !== normCorrect;
      });

    // Deduplicate distractors cleanly
    const uniqueDistractors: string[] = [];
    const seen = new Set<string>([normCorrect]);
    for (const d of distractorCandidates.sort(() => Math.random() - 0.5)) {
      const k = d.trim().toLowerCase();
      if (!seen.has(k)) {
        seen.add(k);
        uniqueDistractors.push(d);
      }
      if (uniqueDistractors.length >= maxOptions - 1) break;
    }

    const options = [correct, ...uniqueDistractors].sort(() => Math.random() - 0.5);

    return {
      id: `mc-${card.id}`,
      cardId: card.id,
      prompt,
      correctAnswer: correct,
      options,
      explanation: card.explanation,
    };
  });
}

export function evaluateWrittenAnswer(
  userInput: string,
  expected: string,
  acceptedAnswers: string[] = [],
  options: { caseSensitive?: boolean; ignorePunctuation?: boolean } = {}
): { isMatch: boolean; normalizedUser: string; normalizedExpected: string } {
  const normalize = (str: string) => {
    let s = str.trim().replace(/\s+/g, " ");
    if (!options.caseSensitive) s = s.toLowerCase();
    if (options.ignorePunctuation) {
      // Preserve Unicode letters/marks (accents/diacritics), only strip punctuation
      s = s
        .replace(/[\p{P}\p{S}]+/gu, "")
        .replace(/\s+/g, " ")
        .trim();
    }
    return s;
  };

  const normUser = normalize(userInput);
  const candidates = [expected, ...acceptedAnswers].filter((a) => a.trim().length > 0);
  const matched = candidates.some((c) => normalize(c) === normUser);

  return {
    isMatch: matched && normUser.length > 0,
    normalizedUser: normUser,
    normalizedExpected: normalize(expected),
  };
}

export interface MatchingTile {
  id: string;
  pairId: string;
  side: "front" | "back";
  text: string;
}

export function generateMatchingBoard(
  cards: Flashcard[],
  pairCount = 6
): { leftTiles: MatchingTile[]; rightTiles: MatchingTile[] } {
  const seenFronts = new Set<string>();
  const seenBacks = new Set<string>();
  const unambiguous: Flashcard[] = [];

  for (const c of [...cards].sort(() => Math.random() - 0.5)) {
    const f = c.front.trim().toLowerCase();
    const b = c.back.trim().toLowerCase();
    if (!f || !b || seenFronts.has(f) || seenBacks.has(b)) continue;
    seenFronts.add(f);
    seenBacks.add(b);
    unambiguous.push(c);
    if (unambiguous.length >= pairCount) break;
  }

  const leftTiles: MatchingTile[] = unambiguous
    .map((c) => ({
      id: `L-${c.id}`,
      pairId: c.id,
      side: "front" as const,
      text: c.type === "cloze" ? renderClozePrompt(c.front) : c.front,
    }))
    .sort(() => Math.random() - 0.5);

  const rightTiles: MatchingTile[] = unambiguous
    .map((c) => ({
      id: `R-${c.id}`,
      pairId: c.id,
      side: "back" as const,
      text: c.back,
    }))
    .sort(() => Math.random() - 0.5);

  return { leftTiles, rightTiles };
}
