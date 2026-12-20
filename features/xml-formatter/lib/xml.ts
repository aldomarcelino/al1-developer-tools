import { XMLBuilder, XMLParser, XMLValidator } from "fast-xml-parser";

export interface XmlValidationResult {
  valid: boolean;
  errorMessage?: string;
  line?: number;
  col?: number;
}

export function validateXml(xml: string): XmlValidationResult {
  const trimmed = xml.trim();
  if (!trimmed) {
    return { valid: false, errorMessage: "XML input is empty." };
  }
  const res = XMLValidator.validate(trimmed, { allowBooleanAttributes: true });
  if (res === true) {
    return { valid: true };
  }
  return {
    valid: false,
    errorMessage: res.err.msg,
    line: res.err.line,
    col: res.err.col,
  };
}

export function formatXml(xml: string, indentSpaces = 2): string {
  const check = validateXml(xml);
  if (!check.valid) {
    throw new Error(
      check.line
        ? `Line ${check.line}:${check.col}: ${check.errorMessage}`
        : check.errorMessage
    );
  }
  const parser = new XMLParser({
    ignoreAttributes: false,
    attributeNamePrefix: "@_",
    preserveOrder: true,
    commentPropName: "#comment",
    cdataPropName: "#cdata",
  });
  const parsed = parser.parse(xml);
  const builder = new XMLBuilder({
    ignoreAttributes: false,
    attributeNamePrefix: "@_",
    preserveOrder: true,
    commentPropName: "#comment",
    cdataPropName: "#cdata",
    format: indentSpaces > 0,
    indentBy: " ".repeat(Math.max(0, indentSpaces)),
    suppressEmptyNode: true,
  });
  return String(builder.build(parsed)).trim();
}

export function minifyXml(xml: string): string {
  const check = validateXml(xml);
  if (!check.valid) {
    throw new Error(
      check.line
        ? `Line ${check.line}:${check.col}: ${check.errorMessage}`
        : check.errorMessage
    );
  }
  return xml
    .replace(/>\s+</g, "><")
    .replace(/\s{2,}/g, " ")
    .trim();
}
