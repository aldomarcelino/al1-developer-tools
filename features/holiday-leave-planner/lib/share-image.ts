import { BRAND_COLORS } from "@/lib/brand-colors";

export type ImageFormat = "square" | "portrait" | "story";
export type ImageTone = "weekend" | "public" | "collective-leave" | "working" | "leave";
export interface ImageSummary {
  title: string;
  location: string;
  value: string;
  caption: string;
  rows: { title: string; value: string; marks?: ImageTone[] }[];
  legend: Partial<Record<ImageTone, string>>;
  source: string;
}

const heights = { square: 1080, portrait: 1350, story: 1920 };
const tones: Record<ImageTone, string> = {
  weekend: BRAND_COLORS.mutedDark,
  public: BRAND_COLORS.lime,
  "collective-leave": BRAND_COLORS.lilac,
  working: BRAND_COLORS.surface,
  leave: BRAND_COLORS.orange,
};

export async function renderShareImage(
  format: ImageFormat,
  summary: ImageSummary
): Promise<Blob> {
  await document.fonts.ready;
  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = heights[format];
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas is unavailable");
  const { width, height } = canvas;
  const inset = 64;
  const font =
    getComputedStyle(document.documentElement).getPropertyValue("--font-ui") ||
    "sans-serif";
  function text(
    value: string,
    x: number,
    y: number,
    size: number,
    weight = 700,
    maxWidth = 952
  ) {
    ctx!.font = `${weight} ${size}px ${font}`;
    ctx!.fillText(value, x, y, maxWidth);
  }
  ctx.fillStyle = BRAND_COLORS.surface;
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = BRAND_COLORS.ink;
  ctx.fillRect(0, 0, width, 22);
  ctx.fillStyle = BRAND_COLORS.orange;
  ctx.fillRect(inset, 66, 26, 26);
  ctx.fillStyle = BRAND_COLORS.ink;
  text("Ramupod", inset + 44, 90, 32, 800);
  text(summary.title, inset, 188, 64, 850);
  text(summary.location, inset, 243, 31, 650);
  ctx.fillStyle = BRAND_COLORS.lime;
  ctx.fillRect(inset, 282, width - 2 * inset, 182);
  ctx.strokeStyle = BRAND_COLORS.ink;
  ctx.lineWidth = 3;
  ctx.strokeRect(inset, 282, width - 2 * inset, 182);
  ctx.fillStyle = BRAND_COLORS.ink;
  text(summary.value, inset + 26, 380, 72, 900, 880);
  text(summary.caption, inset + 29, 430, 26, 650, 880);

  const isTimeline = summary.rows.some(({ marks }) => marks?.length);
  const columns = isTimeline ? 1 : 2;
  const available = height - 610;
  const rowCount = Math.max(1, Math.ceil(summary.rows.length / columns));
  const rowHeight = Math.min(isTimeline ? 168 : 100, Math.floor(available / rowCount));
  const columnWidth = (width - 2 * inset) / columns;
  summary.rows.forEach(({ title, value, marks }, index) => {
    const x = inset + (index % columns) * columnWidth;
    const y = 504 + Math.floor(index / columns) * rowHeight;
    ctx.fillStyle = BRAND_COLORS.ink;
    text(title, x, y + 29, 24, 800, columnWidth - 22);
    text(value, x, y + 59, 21, 580, columnWidth - 22);
    if (marks?.length) {
      const blockWidth = Math.min(30, (columnWidth - 30) / marks.length);
      marks.forEach((mark, column) => {
        ctx.fillStyle = tones[mark];
        ctx.fillRect(x + column * blockWidth, y + 74, blockWidth, 19);
        ctx.lineWidth = 1;
        ctx.strokeRect(x + column * blockWidth, y + 74, blockWidth, 19);
      });
    }
  });

  ctx.fillStyle = BRAND_COLORS.ink;
  const legend = Object.entries(summary.legend).map(
    ([tone, label]) => [tone as ImageTone, label] as const
  );
  const legendWidth = (width - 2 * inset) / Math.max(1, legend.length);
  legend.forEach(([tone, label], index) => {
    const x = inset + index * legendWidth;
    ctx.fillStyle = tones[tone];
    ctx.fillRect(x, height - 91, 17, 17);
    ctx.strokeRect(x, height - 91, 17, 17);
    ctx.fillStyle = BRAND_COLORS.ink;
    text(label, x + 24, height - 77, 16, 650, legendWidth - 27);
  });
  text(summary.source, inset, height - 36, 18, 550);
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("Image export failed"))),
      "image/png"
    );
  });
}
