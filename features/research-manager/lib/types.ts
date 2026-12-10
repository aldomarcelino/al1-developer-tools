import type { CslItem } from "../../citation-generator/lib/types.ts";

export type ReadingStatus =
  | "to_read"
  | "reading"
  | "completed"
  | "needs_review"
  | "excluded";

export type LibraryViewMode = "table" | "list" | "card";

export interface SourceEvaluation {
  venueVerified: boolean;
  methodologyClear: boolean;
  evidenceSupported: boolean;
  notes: string;
}

export interface ResearchReference {
  id: string;
  csl: CslItem;
  abstract: string;
  keywords: string[];
  tags: string[];
  favorite: boolean;
  readingStatus: ReadingStatus;
  priority: "low" | "medium" | "high";
  lastViewedPage: number;
  completionDate?: string;
  relevanceRating?: number;
  citedInNotes: boolean;
  collectionIds: string[];
  chapterIds: string[];
  hasPdfAttachment: boolean;
  pdfFileName?: string;
  evaluation: SourceEvaluation;
  createdAt: string;
  updatedAt: string;
}

export interface ResearchCollection {
  id: string;
  name: string;
  color: string;
}

export interface ThesisChapter {
  id: string;
  title: string;
  order: number;
  status: "not_started" | "drafting" | "review" | "done";
}

export type AnnotationColor = "yellow" | "green" | "pink" | "orange" | "purple";

export interface PdfAnnotation {
  id: string;
  referenceId: string;
  pageNumber: number;
  printedPageLabel?: string;
  selectedText: string;
  note: string;
  color: AnnotationColor;
  type: "highlight" | "comment" | "area";
  createdAt: string;
}

export interface ResearchNote {
  id: string;
  projectId: string;
  kind: "source" | "independent";
  referenceId?: string;
  title: string;
  content: string;
  quoteType: "direct" | "paraphrase" | "interpretation" | "general";
  pageLocator?: string;
  tags: string[];
  citedReferenceIds: string[];
  updatedAt: string;
}

export interface MatrixColumn {
  id: string;
  title: string;
  titleId?: string;
  visible: boolean;
}

export interface LiteratureMatrix {
  templateId: string;
  columns: MatrixColumn[];
  /** entries[referenceId][columnId] = cell text */
  entries: Record<string, Record<string, string>>;
}

export type ResearchNodeKind =
  | "question"
  | "reference"
  | "theme"
  | "theory"
  | "methodology"
  | "finding"
  | "gap"
  | "note";

export interface ResearchNode {
  id: string;
  kind: ResearchNodeKind;
  label: string;
  referenceId?: string;
  noteId?: string;
  x: number;
  y: number;
}

export interface ResearchEdge {
  id: string;
  fromId: string;
  toId: string;
  label: string;
  isVerifiedCitation: boolean;
}

export interface ResearchMilestone {
  id: string;
  title: string;
  targetCount?: number;
  completed: boolean;
}

export interface ResearchProject {
  id: string;
  title: string;
  topic: string;
  researchQuestion: string;
  description: string;
  researchType: string;
  academicField: string;
  targetDate: string;
  preferredStyleId: string;
  color: string;
  objectives: string[];
  collections: ResearchCollection[];
  chapters: ThesisChapter[];
  referenceIds: string[];
  notes: ResearchNote[];
  matrix: LiteratureMatrix;
  map: {
    nodes: ResearchNode[];
    edges: ResearchEdge[];
  };
  milestones: ResearchMilestone[];
  updatedAt: string;
}

export interface ResearchWorkspaceData {
  schemaVersion: 1;
  activeProjectId: string;
  projects: ResearchProject[];
  references: Record<string, ResearchReference>;
  trashIds: string[];
  annotations: PdfAnnotation[];
  onboardingDismissed: boolean;
}
