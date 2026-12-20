import type {
  MergeResult,
  MergeSlideSelection,
  PptxLoadedSource,
  PptxProcessingStage,
} from "../types/index.ts";
import { readPptxArchive, writePptxArchive, type PptxEntryMap } from "../core/archive.ts";
import {
  mergeContentTypes,
  normalizePartName,
  parseContentTypes,
  writeContentTypes,
  type ContentTypesModel,
} from "../core/content-types.ts";
import { collectTransitiveDependencies } from "../core/dependency-graph.ts";
import { inspectPptxEntries } from "../core/presentation.ts";
import {
  REL_TYPES,
  allocateNextRId,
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
  parseXmlOrdered,
  setAttr,
  type OrderedXmlNode,
} from "../core/xml.ts";
import { checkMergeCompatibility } from "../validation/compatibility-checker.ts";
import { sanitizeOutputFilename } from "../validation/input-validator.ts";
import { validateGeneratedPptx } from "../validation/package-validator.ts";

function allocateUniquePartPath(
  outEntries: PptxEntryMap,
  desiredPath: string,
  suffixTag: string
): string {
  if (!outEntries.has(desiredPath)) return desiredPath;

  const lastSlash = desiredPath.lastIndexOf("/");
  const dir = lastSlash >= 0 ? desiredPath.slice(0, lastSlash) : "";
  const file = lastSlash >= 0 ? desiredPath.slice(lastSlash + 1) : desiredPath;
  const dotIdx = file.lastIndexOf(".");
  const stem = dotIdx >= 0 ? file.slice(0, dotIdx) : file;
  const ext = dotIdx >= 0 ? file.slice(dotIdx) : "";

  let counter = 1;
  while (true) {
    const candidateFile = `${stem}_${suffixTag}_${counter}${ext}`;
    const candidate = dir ? `${dir}/${candidateFile}` : candidateFile;
    if (!outEntries.has(candidate)) return candidate;
    counter++;
  }
}

/**
 * Merges multiple PPTX sources according to `selections` (ordered list of `{ sourceId, slideIndex }`).
 * Preserves each presentation's slide masters, layouts, themes, notes, charts, and media
 * using relationship-aware dependency resolution and collision-free path remapping.
 */
export async function mergePresentations(
  sources: PptxLoadedSource[],
  selections: MergeSlideSelection[],
  outputFileName: string,
  onProgress?: (stage: PptxProcessingStage, detail?: string) => void,
  signal?: AbortSignal
): Promise<MergeResult> {
  const checkAborted = () => {
    if (signal?.aborted) throw new Error("Processing cancelled.");
  };

  if (sources.length === 0) {
    throw new Error("Add at least one presentation to merge.");
  }
  if (selections.length === 0) {
    throw new Error("Select at least one slide for the merged presentation.");
  }

  onProgress?.("analyzing", "Checking presentation compatibility");
  const compat = checkMergeCompatibility(sources.map((s) => s.inspection));
  if (!compat.compatible) {
    throw new Error(compat.blockingReason ?? "Incompatible presentation dimensions.");
  }

  onProgress?.("reading", "Reading presentation archives");
  const parsedSources = new Map<
    string,
    {
      index: number;
      entries: PptxEntryMap;
      ctModel: ContentTypesModel;
      sharedPathMap: Map<string, string>; // sourcePartPath -> outputPartPath (for shared assets/layouts/masters)
      slidePartPaths: string[]; // 0-based index -> source slide partPath
    }
  >();

  for (let i = 0; i < sources.length; i++) {
    checkAborted();
    const src = sources[i];
    const entries = await readPptxArchive(src.buffer);
    const inspection = inspectPptxEntries(entries, src.fileName, src.fileSize);
    parsedSources.set(src.id, {
      index: i,
      entries,
      ctModel: parseContentTypes(entries),
      sharedPathMap: new Map(),
      slidePartPaths: inspection.slides.map((s) => s.partPath),
    });
  }

  // Use first source (or first source referenced in selections) as base shell
  const baseSource = parsedSources.get(sources[0].id)!;
  const baseEntries = baseSource.entries;
  const outEntries: PptxEntryMap = new Map();
  const outCtModel: ContentTypesModel = {
    defaults: new Map(baseSource.ctModel.defaults),
    overrides: new Map(),
  };

  // Copy root _rels/.rels and non-slide presentation-level dependencies from base source
  const rootRelsBytes = baseEntries.get("_rels/.rels");
  if (rootRelsBytes) outEntries.set("_rels/.rels", rootRelsBytes);

  const basePresRels = readPartRels(baseEntries, "ppt/presentation.xml");
  const baseNonSlideRels = basePresRels.filter((r) => r.type !== REL_TYPES.slide);

  const baseRootParts: string[] = [];
  for (const rel of readPartRels(baseEntries, "")) {
    const target = resolveOoxmlTarget("", rel.target, rel.targetMode);
    if (target && target !== "ppt/presentation.xml") baseRootParts.push(target);
  }
  for (const rel of baseNonSlideRels) {
    const target = resolveOoxmlTarget("ppt/presentation.xml", rel.target, rel.targetMode);
    if (target) baseRootParts.push(target);
  }

  const baseKeep = collectTransitiveDependencies(baseEntries, baseRootParts);
  for (const partPath of baseKeep) {
    const bytes = baseEntries.get(partPath);
    if (bytes) {
      outEntries.set(partPath, bytes);
      baseSource.sharedPathMap.set(partPath, partPath);
      const ct = baseSource.ctModel.overrides.get(normalizePartName(partPath));
      if (ct) outCtModel.overrides.set(normalizePartName(partPath), ct);
    }
    const rels = readPartRels(baseEntries, partPath);
    if (rels.length > 0) {
      writePartRels(outEntries, partPath, rels);
    }
  }

  // Parse base ppt/presentation.xml
  const presBytes = baseEntries.get("ppt/presentation.xml")!;
  const presNodes = parseXmlOrdered(decodeXmlBytes(presBytes));
  const pres = findElement(presNodes, "p:presentation");
  if (!pres) throw new Error("Invalid base ppt/presentation.xml.");

  const presChildren = getNodeChildren(pres, "p:presentation");
  const outPresRels: OoxmlRelationship[] = [...baseNonSlideRels];

  // Track existing slideMaster IDs and paths so newly added masters from secondary decks are registered
  let sldMasterIdLst = findElement(presChildren, "p:sldMasterIdLst");
  const usedMasterIds = new Set<number>();
  if (sldMasterIdLst) {
    for (const node of getNodeChildren(sldMasterIdLst, "p:sldMasterIdLst")) {
      const id = Number(getAttr(node, "id"));
      if (Number.isFinite(id)) usedMasterIds.add(id);
    }
  }
  let nextMasterId = 2147483648;
  while (usedMasterIds.has(nextMasterId)) nextMasterId++;

  const registeredMasterPaths = new Set<string>();
  for (const rel of outPresRels) {
    if (rel.type === REL_TYPES.slideMaster) {
      const resolved = resolveOoxmlTarget(
        "ppt/presentation.xml",
        rel.target,
        rel.targetMode
      );
      if (resolved) registeredMasterPaths.add(resolved);
    }
  }

  const newSlideIdNodes: OrderedXmlNode[] = [];
  let nextSlideId = 256;

  onProgress?.("resolving-dependencies", "Copying slides and resolving dependencies");

  const copyPartRecursive = (
    srcPkg: NonNullable<ReturnType<typeof parsedSources.get>>,
    srcPartPath: string,
    forceUniqueClone: boolean,
    localCloneMap: Map<string, string>
  ): string => {
    if (!forceUniqueClone && srcPkg.sharedPathMap.has(srcPartPath)) {
      return srcPkg.sharedPathMap.get(srcPartPath)!;
    }
    if (localCloneMap.has(srcPartPath)) {
      return localCloneMap.get(srcPartPath)!;
    }

    const bytes = srcPkg.entries.get(srcPartPath);
    if (!bytes) {
      throw new Error(`Missing referenced part: ${srcPartPath}`);
    }

    const outPath = allocateUniquePartPath(
      outEntries,
      srcPartPath,
      `m${srcPkg.index + 1}`
    );
    outEntries.set(outPath, bytes);
    localCloneMap.set(srcPartPath, outPath);
    if (!forceUniqueClone) {
      srcPkg.sharedPathMap.set(srcPartPath, outPath);
    }

    // Merge content type override & defaults
    const overrideCt = srcPkg.ctModel.overrides.get(normalizePartName(srcPartPath));
    if (overrideCt) {
      outCtModel.overrides.set(normalizePartName(outPath), overrideCt);
    }
    mergeContentTypes(outCtModel, srcPkg.ctModel, new Map([[srcPartPath, outPath]]));

    // Process relationships of this part
    const srcRels = readPartRels(srcPkg.entries, srcPartPath);
    if (srcRels.length > 0) {
      const outRels: OoxmlRelationship[] = [];
      for (const rel of srcRels) {
        if (rel.targetMode === "External" || !rel.target || rel.target === "NULL") {
          outRels.push({ ...rel });
          continue;
        }
        const resolvedTarget = resolveOoxmlTarget(
          srcPartPath,
          rel.target,
          rel.targetMode
        );
        if (!resolvedTarget || !srcPkg.entries.has(resolvedTarget)) {
          continue;
        }

        // notesSlide must NEVER be shared between two slides; clone per-slide
        const childForceUnique = rel.type === REL_TYPES.notesSlide;
        const outTarget = copyPartRecursive(
          srcPkg,
          resolvedTarget,
          childForceUnique,
          localCloneMap
        );

        // Register any newly imported slideMaster into presentation.xml's sldMasterIdLst
        if (rel.type === REL_TYPES.slideMaster && !registeredMasterPaths.has(outTarget)) {
          registeredMasterPaths.add(outTarget);
          const masterRId = allocateNextRId(outPresRels);
          outPresRels.push({
            id: masterRId,
            type: REL_TYPES.slideMaster,
            target: makeRelativeOoxmlTarget("ppt/presentation.xml", outTarget),
          });
          while (usedMasterIds.has(nextMasterId)) nextMasterId++;
          usedMasterIds.add(nextMasterId);
          const masterIdNode: OrderedXmlNode = { "p:sldMasterId": [] };
          setAttr(masterIdNode, "id", String(nextMasterId));
          setAttr(masterIdNode, "r:id", masterRId);
          if (!sldMasterIdLst) {
            sldMasterIdLst = { "p:sldMasterIdLst": [] };
            presChildren.unshift(sldMasterIdLst);
          }
          getNodeChildren(sldMasterIdLst, "p:sldMasterIdLst").push(masterIdNode);
        }

        outRels.push({
          ...rel,
          target: makeRelativeOoxmlTarget(outPath, outTarget),
        });
      }
      writePartRels(outEntries, outPath, outRels);
    }

    return outPath;
  };

  for (let idx = 0; idx < selections.length; idx++) {
    checkAborted();
    const sel = selections[idx];
    const srcPkg = parsedSources.get(sel.sourceId);
    if (!srcPkg) {
      throw new Error(`Source presentation "${sel.sourceId}" not found.`);
    }
    const slidePartPath = srcPkg.slidePartPaths[sel.slideIndex - 1];
    if (!slidePartPath) {
      throw new Error(`Slide ${sel.slideIndex} not found in source presentation.`);
    }

    // Each output slide gets its own unique slide XML & notesSlide XML, while sharing layouts/masters/themes/media
    const localCloneMap = new Map<string, string>();
    const outSlidePath = copyPartRecursive(srcPkg, slidePartPath, true, localCloneMap);

    const slideRId = allocateNextRId(outPresRels);
    outPresRels.push({
      id: slideRId,
      type: REL_TYPES.slide,
      target: makeRelativeOoxmlTarget("ppt/presentation.xml", outSlidePath),
    });

    const slideIdNode: OrderedXmlNode = { "p:sldId": [] };
    setAttr(slideIdNode, "id", String(nextSlideId++));
    setAttr(slideIdNode, "r:id", slideRId);
    newSlideIdNodes.push(slideIdNode);
  }

  const sldIdLst = findElement(presChildren, "p:sldIdLst");
  if (sldIdLst) {
    sldIdLst["p:sldIdLst"] = newSlideIdNodes;
  } else {
    presChildren.push({ "p:sldIdLst": newSlideIdNodes });
  }

  outEntries.set("ppt/presentation.xml", encodeXmlString(buildXmlOrdered(presNodes)));
  writePartRels(outEntries, "ppt/presentation.xml", outPresRels);
  writeContentTypes(outEntries, outCtModel);

  onProgress?.("validating", "Validating merged presentation package");
  const validation = validateGeneratedPptx(outEntries);
  if (!validation.valid) {
    throw new Error(
      `Merged presentation failed structural validation: ${validation.errors[0] ?? "Unknown error"}`
    );
  }

  onProgress?.("building", "Building merged PPTX archive");
  const blob = await writePptxArchive(outEntries);
  const safeName = `${sanitizeOutputFilename(outputFileName, "merged-presentation")}.pptx`;

  onProgress?.("preparing-download", "Preparing download");
  return {
    fileName: safeName,
    blob,
    size: blob.size,
    totalSlides: selections.length,
    sourceCount: sources.length,
    warnings: [...compat.warnings, ...validation.warnings],
  };
}
