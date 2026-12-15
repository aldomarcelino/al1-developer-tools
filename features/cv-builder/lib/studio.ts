import { parseDraft } from "./cv";

export const kinds = [
  "summary",
  "experience",
  "education",
  "skills",
  "projects",
  "certifications",
  "languages",
  "awards",
  "publications",
  "research",
  "volunteer",
  "organizations",
  "references",
  "custom",
] as const;
export type Kind = (typeof kinds)[number];
export type Language = "en" | "id";
export type Entry = {
  id: string;
  title: string;
  organization: string;
  period: string;
  body: string;
};
export type Section = {
  id: string;
  kind: Kind;
  title: string;
  hidden: boolean;
  column?: "main" | "side";
  presentation?: { size?: number; align?: Design["align"]; leading?: number };
  entries: Entry[];
};
export type Design = {
  font: "sans" | "serif" | "mono";
  size: number;
  heading: number;
  weight: number;
  leading: number;
  paragraph: number;
  spacing: number;
  margin: number;
  paper: "a4" | "letter";
  divider: boolean;
  contacts: "inline" | "stacked";
  headingStyle: "plain" | "uppercase";
  align: "start" | "center";
  accent: "ink" | "muted";
  date: "as-entered" | "localized";
};
export type Studio = {
  version: 2;
  id: string;
  title: string;
  updated: number;
  template: string;
  language: Language;
  profile: {
    name: string;
    headline: string;
    email: string;
    phone: string;
    location: string;
    website: string;
    websiteLabel?: string;
    photo?: string;
  };
  sections: Section[];
  design: Design;
  layout: {
    sideFirst: boolean;
    targetPages: number;
    photoPosition?: number;
    photoPositionY?: number;
  };
};

export const names: Record<Language, Record<Kind, string>> = {
  en: {
    summary: "Professional summary",
    experience: "Experience",
    education: "Education",
    skills: "Skills",
    projects: "Projects",
    certifications: "Certifications",
    languages: "Languages",
    awards: "Awards",
    publications: "Publications",
    research: "Research",
    volunteer: "Volunteering",
    organizations: "Organizations",
    references: "References",
    custom: "Custom section",
  },
  id: {
    summary: "Ringkasan profesional",
    experience: "Pengalaman",
    education: "Pendidikan",
    skills: "Keahlian",
    projects: "Proyek",
    certifications: "Sertifikasi",
    languages: "Bahasa",
    awards: "Penghargaan",
    publications: "Publikasi",
    research: "Riset",
    volunteer: "Relawan",
    organizations: "Organisasi",
    references: "Referensi",
    custom: "Bagian kustom",
  },
};

export const designDefaults: Design = {
  font: "sans",
  size: 14,
  heading: 16,
  weight: 700,
  leading: 1.45,
  paragraph: 5,
  spacing: 14,
  margin: 58,
  paper: "a4",
  divider: true,
  contacts: "inline",
  headingStyle: "plain",
  align: "start",
  accent: "ink",
  date: "as-entered",
};
export const simple = new Set<Kind>(["summary", "skills", "languages"]);
const features = [
  "summary",
  "experience",
  "education",
  "skills",
  "projects",
  "certifications",
  "languages",
] as const;
export function entry(body = ""): Entry {
  return { id: crypto.randomUUID(), title: "", organization: "", period: "", body };
}
export function section(kind: Kind): Section {
  return { id: crypto.randomUUID(), kind, title: "", hidden: false, entries: [entry()] };
}
export function blank(language: Language, template: string, design: Design): Studio {
  return {
    version: 2,
    id: crypto.randomUUID(),
    title: language === "id" ? "CV tanpa judul" : "Untitled CV",
    updated: Date.now(),
    template,
    language,
    profile: { name: "", headline: "", email: "", phone: "", location: "", website: "" },
    sections: features.map(section),
    design,
    layout: { sideFirst: false, targetPages: 2 },
  };
}

export function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function safeLink(input: string) {
  const value = input.trim();
  try {
    const url = new URL(value);
    if (["http:", "https:", "mailto:", "tel:"].includes(url.protocol)) return value;
  } catch {
    /* invalid or relative URL */
  }
  return "";
}

const richTags = new Set([
  "p",
  "div",
  "br",
  "b",
  "strong",
  "i",
  "em",
  "u",
  "ul",
  "ol",
  "li",
  "a",
]);
export function cleanRich(html: string) {
  const root = document.createElement("template");
  root.innerHTML = html.slice(0, 100_000);
  function render(node: Node): string {
    if (node.nodeType === 3) return escapeHtml(node.textContent ?? "");
    if (!(node instanceof Element)) return "";
    const tag = node.tagName.toLowerCase();
    if (["script", "style", "iframe", "object", "svg", "math"].includes(tag)) return "";
    let content = Array.from(node.childNodes, render).join("");
    if (node instanceof HTMLElement) {
      const { fontWeight, fontStyle, textDecorationLine } = node.style;
      if (
        !["b", "strong"].includes(tag) &&
        (fontWeight === "bold" || Number(fontWeight) >= 600)
      )
        content = `<strong>${content}</strong>`;
      if (!["i", "em"].includes(tag) && fontStyle === "italic")
        content = `<em>${content}</em>`;
      if (tag !== "u" && textDecorationLine.includes("underline"))
        content = `<u>${content}</u>`;
    }
    if (!richTags.has(tag)) return content;
    if (tag === "br") return "<br>";
    if (tag === "a") {
      const href = safeLink(node.getAttribute("href") ?? "");
      return href ? `<a href="${escapeHtml(href)}">${content}</a>` : content;
    }
    return `<${tag}>${content}</${tag}>`;
  }
  return Array.from(root.content.childNodes, render).join("");
}

export function plainRich(value: string) {
  return value
    .split(/\r?\n/)
    .filter((line) => line.trim())
    .map((line) => `<p>${escapeHtml(line)}</p>`)
    .join("");
}
export function richText(html: string) {
  const doc = new DOMParser().parseFromString(
    html.replace(/<br\s*\/?>|<\/(?:p|div|li)>/gi, "$&\n"),
    "text/html"
  );
  return (doc.body.textContent ?? "").trim();
}

function rec(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}
function str(value: unknown, limit = 400) {
  return typeof value === "string" ? value.slice(0, limit) : "";
}
function bounded(value: unknown, fallback: number, min: number, max: number) {
  return typeof value === "number" && Number.isFinite(value)
    ? Math.max(min, Math.min(max, value))
    : fallback;
}
export function parseStudio(raw: string, locale: Language): Studio {
  if (new TextEncoder().encode(raw).byteLength > 5_000_000)
    throw Error("Backup too large");
  const value = rec(JSON.parse(raw));
  if (value.version === 1) {
    const old = parseDraft(raw);
    const next = blank(old.language ?? locale, "essential", designDefaults);
    next.title = old.profile.name || next.title;
    next.profile = old.profile;
    for (const current of next.sections) {
      const kind = current.kind;
      if (kind === "summary") current.entries[0].body = plainRich(old.summary);
      if (kind === "skills" || kind === "languages")
        current.entries[0].body = plainRich(old.text[kind]);
      if (
        kind === "experience" ||
        kind === "education" ||
        kind === "projects" ||
        kind === "certifications"
      ) {
        current.entries = old.entries[kind].map(({ details, ...item }) => ({
          ...item,
          body: plainRich(details),
        }));
        if (!current.entries.length) current.entries = [entry()];
      }
    }
    return next;
  }
  if (value.version !== 2 || !Array.isArray(value.sections))
    throw Error("Invalid CV backup");
  const result = blank(
    value.language === "id" ? "id" : value.language === "en" ? "en" : locale,
    str(value.template, 40) || "essential",
    designDefaults
  );
  const p = rec(value.profile),
    d = rec(value.design),
    layout = rec(value.layout);
  const sectionIds = new Set<string>();
  result.id = str(value.id, 100) || result.id;
  result.title = str(value.title, 100) || result.title;
  result.updated = bounded(value.updated, Date.now(), 0, 8.64e15);
  result.profile = {
    ...result.profile,
    name: str(p.name),
    headline: str(p.headline),
    email: str(p.email),
    phone: str(p.phone),
    location: str(p.location),
    website: str(p.website, 2000),
    websiteLabel: str(p.websiteLabel, 400) || undefined,
  };
  if (
    typeof p.photo === "string" &&
    /^data:image\/(?:jpeg|png|webp);base64,[a-z0-9+/=]+$/i.test(p.photo) &&
    p.photo.length < 300_000
  )
    result.profile.photo = p.photo;
  result.sections = value.sections.slice(0, 60).map((item): Section => {
    const s = rec(item);
    const kind = kinds.find((x) => x === s.kind) ?? "custom";
    const presentation = rec(s.presentation);
    const entryIds = new Set<string>();
    let id = str(s.id, 100);
    if (!id || sectionIds.has(id)) id = crypto.randomUUID();
    sectionIds.add(id);
    return {
      id,
      kind,
      title: str(s.title, 120),
      hidden: s.hidden === true,
      column: s.column === "main" || s.column === "side" ? s.column : undefined,
      presentation: s.presentation
        ? {
            size:
              typeof presentation.size === "number"
                ? bounded(presentation.size, 14, 10, 20)
                : undefined,
            align:
              presentation.align === "center" || presentation.align === "start"
                ? presentation.align
                : undefined,
            leading:
              typeof presentation.leading === "number"
                ? bounded(presentation.leading, 1.45, 1.1, 1.9)
                : undefined,
          }
        : undefined,
      entries: (Array.isArray(s.entries) ? s.entries : []).slice(0, 60).map((row) => {
        const e = rec(row);
        let entryId = str(e.id, 100);
        if (!entryId || entryIds.has(entryId)) entryId = crypto.randomUUID();
        entryIds.add(entryId);
        return {
          id: entryId,
          title: str(e.title),
          organization: str(e.organization),
          period: str(e.period, 120),
          body: cleanRich(str(e.body, 100_000)),
        };
      }),
    };
  });
  result.design = {
    ...designDefaults,
    font: d.font === "serif" || d.font === "mono" ? d.font : "sans",
    size: bounded(d.size, 14, 10, 20),
    heading: bounded(d.heading, 16, 12, 28),
    weight: bounded(d.weight, 700, 400, 800),
    leading: bounded(d.leading, 1.45, 1.1, 1.9),
    paragraph: bounded(d.paragraph, 5, 0, 20),
    spacing: bounded(d.spacing, 14, 4, 36),
    margin: bounded(d.margin, 58, 30, 90),
    paper: d.paper === "letter" ? "letter" : "a4",
    divider: d.divider !== false,
    contacts: d.contacts === "stacked" ? "stacked" : "inline",
    headingStyle: d.headingStyle === "uppercase" ? "uppercase" : "plain",
    align: d.align === "center" ? "center" : "start",
    accent: d.accent === "muted" ? "muted" : "ink",
    date: d.date === "localized" ? "localized" : "as-entered",
  };
  result.layout = {
    sideFirst: layout.sideFirst === true,
    targetPages: bounded(layout.targetPages, 2, 1, 6),
    photoPosition: bounded(layout.photoPosition, 50, 0, 100),
    photoPositionY: bounded(layout.photoPositionY, 50, 0, 100),
  };
  return result;
}

export function hasEntry(value: Entry) {
  return Boolean(
    value.title.trim() ||
    value.organization.trim() ||
    value.period.trim() ||
    value.body.replace(/<[^>]*>|&nbsp;/g, "").trim()
  );
}
export function sectionTitle(s: Section, language: Language) {
  return s.title || names[language][s.kind];
}
export function paperSize(paper: Design["paper"]) {
  return paper === "letter"
    ? { width: 816, height: 1056, name: "Letter" }
    : { width: (210 * 96) / 25.4, height: (297 * 96) / 25.4, name: "A4" };
}

export function periodLabel(period: string, design: Design, locale: Language) {
  if (design.date !== "localized") return period;
  return period.replace(/\b(\d{4})-(0[1-9]|1[0-2])\b/g, (_, year, month) =>
    new Intl.DateTimeFormat(locale, {
      year: "numeric",
      month: "short",
      timeZone: "UTC",
    }).format(new Date(`${year}-${month}-01T00:00:00Z`))
  );
}
