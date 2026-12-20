import {
  tokenizeCode,
  type SupportedLanguage,
  type Token,
} from "../../../lib/code-tokenizer.ts";
import type { CodeTheme } from "./code-to-image-types.ts";

export function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

export function autoDetectLanguage(code: string): SupportedLanguage {
  const trimmed = code.trim();
  if (
    trimmed.startsWith("<!DOCTYPE") ||
    trimmed.startsWith("<html") ||
    (trimmed.startsWith("<") && trimmed.includes("</"))
  ) {
    return "html";
  }
  if (trimmed.startsWith("{") && trimmed.endsWith("}")) {
    try {
      JSON.parse(trimmed);
      return "json";
    } catch {
      // not strict json
    }
  }
  if (trimmed.startsWith("[") && trimmed.endsWith("]")) {
    try {
      JSON.parse(trimmed);
      return "json";
    } catch {
      // not strict json
    }
  }
  if (/^SELECT\b|FROM\b|INSERT\s+INTO\b|CREATE\s+TABLE\b/i.test(trimmed)) {
    return "sql";
  }
  if (
    trimmed.startsWith("#!/bin/bash") ||
    trimmed.startsWith("#!/bin/sh") ||
    /^(npm|pnpm|yarn|git|docker|curl|echo|chmod|mkdir|cd)\s/m.test(trimmed)
  ) {
    return "bash";
  }
  if (
    /^def\s+[a-zA-Z_]|^import\s+[a-zA-Z_]|from\s+[a-zA-Z_]+\s+import|:\s*$/m.test(trimmed)
  ) {
    return "python";
  }
  if (/^pub\s+fn\b|fn\s+main\b|impl\b|let\s+mut\b/m.test(trimmed)) {
    return "rust";
  }
  if (/^package\s+[a-zA-Z_]|func\s+[a-zA-Z_]|\bchan\s+/m.test(trimmed)) {
    return "go";
  }
  if (/\b(interface|type|enum|export\s+default|const|let)\b/.test(trimmed)) {
    return "typescript";
  }
  return "typescript";
}

export function getTokenColor(token: Token, theme: CodeTheme): string {
  switch (token.type) {
    case "keyword":
      return theme.keyword;
    case "string":
      return theme.string;
    case "comment":
      return theme.comment;
    case "number":
    case "boolean":
      return theme.number;
    case "function":
      return theme.function;
    case "type":
      return theme.type;
    case "variable":
      return theme.variable;
    case "operator":
      return theme.operator;
    case "punctuation":
      return theme.punctuation;
    case "tag":
      return theme.tag;
    case "attribute":
      return theme.attribute;
    default:
      return theme.foreground;
  }
}

export function highlightCodeToHtml(
  code: string,
  language: SupportedLanguage,
  theme: CodeTheme,
  showLineNumbers = true,
  startLine = 1
): string {
  const tokenLines = tokenizeCode(code, language);

  return tokenLines
    .map((lineTokens, lineIdx) => {
      const lineNum = startLine + lineIdx;
      const tokensHtml = lineTokens
        .map((token) => {
          const color = getTokenColor(token, theme);
          return `<span style="color: ${color}">${escapeHtml(token.value)}</span>`;
        })
        .join("");

      const lineNumHtml = showLineNumbers
        ? `<span class="code-line-number" style="color: ${theme.lineNumber}; min-width: 2.5em; text-align: right; user-select: none; margin-right: 1.25em; opacity: 0.6;">${lineNum}</span>`
        : "";

      return `<div class="code-line" style="display: flex; line-height: 1.6;">${lineNumHtml}<span class="code-line-content">${tokensHtml || "&nbsp;"}</span></div>`;
    })
    .join("");
}
