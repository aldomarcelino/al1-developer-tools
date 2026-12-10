import assert from "node:assert/strict";
import test from "node:test";
import { tools } from "../../../config/tools.ts";
import { toolIcons } from "../../../components/cummon/tool-icons.ts";
import { toolGuides } from "../../../lib/seo/tool-guides.ts";
import { toolSeo } from "../../../lib/seo/tool-metadata.ts";
import { detectSignatureFormat } from "./inspector.ts";
import { resolveFilename, suggestRequirementForDocument } from "./matcher.ts";
import { buildSubmissionZip } from "./preparer.ts";
import { parsePastedRequirements } from "./requirement-parser.ts";
import { createProjectFromTemplate } from "./storage.ts";
import type { DocumentRequirement, UploadedDocument } from "./types.ts";
import { validateProject } from "./validators.ts";

function makeMockDoc(partial: Partial<UploadedDocument> & { originalName: string }): UploadedDocument {
  const name = partial.preparedName ?? partial.originalName;
  const size = partial.preparedSizeBytes ?? partial.sizeBytes ?? 100 * 1024;
  return {
    id: partial.id ?? `doc_${Math.random().toString(36).slice(2, 8)}`,
    originalName: partial.originalName,
    currentName: partial.currentName ?? partial.originalName,
    format: partial.format ?? "pdf",
    mimeType: partial.mimeType ?? "application/pdf",
    sizeBytes: partial.sizeBytes ?? size,
    signatureValid: partial.signatureValid ?? true,
    pageCount: partial.pageCount ?? 1,
    isPasswordProtected: partial.isPasswordProtected ?? false,
    isCorrupted: partial.isCorrupted ?? false,
    width: partial.width ?? null,
    height: partial.height ?? null,
    hasTransparency: partial.hasTransparency ?? false,
    file: partial.file ?? null,
    preparedBlob: partial.preparedBlob ?? new Blob(["sample"], { type: "application/pdf" }),
    preparedName: name,
    preparedFormat: partial.preparedFormat ?? partial.format ?? "pdf",
    preparedSizeBytes: size,
    preparedPageCount: partial.preparedPageCount ?? partial.pageCount ?? 1,
    preparedWidth: partial.preparedWidth ?? partial.width ?? null,
    preparedHeight: partial.preparedHeight ?? partial.height ?? null,
    manualConfirmations: partial.manualConfirmations ?? {},
  };
}

test("required 5-document scenario progresses from 40% -> 60% -> 100% and builds valid ZIP", async () => {
  const project = createProjectFromTemplate("custom", "Company A Application", "Company A");
  project.namingVars.fullName = "Aldo";

  const reqCv: DocumentRequirement = {
    id: "r_cv",
    name: "CV",
    description: "",
    required: true,
    acceptedFormats: ["pdf"],
    maxSizeBytes: 2 * 1024 * 1024,
    minSizeBytes: null,
    minPages: null,
    maxPages: 2,
    exactPages: null,
    filenamePattern: "CV_{full_name}",
    aspectRatio: null,
    minWidth: null,
    minHeight: null,
    backgroundNote: "",
    requireWatermark: false,
    manualChecklist: [],
    aliases: ["cv"],
  };
  const reqTrans: DocumentRequirement = {
    ...reqCv,
    id: "r_trans",
    name: "Transcript",
    maxSizeBytes: 1 * 1024 * 1024,
    maxPages: null,
    filenamePattern: "Transkrip_{full_name}",
    aliases: ["transcript", "transkrip"],
  };
  const reqDiploma: DocumentRequirement = {
    ...reqCv,
    id: "r_dip",
    name: "Diploma",
    maxSizeBytes: 2 * 1024 * 1024,
    maxPages: null,
    filenamePattern: "Ijazah_{full_name}",
    aliases: ["diploma", "ijazah"],
  };
  const reqPhoto: DocumentRequirement = {
    ...reqCv,
    id: "r_photo",
    name: "Passport Photo",
    acceptedFormats: ["jpg"],
    maxSizeBytes: 500 * 1024,
    maxPages: null,
    aspectRatio: "3:4",
    filenamePattern: "PasFoto_{full_name}",
    aliases: ["photo", "pas foto"],
  };
  const reqLetter: DocumentRequirement = {
    ...reqCv,
    id: "r_letter",
    name: "Application Letter",
    maxSizeBytes: 1 * 1024 * 1024,
    maxPages: 1,
    filenamePattern: "SuratLamaran_{full_name}",
    manualChecklist: ["Document has been signed"],
    aliases: ["letter", "surat lamaran"],
  };

  project.requirements = [reqCv, reqTrans, reqDiploma, reqPhoto, reqLetter];

  const docCv = makeMockDoc({
    id: "d_cv",
    originalName: "CV_Aldo.pdf",
    sizeBytes: Math.round(1.4 * 1024 * 1024),
  });
  const docTrans = makeMockDoc({
    id: "d_trans",
    originalName: "Transkrip_Aldo.pdf",
    sizeBytes: Math.round(2.8 * 1024 * 1024), // oversized (> 1 MB)
  });
  const docPhoto = makeMockDoc({
    id: "d_photo",
    originalName: "PasFoto_Aldo.jpg",
    format: "jpg",
    sizeBytes: 200 * 1024,
    width: 1000,
    height: 1000, // 1:1 instead of 3:4
  });
  const docLetter = makeMockDoc({
    id: "d_letter",
    originalName: "SuratLamaran_Aldo.pdf",
    sizeBytes: 300 * 1024,
    manualConfirmations: { "Document has been signed": true },
  });

  project.documents = [docCv, docTrans, docPhoto, docLetter];
  project.assignments = {
    r_cv: "d_cv",
    r_trans: "d_trans",
    r_photo: "d_photo",
    r_letter: "d_letter",
  };

  // Step 1: 2 ready, 2 needs_attention, 1 missing -> 40%
  const v1 = validateProject(project);
  assert.equal(v1.readiness.readyRequired, 2);
  assert.equal(v1.readiness.needsAttentionCount, 2);
  assert.equal(v1.readiness.missingRequired, 1);
  assert.equal(v1.readiness.readinessPercent, 40);

  // Step 2: Compress transcript to 800 KB -> 3 ready, 1 needs_attention, 1 missing -> 60%
  docTrans.preparedSizeBytes = 800 * 1024;
  const v2 = validateProject(project);
  assert.equal(v2.readiness.readyRequired, 3);
  assert.equal(v2.readiness.needsAttentionCount, 1);
  assert.equal(v2.readiness.missingRequired, 1);
  assert.equal(v2.readiness.readinessPercent, 60);

  // Step 3: Fix photo aspect ratio & upload valid diploma -> 5 ready -> 100%
  docPhoto.preparedWidth = 600;
  docPhoto.preparedHeight = 800;
  const docDip = makeMockDoc({
    id: "d_dip",
    originalName: "Ijazah_Aldo.pdf",
    sizeBytes: 500 * 1024,
  });
  project.documents.push(docDip);
  project.assignments.r_dip = "d_dip";

  const v3 = validateProject(project);
  assert.equal(v3.readiness.readyRequired, 5);
  assert.equal(v3.readiness.readinessPercent, 100);

  // Build ZIP and verify entries
  const zipBlob = await buildSubmissionZip(project, {
    folderName: "CompanyA_Application",
    includeChecklist: true,
  });
  assert.ok(zipBlob.size > 100);

  const { BlobReader, ZipReader } = await import("@zip.js/zip.js");
  const reader = new ZipReader(new BlobReader(zipBlob));
  const entries = await reader.getEntries();
  await reader.close();
  const names = new Set(entries.map((e) => e.filename));
  assert.ok(names.has("CompanyA_Application/CV_Aldo.pdf"));
  assert.ok(names.has("CompanyA_Application/Ijazah_Aldo.pdf"));
  assert.ok(names.has("CompanyA_Application/Checklist.txt"));
});

test("magic-byte signature detection, password-protected PDF, and duplicate filename checks work", () => {
  assert.equal(detectSignatureFormat(new Uint8Array([0x25, 0x50, 0x44, 0x46])), "pdf");
  assert.equal(detectSignatureFormat(new Uint8Array([0x89, 0x50, 0x4e, 0x47])), "png");
  assert.equal(detectSignatureFormat(new Uint8Array([0xff, 0xd8, 0xff, 0xe0])), "jpg");
  assert.equal(detectSignatureFormat(new Uint8Array([0x50, 0x4b, 0x03, 0x04])), "docx");
  assert.equal(detectSignatureFormat(new Uint8Array([0x00, 0x01, 0x02, 0x03])), "unknown");

  const project = createProjectFromTemplate("custom");
  const r1: DocumentRequirement = {
    id: "r1",
    name: "Doc 1",
    description: "",
    required: true,
    acceptedFormats: ["pdf"],
    maxSizeBytes: 1024 * 1024,
    minSizeBytes: null,
    minPages: null,
    maxPages: null,
    exactPages: null,
    filenamePattern: "",
    aspectRatio: null,
    minWidth: null,
    minHeight: null,
    backgroundNote: "",
    requireWatermark: false,
    manualChecklist: [],
    aliases: [],
  };
  const r2: DocumentRequirement = { ...r1, id: "r2", name: "Doc 2" };
  project.requirements = [r1, r2];
  project.documents = [
    makeMockDoc({ id: "d1", originalName: "same.pdf", isPasswordProtected: true }),
    makeMockDoc({ id: "d2", originalName: "same.pdf" }),
  ];
  project.assignments = { r1: "d1", r2: "d2" };

  const res = validateProject(project);
  assert.equal(res.byRequirement.r1.status, "needs_attention");
  assert.ok(res.byRequirement.r1.checks.some((c) => c.ruleId === "pdf_password" && c.status === "failed"));
  assert.ok(res.byRequirement.r2.checks.some((c) => c.ruleId === "filename" && c.status === "failed"));
});

test("deterministic requirement parser and smart document matcher support EN & ID", () => {
  const pasted =
    "Upload your CV in PDF format, maximum 2 MB.\nAcademic transcript must be PDF, maximum 1 MB.\nPas foto JPG 3x4 maksimal 500 KB.\nPlease smile warmly when submitting.";
  const parsed = parsePastedRequirements(pasted);
  assert.equal(parsed.extracted.length, 3);
  assert.equal(parsed.unrecognizedLines.length, 1);
  assert.equal(parsed.extracted[2].aspectRatio, "3:4");
  assert.equal(parsed.extracted[2].maxSizeBytes, 500 * 1024);

  const tpl = createProjectFromTemplate("cpns");
  const ktpDoc = makeMockDoc({ originalName: "KTP_Budi.jpg", format: "jpg" });
  const match = suggestRequirementForDocument(ktpDoc, tpl.requirements);
  assert.ok(match);
  const matchedReq = tpl.requirements.find((r) => r.id === match.requirementId);
  assert.ok(matchedReq?.name.includes("KTP"));

  const resolved = resolveFilename(
    "CV_{full_name}_{organization}",
    matchedReq!,
    { fullName: "Budi Santoso", organization: "PT Maju", applicationId: "1", date: "2026-12-09" },
    "pdf"
  );
  assert.equal(resolved, "CV_Budi_Santoso_PT_Maju.pdf");
});

test("document-submission-assistant is registered with unique icon, SEO metadata, and guide without em-dashes", () => {
  const entry = tools.find((t) => t.slug === "document-submission-assistant");
  assert.ok(entry);
  assert.equal(entry.status, "available");
  assert.ok(toolIcons[entry.icon]);

  const seo = toolSeo["document-submission-assistant"];
  assert.ok(seo.title.length > 0);
  assert.ok(!seo.title.includes("—") && !seo.description.includes("—") && !seo.note.includes("—"));

  const guide = toolGuides["document-submission-assistant"];
  assert.equal(guide.steps.length, 3);
  assert.ok(!guide.steps.some((s) => s.includes("—")));
});
