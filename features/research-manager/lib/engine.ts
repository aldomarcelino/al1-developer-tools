import { BRAND_COLORS } from "../../../lib/brand-colors.ts";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { createCitationId } from "../../citation-generator/lib/normalizer.ts";
import { evaluateCitationItem } from "../../citation-generator/lib/quality.ts";
import type { CslItem } from "../../citation-generator/lib/types.ts";
import type {
  LiteratureMatrix,
  MatrixColumn,
  PdfAnnotation,
  ResearchProject,
  ResearchReference,
  ResearchWorkspaceData,
  ThesisChapter,
} from "./types.ts";

export function makeId(prefix = "res"): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}_${crypto.randomUUID().slice(0, 10)}`;
  }
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

export const DEFAULT_THESIS_CHAPTERS: ThesisChapter[] = [
  { id: "ch1", title: "BAB I. Pendahuluan", order: 1, status: "not_started" },
  { id: "ch2", title: "BAB II. Tinjauan Pustaka", order: 2, status: "not_started" },
  { id: "ch3", title: "BAB III. Metodologi Penelitian", order: 3, status: "not_started" },
  { id: "ch4", title: "BAB IV. Hasil dan Pembahasan", order: 4, status: "not_started" },
  { id: "ch5", title: "BAB V. Kesimpulan dan Saran", order: 5, status: "not_started" },
];

export const MATRIX_TEMPLATES: Record<
  string,
  { label: string; labelId: string; columns: MatrixColumn[] }
> = {
  general: {
    label: "General Literature Review",
    labelId: "Tinjauan Pustaka Umum",
    columns: [
      {
        id: "objective",
        title: "Research Objective",
        titleId: "Tujuan Penelitian",
        visible: true,
      },
      {
        id: "theory",
        title: "Theoretical Framework",
        titleId: "Kerangka Teori",
        visible: true,
      },
      { id: "method", title: "Methodology", titleId: "Metodologi", visible: true },
      {
        id: "sample",
        title: "Population / Sample",
        titleId: "Populasi / Sampel",
        visible: true,
      },
      { id: "findings", title: "Key Findings", titleId: "Temuan Utama", visible: true },
      { id: "limitations", title: "Limitations", titleId: "Keterbatasan", visible: true },
      { id: "gap", title: "Research Gap", titleId: "Celah Penelitian", visible: true },
      { id: "relevance", title: "Relevance", titleId: "Relevansi", visible: true },
    ],
  },
  quantitative: {
    label: "Quantitative Research",
    labelId: "Penelitian Kuantitatif",
    columns: [
      { id: "objective", title: "Objective", titleId: "Tujuan", visible: true },
      {
        id: "variables",
        title: "Variables (X / Y)",
        titleId: "Variabel (X / Y)",
        visible: true,
      },
      { id: "sample", title: "Sample Size", titleId: "Ukuran Sampel", visible: true },
      {
        id: "data_collection",
        title: "Data Collection",
        titleId: "Pengumpulan Data",
        visible: true,
      },
      {
        id: "analysis",
        title: "Statistical Analysis",
        titleId: "Metode Analisis",
        visible: true,
      },
      { id: "findings", title: "Key Results", titleId: "Hasil Utama", visible: true },
      { id: "limitations", title: "Limitations", titleId: "Keterbatasan", visible: true },
    ],
  },
  computer_science: {
    label: "Computer Science / Engineering",
    labelId: "Ilmu Komputer / Teknik",
    columns: [
      {
        id: "problem",
        title: "Problem Statement",
        titleId: "Rumusan Masalah",
        visible: true,
      },
      {
        id: "architecture",
        title: "Proposed Model / System",
        titleId: "Model / Sistem Usulan",
        visible: true,
      },
      {
        id: "dataset",
        title: "Dataset / Benchmark",
        titleId: "Dataset / Benchmark",
        visible: true,
      },
      {
        id: "metrics",
        title: "Evaluation Metrics",
        titleId: "Metrik Evaluasi",
        visible: true,
      },
      {
        id: "findings",
        title: "Results vs Baseline",
        titleId: "Hasil vs Baseline",
        visible: true,
      },
      { id: "limitations", title: "Limitations", titleId: "Keterbatasan", visible: true },
    ],
  },
  systematic: {
    label: "Systematic Literature Review (SLR)",
    labelId: "Systematic Literature Review (SLR)",
    columns: [
      {
        id: "database",
        title: "Database / Source",
        titleId: "Basis Data",
        visible: true,
      },
      {
        id: "inclusion",
        title: "Inclusion Criteria",
        titleId: "Kriteria Inklusi",
        visible: true,
      },
      { id: "method", title: "Study Design", titleId: "Desain Studi", visible: true },
      {
        id: "findings",
        title: "Synthesis / Findings",
        titleId: "Sintesis Temuan",
        visible: true,
      },
      {
        id: "gap",
        title: "Identified Gap",
        titleId: "Celah Teridentifikasi",
        visible: true,
      },
    ],
  },
};

export function createMatrixFromTemplate(templateId = "general"): LiteratureMatrix {
  const tpl = MATRIX_TEMPLATES[templateId] ?? MATRIX_TEMPLATES.general;
  return {
    templateId,
    columns: tpl.columns.map((c) => ({ ...c })),
    entries: {},
  };
}

export function cslToResearchReference(
  csl: CslItem,
  overrides?: Partial<ResearchReference>
): ResearchReference {
  const now = new Date().toISOString();
  const id = csl.id || createCitationId();
  return {
    id,
    csl: { ...csl, id },
    abstract: overrides?.abstract ?? "",
    keywords: overrides?.keywords ?? [],
    tags: overrides?.tags ?? [],
    favorite: overrides?.favorite ?? false,
    readingStatus: overrides?.readingStatus ?? "to_read",
    priority: overrides?.priority ?? "medium",
    lastViewedPage: overrides?.lastViewedPage ?? 1,
    completionDate: overrides?.completionDate,
    relevanceRating: overrides?.relevanceRating,
    citedInNotes: overrides?.citedInNotes ?? false,
    collectionIds: overrides?.collectionIds ?? [],
    chapterIds: overrides?.chapterIds ?? [],
    hasPdfAttachment: overrides?.hasPdfAttachment ?? false,
    pdfFileName: overrides?.pdfFileName,
    evaluation: overrides?.evaluation ?? {
      venueVerified: Boolean(csl.DOI || csl.ISBN),
      methodologyClear: false,
      evidenceSupported: false,
      notes: "",
    },
    createdAt: overrides?.createdAt ?? now,
    updatedAt: overrides?.updatedAt ?? now,
  };
}

export function createEmptyProject(
  title = "My Research Project",
  researchType = "Undergraduate Thesis"
): ResearchProject {
  const id = makeId("proj");
  return {
    id,
    title,
    topic: "",
    researchQuestion: "",
    description: "",
    researchType,
    academicField: "",
    targetDate: "",
    preferredStyleId: "apa-7",
    color: BRAND_COLORS.orange,
    objectives: [],
    collections: [
      { id: makeId("col"), name: "Core Literature", color: BRAND_COLORS.green },
      { id: makeId("col"), name: "Methodology", color: BRAND_COLORS.lilac },
    ],
    chapters: DEFAULT_THESIS_CHAPTERS.map((c) => ({ ...c })),
    referenceIds: [],
    notes: [],
    matrix: createMatrixFromTemplate("general"),
    map: { nodes: [], edges: [] },
    milestones: [
      {
        id: makeId("ms"),
        title: "Collect 15 core papers",
        targetCount: 15,
        completed: false,
      },
      { id: makeId("ms"), title: "Complete literature review matrix", completed: false },
    ],
    updatedAt: new Date().toISOString(),
  };
}

export function createEmptyWorkspace(): ResearchWorkspaceData {
  const proj = createEmptyProject();
  return {
    schemaVersion: 1,
    activeProjectId: proj.id,
    projects: [proj],
    references: {},
    trashIds: [],
    annotations: [],
    onboardingDismissed: false,
  };
}

/**
 * Builds a realistic demonstration project using verified public bibliographic metadata.
 */
export function createDemoWorkspace(): ResearchWorkspaceData {
  const proj = createEmptyProject(
    "Human-Centered AI & Productivity Tools (Demo)",
    "Systematic Literature Review"
  );
  proj.topic = "Human-Computer Interaction & Academic Productivity";
  proj.researchQuestion =
    "How do local-first structured workspaces affect student cognitive load and synthesis quality?";
  proj.objectives = [
    "Compare structured literature matrices with linear note-taking",
    "Evaluate citation accuracy across APA 7 and IEEE styles",
  ];

  const ref1 = cslToResearchReference(
    {
      id: "demo_vaswani_2017",
      type: "paper-conference",
      title: "Attention Is All You Need",
      author: [
        { family: "Vaswani", given: "Ashish" },
        { family: "Shazeer", given: "Noam" },
        { family: "Parmar", given: "Niki" },
      ],
      "container-title": "Advances in Neural Information Processing Systems",
      issued: { "date-parts": [[2017]] },
      volume: "30",
      URL: "https://arxiv.org/abs/1706.03762",
    },
    {
      readingStatus: "completed",
      priority: "high",
      favorite: true,
      tags: ["transformers", "foundational"],
      collectionIds: [proj.collections[0].id],
      chapterIds: ["ch2"],
      citedInNotes: true,
    }
  );

  const ref2 = cslToResearchReference(
    {
      id: "demo_shneiderman_2022",
      type: "book",
      title: "Human-Centered AI",
      author: [{ family: "Shneiderman", given: "Ben" }],
      publisher: "Oxford University Press",
      issued: { "date-parts": [[2022]] },
      ISBN: "9780192845290",
    },
    {
      readingStatus: "reading",
      priority: "high",
      tags: ["hci", "framework"],
      collectionIds: [proj.collections[1].id],
      chapterIds: ["ch2", "ch3"],
    }
  );

  proj.referenceIds = [ref1.id, ref2.id];
  proj.matrix.entries[ref1.id] = {
    objective: "Introduce self-attention sequence transduction without recurrence.",
    method: "Empirical benchmark evaluation on WMT 2014 translation tasks.",
    findings:
      "Achieved state-of-the-art BLEU scores with significantly faster parallel training.",
    limitations: "Quadratic memory complexity with respect to sequence length.",
    gap: "Opportunities for linear-time attention mechanisms.",
  };
  proj.notes = [
    {
      id: makeId("note"),
      projectId: proj.id,
      kind: "source",
      referenceId: ref1.id,
      title: "Synthesis: Why Attention Matters",
      content:
        "Paraphrase: Vaswani et al. (2017) demonstrated that multi-head self-attention removes sequential bottlenecks in encoder-decoder architectures.",
      quoteType: "paraphrase",
      pageLocator: "p. 2",
      tags: ["synthesis"],
      citedReferenceIds: [ref1.id],
      updatedAt: new Date().toISOString(),
    },
  ];
  proj.map = {
    nodes: [
      { id: "n_q", kind: "question", label: "Research Question", x: 260, y: 40 },
      {
        id: "n_r1",
        kind: "reference",
        label: "Vaswani et al. (2017)",
        referenceId: ref1.id,
        x: 90,
        y: 170,
      },
      {
        id: "n_r2",
        kind: "reference",
        label: "Shneiderman (2022)",
        referenceId: ref2.id,
        x: 420,
        y: 170,
      },
    ],
    edges: [
      {
        id: "e_1",
        fromId: "n_r1",
        toId: "n_q",
        label: "Technical foundation",
        isVerifiedCitation: false,
      },
      {
        id: "e_2",
        fromId: "n_r2",
        toId: "n_q",
        label: "HCI design framework",
        isVerifiedCitation: false,
      },
    ],
  };

  return {
    schemaVersion: 1,
    activeProjectId: proj.id,
    projects: [proj],
    references: { [ref1.id]: ref1, [ref2.id]: ref2 },
    trashIds: [],
    annotations: [],
    onboardingDismissed: true,
  };
}

export interface ProjectStats {
  totalReferences: number;
  unreadCount: number;
  readingCount: number;
  completedCount: number;
  citedCount: number;
  notesCount: number;
  matrixCompletedRows: number;
}

export function computeProjectStats(
  project: ResearchProject,
  references: Record<string, ResearchReference>
): ProjectStats {
  const refs = project.referenceIds
    .map((id) => references[id])
    .filter((r): r is ResearchReference => Boolean(r));

  const citedSet = new Set<string>();
  for (const n of project.notes) {
    for (const rid of n.citedReferenceIds) citedSet.add(rid);
  }
  for (const r of refs) {
    if (r.citedInNotes) citedSet.add(r.id);
  }

  const matrixCompletedRows = refs.filter((r) => {
    const row = project.matrix.entries[r.id];
    return row && Object.values(row).some((v) => v.trim().length > 0);
  }).length;

  return {
    totalReferences: refs.length,
    unreadCount: refs.filter((r) => r.readingStatus === "to_read").length,
    readingCount: refs.filter((r) => r.readingStatus === "reading").length,
    completedCount: refs.filter((r) => r.readingStatus === "completed").length,
    citedCount: citedSet.size,
    notesCount: project.notes.length,
    matrixCompletedRows,
  };
}

export type SmartCollectionId =
  | "unread"
  | "recently_added"
  | "missing_metadata"
  | "has_annotations"
  | "last_5_years"
  | "cited_in_notes";

export function filterSmartCollection(
  refs: ResearchReference[],
  smartId: SmartCollectionId,
  annotations: PdfAnnotation[],
  currentYear = new Date().getFullYear()
): ResearchReference[] {
  const annotatedRefs = new Set(annotations.map((a) => a.referenceId));
  switch (smartId) {
    case "unread":
      return refs.filter((r) => r.readingStatus === "to_read");
    case "recently_added":
      return [...refs]
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .slice(0, 10);
    case "missing_metadata":
      return refs.filter((r) => evaluateCitationItem(r.csl).length > 0);
    case "has_annotations":
      return refs.filter((r) => annotatedRefs.has(r.id));
    case "last_5_years":
      return refs.filter((r) => {
        const y = r.csl.issued?.["date-parts"]?.[0]?.[0];
        return typeof y === "number" && y >= currentYear - 5;
      });
    case "cited_in_notes":
      return refs.filter((r) => r.citedInNotes);
  }
}

function normalizeDoi(doi?: string): string {
  return (doi ?? "")
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\/(?:dx\.)?doi\.org\//, "");
}

export function findDuplicateReference(
  candidate: CslItem,
  existingRefs: ResearchReference[]
): ResearchReference | null {
  const candDoi = normalizeDoi(candidate.DOI);
  const candTitle = candidate.title.trim().toLowerCase();
  for (const r of existingRefs) {
    if (candDoi && normalizeDoi(r.csl.DOI) === candDoi) return r;
    if (candTitle && r.csl.title.trim().toLowerCase() === candTitle) return r;
  }
  return null;
}

function csvCell(v: string): string {
  return /[",\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
}

export function exportMatrixToCsv(
  project: ResearchProject,
  references: Record<string, ResearchReference>,
  locale: "en" | "id" = "en"
): string {
  const visibleCols = project.matrix.columns.filter((c) => c.visible);
  const header = [
    "Reference",
    "Year",
    ...visibleCols.map((c) => (locale === "id" && c.titleId ? c.titleId : c.title)),
  ]
    .map(csvCell)
    .join(",");

  const rows = project.referenceIds
    .map((id) => references[id])
    .filter((r): r is ResearchReference => Boolean(r))
    .map((r) => {
      const year = String(r.csl.issued?.["date-parts"]?.[0]?.[0] ?? "");
      const rowEntries = project.matrix.entries[r.id] ?? {};
      return [
        csvCell(r.csl.title),
        csvCell(year),
        ...visibleCols.map((c) => csvCell(rowEntries[c.id] ?? "")),
      ].join(",");
    });

  return [header, ...rows].join("\n");
}

export function exportMatrixToMarkdown(
  project: ResearchProject,
  references: Record<string, ResearchReference>,
  locale: "en" | "id" = "en"
): string {
  const visibleCols = project.matrix.columns.filter((c) => c.visible);
  const headers = [
    "Reference",
    "Year",
    ...visibleCols.map((c) => (locale === "id" && c.titleId ? c.titleId : c.title)),
  ];
  const sep = headers.map(() => "---");
  const lines = [`| ${headers.join(" | ")} |`, `| ${sep.join(" | ")} |`];

  for (const id of project.referenceIds) {
    const r = references[id];
    if (!r) continue;
    const year = String(r.csl.issued?.["date-parts"]?.[0]?.[0] ?? "");
    const rowEntries = project.matrix.entries[r.id] ?? {};
    const cells = [
      r.csl.title.replace(/\|/g, "\\|"),
      year,
      ...visibleCols.map((c) =>
        (rowEntries[c.id] ?? "").replace(/\|/g, "\\|").replace(/\n/g, " ")
      ),
    ];
    lines.push(`| ${cells.join(" | ")} |`);
  }
  return lines.join("\n");
}

export async function exportMatrixToPdf(
  project: ResearchProject,
  references: Record<string, ResearchReference>,
  locale: "en" | "id" = "en"
): Promise<Blob> {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  let page = pdf.addPage([841.89, 595.28]); // A4 Landscape
  let y = 550;

  const drawText = (txt: string, size = 10, isBold = false) => {
    const clean = txt.replace(/[^\x20-\x7E\xA0-\xFF]/g, " ");
    const words = clean.split(/\s+/).filter(Boolean);
    let line = "";
    for (const w of words) {
      if (!line) line = w;
      else if (line.length + 1 + w.length <= 105) line += " " + w;
      else {
        if (y < 48) {
          page = pdf.addPage([841.89, 595.28]);
          y = 550;
        }
        page.drawText(line, {
          x: 42,
          y,
          size,
          font: isBold ? bold : font,
          color: rgb(0.08, 0.09, 0.09),
        });
        y -= size + 5;
        line = w;
      }
    }
    if (line) {
      if (y < 48) {
        page = pdf.addPage([841.89, 595.28]);
        y = 550;
      }
      page.drawText(line, {
        x: 42,
        y,
        size,
        font: isBold ? bold : font,
        color: rgb(0.08, 0.09, 0.09),
      });
      y -= size + 5;
    }
  };

  drawText(`Literature Review Matrix: ${project.title}`, 14, true);
  y -= 6;

  const visibleCols = project.matrix.columns.filter((c) => c.visible);
  for (const id of project.referenceIds) {
    const r = references[id];
    if (!r) continue;
    const year = r.csl.issued?.["date-parts"]?.[0]?.[0] ?? "n.d.";
    drawText(`${r.csl.title} (${year})`, 11, true);
    const row = project.matrix.entries[r.id] ?? {};
    for (const col of visibleCols) {
      const val = row[col.id]?.trim();
      if (val) {
        const lbl = locale === "id" && col.titleId ? col.titleId : col.title;
        drawText(`  ${lbl}: ${val}`, 9.5, false);
      }
    }
    y -= 6;
  }

  const bytes = await pdf.save();
  return new Blob([bytes.buffer as ArrayBuffer], { type: "application/pdf" });
}

export function exportResearchWorkspaceJson(data: ResearchWorkspaceData): string {
  return JSON.stringify(
    {
      ramupodTool: "research-citation-manager",
      exportedAt: new Date().toISOString(),
      ...data,
    },
    null,
    2
  );
}

export function parseAndRestoreResearchJson(rawText: string): ResearchWorkspaceData {
  const parsed = JSON.parse(rawText) as ResearchWorkspaceData;
  if (
    !parsed ||
    typeof parsed !== "object" ||
    !Array.isArray(parsed.projects) ||
    parsed.projects.length === 0
  ) {
    throw new Error("Invalid Research & Citation Manager backup file.");
  }
  return {
    schemaVersion: 1,
    activeProjectId: parsed.activeProjectId || parsed.projects[0].id,
    projects: parsed.projects,
    references: parsed.references ?? {},
    trashIds: Array.isArray(parsed.trashIds) ? parsed.trashIds : [],
    annotations: Array.isArray(parsed.annotations) ? parsed.annotations : [],
    onboardingDismissed: Boolean(parsed.onboardingDismissed),
  };
}

export interface DiscoveryWork {
  id: string;
  title: string;
  authors: string[];
  year?: number;
  venue?: string;
  doi?: string;
  openAccessUrl?: string;
  citedByCount?: number;
  csl: CslItem;
}

export async function searchOpenAlexWorks(query: string): Promise<DiscoveryWork[]> {
  const q = query.trim();
  if (!q) return [];
  const url = `https://api.openalex.org/works?search=${encodeURIComponent(q)}&per-page=10`;
  const res = await fetch(url, { signal: AbortSignal.timeout(7000) });
  if (!res.ok) throw new Error(`OpenAlex search failed (${res.status})`);
  const json = (await res.json()) as { results?: Array<Record<string, unknown>> };
  const results = json.results ?? [];

  return results.map((w) => {
    const title = typeof w.title === "string" ? w.title : "Untitled work";
    const year = typeof w.publication_year === "number" ? w.publication_year : undefined;
    const rawDoi =
      typeof w.doi === "string"
        ? w.doi.replace(/^https?:\/\/doi\.org\//i, "")
        : undefined;
    const authorships = Array.isArray(w.authorships) ? w.authorships : [];
    const authorNames = authorships
      .map((a) =>
        a &&
        typeof a === "object" &&
        a.author &&
        typeof (a.author as Record<string, unknown>).display_name === "string"
          ? ((a.author as Record<string, unknown>).display_name as string)
          : ""
      )
      .filter(Boolean);
    const primaryLoc = w.primary_location as Record<string, unknown> | undefined;
    const sourceObj = primaryLoc?.source as Record<string, unknown> | undefined;
    const venue =
      typeof sourceObj?.display_name === "string" ? sourceObj.display_name : undefined;
    const oa = w.open_access as Record<string, unknown> | undefined;
    const openAccessUrl = typeof oa?.oa_url === "string" ? oa.oa_url : undefined;

    const csl: CslItem = {
      id: createCitationId(),
      type: "article-journal",
      title,
      author: authorNames.map((n) => {
        const parts = n.trim().split(/\s+/);
        if (parts.length === 1) return { literal: parts[0] };
        const family = parts.pop()!;
        return { family, given: parts.join(" ") };
      }),
      "container-title": venue,
      issued: year ? { "date-parts": [[year]] } : undefined,
      DOI: rawDoi,
      URL: openAccessUrl || (rawDoi ? `https://doi.org/${rawDoi}` : undefined),
      _provider: "OpenAlex",
    };

    return {
      id: String(w.id ?? csl.id),
      title,
      authors: authorNames,
      year,
      venue,
      doi: rawDoi,
      openAccessUrl,
      citedByCount: typeof w.cited_by_count === "number" ? w.cited_by_count : undefined,
      csl,
    };
  });
}
