import type {
  PptxProcessingStage,
  SlideRangeSpec,
  SplitMode,
  SplitOutputArtifact,
  SplitResult,
} from "../types/index.ts";
import { bundleFilesAsZip, readPptxArchive, writePptxArchive } from "../core/archive.ts";
import { inspectPptxEntries } from "../core/presentation.ts";
import { sanitizeOutputFilename } from "../validation/input-validator.ts";
import { validateGeneratedPptx } from "../validation/package-validator.ts";
import { extractSlidesToEntries } from "./extract.ts";

export interface SplitOptions {
  mode: SplitMode;
  selectedSlides?: number[]; // 1-based for "extract"
  ranges?: SlideRangeSpec[]; // for "ranges"
  everyN?: number; // for "every-n"
  outputPrefix: string;
}

export async function splitPresentation(
  buffer: ArrayBuffer,
  originalFileName: string,
  options: SplitOptions,
  onProgress?: (stage: PptxProcessingStage, detail?: string) => void,
  signal?: AbortSignal
): Promise<SplitResult> {
  const checkAborted = () => {
    if (signal?.aborted) {
      throw new Error("Processing cancelled.");
    }
  };

  onProgress?.("reading", "Reading presentation package");
  const entries = await readPptxArchive(buffer);
  checkAborted();

  onProgress?.("analyzing", "Analyzing slide structure");
  const inspection = inspectPptxEntries(entries, originalFileName, buffer.byteLength);
  const totalSlides = inspection.slideCount;
  if (totalSlides === 0) {
    throw new Error("Cannot split a presentation with 0 slides.");
  }
  checkAborted();

  const baseName = sanitizeOutputFilename(
    options.outputPrefix || originalFileName,
    "presentation"
  );
  const groups: Array<{ fileName: string; slideNumbers: number[] }> = [];

  if (options.mode === "extract") {
    const picked = [...new Set(options.selectedSlides ?? [])]
      .filter((n) => n >= 1 && n <= totalSlides)
      .sort((a, b) => a - b);
    if (picked.length === 0) {
      throw new Error("Select at least one slide to extract.");
    }
    groups.push({
      fileName: `${baseName}.pptx`,
      slideNumbers: picked,
    });
  } else if (options.mode === "ranges") {
    const ranges = options.ranges ?? [];
    if (ranges.length === 0) {
      throw new Error("Define at least one valid slide range.");
    }
    ranges.forEach((range, idx) => {
      const nums: number[] = [];
      for (let s = range.start; s <= range.end; s++) {
        nums.push(s);
      }
      const pad = String(idx + 1).padStart(2, "0");
      groups.push({
        fileName: `${baseName}-part-${pad}.pptx`,
        slideNumbers: nums,
      });
    });
  } else if (options.mode === "every-n") {
    const n = Math.max(1, Math.floor(options.everyN ?? 1));
    let part = 1;
    for (let start = 1; start <= totalSlides; start += n) {
      const end = Math.min(totalSlides, start + n - 1);
      const nums: number[] = [];
      for (let s = start; s <= end; s++) nums.push(s);
      const pad = String(part).padStart(2, "0");
      groups.push({
        fileName: `${baseName}-part-${pad}.pptx`,
        slideNumbers: nums,
      });
      part++;
    }
  } else {
    // "all"
    for (let s = 1; s <= totalSlides; s++) {
      const pad = String(s).padStart(2, "0");
      groups.push({
        fileName: `${baseName}-slide-${pad}.pptx`,
        slideNumbers: [s],
      });
    }
  }

  const artifacts: SplitOutputArtifact[] = [];
  const allWarnings = new Set<string>(inspection.warnings);

  for (let i = 0; i < groups.length; i++) {
    checkAborted();
    const grp = groups[i];
    onProgress?.(
      "resolving-dependencies",
      `Resolving dependencies for ${grp.fileName} (${i + 1}/${groups.length})`
    );
    const outEntries = extractSlidesToEntries(entries, grp.slideNumbers);

    onProgress?.("validating", `Validating ${grp.fileName}`);
    const validation = validateGeneratedPptx(outEntries);
    if (!validation.valid) {
      throw new Error(
        `Validation failed for ${grp.fileName}: ${validation.errors[0] ?? "Unknown error"}`
      );
    }
    for (const w of validation.warnings) allWarnings.add(w);

    onProgress?.("building", `Building ${grp.fileName}`);
    const blob = await writePptxArchive(outEntries);
    artifacts.push({
      fileName: grp.fileName,
      slideNumbers: grp.slideNumbers,
      slideCount: grp.slideNumbers.length,
      blob,
      size: blob.size,
    });
  }

  let zipBlob: Blob | undefined;
  let zipFileName: string | undefined;
  if (artifacts.length > 1) {
    onProgress?.("preparing-download", "Bundling all presentations into ZIP");
    zipBlob = await bundleFilesAsZip(
      artifacts.map((a) => ({ fileName: a.fileName, blob: a.blob }))
    );
    zipFileName = `${baseName}-split.zip`;
  } else {
    onProgress?.("preparing-download", "Preparing download");
  }

  return {
    artifacts,
    zipBlob,
    zipFileName,
    originalSlideCount: totalSlides,
    totalOutputSlides: artifacts.reduce((sum, a) => sum + a.slideCount, 0),
    warnings: [...allWarnings],
  };
}
