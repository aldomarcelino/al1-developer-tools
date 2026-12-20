export type DetectedInputKind = "doi" | "isbn" | "pmid" | "url" | "title";

export interface DetectedInput {
  kind: DetectedInputKind;
  normalized: string;
  raw: string;
}

const DOI_URL_RE = /^https?:\/\/(?:dx\.)?doi\.org\/(10\.\d{4,9}\/[^\s]+)$/i;
const DOI_BARE_RE = /^(?:doi:\s*)?(10\.\d{4,9}\/[^\s]+)$/i;
const URL_RE = /^https?:\/\/[^\s/$.?#].[^\s]*$/i;
const PMID_RE = /^(?:pmid:\s*)?(\d{6,9})$/i;

export function isValidIsbn10(digits: string): boolean {
  if (!/^\d{9}[\dX]$/i.test(digits)) return false;
  let sum = 0;
  for (let i = 0; i < 10; i++) {
    const val = i === 9 && digits[i].toUpperCase() === "X" ? 10 : Number(digits[i]);
    sum += val * (10 - i);
  }
  return sum % 11 === 0;
}

export function isValidIsbn13(digits: string): boolean {
  if (!/^(978|979)\d{10}$/.test(digits)) return false;
  let sum = 0;
  for (let i = 0; i < 12; i++) {
    sum += Number(digits[i]) * (i % 2 === 0 ? 1 : 3);
  }
  const check = (10 - (sum % 10)) % 10;
  return check === Number(digits[12]);
}

/**
 * Automatically detects whether user input is a DOI, ISBN-10/13, PMID, URL, or free-text title.
 */
export function detectCitationInput(rawInput: string): DetectedInput {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return { kind: "title", normalized: "", raw: rawInput };
  }

  const doiUrlMatch = DOI_URL_RE.exec(trimmed);
  if (doiUrlMatch) {
    return {
      kind: "doi",
      normalized: doiUrlMatch[1].replace(/[.,;)]+$/, ""),
      raw: rawInput,
    };
  }

  const doiMatch = DOI_BARE_RE.exec(trimmed);
  if (doiMatch) {
    return {
      kind: "doi",
      normalized: doiMatch[1].replace(/[.,;)]+$/, ""),
      raw: rawInput,
    };
  }

  if (URL_RE.test(trimmed)) {
    return { kind: "url", normalized: trimmed, raw: rawInput };
  }

  const isbnCleaned = trimmed
    .replace(/^(?:isbn(?:-1[03])?:?\s*)/i, "")
    .replace(/[-\s]/g, "");
  if (isValidIsbn13(isbnCleaned) || isValidIsbn10(isbnCleaned)) {
    return { kind: "isbn", normalized: isbnCleaned.toUpperCase(), raw: rawInput };
  }

  const pmidMatch = PMID_RE.exec(trimmed);
  if (pmidMatch) {
    return { kind: "pmid", normalized: pmidMatch[1], raw: rawInput };
  }

  return { kind: "title", normalized: trimmed, raw: rawInput };
}
