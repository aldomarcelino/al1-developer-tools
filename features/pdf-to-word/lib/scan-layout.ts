import type { Page } from "tesseract.js";
import type { PageLayout } from "./positioned-docx";
import type { ExtractedImage } from "./pdf-to-word";

// Tesseract's boxes refer to the deskewed raster. Keep rules and artwork
// from that same raster, replacing only recognized words with Word runs.
export async function scanLayout(
  data: Page,
  width: number,
  height: number,
  pageNumber: number,
  includeImages: boolean
) {
  const image = new Image();
  if (!data.imageColor || !data.blocks?.length) return;
  image.src = data.imageColor;
  await image.decode();
  const canvas = document.createElement("canvas");
  canvas.width = image.width;
  canvas.height = image.height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return;
  ctx.drawImage(image, 0, 0);
  const sx = width / image.width,
    sy = height / image.height;
  const lines: PageLayout["lines"] = [];
  const pixels = ctx.getImageData(0, 0, image.width, image.height).data;
  for (const block of data.blocks)
    for (const paragraph of block.paragraphs)
      for (const line of paragraph.lines) {
        const words = line.words.filter((w) => w.text.trim());
        if (!words.length) continue;
        const heights = words.map((w) => w.bbox.y1 - w.bbox.y0).sort((a, b) => a - b);
        const size = Math.max(
          4,
          Math.round(heights[Math.floor(heights.length / 2)] * sy * 1.32 * 2) / 2
        );
        const baseline = line.baseline.y0 * sy;
        const spans: PageLayout["lines"][number]["spans"] = [];
        for (const word of words) {
          const { x0, y0, x1, y1 } = word.bbox;
          const offset =
            4 * (Math.max(0, y0 - 3) * image.width + Math.floor((x0 + x1) / 2));
          const [r, g, b] = pixels.subarray(offset, offset + 3);
          const inverse = r + g + b < 380;
          ctx.fillStyle = "rgb(" + r + "," + g + "," + b + ")";
          ctx.fillRect(x0 - 2, y0 - 2, x1 - x0 + 4, y1 - y0 + 4);
          const prev = spans.at(-1);
          const color = inverse && includeImages ? "FFFFFF" : "222222";
          if (
            prev &&
            x0 * sx - prev.x - prev.width < size * 1.2 &&
            prev.color === color
          ) {
            prev.text += " " + word.text.trim();
            prev.width = x1 * sx - prev.x;
          } else
            spans.push({
              x: x0 * sx,
              width: (x1 - x0) * sx,
              text: word.text.trim(),
              font: "Arial",
              size,
              bold: inverse || size >= 18,
              italic: false,
              color,
              scale: 100,
            });
        }
        for (const s of spans) {
          ctx.font = (s.bold ? "bold " : "") + "100px Arial";
          s.scale = Math.max(
            40,
            Math.min(
              200,
              Math.round((10000 * s.width) / (ctx.measureText(s.text).width * s.size))
            )
          );
        }
        lines.push({ baseline, spans });
      }
  if (!lines.length) return;
  const rows: PageLayout["lines"] = [];
  for (const l of lines.sort((a, b) => a.baseline - b.baseline)) {
    const prev = rows.at(-1);
    if (prev && l.baseline - prev.baseline < Math.min(5, l.spans[0].size * 0.45))
      prev.spans.push(...l.spans);
    else rows.push(l);
  }
  for (const l of rows) l.spans.sort((a, b) => a.x - b.x);
  let artwork: ExtractedImage | undefined;
  if (includeImages) {
    const dataUrl = canvas.toDataURL("image/png");
    artwork = {
      id: "scan-" + pageNumber,
      pageNumber,
      x: 0,
      y: 0,
      topY: height,
      width,
      height,
      naturalWidth: image.width,
      naturalHeight: image.height,
      dataUrl,
      data: Uint8Array.from(atob(dataUrl.split(",")[1]), (c) => c.charCodeAt(0)),
      format: "png",
    };
  }
  canvas.width = canvas.height = 0;
  return { layout: { width, height, lines: rows }, artwork };
}
