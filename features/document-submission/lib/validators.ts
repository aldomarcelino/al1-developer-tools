import { formatBytes } from "../../../lib/format/file-size.ts";
import { resolveFilename } from "./matcher.ts";
import type {
  DocumentRequirement,
  NamingVariables,
  PreparationActionKind,
  ReadinessSummary,
  RequirementStatus,
  RequirementValidationSummary,
  SubmissionProject,
  UploadedDocument,
  ValidationCheckResult,
} from "./types.ts";

function parseRatio(ratio: string): number | null {
  const m = ratio.match(/^(\d+(?:\.\d+)?)\s*[:x×]\s*(\d+(?:\.\d+)?)$/i);
  if (!m) return null;
  const w = parseFloat(m[1]);
  const h = parseFloat(m[2]);
  if (!w || !h) return null;
  return w / h;
}

export function validateDocumentAgainstRequirement(
  req: DocumentRequirement,
  doc: UploadedDocument | undefined,
  namingVars: NamingVariables,
  allAssignedFilenames?: Map<string, number>
): RequirementValidationSummary {
  if (!doc) {
    return {
      requirementId: req.id,
      status: req.required ? "missing" : "optional_empty",
      checks: [],
      failedCount: 0,
      warningCount: 0,
      pendingManualCount: 0,
      recommendedActions: [],
    };
  }

  const checks: ValidationCheckResult[] = [];
  const actions = new Set<PreparationActionKind>();

  // 1. File integrity / signature / password protection
  if (doc.isCorrupted) {
    checks.push({
      ruleId: "file_integrity",
      status: "failed",
      expected: "Readable, uncorrupted file",
      actual: "Unreadable or corrupted",
      evidence: doc.preparedName,
      explanation: "This file appears corrupted or unreadable.",
      explanationId: "File ini tampak rusak atau tidak dapat dibaca.",
    });
  } else if (doc.isPasswordProtected) {
    checks.push({
      ruleId: "pdf_password",
      status: "failed",
      expected: "Unencrypted PDF",
      actual: "Password-protected",
      evidence: doc.preparedName,
      explanation:
        "Password-protected PDFs cannot be inspected or processed by many submission portals.",
      explanationId:
        "PDF yang dilindungi kata sandi sering ditolak oleh portal pengajuan.",
    });
  } else if (!doc.signatureValid) {
    checks.push({
      ruleId: "file_signature",
      status: "failed",
      expected: `Valid ${doc.preparedFormat.toUpperCase()} signature`,
      actual: "Extension/signature mismatch",
      evidence: `${doc.originalName}`,
      explanation: "File contents do not match its filename extension.",
      explanationId: "Isi file tidak cocok dengan ekstensi nama filenya.",
    });
  }

  // 2. Format check
  const fmtOk =
    doc.preparedFormat !== "unknown" && req.acceptedFormats.includes(doc.preparedFormat);
  if (!fmtOk) {
    let action: PreparationActionKind | undefined;
    if (
      req.acceptedFormats.includes("pdf") &&
      (doc.preparedFormat === "jpg" ||
        doc.preparedFormat === "png" ||
        doc.preparedFormat === "webp")
    ) {
      action = "convert_to_pdf";
    } else if (
      req.acceptedFormats.includes("jpg") &&
      (doc.preparedFormat === "png" || doc.preparedFormat === "webp")
    ) {
      action = "convert_to_jpg";
    }
    if (action) actions.add(action);

    checks.push({
      ruleId: "file_format",
      status: "failed",
      expected: req.acceptedFormats.map((f) => f.toUpperCase()).join(", "),
      actual: doc.preparedFormat.toUpperCase(),
      evidence: doc.preparedName,
      explanation: `Expected ${req.acceptedFormats.map((f) => f.toUpperCase()).join(" or ")}, but got ${doc.preparedFormat.toUpperCase()}.`,
      explanationId: `Format yang diminta ${req.acceptedFormats.map((f) => f.toUpperCase()).join(" atau ")}, tetapi file Anda berformat ${doc.preparedFormat.toUpperCase()}.`,
      recommendedAction: action,
    });
  } else {
    checks.push({
      ruleId: "file_format",
      status: "passed",
      expected: req.acceptedFormats.map((f) => f.toUpperCase()).join(", "),
      actual: doc.preparedFormat.toUpperCase(),
      evidence: doc.preparedName,
      explanation: "File format matches requirement.",
      explanationId: "Format file sesuai persyaratan.",
    });
  }

  // 3. File size check
  const size = doc.preparedSizeBytes;
  if (req.maxSizeBytes !== null && size > req.maxSizeBytes) {
    const action: PreparationActionKind | undefined =
      doc.preparedFormat === "pdf"
        ? "compress_pdf"
        : doc.preparedFormat === "jpg" ||
            doc.preparedFormat === "png" ||
            doc.preparedFormat === "webp"
          ? "compress_image"
          : undefined;
    if (action) actions.add(action);

    checks.push({
      ruleId: "file_size_max",
      status: "failed",
      expected: `<= ${formatBytes(req.maxSizeBytes)}`,
      actual: formatBytes(size),
      evidence: `${formatBytes(size - req.maxSizeBytes)} over limit`,
      explanation: `Your file is ${formatBytes(size)}, exceeding the ${formatBytes(req.maxSizeBytes)} limit.`,
      explanationId: `Ukuran file ${formatBytes(size)} melebihi batas maksimal ${formatBytes(req.maxSizeBytes)}.`,
      recommendedAction: action,
    });
  } else if (req.minSizeBytes !== null && size < req.minSizeBytes) {
    checks.push({
      ruleId: "file_size_min",
      status: "failed",
      expected: `>= ${formatBytes(req.minSizeBytes)}`,
      actual: formatBytes(size),
      evidence: doc.preparedName,
      explanation: `File size (${formatBytes(size)}) is below the minimum ${formatBytes(req.minSizeBytes)}.`,
      explanationId: `Ukuran file (${formatBytes(size)}) di bawah batas minimal ${formatBytes(req.minSizeBytes)}.`,
    });
  } else if (req.maxSizeBytes !== null) {
    checks.push({
      ruleId: "file_size_max",
      status: "passed",
      expected: `<= ${formatBytes(req.maxSizeBytes)}`,
      actual: formatBytes(size),
      evidence: doc.preparedName,
      explanation: "File size is within the allowed limit.",
      explanationId: "Ukuran file berada dalam batas yang diizinkan.",
    });
  }

  // 4. PDF page count check
  if (
    doc.preparedFormat === "pdf" &&
    doc.preparedPageCount !== null &&
    (req.maxPages !== null || req.minPages !== null || req.exactPages !== null)
  ) {
    const pages = doc.preparedPageCount;
    const exactBad = req.exactPages !== null && pages !== req.exactPages;
    const maxBad = req.maxPages !== null && pages > req.maxPages;
    const minBad = req.minPages !== null && pages < req.minPages;

    if (exactBad || maxBad || minBad) {
      actions.add("split_pdf");
      checks.push({
        ruleId: "pdf_pages",
        status: "failed",
        expected:
          req.exactPages !== null
            ? `${req.exactPages} page(s)`
            : `${req.minPages ?? 1}-${req.maxPages ?? "∞"} page(s)`,
        actual: `${pages} page(s)`,
        evidence: `${pages} pages detected`,
        explanation: `PDF has ${pages} page(s), which does not match the page count requirement.`,
        explanationId: `PDF memiliki ${pages} halaman, belum sesuai batas jumlah halaman.`,
        recommendedAction: "split_pdf",
      });
    } else {
      checks.push({
        ruleId: "pdf_pages",
        status: "passed",
        expected:
          req.exactPages !== null
            ? `${req.exactPages} page(s)`
            : `<= ${req.maxPages} page(s)`,
        actual: `${pages} page(s)`,
        evidence: `${pages} pages detected`,
        explanation: "Page count meets requirement.",
        explanationId: "Jumlah halaman sesuai persyaratan.",
      });
    }
  }

  // 5. Image dimensions & aspect ratio
  if (
    (doc.preparedFormat === "jpg" ||
      doc.preparedFormat === "png" ||
      doc.preparedFormat === "webp") &&
    doc.preparedWidth !== null &&
    doc.preparedHeight !== null
  ) {
    const w = doc.preparedWidth;
    const h = doc.preparedHeight;
    if (req.aspectRatio) {
      const targetR = parseRatio(req.aspectRatio);
      const actualR = w / h;
      if (targetR !== null && Math.abs(actualR - targetR) / targetR > 0.06) {
        actions.add("resize_crop_image");
        checks.push({
          ruleId: "image_aspect_ratio",
          status: "failed",
          expected: req.aspectRatio,
          actual: `${w}×${h} px`,
          evidence: `Ratio ${actualR.toFixed(2)} vs target ${targetR.toFixed(2)}`,
          explanation: `Image aspect ratio (${w}×${h}) does not match ${req.aspectRatio}.`,
          explanationId: `Rasio gambar (${w}×${h}) belum sesuai rasio ${req.aspectRatio}.`,
          recommendedAction: "resize_crop_image",
        });
      } else {
        checks.push({
          ruleId: "image_aspect_ratio",
          status: "passed",
          expected: req.aspectRatio,
          actual: `${w}×${h} px`,
          evidence: doc.preparedName,
          explanation: "Image aspect ratio matches requirement.",
          explanationId: "Rasio aspek gambar sesuai persyaratan.",
        });
      }
    }
  }

  // 6. Filename pattern & duplicate output name check
  const expectedName = resolveFilename(
    req.filenamePattern,
    req,
    namingVars,
    doc.preparedFormat
  );
  const hasInvalidChars = /[<>:"/\\|?*]/.test(doc.preparedName);
  const isDuplicateName =
    (allAssignedFilenames?.get(doc.preparedName.toLowerCase()) ?? 0) > 1;
  const patternMatches =
    !req.filenamePattern || doc.preparedName.toLowerCase() === expectedName.toLowerCase();

  if (hasInvalidChars || isDuplicateName || !patternMatches) {
    actions.add("rename_file");
    checks.push({
      ruleId: "filename",
      status: hasInvalidChars || isDuplicateName ? "failed" : "warning",
      expected: expectedName,
      actual: doc.preparedName,
      evidence: isDuplicateName ? "Duplicate output filename" : doc.preparedName,
      explanation: isDuplicateName
        ? "Two documents share the same output filename."
        : `Recommended filename: ${expectedName}`,
      explanationId: isDuplicateName
        ? "Dua dokumen memiliki nama file keluaran yang sama."
        : `Nama file yang disarankan: ${expectedName}`,
      recommendedAction: "rename_file",
    });
  } else {
    checks.push({
      ruleId: "filename",
      status: "passed",
      expected: expectedName,
      actual: doc.preparedName,
      evidence: doc.preparedName,
      explanation: "Filename matches required naming pattern.",
      explanationId: "Nama file sesuai pola penamaan.",
    });
  }

  // 7. Manual checklist items (e.g., official stamp, signature, watermark)
  const manualItems = [...req.manualChecklist];
  if (req.requireWatermark && !manualItems.some((m) => /watermark/i.test(m))) {
    manualItems.push("Watermark contains correct recipient and purpose");
    actions.add("add_watermark");
  }

  for (const item of manualItems) {
    const confirmed = Boolean(doc.manualConfirmations[item]);
    checks.push({
      ruleId: `manual_${item.slice(0, 20)}`,
      status: confirmed ? "manually_confirmed" : "not_checked",
      expected: "Manual review",
      actual: confirmed ? "Confirmed" : "Pending review",
      evidence: item,
      explanation: item,
      explanationId: item,
      recommendedAction: /watermark/i.test(item) ? "add_watermark" : undefined,
    });
  }

  const failedCount = checks.filter((c) => c.status === "failed").length;
  const warningCount = checks.filter((c) => c.status === "warning").length;
  const pendingManualCount = checks.filter((c) => c.status === "not_checked").length;

  let status: RequirementStatus;
  if (failedCount > 0) {
    status = "needs_attention";
  } else if (pendingManualCount > 0) {
    status = "manual_review";
  } else {
    status = "ready";
  }

  return {
    requirementId: req.id,
    status,
    checks,
    failedCount,
    warningCount,
    pendingManualCount,
    recommendedActions: [...actions],
  };
}

export function validateProject(project: SubmissionProject): {
  byRequirement: Record<string, RequirementValidationSummary>;
  readiness: ReadinessSummary;
} {
  const docsById = new Map(project.documents.map((d) => [d.id, d]));
  const nameCounts = new Map<string, number>();
  for (const req of project.requirements) {
    const docId = project.assignments[req.id];
    const doc = docId ? docsById.get(docId) : undefined;
    if (doc) {
      const k = doc.preparedName.toLowerCase();
      nameCounts.set(k, (nameCounts.get(k) ?? 0) + 1);
    }
  }

  const byRequirement: Record<string, RequirementValidationSummary> = {};
  let totalRequired = 0;
  let readyRequired = 0;
  let missingRequired = 0;
  let needsAttentionCount = 0;
  let manualReviewCount = 0;

  for (const req of project.requirements) {
    const docId = project.assignments[req.id];
    const doc = docId ? docsById.get(docId) : undefined;
    const summary = validateDocumentAgainstRequirement(
      req,
      doc,
      project.namingVars,
      nameCounts
    );
    byRequirement[req.id] = summary;

    if (summary.status === "needs_attention") needsAttentionCount++;
    if (summary.status === "manual_review") manualReviewCount++;

    if (req.required) {
      totalRequired++;
      if (summary.status === "ready") readyRequired++;
      else if (summary.status === "missing") missingRequired++;
    }
  }

  const readinessPercent =
    totalRequired > 0 ? Math.round((readyRequired / totalRequired) * 100) : null;

  return {
    byRequirement,
    readiness: {
      readinessPercent,
      totalRequired,
      readyRequired,
      missingRequired,
      needsAttentionCount,
      manualReviewCount,
    },
  };
}
