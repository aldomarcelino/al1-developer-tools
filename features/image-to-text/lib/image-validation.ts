export const OCR_IMAGE_LIMITS = {
  maxFiles: 20,
  maxFileBytes: 25 * 1024 * 1024, // 25 MiB per image
  maxSidePx: 12_000,
  maxPixels: 40_000_000,
  acceptedMimeTypes: ["image/jpeg", "image/jpg", "image/png", "image/webp"] as const,
  acceptAttribute: ".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp",
} as const;

export type ImageValidationErrorCode =
  | "unsupportedFormat"
  | "emptyFile"
  | "fileTooLarge"
  | "corruptImage"
  | "imageTooLarge"
  | "tooManyFiles";

export interface ValidatedImageInfo {
  width: number;
  height: number;
  format: "jpeg" | "png" | "webp";
}

const EXT_REGEX = /\.(jpe?g|png|webp)$/i;

function detectImageFormatFromBytes(bytes: Uint8Array): "jpeg" | "png" | "webp" | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "jpeg";
  }
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return "png";
  }
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 && // R
    bytes[1] === 0x49 && // I
    bytes[2] === 0x46 && // F
    bytes[3] === 0x46 && // F
    bytes[8] === 0x57 && // W
    bytes[9] === 0x45 && // E
    bytes[10] === 0x42 && // B
    bytes[11] === 0x50 // P
  ) {
    return "webp";
  }
  return null;
}

export function isAcceptedImageCandidate(file: File): boolean {
  const mime = file.type.toLowerCase().split(";")[0].trim();
  if (
    mime === "image/jpeg" ||
    mime === "image/jpg" ||
    mime === "image/png" ||
    mime === "image/webp"
  ) {
    return true;
  }
  return EXT_REGEX.test(file.name);
}

export async function validateOcrImageFile(
  file: File
): Promise<
  { ok: true; info: ValidatedImageInfo } | { ok: false; code: ImageValidationErrorCode }
> {
  if (file.size <= 0) {
    return { ok: false, code: "emptyFile" };
  }
  if (file.size > OCR_IMAGE_LIMITS.maxFileBytes) {
    return { ok: false, code: "fileTooLarge" };
  }

  let format: "jpeg" | "png" | "webp" | null = null;
  try {
    const header = new Uint8Array(await file.slice(0, 16).arrayBuffer());
    format = detectImageFormatFromBytes(header);
  } catch {
    return { ok: false, code: "corruptImage" };
  }

  if (!format) {
    return { ok: false, code: "unsupportedFormat" };
  }

  try {
    const { width, height } = await readImageDimensions(file);
    if (!width || !height) {
      return { ok: false, code: "corruptImage" };
    }
    if (
      width > OCR_IMAGE_LIMITS.maxSidePx ||
      height > OCR_IMAGE_LIMITS.maxSidePx ||
      width * height > OCR_IMAGE_LIMITS.maxPixels
    ) {
      return { ok: false, code: "imageTooLarge" };
    }
    return { ok: true, info: { width, height, format } };
  } catch {
    return { ok: false, code: "corruptImage" };
  }
}

export async function readImageDimensions(
  file: Blob
): Promise<{ width: number; height: number }> {
  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
      const dims = { width: bitmap.width, height: bitmap.height };
      bitmap.close();
      return dims;
    } catch {
      // Fallback to HTMLImageElement below.
    }
  }

  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return { width: img.naturalWidth, height: img.naturalHeight };
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function normalizeRotation(degrees: number): 0 | 90 | 180 | 270 {
  const normalized = (((Math.round(degrees / 90) * 90) % 360) + 360) % 360;
  return normalized as 0 | 90 | 180 | 270;
}

export function inferImageExtension(file: File): string {
  const match = file.name.match(/\.([a-z0-9]+)$/i);
  if (match) return match[1].toLowerCase();
  if (file.type === "image/png") return "png";
  if (file.type === "image/webp") return "webp";
  return "jpg";
}

export function makePastedImageName(file: File, index: number): string {
  if (file.name && file.name !== "image.png") return file.name;
  const ext = inferImageExtension(file);
  return `pasted-image-${index}.${ext}`;
}
