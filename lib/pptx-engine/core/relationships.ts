import type { PptxEntryMap } from "./archive.ts";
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
} from "./xml.ts";

export interface OoxmlRelationship {
  id: string;
  type: string;
  target: string;
  targetMode?: string; // e.g. "External"
}

export const REL_TYPES = {
  officeDocument:
    "http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument",
  slide: "http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide",
  slideLayout:
    "http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout",
  slideMaster:
    "http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster",
  notesSlide:
    "http://schemas.openxmlformats.org/officeDocument/2006/relationships/notesSlide",
  notesMaster:
    "http://schemas.openxmlformats.org/officeDocument/2006/relationships/notesMaster",
  theme: "http://schemas.openxmlformats.org/officeDocument/2006/relationships/theme",
  chart: "http://schemas.openxmlformats.org/officeDocument/2006/relationships/chart",
  hyperlink:
    "http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink",
  image: "http://schemas.openxmlformats.org/officeDocument/2006/relationships/image",
  audio: "http://schemas.openxmlformats.org/officeDocument/2006/relationships/audio",
  video: "http://schemas.openxmlformats.org/officeDocument/2006/relationships/video",
  media: "http://schemas.microsoft.com/office/2007/relationships/media",
} as const;

/**
 * Returns the `.rels` archive path for a given part path.
 * Root (`""`) -> `_rels/.rels`
 * `ppt/presentation.xml` -> `ppt/_rels/presentation.xml.rels`
 */
export function getRelsPathForPart(partPath: string): string {
  if (!partPath) return "_rels/.rels";
  const lastSlash = partPath.lastIndexOf("/");
  if (lastSlash === -1) return `_rels/${partPath}.rels`;
  const dir = partPath.slice(0, lastSlash);
  const file = partPath.slice(lastSlash + 1);
  return `${dir}/_rels/${file}.rels`;
}

/**
 * Resolves an internal OOXML relationship `Target` relative to the owning part.
 * Returns `null` for external targets, empty targets, or `"NULL"`.
 */
export function resolveOoxmlTarget(
  owningPartPath: string,
  target: string,
  targetMode?: string
): string | null {
  if (!target || target === "NULL" || targetMode === "External") return null;
  if (target.startsWith("/")) {
    return target.replace(/^\/+/, "");
  }

  const baseDir = owningPartPath.includes("/")
    ? owningPartPath.slice(0, owningPartPath.lastIndexOf("/"))
    : "";
  const stack = baseDir ? baseDir.split("/").filter(Boolean) : [];

  for (const segment of target.split("/")) {
    if (!segment || segment === ".") continue;
    if (segment === "..") {
      if (stack.length > 0) stack.pop();
    } else {
      stack.push(segment);
    }
  }

  return stack.join("/");
}

/**
 * Computes a relative OOXML target path from `fromPartPath` to `toPartPath`.
 */
export function makeRelativeOoxmlTarget(fromPartPath: string, toPartPath: string): string {
  const fromParts = fromPartPath.includes("/")
    ? fromPartPath.slice(0, fromPartPath.lastIndexOf("/")).split("/").filter(Boolean)
    : [];
  const toParts = toPartPath.split("/").filter(Boolean);

  let common = 0;
  while (
    common < fromParts.length &&
    common < toParts.length &&
    fromParts[common] === toParts[common]
  ) {
    common++;
  }

  const ups = Array(fromParts.length - common).fill("..");
  const downs = toParts.slice(common);
  return [...ups, ...downs].join("/");
}

export function parseRelsXml(xml: string): OoxmlRelationship[] {
  const nodes = parseXmlOrdered(xml);
  const root = findElement(nodes, "Relationships");
  if (!root) return [];

  const rels: OoxmlRelationship[] = [];
  for (const child of getNodeChildren(root, "Relationships")) {
    if (getNodeTagName(child) !== "Relationship") continue;
    const id = getAttr(child, "Id");
    const type = getAttr(child, "Type");
    const target = getAttr(child, "Target");
    const targetMode = getAttr(child, "TargetMode");
    if (id && type && target !== undefined) {
      rels.push({ id, type, target, ...(targetMode ? { targetMode } : {}) });
    }
  }
  return rels;
}

export function buildRelsXml(rels: OoxmlRelationship[]): string {
  const relNodes: OrderedXmlNode[] = rels.map((rel) => {
    const node: OrderedXmlNode = { Relationship: [] };
    setAttr(node, "Id", rel.id);
    setAttr(node, "Type", rel.type);
    setAttr(node, "Target", rel.target);
    if (rel.targetMode) {
      setAttr(node, "TargetMode", rel.targetMode);
    }
    return node;
  });

  const root: OrderedXmlNode = { Relationships: relNodes };
  setAttr(
    root,
    "xmlns",
    "http://schemas.openxmlformats.org/package/2006/relationships"
  );

  return buildXmlOrdered([root]);
}

export function readPartRels(entries: PptxEntryMap, partPath: string): OoxmlRelationship[] {
  const relsPath = getRelsPathForPart(partPath);
  const bytes = entries.get(relsPath);
  if (!bytes) return [];
  return parseRelsXml(decodeXmlBytes(bytes));
}

export function writePartRels(
  entries: PptxEntryMap,
  partPath: string,
  rels: OoxmlRelationship[]
): void {
  const relsPath = getRelsPathForPart(partPath);
  if (rels.length === 0) {
    entries.delete(relsPath);
    return;
  }
  entries.set(relsPath, encodeXmlString(buildRelsXml(rels)));
}

export function allocateNextRId(existingRels: OoxmlRelationship[]): string {
  const used = new Set(existingRels.map((r) => r.id));
  let idx = 1;
  while (used.has(`rId${idx}`)) idx++;
  return `rId${idx}`;
}
