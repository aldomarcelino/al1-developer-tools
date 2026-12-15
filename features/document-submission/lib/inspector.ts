import { makeReqId } from "./templates.ts";
import type { FileFormat, UploadedDocument } from "./types.ts";

export function detectSignatureFormat(bytes: Uint8Array): FileFormat | "unknown" {
  if (bytes.length >= 4) {
    // %PDF-
    if (
      bytes[0] === 0x25 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x44 &&
      bytes[3] === 0x46
    ) {
      return "pdf";
    }
    // PNG: 89 50 4E 47
    if (
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47
    ) {
      return "png";
    }
    // JPEG: FF D8 FF
    if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
      return "jpg";
    }
    // ZIP/DOCX: PK 03 04
    if (
      bytes[0] === 0x50 &&
      bytes[1] === 0x4b &&
      bytes[2] === 0x03 &&
      bytes[3] === 0x04
    ) {
      return "docx";
    }
  }
  if (bytes.length >= 12) {
    // RIFF....WEBP
    if (
      bytes[0] === 0x52 &&
      bytes[1] === 0x49 &&
      bytes[2] === 0x46 &&
      bytes[3] === 0x46 &&
      bytes[8] === 0x57 &&
      bytes[9] === 0x45 &&
      bytes[10] === 0x42 &&
      bytes[11] === 0x50
    ) {
      return "webp";
    }
  }
  return "unknown";
}

export function extensionFormat(filename: string): FileFormat | "unknown" {
  const lower = filename.toLowerCase();
  if (lower.endsWith(".pdf")) return "pdf";
  if (lower.endsWith(".docx")) return "docx";
  if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "jpg";
  if (lower.endsWith(".png")) return "png";
  if (lower.endsWith(".webp")) return "webp";
  if (lower.endsWith(".txt")) return "txt";
  return "unknown";
}

export async function inspectUploadedFile(file: File): Promise<UploadedDocument> {
  const extFmt = extensionFormat(file.name);
  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  const sigFmt = detectSignatureFormat(bytes);

  const format: FileFormat | "unknown" =
    sigFmt !== "unknown" ? sigFmt : extFmt === "txt" ? "txt" : extFmt;
  const signatureValid =
    extFmt === "txt" ||
    (sigFmt !== "unknown" && (sigFmt === extFmt || extFmt === "unknown"));

  let pageCount: number | null = null;
  let isPasswordProtected = false;
  let isCorrupted = false;
  let width: number | null = null;
  let height: number | null = null;
  const hasTransparency = false;

  if (format === "pdf") {
    try {
      const { EncryptedPDFError, PDFDocument } = await import("pdf-lib");
      try {
        const pdf = await PDFDocument.load(bytes, { updateMetadata: false });
        pageCount = pdf.getPageCount();
      } catch (err) {
        if (err instanceof EncryptedPDFError) {
          isPasswordProtected = true;
        } else {
          isCorrupted = true;
        }
      }
    } catch {
      isCorrupted = true;
    }
  } else if (format === "jpg" || format === "png" || format === "webp") {
    try {
      if (typeof createImageBitmap === "function") {
        const bitmap = await createImageBitmap(file);
        width = bitmap.width;
        height = bitmap.height;
        bitmap.close();
      }
    } catch {
      isCorrupted = true;
    }
  }

  return {
    id: makeReqId("doc"),
    originalName: file.name,
    currentName: file.name,
    format,
    mimeType: file.type,
    sizeBytes: file.size,
    signatureValid,
    pageCount,
    isPasswordProtected,
    isCorrupted,
    width,
    height,
    hasTransparency,
    file,
    preparedBlob: null,
    preparedName: file.name,
    preparedFormat: format,
    preparedSizeBytes: file.size,
    preparedPageCount: pageCount,
    preparedWidth: width,
    preparedHeight: height,
    manualConfirmations: {},
  };
}
