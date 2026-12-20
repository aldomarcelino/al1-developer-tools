import type { PackageValidationResult } from "../types/index.ts";
import type { PptxEntryMap } from "../core/archive.ts";
import {
  getRelsPathForPart,
  parseRelsXml,
  resolveOoxmlTarget,
} from "../core/relationships.ts";
import {
  decodeXmlBytes,
  findElement,
  getAttr,
  getNodeChildren,
  getNodeTagName,
  parseXmlOrdered,
} from "../core/xml.ts";

/**
 * Performs structural OOXML validation on a generated PPTX archive map.
 */
export function validateGeneratedPptx(entries: PptxEntryMap): PackageValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!entries.has("[Content_Types].xml")) {
    errors.push("Missing [Content_Types].xml.");
  }
  if (!entries.has("ppt/presentation.xml")) {
    errors.push("Missing ppt/presentation.xml.");
  }
  if (!entries.has("_rels/.rels")) {
    errors.push("Missing root _rels/.rels.");
  }

  let slideCount = 0;

  // Validate presentation.xml slide IDs & relationships
  const presBytes = entries.get("ppt/presentation.xml");
  if (presBytes) {
    try {
      const nodes = parseXmlOrdered(decodeXmlBytes(presBytes));
      const pres = findElement(nodes, "p:presentation");
      if (!pres) {
        errors.push("Invalid root element in ppt/presentation.xml.");
      } else {
        const presChildren = getNodeChildren(pres, "p:presentation");
        const sldIdLst = findElement(presChildren, "p:sldIdLst");
        const seenIds = new Set<string>();
        const seenRIds = new Set<string>();

        const presRelsBytes = entries.get(getRelsPathForPart("ppt/presentation.xml"));
        const presRels = presRelsBytes ? parseRelsXml(decodeXmlBytes(presRelsBytes)) : [];
        const relMap = new Map(presRels.map((r) => [r.id, r]));

        if (sldIdLst) {
          for (const node of getNodeChildren(sldIdLst, "p:sldIdLst")) {
            if (getNodeTagName(node) !== "p:sldId") continue;
            slideCount++;
            const id = getAttr(node, "id") ?? "";
            const rId = getAttr(node, "r:id") ?? "";
            if (!id || seenIds.has(id)) {
              errors.push(`Duplicate or empty slide id "${id}" in ppt/presentation.xml.`);
            }
            seenIds.add(id);

            if (!rId || seenRIds.has(rId)) {
              errors.push(
                `Duplicate or empty slide r:id "${rId}" in ppt/presentation.xml.`
              );
            }
            seenRIds.add(rId);

            const rel = relMap.get(rId);
            if (!rel) {
              errors.push(
                `Missing relationship "${rId}" in ppt/_rels/presentation.xml.rels.`
              );
            } else {
              const target = resolveOoxmlTarget(
                "ppt/presentation.xml",
                rel.target,
                rel.targetMode
              );
              if (!target || !entries.has(target)) {
                errors.push(`Missing slide part "${rel.target}" referenced by "${rId}".`);
              }
            }
          }
        }
      }
    } catch (err) {
      errors.push(
        `Malformed XML in ppt/presentation.xml: ${err instanceof Error ? err.message : "unknown"}`
      );
    }
  }

  // Verify all .rels files parse cleanly and have no broken internal targets
  for (const [path, bytes] of entries.entries()) {
    if (!path.endsWith(".rels")) continue;
    try {
      const rels = parseRelsXml(decodeXmlBytes(bytes));
      // Derive owning part path from .rels path
      let owningPart = "";
      if (path !== "_rels/.rels") {
        owningPart = path
          .replace(/\/_rels\/([^/]+)\.rels$/, "/$1")
          .replace(/^_rels\/([^/]+)\.rels$/, "$1");
      }
      for (const rel of rels) {
        const target = resolveOoxmlTarget(owningPart, rel.target, rel.targetMode);
        if (target && !entries.has(target)) {
          errors.push(
            `Unresolved internal relationship in ${path}: ${rel.id} -> ${rel.target} (resolved: ${target})`
          );
        }
      }
    } catch (err) {
      errors.push(
        `Malformed .rels XML at ${path}: ${err instanceof Error ? err.message : "unknown"}`
      );
    }
  }

  if (slideCount === 0) {
    warnings.push("Generated presentation has 0 slides.");
  }

  return {
    valid: errors.length === 0,
    slideCount,
    errors,
    warnings,
  };
}
