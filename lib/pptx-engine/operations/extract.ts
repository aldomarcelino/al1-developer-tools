import type { PptxEntryMap } from "../core/archive.ts";
import { parseContentTypes, writeContentTypes } from "../core/content-types.ts";
import { collectTransitiveDependencies } from "../core/dependency-graph.ts";
import {
  REL_TYPES,
  allocateNextRId,
  getRelsPathForPart,
  makeRelativeOoxmlTarget,
  readPartRels,
  resolveOoxmlTarget,
  writePartRels,
  type OoxmlRelationship,
} from "../core/relationships.ts";
import {
  buildXmlOrdered,
  decodeXmlBytes,
  encodeXmlString,
  findElement,
  getAttr,
  getNodeChildren,
  getNodeTagName,
  parseXmlOrdered,
  setAttr,
  type OrderedXmlNode,
} from "../core/xml.ts";

/**
 * Extracts `selectedIndices` (1-based, in desired output order) from a parsed PPTX package.
 * Unselected slides and unreferenced slide-specific assets (notes, media, charts) are pruned,
 * while presentation-level masters, themes, and metadata remain intact.
 */
export function extractSlidesToEntries(
  sourceEntries: PptxEntryMap,
  selectedIndices: number[]
): PptxEntryMap {
  const presBytes = sourceEntries.get("ppt/presentation.xml");
  if (!presBytes) {
    throw new Error("Missing ppt/presentation.xml.");
  }

  const presNodes = parseXmlOrdered(decodeXmlBytes(presBytes));
  const pres = findElement(presNodes, "p:presentation");
  if (!pres) {
    throw new Error("Invalid ppt/presentation.xml.");
  }

  const presChildren = getNodeChildren(pres, "p:presentation");
  const presRels = readPartRels(sourceEntries, "ppt/presentation.xml");
  const relById = new Map(presRels.map((r) => [r.id, r]));

  const sldIdLst = findElement(presChildren, "p:sldIdLst");
  const sourceSlides: Array<{ slideId: string; relId: string; partPath: string }> = [];

  if (sldIdLst) {
    for (const node of getNodeChildren(sldIdLst, "p:sldIdLst")) {
      if (getNodeTagName(node) !== "p:sldId") continue;
      const slideId = getAttr(node, "id") ?? "";
      const relId = getAttr(node, "r:id") ?? "";
      const rel = relById.get(relId);
      if (!rel) continue;
      const target = resolveOoxmlTarget(
        "ppt/presentation.xml",
        rel.target,
        rel.targetMode
      );
      if (target && sourceEntries.has(target)) {
        sourceSlides.push({ slideId, relId, partPath: target });
      }
    }
  }

  const chosenSlides = selectedIndices
    .map((idx) => sourceSlides[idx - 1])
    .filter((s): s is { slideId: string; relId: string; partPath: string } => Boolean(s));

  if (chosenSlides.length === 0) {
    throw new Error("No valid slides selected for extraction.");
  }

  // Collect presentation-level non-slide roots (masters, notesMasters, presProps, viewProps, tableStyles, docProps)
  const nonSlidePresRels = presRels.filter((r) => r.type !== REL_TYPES.slide);
  const rootKeepParts: string[] = [];

  for (const rel of readPartRels(sourceEntries, "")) {
    const resolved = resolveOoxmlTarget("", rel.target, rel.targetMode);
    if (resolved && resolved !== "ppt/presentation.xml") {
      rootKeepParts.push(resolved);
    }
  }
  for (const rel of nonSlidePresRels) {
    const resolved = resolveOoxmlTarget(
      "ppt/presentation.xml",
      rel.target,
      rel.targetMode
    );
    if (resolved) rootKeepParts.push(resolved);
  }
  for (const s of chosenSlides) {
    rootKeepParts.push(s.partPath);
  }

  const keepSet = collectTransitiveDependencies(sourceEntries, rootKeepParts);
  const outEntries: PptxEntryMap = new Map();

  // Copy root _rels/.rels and [Content_Types].xml
  const rootRelsBytes = sourceEntries.get("_rels/.rels");
  if (rootRelsBytes) outEntries.set("_rels/.rels", rootRelsBytes);

  for (const partPath of keepSet) {
    const bytes = sourceEntries.get(partPath);
    if (bytes) outEntries.set(partPath, bytes);
    const relsPath = getRelsPathForPart(partPath);
    const relsBytes = sourceEntries.get(relsPath);
    if (relsBytes) outEntries.set(relsPath, relsBytes);
  }

  // Rebuild ppt/_rels/presentation.xml.rels & <p:sldIdLst>
  const newPresRels: OoxmlRelationship[] = [...nonSlidePresRels];
  const newSlideIdNodes: OrderedXmlNode[] = [];
  let nextSlideIdNum = 256;
  const usedSlideIds = new Set<number>();

  for (const chosen of chosenSlides) {
    // Reuse original slideId if not yet used in this output (handles duplicates safely)
    const parsedOrigId = Number(chosen.slideId);
    let slideIdNum =
      Number.isInteger(parsedOrigId) &&
      parsedOrigId >= 256 &&
      !usedSlideIds.has(parsedOrigId)
        ? parsedOrigId
        : nextSlideIdNum;
    while (usedSlideIds.has(slideIdNum)) {
      slideIdNum++;
    }
    usedSlideIds.add(slideIdNum);
    nextSlideIdNum = Math.max(nextSlideIdNum, slideIdNum + 1);

    const rId = allocateNextRId(newPresRels);
    newPresRels.push({
      id: rId,
      type: REL_TYPES.slide,
      target: makeRelativeOoxmlTarget("ppt/presentation.xml", chosen.partPath),
    });

    const sldIdNode: OrderedXmlNode = { "p:sldId": [] };
    setAttr(sldIdNode, "id", String(slideIdNum));
    setAttr(sldIdNode, "r:id", rId);
    newSlideIdNodes.push(sldIdNode);
  }

  if (sldIdLst) {
    sldIdLst["p:sldIdLst"] = newSlideIdNodes;
  } else {
    presChildren.push({ "p:sldIdLst": newSlideIdNodes });
  }

  outEntries.set("ppt/presentation.xml", encodeXmlString(buildXmlOrdered(presNodes)));
  writePartRels(outEntries, "ppt/presentation.xml", newPresRels);

  // Prune [Content_Types].xml overrides for removed parts while keeping Defaults
  const ctModel = parseContentTypes(sourceEntries);
  writeContentTypes(outEntries, ctModel);

  return outEntries;
}
