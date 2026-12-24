import type { PDFPageProxy } from "pdfjs-dist";

export interface RawTextItem {
  str: string;
  x: number;
  y: number; // baseline Y in upright bottom-left viewport space
  width: number;
  height: number;
  fontName: string;
  resolvedFont: string;
  fontSize: number;
  isBold: boolean;
  isItalic: boolean;
  isMonospace: boolean;
  isRotated?: boolean;
}

export interface RawAnnotation {
  subtype: string;
  url?: string;
  rect?: [number, number, number, number];
}

export interface VectorRule {
  x: number;
  y: number; // bottom Y (min)
  right: number;
  top: number; // top Y (max)
  orientation: "h" | "v";
}

export interface VisualAssetRegion {
  id: string;
  pageNumber: number;
  kind: "image" | "chart";
  x: number;
  y: number; // bottom Y
  top: number; // top Y
  width: number;
  height: number;
  coverageRatio: number;
}

export interface ExtractedAsset {
  id: string;
  pageNumber: number;
  filename: string; // e.g. "assets/page-1-fig-1.png"
  alt: string;
  caption?: string;
  mime: "image/png";
  bytes: Uint8Array;
  width: number;
  height: number;
  topY: number;
  ocrText?: string;
  ocrConfidence?: number | null;
}

export type PageClassification = "native" | "scanned" | "mixed" | "empty";

export interface ParsedPageGeometry {
  pageNumber: number;
  width: number;
  height: number;
  items: RawTextItem[];
  annotations: RawAnnotation[];
  rules: VectorRule[];
  visuals: VisualAssetRegion[];
  classification: PageClassification;
  imageCoverage: number;
}

export function isFontBold(fontName: string): boolean {
  return /bold|black|heavy|semibold|demibold|medium(?!.*regular)|\b[a-z]+b\b|-b$/i.test(
    fontName
  );
}

export function isFontItalic(fontName: string): boolean {
  return /italic|oblique|slanted/i.test(fontName);
}

export function isFontMonospace(fontName: string): boolean {
  return /courier|consolas|monaco|menlo|inconsolata|monospace|fira[- ]?code|source[- ]?code|dejavusansmono|liberationmono|robotomono|jetbrains/i.test(
    fontName
  );
}

function resolveFontInfo(
  fontName: string,
  styles: Record<string, { fontFamily?: string } | undefined>,
  commonObjs?: PDFPageProxy["commonObjs"]
): { resolved: string; bold: boolean; italic: boolean; mono: boolean } {
  const styleFamily = styles[fontName]?.fontFamily ?? "";
  let realName = fontName;
  if (commonObjs && fontName) {
    try {
      if (commonObjs.has(fontName)) {
        const fontObj = commonObjs.get(fontName) as { name?: string } | undefined;
        if (fontObj?.name) realName = fontObj.name;
      }
    } catch {
      // Fall back to internal fontName & styleFamily.
    }
  }
  const combined = `${realName} ${fontName} ${styleFamily}`;
  const isMono = isFontMonospace(combined) || /^\s*monospace\s*$/i.test(styleFamily);
  return {
    resolved: realName || styleFamily || fontName,
    bold: isFontBold(realName) || isFontBold(fontName),
    italic: isFontItalic(realName) || isFontItalic(fontName),
    mono: isMono,
  };
}

function multiplyMatrices(m1: number[], m2: number[]): number[] {
  return [
    m1[0] * m2[0] + m1[2] * m2[1],
    m1[1] * m2[0] + m1[3] * m2[1],
    m1[0] * m2[2] + m1[2] * m2[3],
    m1[1] * m2[2] + m1[3] * m2[3],
    m1[0] * m2[4] + m1[2] * m2[5] + m1[4],
    m1[1] * m2[4] + m1[3] * m2[5] + m1[5],
  ];
}

function transformRect(
  x: number,
  y: number,
  w: number,
  h: number,
  ctm: number[]
): { x: number; y: number; right: number; top: number; width: number; height: number } {
  const pts = [
    [x, y],
    [x + w, y],
    [x, y + h],
    [x + w, y + h],
  ].map(([px, py]) => [
    ctm[0] * px + ctm[2] * py + ctm[4],
    ctm[1] * px + ctm[3] * py + ctm[5],
  ]);
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  return {
    x: minX,
    y: minY,
    right: maxX,
    top: maxY,
    width: Math.max(0, maxX - minX),
    height: Math.max(0, maxY - minY),
  };
}

function unionRects(rects: { x: number; y: number; right: number; top: number }[]) {
  const x = Math.min(...rects.map((r) => r.x));
  const y = Math.min(...rects.map((r) => r.y));
  const right = Math.max(...rects.map((r) => r.right));
  const top = Math.max(...rects.map((r) => r.top));
  return { x, y, right, top, width: right - x, height: top - y };
}

function parseRectOps(
  ops: number[] | undefined,
  args: number[] | undefined
): { x: number; y: number; w: number; h: number }[] {
  const out: { x: number; y: number; w: number; h: number }[] = [];
  if (!ops || !args) return out;
  let ai = 0;
  let lastX = 0;
  let lastY = 0;
  for (const op of ops) {
    // PDF.js path ops constants: moveTo=13, lineTo=14, curveTo=15, curveTo2=16, curveTo3=17, closePath=18, rectangle=19
    if (op === 13) {
      lastX = args[ai++];
      lastY = args[ai++];
    } else if (op === 14) {
      const nx = args[ai++];
      const ny = args[ai++];
      const dx = Math.abs(nx - lastX);
      const dy = Math.abs(ny - lastY);
      if ((dy < 1.5 && dx >= 12) || (dx < 1.5 && dy >= 12)) {
        out.push({
          x: Math.min(lastX, nx),
          y: Math.min(lastY, ny),
          w: Math.max(dx, 0.5),
          h: Math.max(dy, 0.5),
        });
      }
      lastX = nx;
      lastY = ny;
    } else if (op === 15) {
      ai += 6;
    } else if (op === 16 || op === 17) {
      ai += 4;
    } else if (op === 18) {
      // closePath
    } else if (op === 19) {
      const rx = args[ai++];
      const ry = args[ai++];
      const rw = args[ai++];
      const rh = args[ai++];
      out.push({ x: rx, y: ry, w: rw, h: rh });
    }
  }
  return out;
}

function normalizePdfText(str: string): string {
  return str
    .replace(/\ufb00/g, "ff")
    .replace(/\ufb01/g, "fi")
    .replace(/\ufb02/g, "fl")
    .replace(/\ufb03/g, "ffi")
    .replace(/\ufb04/g, "ffl")
    .replace(/\ufb05/g, "st")
    .replace(/\ufb06/g, "st")
    .replace(/¨ı/g, "ï")
    .replace(/¨a/g, "ä")
    .replace(/¨o/g, "ö")
    .replace(/¨u/g, "ü")
    .replace(/¨e/g, "ë");
}

function toUprightPoint(
  px: number,
  py: number,
  vpTransform: number[],
  vpHeight: number
): { x: number; y: number } {
  const vx = vpTransform[0] * px + vpTransform[2] * py + vpTransform[4];
  const vy = vpTransform[1] * px + vpTransform[3] * py + vpTransform[5];
  return { x: vx, y: vpHeight - vy };
}

function toUprightRect(
  x: number,
  y: number,
  right: number,
  top: number,
  vpTransform: number[],
  vpHeight: number
): { x: number; y: number; right: number; top: number; width: number; height: number } {
  const p1 = toUprightPoint(x, y, vpTransform, vpHeight);
  const p2 = toUprightPoint(right, top, vpTransform, vpHeight);
  const minX = Math.min(p1.x, p2.x);
  const maxX = Math.max(p1.x, p2.x);
  const minY = Math.min(p1.y, p2.y);
  const maxY = Math.max(p1.y, p2.y);
  return {
    x: minX,
    y: minY,
    right: maxX,
    top: maxY,
    width: Math.max(0, maxX - minX),
    height: Math.max(0, maxY - minY),
  };
}

export async function extractPageGeometry(
  page: PDFPageProxy,
  opsEnum: Record<string, number>
): Promise<ParsedPageGeometry> {
  const viewport = page.getViewport({ scale: 1 });
  const vpTransform = viewport.transform;
  const isPageRotated = (page.rotate || 0) % 360 !== 0;
  const pageArea = Math.max(1, viewport.width * viewport.height);

  const [textContent, rawAnnotations, opList] = await Promise.all([
    page.getTextContent(),
    page.getAnnotations().catch(() => []),
    page.getOperatorList().catch(() => ({ fnArray: [], argsArray: [] })),
  ]);

  const styles = (textContent.styles ?? {}) as Record<
    string,
    { fontFamily?: string } | undefined
  >;

  const items: RawTextItem[] = [];
  for (const raw of textContent.items) {
    if (!("str" in raw)) continue;
    const str = normalizePdfText(raw.str);
    if (!str) continue;
    const transform = raw.transform;
    const effective = multiplyMatrices(vpTransform, transform);
    const isRotated = Math.abs(effective[1]) > Math.abs(effective[0]) * 1.5;
    const pt = isPageRotated
      ? toUprightPoint(transform[4] || 0, transform[5] || 0, vpTransform, viewport.height)
      : { x: transform[4] || 0, y: transform[5] || 0 };
    const fontSize = Math.hypot(transform[0] || 0, transform[1] || 0) || raw.height || 11;
    const fontName = raw.fontName || "";
    const fontInfo = resolveFontInfo(fontName, styles, page.commonObjs);
    items.push({
      str,
      x: pt.x,
      y: pt.y,
      width: raw.width || 0,
      height: raw.height || fontSize,
      fontName,
      resolvedFont: fontInfo.resolved,
      fontSize,
      isBold: fontInfo.bold,
      isItalic: fontInfo.italic,
      isMonospace: fontInfo.mono,
      isRotated,
    });
  }

  const normalizedAnnotations: RawAnnotation[] = (
    (rawAnnotations ?? []) as unknown as RawAnnotation[]
  ).map((ann) => {
    if (!isPageRotated || !ann.rect) return ann;
    const r = toUprightRect(
      Math.min(ann.rect[0], ann.rect[2]),
      Math.min(ann.rect[1], ann.rect[3]),
      Math.max(ann.rect[0], ann.rect[2]),
      Math.max(ann.rect[1], ann.rect[3]),
      vpTransform,
      viewport.height
    );
    return { ...ann, rect: [r.x, r.y, r.right, r.top] };
  });

  const rules: VectorRule[] = [];
  const visuals: VisualAssetRegion[] = [];
  const chartRects: { x: number; y: number; right: number; top: number }[] = [];
  let imageAreaSum = 0;

  let ctm = [1, 0, 0, 1, 0, 0];
  const stack: number[][] = [];
  const pendingRects: {
    x: number;
    y: number;
    right: number;
    top: number;
    width: number;
    height: number;
  }[] = [];

  for (let i = 0; i < opList.fnArray.length; i++) {
    const fn = opList.fnArray[i];
    const args = opList.argsArray[i];

    if (fn === opsEnum.save) {
      stack.push([...ctm]);
    } else if (fn === opsEnum.restore) {
      if (stack.length) ctm = stack.pop()!;
    } else if (fn === opsEnum.paintFormXObjectBegin) {
      stack.push([...ctm]);
      const mat = Array.isArray(args) ? (args[0] as ArrayLike<number> | null) : null;
      if (mat && typeof mat.length === "number" && mat.length >= 6) {
        ctm = multiplyMatrices(ctm, Array.from(mat));
      }
    } else if (fn === opsEnum.paintFormXObjectEnd) {
      if (stack.length) ctm = stack.pop()!;
    } else if (fn === opsEnum.transform && Array.isArray(args) && args.length >= 6) {
      ctm = multiplyMatrices(ctm, args as number[]);
    } else if (fn === opsEnum.constructPath && Array.isArray(args)) {
      const recordRect = (
        r: {
          x: number;
          y: number;
          right: number;
          top: number;
          width: number;
          height: number;
        },
        paintOp: number
      ) => {
        if (paintOp === opsEnum.endPath) return;
        if (r.width >= 12 && r.height <= 2.6) {
          rules.push({ x: r.x, y: r.y, right: r.right, top: r.top, orientation: "h" });
        } else if (r.height >= 12 && r.width <= 2.6) {
          rules.push({ x: r.x, y: r.y, right: r.right, top: r.top, orientation: "v" });
        } else if (
          r.width >= 16 &&
          r.height >= 16 &&
          r.width < viewport.width * 0.92 &&
          r.height < viewport.height * 0.92
        ) {
          chartRects.push(r);
        }
      };

      // pdfjs-dist v6.4+: args = [paintOp, [Float32Array drawOps], Float32Array(4) minMax]
      const minMax = args[2] as ArrayLike<number> | undefined;
      if (
        typeof args[0] === "number" &&
        minMax &&
        typeof minMax.length === "number" &&
        minMax.length >= 4 &&
        Number.isFinite(minMax[0]) &&
        Number.isFinite(minMax[1]) &&
        Number.isFinite(minMax[2]) &&
        Number.isFinite(minMax[3])
      ) {
        const lx = minMax[0];
        const ly = minMax[1];
        const lw = minMax[2] - minMax[0];
        const lh = minMax[3] - minMax[1];
        recordRect(transformRect(lx, ly, lw, lh, ctm), args[0]);
        continue;
      }

      // Legacy pdfjs-dist: args = [ops[], coords[]]
      let pathOps: number[] | undefined;
      let pathCoords: number[] | undefined;
      if (Array.isArray(args[0])) {
        pathOps = args[0] as number[];
        pathCoords = Array.isArray(args[1]) ? (args[1] as number[]) : undefined;
      } else if (typeof args[0] === "number" && Array.isArray(args[1])) {
        const single = args[1] as number[];
        const sub = parseRectOps([args[0]], single);
        for (const r of sub) {
          pendingRects.push(transformRect(r.x, r.y, r.w, r.h, ctm));
        }
        continue;
      } else if (args[1] instanceof Float32Array || Array.isArray(args[1])) {
        const opsLike = args[0] as ArrayLike<number> | null;
        const coordsLike = args[1] as ArrayLike<number> | null;
        if (opsLike && coordsLike && typeof opsLike.length === "number") {
          const opsArr = Array.from(opsLike);
          const coordsArr = Array.from(coordsLike);
          const sub = parseRectOps(opsArr, coordsArr);
          for (const r of sub) {
            pendingRects.push(transformRect(r.x, r.y, r.w, r.h, ctm));
          }
          continue;
        }
      }
      if (pathOps && pathCoords) {
        const sub = parseRectOps(pathOps, pathCoords);
        for (const r of sub) {
          pendingRects.push(transformRect(r.x, r.y, r.w, r.h, ctm));
        }
      }
    } else if (fn === opsEnum.rectangle && Array.isArray(args) && args.length >= 4) {
      pendingRects.push(transformRect(args[0], args[1], args[2], args[3], ctm));
    } else if (
      fn === opsEnum.fill ||
      fn === opsEnum.eoFill ||
      fn === opsEnum.stroke ||
      fn === opsEnum.closeStroke ||
      fn === opsEnum.fillStroke ||
      fn === opsEnum.eoFillStroke ||
      fn === opsEnum.endPath
    ) {
      if (fn !== opsEnum.endPath) {
        for (const r of pendingRects) {
          if (r.width >= 12 && r.height <= 2.6) {
            rules.push({ x: r.x, y: r.y, right: r.right, top: r.top, orientation: "h" });
          } else if (r.height >= 12 && r.width <= 2.6) {
            rules.push({ x: r.x, y: r.y, right: r.right, top: r.top, orientation: "v" });
          } else if (
            r.width >= 16 &&
            r.height >= 16 &&
            r.width < viewport.width * 0.92 &&
            r.height < viewport.height * 0.92
          ) {
            // Candidate graphic/chart bar or diagram box
            chartRects.push(r);
          }
        }
      }
      pendingRects.length = 0;
    } else if (
      fn === opsEnum.paintImageXObject ||
      fn === opsEnum.paintInlineImageXObject
    ) {
      const r = transformRect(0, 0, 1, 1, ctm);
      if (r.width >= 20 && r.height >= 20) {
        const cov = Math.min(1, (r.width * r.height) / pageArea);
        imageAreaSum += r.width * r.height;
        visuals.push({
          id: `p${page.pageNumber}-img-${visuals.length + 1}`,
          pageNumber: page.pageNumber,
          kind: "image",
          x: r.x,
          y: r.y,
          top: r.top,
          width: r.width,
          height: r.height,
          coverageRatio: cov,
        });
      }
    }
  }

  // Group nearby chart rectangles (e.g. bar charts) into a single visual asset region.
  if (chartRects.length >= 2) {
    const groups: { x: number; y: number; right: number; top: number }[][] = [];
    for (const rect of chartRects) {
      const match = groups.find((grp) => {
        const box = unionRects(grp);
        return !(
          rect.right < box.x - 45 ||
          rect.x > box.right + 45 ||
          rect.top < box.y - 45 ||
          rect.y > box.top + 45
        );
      });
      if (match) match.push(rect);
      else groups.push([rect]);
    }
    for (const grp of groups) {
      if (grp.length < 2) continue;
      const box = unionRects(grp);
      if (box.width >= 60 && box.height >= 40) {
        visuals.push({
          id: `p${page.pageNumber}-chart-${visuals.length + 1}`,
          pageNumber: page.pageNumber,
          kind: "chart",
          x: box.x,
          y: box.y,
          top: box.top,
          width: box.width,
          height: box.height,
          coverageRatio: Math.min(1, (box.width * box.height) / pageArea),
        });
      }
    }
  }

  // Classify page for selective OCR.
  const nonEmptyChars = items
    .map((it) => it.str.trim())
    .join("")
    .replace(/\s+/g, "").length;
  const imageCoverage = Math.min(1, imageAreaSum / pageArea);
  let classification: PageClassification;
  if (nonEmptyChars === 0 && visuals.length === 0) {
    classification = "empty";
  } else if (nonEmptyChars < 12 && imageCoverage >= 0.25) {
    classification = "scanned";
  } else if (nonEmptyChars >= 12 && imageCoverage >= 0.45) {
    classification = "mixed";
  } else if (nonEmptyChars === 0 && imageCoverage > 0.05) {
    classification = "scanned";
  } else {
    classification = "native";
  }

  const finalRules = isPageRotated
    ? rules.map((r) => {
        const ur = toUprightRect(r.x, r.y, r.right, r.top, vpTransform, viewport.height);
        return {
          ...ur,
          orientation: ur.width >= ur.height ? ("h" as const) : ("v" as const),
        };
      })
    : rules;

  const finalVisuals = isPageRotated
    ? visuals.map((v) => {
        const uv = toUprightRect(
          v.x,
          v.y,
          v.x + v.width,
          v.top,
          vpTransform,
          viewport.height
        );
        return {
          ...v,
          x: uv.x,
          y: uv.y,
          top: uv.top,
          width: uv.width,
          height: uv.height,
        };
      })
    : visuals;

  return {
    pageNumber: page.pageNumber,
    width: viewport.width,
    height: viewport.height,
    items,
    annotations: normalizedAnnotations,
    rules: finalRules,
    visuals: finalVisuals,
    classification,
    imageCoverage,
  };
}

/**
 * Renders a visual region (embedded image or vector chart) from a PDF page into PNG bytes.
 * Browser-only (returns null in non-DOM environments).
 */
export async function renderVisualRegionPng(
  page: PDFPageProxy,
  region: VisualAssetRegion,
  padding = 8,
  backgroundColor?: string
): Promise<{ bytes: Uint8Array; width: number; height: number } | null> {
  if (typeof document === "undefined") return null;
  const bg =
    backgroundColor ?? (await import("@/lib/brand-colors")).EXPORT_COLORS.paperBg;
  const viewport1 = page.getViewport({ scale: 1 });
  const scale = Math.min(2, 1600 / Math.max(region.width, region.height, 1));
  const viewport = page.getViewport({ scale });

  const fullCanvas = document.createElement("canvas");
  const cropCanvas = document.createElement("canvas");
  try {
    fullCanvas.width = Math.ceil(viewport.width);
    fullCanvas.height = Math.ceil(viewport.height);
    const fullCtx = fullCanvas.getContext("2d");
    if (!fullCtx) return null;
    fullCtx.fillStyle = bg;
    fullCtx.fillRect(0, 0, fullCanvas.width, fullCanvas.height);

    await page.render({
      canvas: fullCanvas,
      canvasContext: fullCtx,
      viewport,
    }).promise;

    const sx = Math.max(0, Math.floor((region.x - padding) * scale));
    const sy = Math.max(0, Math.floor((viewport1.height - region.top - padding) * scale));
    const sw = Math.max(
      1,
      Math.min(fullCanvas.width - sx, Math.ceil((region.width + padding * 2) * scale))
    );
    const sh = Math.max(
      1,
      Math.min(fullCanvas.height - sy, Math.ceil((region.height + padding * 2) * scale))
    );

    cropCanvas.width = sw;
    cropCanvas.height = sh;
    const cropCtx = cropCanvas.getContext("2d");
    if (!cropCtx) return null;
    cropCtx.drawImage(fullCanvas, sx, sy, sw, sh, 0, 0, sw, sh);

    const blob = await new Promise<Blob | null>((resolve) =>
      cropCanvas.toBlob((b) => resolve(b), "image/png")
    );
    if (!blob) return null;
    return {
      bytes: new Uint8Array(await blob.arrayBuffer()),
      width: sw,
      height: sh,
    };
  } catch {
    return null;
  } finally {
    fullCanvas.width = fullCanvas.height = 0;
    cropCanvas.width = cropCanvas.height = 0;
  }
}
