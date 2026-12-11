"use client";

import { useMemo, type ReactNode } from "react";
import styles from "./code-preview.module.css";

export type CodePreviewLanguage = "json" | "csv" | "sql" | "ts" | "xml";

export interface CodePreviewProps {
  id?: string;
  value: string;
  language: CodePreviewLanguage;
  placeholder?: string;
  ariaLabel?: string;
  className?: string;
}

type TokenKind = "plain" | "key" | "string" | "number" | "keyword" | "null" | "punct";

type Token = { kind: TokenKind; text: string };

const SQL_KEYWORDS = new Set([
  "INSERT",
  "INTO",
  "VALUES",
  "NULL",
  "TRUE",
  "FALSE",
  "CREATE",
  "TABLE",
  "SELECT",
  "FROM",
  "WHERE",
]);

const TS_KEYWORDS = new Set([
  "export",
  "const",
  "let",
  "type",
  "interface",
  "string",
  "number",
  "boolean",
  "null",
  "undefined",
  "true",
  "false",
]);

function tokenizeLine(line: string, language: CodePreviewLanguage): Token[] {
  if (!line) return [];

  if (language === "xml") {
    const tokens: Token[] = [];
    const regex =
      /(<!--[\s\S]*?-->)|(<\/?[A-Za-z_][\w:.-]*)|(\/?>)|([A-Za-z_][\w:.-]*(?=\s*=))|("[^"]*"|'[^']*')/g;
    let last = 0;
    let match: RegExpExecArray | null;
    while ((match = regex.exec(line)) !== null) {
      if (match.index > last) {
        tokens.push({ kind: "plain", text: line.slice(last, match.index) });
      }
      if (match[1]) tokens.push({ kind: "null", text: match[1] });
      else if (match[2]) {
        const prefix = match[2].startsWith("</") ? "</" : "<";
        tokens.push({ kind: "punct", text: prefix });
        tokens.push({ kind: "key", text: match[2].slice(prefix.length) });
      } else if (match[3]) tokens.push({ kind: "punct", text: match[3] });
      else if (match[4]) tokens.push({ kind: "number", text: match[4] });
      else if (match[5]) tokens.push({ kind: "string", text: match[5] });
      last = regex.lastIndex;
    }
    if (last < line.length) {
      tokens.push({ kind: "plain", text: line.slice(last) });
    }
    return tokens;
  }

  if (language === "csv") {
    const tokens: Token[] = [];
    const regex = /("(?:[^"]|"")*")|([,;])|(-?\d+(?:\.\d+)?)/g;
    let last = 0;
    let match: RegExpExecArray | null;
    while ((match = regex.exec(line)) !== null) {
      if (match.index > last) {
        tokens.push({ kind: "plain", text: line.slice(last, match.index) });
      }
      if (match[1]) tokens.push({ kind: "string", text: match[1] });
      else if (match[2]) tokens.push({ kind: "punct", text: match[2] });
      else if (match[3]) tokens.push({ kind: "number", text: match[3] });
      last = regex.lastIndex;
    }
    if (last < line.length) {
      tokens.push({ kind: "plain", text: line.slice(last) });
    }
    return tokens;
  }

  const tokens: Token[] = [];
  const regex =
    language === "json"
      ? /("(?:\\.|[^"\\])*")(\s*:)?|\b(true|false|null)\b|(-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)|([{}\[\],:])/g
      : /("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')|\b([A-Za-z_][A-Za-z0-9_]*)\b(\s*:)?|(-?\d+(?:\.\d+)?)|([{}()[\].,;:=<>])/g;

  let last = 0;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(line)) !== null) {
    if (match.index > last) {
      tokens.push({ kind: "plain", text: line.slice(last, match.index) });
    }

    if (language === "json") {
      if (match[1]) {
        tokens.push({ kind: match[2] ? "key" : "string", text: match[1] });
        if (match[2]) tokens.push({ kind: "punct", text: match[2] });
      } else if (match[3]) {
        tokens.push({
          kind: match[3] === "null" ? "null" : "keyword",
          text: match[3],
        });
      } else if (match[4]) {
        tokens.push({ kind: "number", text: match[4] });
      } else if (match[5]) {
        tokens.push({ kind: "punct", text: match[5] });
      }
    } else {
      if (match[1]) {
        tokens.push({ kind: "string", text: match[1] });
      } else if (match[2]) {
        const word = match[2];
        const isNull = word === "null" || word === "NULL" || word === "undefined";
        const isKw =
          language === "sql"
            ? SQL_KEYWORDS.has(word.toUpperCase())
            : TS_KEYWORDS.has(word);
        const kind: TokenKind = match[3]
          ? "key"
          : isNull
            ? "null"
            : isKw
              ? "keyword"
              : "plain";
        tokens.push({ kind, text: word });
        if (match[3]) tokens.push({ kind: "punct", text: match[3] });
      } else if (match[4]) {
        tokens.push({ kind: "number", text: match[4] });
      } else if (match[5]) {
        tokens.push({ kind: "punct", text: match[5] });
      }
    }

    last = regex.lastIndex;
  }

  if (last < line.length) {
    tokens.push({ kind: "plain", text: line.slice(last) });
  }
  return tokens;
}

function renderTokens(tokens: Token[]): ReactNode {
  return tokens.map((token, idx) =>
    token.kind === "plain" ? (
      token.text
    ) : (
      <span key={idx} className={styles[token.kind]}>
        {token.text}
      </span>
    )
  );
}

/** Syntax-highlighted read-only code preview aligned with the product palette. */
export function CodePreview({
  id,
  value,
  language,
  placeholder,
  ariaLabel,
  className,
}: CodePreviewProps) {
  const lines = useMemo(() => (value ? value.split("\n") : []), [value]);

  if (!value) {
    return (
      <div
        id={id}
        role="region"
        aria-label={ariaLabel}
        className={[styles.root, styles.empty, className].filter(Boolean).join(" ")}
      >
        <p className={styles.placeholder}>{placeholder}</p>
      </div>
    );
  }

  return (
    <div
      id={id}
      tabIndex={0}
      role="region"
      aria-label={ariaLabel}
      className={[styles.root, className].filter(Boolean).join(" ")}
    >
      <pre className={styles.pre}>
        <code>
          {lines.map((line, index) => (
            <span
              key={index}
              className={`${styles.line}${language === "csv" && index === 0 ? ` ${styles.csvHeader}` : ""}`}
            >
              <span className={styles.lineNum} aria-hidden="true">
                {index + 1}
              </span>
              <span className={styles.lineCode}>
                {renderTokens(tokenizeLine(line, language))}
                {"\n"}
              </span>
            </span>
          ))}
        </code>
      </pre>
    </div>
  );
}
