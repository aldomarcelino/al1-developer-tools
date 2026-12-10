import { linkedInPdfBytes, type Project, type Slide } from "./project";
import { loadBitmaps, renderSlide } from "./render";

export const imageFormats = ["png", "jpg", "webp"] as const;
export type ExportFormat = "pdf" | (typeof imageFormats)[number];
type Options = {
  format: ExportFormat;
  scale: number;
  quality: number;
  signal: AbortSignal;
  progress: (done: number, total: number) => void;
};
export class ExportIssue extends Error {
  constructor(
    public reason: "overflow" | "size" | "codec" | "empty",
    public slide?: number
  ) {
    super(reason);
  }
}
export function filename(value: string) {
  return (
    value
      .trim()
      .replace(/[<>:"/\\|?*\p{Cc}]/gu, "-")
      .replace(/^[. ]+|[. ]+$/gu, "")
      .slice(0, 100) || "carousel"
  );
}
function encode(
  canvas: HTMLCanvasElement,
  format: "png" | "jpg" | "webp",
  quality: number
): Promise<Blob> {
  const type = format === "jpg" ? "image/jpeg" : `image/${format}`;
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) => {
        if (!blob || blob.type !== type) reject(new ExportIssue("codec"));
        else resolve(blob);
      },
      type,
      quality
    )
  );
}

export async function exportCarousel(
  project: Project,
  selection: Slide[],
  options: Options
): Promise<{ blob: Blob; extension: string }> {
  if (!selection.length) throw new ExportIssue("empty");
  if (
    Math.max(project.width, project.height) * options.scale > 4096 ||
    project.width * project.height * options.scale ** 2 > 12_000_000
  )
    throw new ExportIssue("size");
  const pdf =
    options.format === "pdf"
      ? await (await import("pdf-lib")).PDFDocument.create()
      : null;
  pdf?.setTitle(project.documentTitle || project.title || project.name);
  pdf?.setCreator("Ramupod");
  const canvas = document.createElement("canvas");
  const files: { name: string; bytes: Uint8Array }[] = [];
  let usedBytes = 0;

  try {
    for (const [index, slide] of selection.entries()) {
      options.signal.throwIfAborted();
      const bitmaps = await loadBitmaps(project, slide);
      const flags = renderSlide(
        canvas,
        project,
        slide,
        index + 1,
        selection.length,
        options.scale,
        bitmaps
      );
      if (flags.overflow)
        throw new ExportIssue(
          "overflow",
          project.slides.findIndex(({ id }) => id === slide.id) + 1
        );
      const format = options.format === "pdf" ? "jpg" : options.format;
      const blob = await encode(canvas, format, options.quality);
      options.signal.throwIfAborted();
      usedBytes += blob.size;
      const maximum = pdf ? linkedInPdfBytes : 150_000_000;
      if (usedBytes >= maximum) throw new ExportIssue("size");
      const bytes = await blob.arrayBuffer();
      if (pdf) {
        const image = await pdf.embedJpg(bytes);
        const width = project.width * 0.75,
          height = project.height * 0.75;
        pdf.addPage([width, height]).drawImage(image, { x: 0, y: 0, width, height });
      } else if (selection.length === 1) {
        options.progress(1, 1);
        return { blob, extension: format };
      } else {
        files.push({
          name: `slide-${String(index + 1).padStart(2, "0")}.${format}`,
          bytes: new Uint8Array(bytes),
        });
      }
      options.progress(index + 1, selection.length);
      await new Promise<void>((resolve) => setTimeout(resolve, 0));
    }

    options.signal.throwIfAborted();
    if (pdf) {
      const bytes = new Uint8Array(await pdf.save());
      options.signal.throwIfAborted();
      if (bytes.byteLength > linkedInPdfBytes) throw new ExportIssue("size");
      return { blob: new Blob([bytes], { type: "application/pdf" }), extension: "pdf" };
    }
    const { createZip } = await import("@/lib/browser/zip");
    options.signal.throwIfAborted();
    return {
      blob: new Blob([createZip(files)], { type: "application/zip" }),
      extension: "zip",
    };
  } finally {
    canvas.width = 0;
    canvas.height = 0;
  }
}
