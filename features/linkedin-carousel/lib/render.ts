import { BRAND_COLORS } from "../../../lib/brand-colors.ts";
import { decodeAsset } from "./assets";
import { contrast, inkOn, loadFont, paintRuns, paintText } from "./typography";
import type { Element, Project, Slide, Theme } from "./project";

type Box = { x: number; y: number; w: number; h: number };
type Bitmaps = Awaited<ReturnType<typeof loadBitmaps>>;

export async function loadBitmaps(project: Project, slide: Slide) {
  const theme = { ...project.theme, ...slide.override };
  const [, image, secondImage, logo, photo] = await Promise.all([
    Promise.all(
      [
        theme.font,
        theme.bodyFont,
        "mono" as const,
        ...slide.elements.flatMap((element) =>
          element.type === "label" ? [element.font] : []
        ),
      ].map(loadFont)
    ),
    decodeAsset(slide.image),
    decodeAsset(slide.secondImage),
    decodeAsset(project.brand.logo),
    decodeAsset(project.brand.photo),
  ]);
  return { image, secondImage, logo, photo };
}

function box(
  ctx: CanvasRenderingContext2D,
  bounds: Box,
  color: string,
  radius = 0,
  stroke?: string,
  line = 1
) {
  ctx.beginPath();
  ctx.roundRect(bounds.x, bounds.y, Math.max(0, bounds.w), Math.max(0, bounds.h), radius);
  ctx.fillStyle = color;
  ctx.fill();
  if (stroke && line > 0) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = line;
    ctx.stroke();
  }
}
function cropped(
  ctx: CanvasRenderingContext2D,
  image: HTMLImageElement,
  bounds: Box,
  cropX: number,
  cropY: number,
  radius: number,
  opacity = 100
) {
  const scale = Math.max(bounds.w / image.naturalWidth, bounds.h / image.naturalHeight);
  const w = image.naturalWidth * scale;
  const h = image.naturalHeight * scale;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(bounds.x, bounds.y, bounds.w, bounds.h, radius);
  ctx.clip();
  ctx.globalAlpha = opacity / 100;
  ctx.drawImage(
    image,
    bounds.x - ((w - bounds.w) * cropX) / 100,
    bounds.y - ((h - bounds.h) * cropY) / 100,
    w,
    h
  );
  ctx.restore();
}
function circle(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  color: string
) {
  ctx.beginPath();
  ctx.arc(x, y, Math.max(0, radius), 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
}
function motif(
  ctx: CanvasRenderingContext2D,
  theme: Theme,
  w: number,
  h: number,
  unit: number,
  slide: Slide
) {
  if (theme.pattern !== "none") {
    ctx.save();
    ctx.globalAlpha = 0.12;
    ctx.fillStyle = theme.accent;
    const step = 34 * unit;
    for (let x = step / 2; x < w; x += step) {
      if (theme.pattern === "grid") ctx.fillRect(x, 0, unit, h);
      else
        for (let y = step / 2; y < h; y += step)
          circle(ctx, x, y, 1.8 * unit, theme.accent);
    }
    if (theme.pattern === "grid")
      for (let y = step / 2; y < h; y += step) ctx.fillRect(0, y, w, unit);
    ctx.restore();
  }
  if (slide.layout === "blank") return;
  const radius = 145 * unit;
  const cover = slide.layout === "cover" || slide.layout === "cta";
  switch (theme.variant) {
    case "pop":
      if (cover) {
        circle(ctx, w * 0.84, h * 0.16, radius, theme.primary);
        circle(ctx, w * 0.93, h * 0.12, radius * 0.43, theme.secondary);
        box(
          ctx,
          { x: w * 0.74, y: h * 0.74, w: radius * 2.6, h: radius * 1.9 },
          theme.secondary,
          theme.radius * unit
        );
      } else box(ctx, { x: 0, y: 0, w: 15 * unit, h }, theme.accent);
      break;
    case "editorial":
      box(ctx, { x: 0, y: h * 0.025, w, h: 11 * unit }, theme.accent);
      if (cover)
        box(ctx, { x: w * 0.1, y: h * 0.72, w: w * 0.8, h: h * 0.12 }, theme.primary);
      break;
    case "terminal":
      for (let i = 0; i < 3; i++)
        circle(ctx, w - (42 + i * 22) * unit, 35 * unit, 5 * unit, theme.accent);
      break;
    case "clean":
      box(ctx, { x: 0, y: 0, w, h: 9 * unit }, theme.accent);
      break;
    case "dark":
      circle(ctx, w * 0.96, h * 0.08, cover ? radius : radius * 0.5, theme.primary);
      break;
    case "bento":
      box(
        ctx,
        { x: w * 0.79, y: h * 0.025, w: w * 0.17, h: h * 0.15 },
        theme.primary,
        38 * unit
      );
      if (cover)
        box(
          ctx,
          { x: w * 0.76, y: h * 0.62, w: w * 0.2, h: h * 0.17 },
          theme.secondary,
          38 * unit
        );
      break;
    case "profile":
      circle(ctx, w * 0.87, h * 0.18, radius * 1.4, theme.primary);
      break;
    case "data":
      if (cover)
        for (let i = 0; i < 4; i++)
          box(
            ctx,
            {
              x: w * (0.73 + i * 0.066),
              y: h * (0.18 - i * 0.025),
              w: w * 0.04,
              h: h * (0.06 + i * 0.025),
            },
            theme.primary,
            6 * unit
          );
      break;
    case "notes":
      box(ctx, { x: w * 0.035, y: 0, w: 3 * unit, h }, theme.accent);
      break;
    case "contrast":
      box(ctx, { x: w * 0.94, y: 0, w: w * 0.06, h }, theme.secondary);
      break;
  }
}
function drawShape(ctx: CanvasRenderingContext2D, shape: string, w: number, h: number) {
  ctx.beginPath();
  switch (shape) {
    case "circle":
      ctx.arc(w / 2, h / 2, Math.min(w, h) / 2, 0, 2 * Math.PI);
      break;
    case "ellipse":
      ctx.ellipse(w / 2, h / 2, w / 2, h / 2, 0, 0, 2 * Math.PI);
      break;
    case "semicircle":
      ctx.ellipse(w / 2, h, w / 2, h, 0, Math.PI, 2 * Math.PI);
      break;
    case "pill":
      ctx.roundRect(0, 0, w, h, Math.min(w, h) / 2);
      break;
    case "rounded":
      ctx.roundRect(0, 0, w, h, Math.min(w, h) / 5);
      break;
    case "triangle":
      ctx.moveTo(w / 2, 0);
      ctx.lineTo(w, h);
      ctx.lineTo(0, h);
      break;
    case "arrow":
      ctx.moveTo(0, h * 0.34);
      ctx.lineTo(w * 0.58, h * 0.34);
      ctx.lineTo(w * 0.58, 0);
      ctx.lineTo(w, h / 2);
      ctx.lineTo(w * 0.58, h);
      ctx.lineTo(w * 0.58, h * 0.66);
      ctx.lineTo(0, h * 0.66);
      break;
    case "star":
      for (let i = 0; i < 10; i++) {
        const angle = (i * Math.PI) / 5 - Math.PI / 2;
        const radius = i % 2 ? 0.23 : 0.5;
        const x = w * (0.5 + Math.cos(angle) * radius),
          y = h * (0.5 + Math.sin(angle) * radius);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      break;
    case "line":
      ctx.rect(0, h * 0.45, w, Math.max(1, h * 0.1));
      break;
    default:
      ctx.rect(0, 0, w, h);
  }
  ctx.closePath();
  ctx.fill();
}

function drawChart(
  ctx: CanvasRenderingContext2D,
  element: Extract<Element, { type: "chart" }>,
  w: number,
  h: number
) {
  const values = element.value
    .split(/[,\s]+/u)
    .filter(Boolean)
    .map(Number)
    .filter((value) => Number.isFinite(value) && value >= 0)
    .slice(0, 20);
  if (!values.length) return;
  const max = Math.max(...values, 1);
  const slot = w / values.length;
  if (element.chart === "bar") {
    values.forEach((value, index) =>
      ctx.fillRect(
        index * slot + slot * 0.12,
        h * (1 - value / max),
        slot * 0.74,
        (h * value) / max
      )
    );
  } else if (element.chart === "line") {
    ctx.beginPath();
    values.forEach((value, index) => {
      const x = slot * (index + 0.5),
        y = h * (0.95 - (0.86 * value) / max);
      if (!index) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.lineWidth = Math.max(2, Math.min(w, h) * 0.035);
    ctx.stroke();
  } else if (element.chart === "progress") {
    ctx.save();
    ctx.globalAlpha *= 0.23;
    ctx.fillRect(0, h * 0.36, w, h * 0.28);
    ctx.restore();
    ctx.fillRect(0, h * 0.36, w * Math.min(values[0] / 100, 1), h * 0.28);
  } else {
    const radius = Math.min(w, h) * 0.38;
    ctx.lineWidth = radius * 0.35;
    ctx.save();
    ctx.globalAlpha *= 0.23;
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    ctx.beginPath();
    ctx.arc(
      w / 2,
      h / 2,
      radius,
      -Math.PI / 2,
      -Math.PI / 2 + Math.PI * 2 * Math.min(values[0] / 100, 1)
    );
    ctx.stroke();
  }
}
const icons = { check: "✓", spark: "✦", arrow: "→", code: "</>", book: "▤", chart: "▥" };

function elementPoints(element: Element, w: number, h: number) {
  return {
    x: (w * element.x) / 100,
    y: (h * element.y) / 100,
    w: (w * element.width) / 100,
    h: (h * element.height) / 100,
  };
}
export function elementInside(element: Element, w: number, h: number) {
  const placement = elementPoints(element, w, h);
  const radians = Math.abs((element.rotation * Math.PI) / 180);
  const xExtent =
    (placement.w * Math.abs(Math.cos(radians)) +
      placement.h * Math.abs(Math.sin(radians))) /
    2;
  const yExtent =
    (placement.w * Math.abs(Math.sin(radians)) +
      placement.h * Math.abs(Math.cos(radians))) /
    2;
  const x = placement.x + placement.w / 2,
    y = placement.y + placement.h / 2;
  return (
    x - xExtent >= -0.01 &&
    x + xExtent <= w + 0.01 &&
    y - yExtent >= -0.01 &&
    y + yExtent <= h + 0.01
  );
}

function paintElement(
  ctx: CanvasRenderingContext2D,
  element: Element,
  w: number,
  h: number
) {
  const placement = elementPoints(element, w, h);
  ctx.save();
  ctx.translate(placement.x + placement.w / 2, placement.y + placement.h / 2);
  ctx.rotate((element.rotation * Math.PI) / 180);
  ctx.translate(-placement.w / 2, -placement.h / 2);
  ctx.fillStyle = element.color;
  ctx.strokeStyle = element.color;
  ctx.globalAlpha = element.opacity / 100;
  let overflow = false;
  if (element.type === "shape") drawShape(ctx, element.shape, placement.w, placement.h);
  else if (element.type === "chart") drawChart(ctx, element, placement.w, placement.h);
  else {
    const text = element.type === "icon" ? icons[element.icon] : element.value;
    const font = element.type === "icon" ? "sans" : element.font;
    const size = Math.min(
      placement.h * 0.58,
      placement.w * (element.type === "label" ? 0.34 : 0.5)
    );
    overflow = paintText(
      ctx,
      text,
      0,
      0,
      { font, size, color: element.color, bold: true },
      { width: placement.w, bottom: placement.h, align: "center" }
    ).overflow;
  }
  ctx.restore();
  return overflow;
}

const codeWords =
  /("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`[^`]*`|\/\/.*|--.*|#.*|<\/?[a-z][\w-]*|\b(?:const|let|var|function|return|if|else|for|in|of|while|import|export|class|extends|new|async|await|def|from|as|print|select|where|join|insert|update|delete|public|static|void|interface|true|false|null|nil|None|package|func|type|range|case|echo|fi|then)\b|\b\d+(?:\.\d+)?\b)/gi;
function codeBlock(
  ctx: CanvasRenderingContext2D,
  slide: Slide,
  theme: Theme,
  bound: Box,
  unit: number,
  limit: number
) {
  const background = slide.codeDark ? BRAND_COLORS.lilac : BRAND_COLORS.lilac;
  const ink = slide.codeDark ? BRAND_COLORS.lilac : BRAND_COLORS.lilac;
  const accent = slide.codeDark ? BRAND_COLORS.lilac : BRAND_COLORS.lilac;
  const string = slide.codeDark ? BRAND_COLORS.lime : BRAND_COLORS.success;
  const comment = slide.codeDark ? BRAND_COLORS.lilac : BRAND_COLORS.lilac;
  const pad = 19 * unit;
  const size = (27 * unit * slide.codeSize) / 100;
  const rawLines = slide.code.replace(/\t/g, " ".repeat(slide.tabWidth)).split("\n");
  const highlights = new Set(slide.highlighted.split(/[,\s]+/).map(Number));
  const innerWidth = bound.w - 2 * pad;
  let y = bound.y + pad;
  const header = [slide.filename, slide.language === "plain" ? "" : slide.language]
    .filter(Boolean)
    .join("  ·  ");
  const rows = Math.min(rawLines.length, 180);
  const desired = 2 * pad + (header ? 1.65 * size : 0) + rows * size * 1.3;
  const allowed = Math.max(0, limit - bound.y);
  box(
    ctx,
    { ...bound, h: Math.min(allowed, desired + size * 2) },
    background,
    theme.radius * unit
  );
  if (header)
    y =
      paintText(
        ctx,
        header,
        bound.x + pad,
        y,
        { font: "mono", size: size * 0.81, color: comment },
        { width: innerWidth, bottom: limit }
      ).y +
      size * 0.48;
  let overflow = rawLines.length > rows;
  for (let i = 0; i < rows; i++) {
    const line = rawLines[i];
    const style = { font: "mono" as const, size, color: ink };
    const tokens = slide.lineNumbers
      ? [{ ...style, value: `${i + 1}   `, color: comment }]
      : [];
    let cursor = 0;
    if (slide.language !== "plain") {
      for (const { 0: token, index } of line.matchAll(codeWords)) {
        if (index > cursor) tokens.push({ ...style, value: line.slice(cursor, index) });
        const tokenColor = /^["'`]/.test(token)
          ? string
          : /^(?:\/\/|#|--)/.test(token)
            ? comment
            : accent;
        tokens.push({ ...style, value: token, color: tokenColor });
        cursor = index + token.length;
      }
    }
    if (cursor < line.length) tokens.push({ ...style, value: line.slice(cursor) });
    if (highlights.has(i + 1))
      box(
        ctx,
        { x: bound.x + pad * 0.48, y, w: bound.w - pad * 0.96, h: size * 1.13 },
        slide.codeDark ? BRAND_COLORS.lilac : BRAND_COLORS.lilac,
        4 * unit
      );
    if (!slide.codeWrap) {
      ctx.font = `${size}px "JetBrains Mono", monospace`;
      if (ctx.measureText(tokens.map((token) => token.value).join("")).width > innerWidth)
        overflow = true;
    }
    const result = paintRuns(
      ctx,
      [tokens],
      bound.x + pad,
      y,
      {
        width: innerWidth,
        bottom: limit - pad,
        lineHeight: 1.3,
        preserveWhitespace: true,
      },
      size
    );
    y = result.y;
    if (result.overflow) {
      overflow = true;
      break;
    }
  }
  return { y: y + pad, overflow };
}

export function renderSlide(
  canvas: HTMLCanvasElement,
  project: Project,
  slide: Slide,
  position: number,
  total: number,
  scale: number,
  bitmaps: Bitmaps
) {
  const w = project.width,
    h = project.height;
  canvas.width = Math.round(w * scale);
  canvas.height = Math.round(h * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("render");
  ctx.scale(canvas.width / w, canvas.height / h);
  ctx.imageSmoothingQuality = "high";
  const theme = { ...project.theme, ...slide.override };
  const unit = Math.min(w, h) / 1080;
  const margin = (Math.min(w, h) * theme.spacing) / 100;
  const wide = w / h >= 1.2;
  const width = w - margin * 2;
  const footer = project.brand.footer && !slide.hideFooter;
  const base = (unit * theme.scale) / 100;
  const bottom = h - margin - (footer ? 58 * unit : 0);
  const titleSize =
    (slide.layout === "cover" ? 83 : slide.layout === "quote" ? 46 : 59) * base;
  const bodySize = (slide.layout === "quote" ? 58 : 39) * base;
  const lineHeight = theme.lineHeight / 100;
  let overflow = false;
  let y =
    slide.layout === "cover"
      ? Math.max(margin, h * (wide ? 0.2 : 0.26))
      : margin + 25 * unit;
  const layout = slide.layout;
  const images = [bitmaps.image, bitmaps.secondImage].filter((image) => image !== null);
  const hasSideImage =
    images.length > 0 &&
    (slide.imagePosition === "side" || (wide && slide.imagePosition === "bottom"));
  const fullImage = images.length > 0 && slide.imagePosition === "full";
  const textWidth = hasSideImage ? width * 0.55 : width;

  box(ctx, { x: 0, y: 0, w, h }, theme.background);
  motif(ctx, theme, w, h, unit, slide);
  if (fullImage && images[0]) {
    cropped(
      ctx,
      images[0],
      { x: 0, y: 0, w, h },
      slide.cropX,
      slide.cropY,
      0,
      slide.imageOpacity
    );
    ctx.globalAlpha = 0.84;
    box(
      ctx,
      { x: margin * 0.65, y: margin * 0.65, w: w - margin * 1.3, h: h - margin * 1.3 },
      theme.background,
      theme.radius * unit
    );
    ctx.globalAlpha = 1;
  }
  const imageHeight = fullImage
    ? images.length > 1
      ? h * 0.2
      : 0
    : hasSideImage || !images.length
      ? 0
      : h * 0.25;
  const textBottom = bottom - imageHeight - (imageHeight ? margin * 0.25 : 0);
  const line = (
    value: string,
    size: number,
    bold = false,
    color = theme.text,
    font = bold ? theme.font : theme.bodyFont
  ) => {
    if (!value.trim()) return;
    const result = paintText(
      ctx,
      value,
      margin,
      y,
      { size, font, color, bold, tracking: theme.tracking * unit * 0.18 },
      {
        width: textWidth,
        bottom: textBottom,
        align: slide.align,
        lineHeight,
        highlight: theme.primary,
      }
    );
    overflow ||= result.overflow;
    y = result.y + size * 0.25;
  };

  if (layout === "numbered")
    line(
      String(position).padStart(2, "0"),
      78 * base,
      true,
      contrastText(theme.accent, theme.background)
    );
  if (layout === "quote")
    line("“", 100 * base, true, contrastText(theme.accent, theme.background), "serif");
  const title = slide.title.trim() || (layout === "cover" ? project.title.trim() : "");
  line(title, titleSize, true);
  if (layout !== "quote") line(slide.subtitle, bodySize * 0.79);
  if (layout === "stat")
    line(slide.emphasis, 115 * base, true, contrastText(theme.accent, theme.background));
  else line(slide.emphasis, bodySize * 0.85, true);

  if (layout === "comparison" && slide.body.includes("\n\n")) {
    const divider = slide.body.indexOf("\n\n");
    const sections = [slide.body.slice(0, divider), slide.body.slice(divider + 2)];
    const gap = 22 * unit;
    const stack = w / h < 0.72;
    const columnWidth = stack ? textWidth : (textWidth - gap) / 2;
    const available = Math.max(0, textBottom - y);
    const cardHeight = stack ? (available - gap) / 2 : available;
    const padding = 21 * unit;
    sections.forEach((value, index) => {
      const x = margin + (stack ? 0 : index * (columnWidth + gap));
      const top = y + (stack ? index * (cardHeight + gap) : 0);
      const color = index ? theme.secondary : theme.primary;
      if (cardHeight < padding * 2) {
        overflow = true;
        return;
      }
      box(
        ctx,
        { x, y: top, w: columnWidth, h: cardHeight },
        color,
        theme.radius * unit,
        theme.border,
        theme.stroke * unit
      );
      const result = paintText(
        ctx,
        value,
        x + padding,
        top + padding,
        { size: bodySize * 0.87, font: theme.bodyFont, color: inkOn(color) },
        {
          width: columnWidth - 2 * padding,
          bottom: top + cardHeight - padding,
          lineHeight,
        }
      );
      overflow ||= result.overflow;
    });
    y = textBottom;
  } else if (["bullets", "checklist", "process"].includes(layout)) {
    const rows = slide.body.split("\n").filter((row) => row.trim());
    rows.forEach((row, index) => {
      const clean = row.replace(/^\s*(?:[-*+]\s+|\d+[.)]\s+|\[[ xX]\]\s+)/, "");
      line(
        `${layout === "process" ? `${index + 1} →` : layout === "checklist" ? "✓" : "•"}   ${clean}`,
        bodySize
      );
    });
  } else
    line(
      slide.body,
      bodySize,
      false,
      theme.text,
      layout === "quote" ? "serif" : theme.bodyFont
    );
  if (layout === "quote") line(slide.subtitle, bodySize * 0.58, true);
  if (slide.code.trim()) {
    const result = codeBlock(
      ctx,
      slide,
      theme,
      { x: margin, y, w: textWidth, h: 0 },
      unit,
      textBottom
    );
    overflow ||= result.overflow;
    y = result.y;
  }
  line(slide.cta, bodySize * 0.9, true, contrastText(theme.accent, theme.background));

  const aside = hasSideImage
    ? {
        x: margin + width * 0.6,
        y: Math.max(margin, h * 0.2),
        w: width * 0.4,
        h: Math.max(1, bottom - Math.max(margin, h * 0.2)),
      }
    : { x: margin, y: bottom - imageHeight, w: width, h: imageHeight };
  const shown = fullImage ? images.slice(1) : images;
  if (shown.length && aside.h > 0) {
    const gap = 17 * unit;
    const imageWidth = (aside.w - (shown.length - 1) * gap) / shown.length;
    shown.forEach((image, index) =>
      cropped(
        ctx,
        image,
        { ...aside, x: aside.x + index * (imageWidth + gap), w: imageWidth },
        slide.cropX,
        slide.cropY,
        slide.imageRadius * unit,
        slide.imageOpacity
      )
    );
  }

  for (const element of slide.elements) {
    const elementOverflow = paintElement(ctx, element, w, h);
    overflow ||= elementOverflow;
  }

  if (footer) {
    const y = h - margin - 34 * unit,
      size = 22 * unit;
    box(
      ctx,
      { x: margin, y: y - 14 * unit, w: width, h: Math.max(1, theme.stroke * unit) },
      theme.border
    );
    let left = margin;
    for (const picture of [bitmaps.photo, bitmaps.logo]) {
      if (!picture) continue;
      cropped(
        ctx,
        picture,
        { x: left, y: y - 1 * unit, w: 30 * unit, h: 30 * unit },
        50,
        50,
        picture === bitmaps.photo ? 15 * unit : 4 * unit
      );
      left += 38 * unit;
    }
    const attribution = [
      project.brand.author || project.brand.name,
      project.brand.role,
      project.brand.handle || project.brand.site,
    ]
      .filter(Boolean)
      .join(" · ");
    const footerText = paintText(
      ctx,
      attribution,
      left,
      y,
      { size, font: theme.bodyFont, color: theme.text },
      {
        width: w - margin - left - (project.brand.numbers ? 135 * unit : 0),
        bottom: h - margin + 8 * unit,
      }
    );
    overflow ||= footerText.overflow;
    if (project.brand.numbers)
      paintText(
        ctx,
        `${position} / ${total}`,
        w - margin - 127 * unit,
        y,
        { size, font: "mono", color: theme.text },
        { width: 127 * unit, align: "right" }
      );
    if (project.brand.progress)
      box(
        ctx,
        { x: margin, y: y + 35 * unit, w: width * (position / total), h: 4 * unit },
        theme.accent
      );
  }
  return { overflow, lowContrast: contrast(theme.text, theme.background) < 4.5 };
}

function contrastText(value: string, background: string) {
  return contrast(value, background) < 3 ? inkOn(background) : value;
}
