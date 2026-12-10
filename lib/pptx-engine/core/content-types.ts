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

export interface ContentTypesModel {
  defaults: Map<string, string>; // extension (lowercase) -> contentType
  overrides: Map<string, string>; // partName (leading slash, e.g. "/ppt/slides/slide1.xml") -> contentType
}

export function normalizePartName(path: string): string {
  const clean = path.replace(/^\/+/, "");
  return `/${clean}`;
}

export function parseContentTypes(entries: PptxEntryMap): ContentTypesModel {
  const bytes = entries.get("[Content_Types].xml");
  const defaults = new Map<string, string>();
  const overrides = new Map<string, string>();
  if (!bytes) return { defaults, overrides };

  const nodes = parseXmlOrdered(decodeXmlBytes(bytes));
  const root = findElement(nodes, "Types");
  if (!root) return { defaults, overrides };

  for (const child of getNodeChildren(root, "Types")) {
    const tag = getNodeTagName(child);
    if (tag === "Default") {
      const ext = getAttr(child, "Extension")?.toLowerCase();
      const ct = getAttr(child, "ContentType");
      if (ext && ct) defaults.set(ext, ct);
    } else if (tag === "Override") {
      const partName = getAttr(child, "PartName");
      const ct = getAttr(child, "ContentType");
      if (partName && ct) overrides.set(normalizePartName(partName), ct);
    }
  }

  return { defaults, overrides };
}

export function writeContentTypes(
  entries: PptxEntryMap,
  model: ContentTypesModel
): void {
  const children: OrderedXmlNode[] = [];

  const sortedDefaults = [...model.defaults.entries()].sort((a, b) =>
    a[0].localeCompare(b[0])
  );
  for (const [ext, ct] of sortedDefaults) {
    const node: OrderedXmlNode = { Default: [] };
    setAttr(node, "Extension", ext);
    setAttr(node, "ContentType", ct);
    children.push(node);
  }

  const sortedOverrides = [...model.overrides.entries()].sort((a, b) =>
    a[0].localeCompare(b[0])
  );
  for (const [partName, ct] of sortedOverrides) {
    const cleanPath = partName.replace(/^\/+/, "");
    if (!entries.has(cleanPath)) continue;
    const node: OrderedXmlNode = { Override: [] };
    setAttr(node, "PartName", partName);
    setAttr(node, "ContentType", ct);
    children.push(node);
  }

  const root: OrderedXmlNode = { Types: children };
  setAttr(
    root,
    "xmlns",
    "http://schemas.openxmlformats.org/package/2006/content-types"
  );

  entries.set("[Content_Types].xml", encodeXmlString(buildXmlOrdered([root])));
}

export function mergeContentTypes(
  target: ContentTypesModel,
  source: ContentTypesModel,
  copiedPathMap: Map<string, string>
): void {
  for (const [ext, ct] of source.defaults.entries()) {
    if (!target.defaults.has(ext)) {
      target.defaults.set(ext, ct);
    }
  }

  for (const [oldPath, newPath] of copiedPathMap.entries()) {
    const oldPartName = normalizePartName(oldPath);
    const ct = source.overrides.get(oldPartName);
    if (ct) {
      target.overrides.set(normalizePartName(newPath), ct);
    }
  }
}
