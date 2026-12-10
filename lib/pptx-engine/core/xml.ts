import { XMLBuilder, XMLParser } from "fast-xml-parser";

const textDecoder = new TextDecoder("utf-8");
const textEncoder = new TextEncoder();

export function decodeXmlBytes(bytes: Uint8Array): string {
  return textDecoder.decode(bytes).replace(/^\uFEFF/, "");
}

export function encodeXmlString(xml: string): Uint8Array {
  return textEncoder.encode(xml);
}

/**
 * Ordered XML node type produced by fast-xml-parser with `preserveOrder: true`.
 */
export interface OrderedXmlNode {
  [tagName: string]: OrderedXmlNode[] | Record<string, string> | string | undefined;
  ":@"?: Record<string, string>;
}

const orderedParser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "@_",
  preserveOrder: true,
  parseAttributeValue: false,
  parseTagValue: false,
  trimValues: false,
  processEntities: false,
});

const orderedBuilder = new XMLBuilder({
  ignoreAttributes: false,
  attributeNamePrefix: "@_",
  preserveOrder: true,
  format: false,
  suppressEmptyNode: true,
  processEntities: false,
});

export function parseXmlOrdered(xml: string): OrderedXmlNode[] {
  return orderedParser.parse(xml) as OrderedXmlNode[];
}

export function buildXmlOrdered(nodes: OrderedXmlNode[]): string {
  const raw = orderedBuilder.build(nodes);
  if (raw.startsWith("<?xml")) return raw;
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n${raw}`;
}

export function getNodeTagName(node: OrderedXmlNode): string | undefined {
  for (const key of Object.keys(node)) {
    if (key !== ":@" && key !== "#text" && key !== "?xml") {
      return key;
    }
  }
  return undefined;
}

export function getNodeChildren(node: OrderedXmlNode, tagName: string): OrderedXmlNode[] {
  const val = node[tagName];
  return Array.isArray(val) ? val : [];
}

export function getAttr(node: OrderedXmlNode, attrName: string): string | undefined {
  return node[":@"]?.[`@_${attrName}`];
}

export function setAttr(node: OrderedXmlNode, attrName: string, value: string): void {
  if (!node[":@"]) node[":@"] = {};
  node[":@"][`@_${attrName}`] = value;
}

export function findElement(
  nodes: OrderedXmlNode[],
  tagName: string
): OrderedXmlNode | undefined {
  for (const node of nodes) {
    if (getNodeTagName(node) === tagName) return node;
  }
  return undefined;
}

/**
 * Recursively collects all `#text` values inside nodes matching `targetTag` (e.g. `a:t`).
 */
export function collectTagText(nodes: OrderedXmlNode[], targetTag: string): string[] {
  const results: string[] = [];

  const walk = (list: OrderedXmlNode[], insideTarget: boolean) => {
    for (const node of list) {
      if (typeof node["#text"] === "string" && insideTarget) {
        results.push(node["#text"]);
        continue;
      }
      const tag = getNodeTagName(node);
      if (!tag) continue;
      const children = getNodeChildren(node, tag);
      walk(children, insideTarget || tag === targetTag);
    }
  };

  walk(nodes, false);
  return results;
}
