import type {
  PptxCompatibilityFeatureFlags,
  PptxDimensions,
  PptxInspectionResult,
  PptxSlideInfo,
} from "../types/index.ts";
import type { PptxEntryMap } from "./archive.ts";
import { REL_TYPES, readPartRels, resolveOoxmlTarget } from "./relationships.ts";
import {
  collectTagText,
  decodeXmlBytes,
  findElement,
  getAttr,
  getNodeChildren,
  getNodeTagName,
  parseXmlOrdered,
  type OrderedXmlNode,
} from "./xml.ts";

const EMU_PER_INCH = 914_400;

function computeAspectLabel(cx: number, cy: number): string {
  if (!cx || !cy) return "Unknown";
  const ratio = cx / cy;
  if (Math.abs(ratio - 16 / 9) < 0.03) return "16:9 Widescreen";
  if (Math.abs(ratio - 16 / 10) < 0.03) return "16:10";
  if (Math.abs(ratio - 4 / 3) < 0.03) return "4:3 Standard";
  return `${(cx / EMU_PER_INCH).toFixed(2)}×${(cy / EMU_PER_INCH).toFixed(2)} in`;
}

export function extractSlideTextInfo(slideXmlBytes: Uint8Array): {
  title: string;
  excerpt: string;
  hasAnimations: boolean;
} {
  const xml = decodeXmlBytes(slideXmlBytes);
  const nodes = parseXmlOrdered(xml);
  const sld = findElement(nodes, "p:sld");
  let title = "";
  const allTexts: string[] = [];
  let hasAnimations = false;

  if (sld) {
    const sldChildren = getNodeChildren(sld, "p:sld");
    hasAnimations = sldChildren.some((c) => getNodeTagName(c) === "p:timing");

    const cSld = findElement(sldChildren, "p:cSld");
    const spTree = cSld
      ? findElement(getNodeChildren(cSld, "p:cSld"), "p:spTree")
      : undefined;

    if (spTree) {
      for (const node of getNodeChildren(spTree, "p:spTree")) {
        const tag = getNodeTagName(node);
        if (!tag) continue;
        const texts = collectTagText([node], "a:t")
          .map((t) => t.trim())
          .filter(Boolean);
        if (texts.length === 0) continue;

        const joined = texts.join(" ");
        allTexts.push(joined);

        if (!title && tag === "p:sp") {
          const spChildren = getNodeChildren(node, "p:sp");
          const nvSpPr = findElement(spChildren, "p:nvSpPr");
          const nvPr = nvSpPr
            ? findElement(getNodeChildren(nvSpPr, "p:nvSpPr"), "p:nvPr")
            : undefined;
          const ph = nvPr
            ? findElement(getNodeChildren(nvPr, "p:nvPr"), "p:ph")
            : undefined;
          const phType = ph ? getAttr(ph, "type") : undefined;
          if (phType === "title" || phType === "ctrTitle") {
            title = joined;
          }
        }
      }
    }
  }

  if (!title && allTexts.length > 0) {
    title = allTexts[0];
  }

  const combined = allTexts.join(" • ");
  const excerpt =
    combined.length > 140 ? `${combined.slice(0, 137).trimEnd()}...` : combined;

  return {
    title: title.slice(0, 90),
    excerpt,
    hasAnimations,
  };
}

export function readPresentationDimensions(
  presentationNodes: OrderedXmlNode[]
): PptxDimensions {
  const pres = findElement(presentationNodes, "p:presentation");
  const sldSz = pres
    ? findElement(getNodeChildren(pres, "p:presentation"), "p:sldSz")
    : undefined;

  const cx = Number(sldSz ? getAttr(sldSz, "cx") : 0) || 12_192_000; // default 16:9 if omitted
  const cy = Number(sldSz ? getAttr(sldSz, "cy") : 0) || 6_858_000;

  return {
    cx,
    cy,
    widthInches: Number((cx / EMU_PER_INCH).toFixed(2)),
    heightInches: Number((cy / EMU_PER_INCH).toFixed(2)),
    aspectLabel: computeAspectLabel(cx, cy),
  };
}

export function inspectPptxEntries(
  entries: PptxEntryMap,
  fileName: string,
  fileSize: number
): PptxInspectionResult {
  const presBytes = entries.get("ppt/presentation.xml");
  if (!presBytes) {
    throw new Error("Missing ppt/presentation.xml inside presentation.");
  }

  const presNodes = parseXmlOrdered(decodeXmlBytes(presBytes));
  const pres = findElement(presNodes, "p:presentation");
  if (!pres) {
    throw new Error("Invalid ppt/presentation.xml root element.");
  }

  const dimensions = readPresentationDimensions(presNodes);
  const presChildren = getNodeChildren(pres, "p:presentation");
  const presRels = readPartRels(entries, "ppt/presentation.xml");
  const relMap = new Map(presRels.map((r) => [r.id, r]));

  const sldMasterIdLst = findElement(presChildren, "p:sldMasterIdLst");
  const masterCount = sldMasterIdLst
    ? getNodeChildren(sldMasterIdLst, "p:sldMasterIdLst").filter(
        (n) => getNodeTagName(n) === "p:sldMasterId"
      ).length
    : 0;

  const sldIdLst = findElement(presChildren, "p:sldIdLst");
  const slideRefs: Array<{ slideId: string; relId: string; partPath: string }> = [];

  if (sldIdLst) {
    for (const item of getNodeChildren(sldIdLst, "p:sldIdLst")) {
      if (getNodeTagName(item) !== "p:sldId") continue;
      const slideId = getAttr(item, "id") ?? "";
      const relId = getAttr(item, "r:id") ?? "";
      const rel = relMap.get(relId);
      if (!rel) continue;
      const resolved = resolveOoxmlTarget(
        "ppt/presentation.xml",
        rel.target,
        rel.targetMode
      );
      if (resolved && entries.has(resolved)) {
        slideRefs.push({ slideId, relId, partPath: resolved });
      }
    }
  }

  let anyCharts = false;
  let anyMedia = false;
  let anyAnimations = false;

  const slides: PptxSlideInfo[] = slideRefs.map((ref, idx) => {
    const slideBytes = entries.get(ref.partPath)!;
    const { title, excerpt, hasAnimations } = extractSlideTextInfo(slideBytes);
    const rels = readPartRels(entries, ref.partPath);

    const hasNotes = rels.some((r) => r.type === REL_TYPES.notesSlide);
    const hasCharts = rels.some((r) => r.type === REL_TYPES.chart);
    const hasMedia = rels.some(
      (r) =>
        r.type === REL_TYPES.audio ||
        r.type === REL_TYPES.video ||
        r.type === REL_TYPES.media
    );
    const hasHyperlinks = rels.some((r) => r.type === REL_TYPES.hyperlink);

    if (hasCharts) anyCharts = true;
    if (hasMedia) anyMedia = true;
    if (hasAnimations) anyAnimations = true;

    return {
      index: idx + 1,
      partPath: ref.partPath,
      slideId: ref.slideId,
      relId: ref.relId,
      title: title || `Slide ${idx + 1}`,
      excerpt,
      hasNotes,
      hasMedia,
      hasCharts,
      hasAnimations,
      hasHyperlinks,
    };
  });

  const hasEmbeddedObjects = [...entries.keys()].some((k) =>
    k.startsWith("ppt/embeddings/")
  );
  const hasCustomXml = [...entries.keys()].some((k) => k.startsWith("customXml/"));

  const features: PptxCompatibilityFeatureFlags = {
    hasCharts: anyCharts,
    hasMedia: anyMedia,
    hasAnimations: anyAnimations,
    hasEmbeddedObjects,
    hasCustomXml,
    hasMultipleMasters: masterCount > 1,
    masterCount,
  };

  const warnings: string[] = [];
  if (slides.length === 0) {
    warnings.push("This presentation contains 0 slides.");
  }
  if (anyCharts) {
    warnings.push("The merged file will retain the charts and their linked workbooks.");
  }
  if (anyMedia) {
    warnings.push("Large embedded media files can increase memory usage during merging.");
  }

  return {
    fileName,
    fileSize,
    slideCount: slides.length,
    dimensions,
    slides,
    features,
    warnings,
  };
}
