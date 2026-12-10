export type FileFormat = "pdf" | "docx" | "jpg" | "png" | "webp" | "txt";

export type PreparationActionKind =
  | "compress_pdf"
  | "compress_image"
  | "resize_crop_image"
  | "convert_to_pdf"
  | "convert_to_jpg"
  | "rename_file"
  | "split_pdf"
  | "add_watermark"
  | "check_ats_resume";

export interface DocumentRequirement {
  id: string;
  name: string;
  nameId?: string;
  description: string;
  required: boolean;
  acceptedFormats: FileFormat[];
  maxSizeBytes: number | null;
  minSizeBytes: number | null;
  minPages: number | null;
  maxPages: number | null;
  exactPages: number | null;
  filenamePattern: string;
  aspectRatio: string | null;
  minWidth: number | null;
  minHeight: number | null;
  backgroundNote: string;
  requireWatermark: boolean;
  manualChecklist: string[];
  aliases: string[];
}

export interface UploadedDocument {
  id: string;
  originalName: string;
  currentName: string;
  format: FileFormat | "unknown";
  mimeType: string;
  sizeBytes: number;
  signatureValid: boolean;
  pageCount: number | null;
  isPasswordProtected: boolean;
  isCorrupted: boolean;
  width: number | null;
  height: number | null;
  hasTransparency: boolean;
  /** Original file reference (never overwritten) */
  file: File | null;
  /** Prepared output blob when transformed/compressed */
  preparedBlob: Blob | null;
  preparedName: string;
  preparedFormat: FileFormat | "unknown";
  preparedSizeBytes: number;
  preparedPageCount: number | null;
  preparedWidth: number | null;
  preparedHeight: number | null;
  manualConfirmations: Record<string, boolean>;
}

export type ValidationCheckStatus =
  | "passed"
  | "failed"
  | "warning"
  | "not_checked"
  | "not_applicable"
  | "manually_confirmed";

export interface ValidationCheckResult {
  ruleId: string;
  status: ValidationCheckStatus;
  expected: string;
  actual: string;
  evidence: string;
  explanation: string;
  explanationId: string;
  recommendedAction?: PreparationActionKind;
}

export type RequirementStatus =
  | "missing"
  | "uploaded"
  | "needs_attention"
  | "manual_review"
  | "ready"
  | "optional_empty";

export interface RequirementValidationSummary {
  requirementId: string;
  status: RequirementStatus;
  checks: ValidationCheckResult[];
  failedCount: number;
  warningCount: number;
  pendingManualCount: number;
  recommendedActions: PreparationActionKind[];
}

export interface NamingVariables {
  fullName: string;
  organization: string;
  applicationId: string;
  date: string;
}

export type ProjectStatus =
  | "not_started"
  | "preparing"
  | "ready"
  | "submitted"
  | "archived";

export interface SubmissionProject {
  id: string;
  title: string;
  organization: string;
  category: string;
  deadline: string;
  submissionUrl: string;
  instructions: string;
  status: ProjectStatus;
  namingVars: NamingVariables;
  requirements: DocumentRequirement[];
  documents: UploadedDocument[];
  /** Maps requirementId -> documentId */
  assignments: Record<string, string>;
  updatedAt: string;
}

export interface ReadinessSummary {
  readinessPercent: number | null;
  totalRequired: number;
  readyRequired: number;
  missingRequired: number;
  needsAttentionCount: number;
  manualReviewCount: number;
}
