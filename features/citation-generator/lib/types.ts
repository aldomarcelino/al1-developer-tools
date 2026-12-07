export type CslItemType =
  | "article-journal"
  | "book"
  | "chapter"
  | "webpage"
  | "paper-conference"
  | "thesis"
  | "report"
  | "legislation"
  | "article-newspaper"
  | "article-magazine"
  | "motion_picture"
  | "broadcast"
  | "post-weblog"
  | "dataset"
  | "software"
  | "legal_case"
  | "entry-encyclopedia"
  | "speech"
  | "document";

export interface CslName {
  family?: string;
  given?: string;
  /** Used for Indonesian single-name (mononym) or institutional authors. */
  literal?: string;
}

export interface CslDate {
  "date-parts"?: number[][];
  literal?: string;
}

export interface CslItem {
  id: string;
  type: CslItemType;
  title: string;
  author?: CslName[];
  editor?: CslName[];
  translator?: CslName[];
  "container-title"?: string;
  "collection-title"?: string;
  publisher?: string;
  "publisher-place"?: string;
  issued?: CslDate;
  accessed?: CslDate;
  volume?: string;
  issue?: string;
  page?: string;
  edition?: string;
  genre?: string;
  DOI?: string;
  ISBN?: string;
  ISSN?: string;
  PMID?: string;
  URL?: string;
  language?: string;
  note?: string;
  // Ramupod local organization metadata (stripped when exporting strict CSL-JSON)
  _chapter?: string;
  _provider?: string;
  _verified?: boolean;
  _createdAt?: number;
}

export type BuiltinCitationStyleId =
  | "apa-7"
  | "apa-6"
  | "mla-9"
  | "chicago-author-date"
  | "chicago-note"
  | "harvard"
  | "ieee"
  | "vancouver"
  | "ama"
  | "acs"
  | "turabian";

export interface CustomCslStyle {
  id: string;
  name: string;
  xml: string;
}

export interface BibliographyProject {
  id: string;
  name: string;
  styleId: string;
  locale: "en-US" | "id-ID";
  items: CslItem[];
  customStyles?: CustomCslStyle[];
  updatedAt: number;
}

export type QualitySeverity = "error" | "warning" | "info";

export interface QualityIssue {
  id: string;
  itemId: string;
  severity: QualitySeverity;
  code:
    | "missing_author"
    | "missing_date"
    | "missing_title"
    | "incomplete_journal"
    | "invalid_doi"
    | "invalid_url"
    | "duplicate_ref"
    | "unverified_source";
  message: string;
}

export interface FormattedCitationOutput {
  bibliographyHtml: string;
  bibliographyText: string;
  inTextParenthetical: string;
  inTextNarrative: string;
  footnoteHtml?: string;
  footnoteText?: string;
}
