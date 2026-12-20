import { formatBibliographyBatch } from "./csl-engine.ts";
import { cleanString, createCitationId, normalizeDateParts } from "./normalizer.ts";
import type {
  BibliographyProject,
  CslItem,
  CslItemType,
  CslName,
  CustomCslStyle,
} from "./types.ts";

function formatBibtexAuthor(authors: CslName[] | undefined): string {
  if (!authors || authors.length === 0) return "";
  return authors
    .map((a) => {
      if (a.literal) return `{${a.literal}}`;
      if (a.family && a.given) return `${a.family}, ${a.given}`;
      return a.family || a.given || "";
    })
    .filter(Boolean)
    .join(" and ");
}

function makeCiteKey(item: CslItem, index: number): string {
  const first = item.author?.[0];
  const baseAuthor = (first?.family || first?.literal || "ref")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "")
    .slice(0, 12);
  const year = item.issued?.["date-parts"]?.[0]?.[0] ?? "nd";
  return `${baseAuthor || "ref"}${year}_${index + 1}`;
}

export function exportToBibtex(items: CslItem[]): string {
  return items
    .map((item, idx) => {
      const bibType =
        item.type === "book"
          ? "book"
          : item.type === "chapter"
            ? "incollection"
            : item.type === "paper-conference"
              ? "inproceedings"
              : item.type === "thesis"
                ? "phdthesis"
                : item.type === "webpage"
                  ? "misc"
                  : "article";

      const fields: Array<[string, string | undefined]> = [
        ["title", item.title],
        ["author", formatBibtexAuthor(item.author)],
        [
          item.type === "book" ? "publisher" : "journal",
          item.type === "book" ? item.publisher : item["container-title"],
        ],
        [
          "year",
          item.issued?.["date-parts"]?.[0]?.[0]
            ? String(item.issued["date-parts"][0][0])
            : undefined,
        ],
        ["volume", item.volume],
        ["number", item.issue],
        ["pages", item.page],
        ["doi", item.DOI],
        ["isbn", item.ISBN],
        ["url", item.URL],
      ];

      const body = fields
        .filter(([, val]) => Boolean(val && val.trim()))
        .map(([k, val]) => `  ${k} = {${val}}`)
        .join(",\n");

      return `@${bibType}{${makeCiteKey(item, idx)},\n${body}\n}`;
    })
    .join("\n\n");
}

function findBibtexEntryEnd(raw: string, start: number, opener: string): number {
  const entryDepth = opener === "{" ? 1 : 0;
  let depth = entryDepth;
  let quoted = false;

  for (let index = start; index < raw.length; index++) {
    const char = raw[index];
    if (char === "\\") {
      index++;
      continue;
    }
    if (char === '"' && depth === entryDepth) quoted = !quoted;
    if (quoted) continue;
    if (char === "{") depth++;
    if (char === "}" && depth > 0) {
      depth--;
      if (opener === "{" && depth === 0) return index;
    }
    if (char === ")" && opener === "(" && depth === 0) return index;
  }

  return -1;
}

export function parseBibtex(raw: string): CslItem[] {
  const items: CslItem[] = [];
  const entryRe = /@(\w+)\s*([{(])\s*[^,\r\n{}()]+,/g;
  let match: RegExpExecArray | null;

  const splitAuthors = (str: string): CslName[] =>
    str
      .split(/\s+and\s+/i)
      .map((part): CslName | null => {
        const clean = part.replace(/^\{|\}$/g, "").trim();
        if (!clean) return null;
        if (
          part.trim().startsWith("{") &&
          part.trim().endsWith("}") &&
          !clean.includes(",")
        ) {
          return { literal: clean };
        }
        if (clean.includes(",")) {
          const [fam, giv] = clean.split(",").map((x) => x.trim());
          return fam && giv ? { family: fam, given: giv } : { literal: fam || giv };
        }
        const tokens = clean.split(/\s+/);
        if (tokens.length === 1) return { literal: tokens[0] };
        const family = tokens.pop()!;
        return { family, given: tokens.join(" ") };
      })
      .filter((a): a is CslName => a !== null);

  while ((match = entryRe.exec(raw)) !== null) {
    const bodyStart = entryRe.lastIndex;
    const bodyEnd = findBibtexEntryEnd(raw, bodyStart, match[2]);
    if (bodyEnd === -1) continue;
    entryRe.lastIndex = bodyEnd + 1;
    const rawType = match[1].toLowerCase();
    const body = raw.slice(bodyStart, bodyEnd);
    const fields: Record<string, string> = {};
    const fieldRe = /(\w+)\s*=\s*(?:\{((?:[^{}]|\{[^{}]*\})*)\}|"([^"]*)")/g;
    let fm: RegExpExecArray | null;
    while ((fm = fieldRe.exec(body)) !== null) {
      fields[fm[1].toLowerCase()] = (fm[2] ?? fm[3] ?? "").trim();
    }

    let type: CslItemType = "article-journal";
    if (rawType === "book") type = "book";
    else if (rawType === "incollection") type = "chapter";
    else if (rawType === "inproceedings") type = "paper-conference";
    else if (rawType === "phdthesis" || rawType === "mastersthesis") type = "thesis";
    else if (rawType === "misc") type = "webpage";

    const yearNum = Number(fields.year);
    items.push({
      id: createCitationId(),
      type,
      title: cleanString(fields.title) ?? "Untitled Work",
      ...(fields.author ? { author: splitAuthors(fields.author) } : {}),
      ...(fields.journal || fields.booktitle
        ? { "container-title": cleanString(fields.journal || fields.booktitle) }
        : {}),
      ...(fields.publisher ? { publisher: cleanString(fields.publisher) } : {}),
      ...(Number.isFinite(yearNum) && yearNum > 0
        ? { issued: normalizeDateParts(yearNum) }
        : {}),
      ...(fields.volume ? { volume: fields.volume } : {}),
      ...(fields.number ? { issue: fields.number } : {}),
      ...(fields.pages ? { page: fields.pages.replaceAll("--", "-") } : {}),
      ...(fields.doi ? { DOI: fields.doi } : {}),
      ...(fields.isbn ? { ISBN: fields.isbn } : {}),
      ...(fields.url ? { URL: fields.url } : {}),
      _provider: "BibTeX Import",
      _verified: false,
      _createdAt: Date.now(),
    });
  }
  return items;
}

export function exportToRis(items: CslItem[]): string {
  return items
    .map((item) => {
      const ty =
        item.type === "book"
          ? "BOOK"
          : item.type === "chapter"
            ? "CHAP"
            : item.type === "paper-conference"
              ? "CONF"
              : item.type === "thesis"
                ? "THES"
                : item.type === "webpage"
                  ? "ELEC"
                  : "JOUR";
      const lines = [`TY  - ${ty}`, `TI  - ${item.title}`];
      for (const a of item.author ?? []) {
        lines.push(
          `AU  - ${a.literal ?? (a.family && a.given ? `${a.family}, ${a.given}` : a.family || a.given || "")}`
        );
      }
      if (item["container-title"]) lines.push(`JO  - ${item["container-title"]}`);
      if (item.publisher) lines.push(`PB  - ${item.publisher}`);
      if (item.issued?.["date-parts"]?.[0]?.[0])
        lines.push(`PY  - ${item.issued["date-parts"][0][0]}`);
      if (item.volume) lines.push(`VL  - ${item.volume}`);
      if (item.issue) lines.push(`IS  - ${item.issue}`);
      if (item.page) lines.push(`SP  - ${item.page}`);
      if (item.DOI) lines.push(`DO  - ${item.DOI}`);
      if (item.ISBN) lines.push(`SN  - ${item.ISBN}`);
      if (item.URL) lines.push(`UR  - ${item.URL}`);
      lines.push("ER  - ");
      return lines.join("\n");
    })
    .join("\n\n");
}

export function parseRis(raw: string): CslItem[] {
  const blocks = raw.split(/\nER\s*-\s*/).filter((b) => b.trim().length > 0);
  const items: CslItem[] = [];

  for (const block of blocks) {
    const authors: CslName[] = [];
    let title = "";
    let container = "";
    let publisher = "";
    let year: number | undefined;
    let volume = "";
    let issue = "";
    let page = "";
    let doi = "";
    let url = "";
    let type: CslItemType = "article-journal";

    for (const line of block.split(/\r?\n/)) {
      const m = /^([A-Z0-9]{2})\s+-\s+(.*)$/.exec(line.trim());
      if (!m) continue;
      const [, tag, val] = m;
      if (tag === "TY") {
        if (val === "BOOK") type = "book";
        else if (val === "CONF") type = "paper-conference";
        else if (val === "THES") type = "thesis";
        else if (val === "ELEC") type = "webpage";
      } else if (tag === "TI" || tag === "T1") title = val;
      else if (tag === "AU" || tag === "A1") {
        if (val.includes(",")) {
          const [fam, giv] = val.split(",").map((x) => x.trim());
          authors.push(fam && giv ? { family: fam, given: giv } : { literal: val });
        } else {
          authors.push({ literal: val });
        }
      } else if (tag === "JO" || tag === "JF" || tag === "T2") container = val;
      else if (tag === "PB") publisher = val;
      else if (tag === "PY" || tag === "Y1") {
        const y = /\d{4}/.exec(val);
        if (y) year = Number(y[0]);
      } else if (tag === "VL") volume = val;
      else if (tag === "IS") issue = val;
      else if (tag === "SP") page = val;
      else if (tag === "DO") doi = val;
      else if (tag === "UR") url = val;
    }

    if (!title) continue;
    items.push({
      id: createCitationId(),
      type,
      title,
      ...(authors.length > 0 ? { author: authors } : {}),
      ...(container ? { "container-title": container } : {}),
      ...(publisher ? { publisher } : {}),
      ...(year ? { issued: normalizeDateParts(year) } : {}),
      ...(volume ? { volume } : {}),
      ...(issue ? { issue } : {}),
      ...(page ? { page } : {}),
      ...(doi ? { DOI: doi } : {}),
      ...(url ? { URL: url } : {}),
      _provider: "RIS Import",
      _verified: false,
      _createdAt: Date.now(),
    });
  }
  return items;
}

export function exportToStrictCslJson(items: CslItem[]): string {
  const cleaned = items.map((item) => {
    const copy: Record<string, unknown> = { ...item };
    delete copy._chapter;
    delete copy._provider;
    delete copy._verified;
    delete copy._createdAt;
    return copy;
  });
  return JSON.stringify(cleaned, null, 2);
}

export function exportToMarkdown(
  items: CslItem[],
  styleId: string,
  locale: "en-US" | "id-ID",
  customStyles: CustomCslStyle[] = []
): string {
  const res = formatBibliographyBatch(items, styleId, locale, customStyles);
  return `# Bibliography\n\n${res.entriesText.map((e) => `- ${e}`).join("\n")}`;
}

export function exportToCsv(items: CslItem[]): string {
  const esc = (v: string | undefined) => {
    const s = v ?? "";
    return /[",\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
  };
  const header = "title,authors,year,type,container,publisher,volume,issue,pages,doi,url";
  const rows = items.map((item) =>
    [
      esc(item.title),
      esc(
        (item.author ?? [])
          .map((a) => a.literal ?? `${a.family ?? ""}, ${a.given ?? ""}`)
          .join("; ")
      ),
      esc(
        item.issued?.["date-parts"]?.[0]?.[0]
          ? String(item.issued["date-parts"][0][0])
          : ""
      ),
      esc(item.type),
      esc(item["container-title"]),
      esc(item.publisher),
      esc(item.volume),
      esc(item.issue),
      esc(item.page),
      esc(item.DOI),
      esc(item.URL),
    ].join(",")
  );
  return [header, ...rows].join("\n");
}

/**
 * Exports the formatted bibliography to Word (.docx) with hanging indents using lazy-loaded `docx`.
 */
export async function exportToDocxBlob(project: BibliographyProject): Promise<Blob> {
  const [{ Document, Packer, Paragraph, TextRun, HeadingLevel }] = await Promise.all([
    import("docx"),
  ]);
  const res = formatBibliographyBatch(
    project.items,
    project.styleId,
    project.locale,
    project.customStyles
  );

  const paragraphs = [
    new Paragraph({
      text: project.name || "Bibliography",
      heading: HeadingLevel.HEADING_1,
      spacing: { after: 240 },
    }),
    ...res.entriesText.map(
      (entry) =>
        new Paragraph({
          children: [new TextRun({ text: entry, size: 22 })],
          indent: { left: 720, hanging: 720 },
          spacing: { after: 160, line: 360 },
        })
    ),
  ];

  const doc = new Document({ sections: [{ children: paragraphs }] });
  return await Packer.toBlob(doc);
}

/**
 * Exports the formatted bibliography to PDF using lazy-loaded `pdf-lib`.
 */
export async function exportToPdfBlob(project: BibliographyProject): Promise<Blob> {
  const [{ PDFDocument, StandardFonts, rgb }] = await Promise.all([import("pdf-lib")]);
  const res = formatBibliographyBatch(
    project.items,
    project.styleId,
    project.locale,
    project.customStyles
  );

  const doc = await PDFDocument.create();
  const fontRegular = await doc.embedFont(StandardFonts.Helvetica);
  const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);

  const pageW = 595.28; // A4 pt
  const pageH = 841.89;
  const margin = 56;
  let page = doc.addPage([pageW, pageH]);
  let y = pageH - margin;

  page.drawText(project.name || "Bibliography", {
    x: margin,
    y,
    size: 16,
    font: fontBold,
    color: rgb(0.1, 0.1, 0.08),
  });
  y -= 28;

  const wrapLine = (text: string, maxWidth: number, size: number) => {
    const words = text.split(/\s+/);
    const lines: string[] = [];
    let current = "";
    for (const w of words) {
      const candidate = current ? `${current} ${w}` : w;
      if (fontRegular.widthOfTextAtSize(candidate, size) > maxWidth && current) {
        lines.push(current);
        current = w;
      } else {
        current = candidate;
      }
    }
    if (current) lines.push(current);
    return lines;
  };

  for (const entry of res.entriesText) {
    const lines = wrapLine(entry, pageW - margin * 2 - 24, 10.5);
    for (let i = 0; i < lines.length; i++) {
      if (y < margin + 24) {
        page = doc.addPage([pageW, pageH]);
        y = pageH - margin;
      }
      page.drawText(lines[i], {
        x: i === 0 ? margin : margin + 20,
        y,
        size: 10.5,
        font: fontRegular,
        color: rgb(0.1, 0.1, 0.1),
      });
      y -= 15;
    }
    y -= 8;
  }

  const bytes = await doc.save();
  return new Blob([bytes.buffer as ArrayBuffer], { type: "application/pdf" });
}
