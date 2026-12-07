"use client";

import katex from "katex";
import "katex/dist/katex.min.css";
import { useMemo } from "react";

interface MathTexProps {
  latex: string;
  plainText?: string;
  displayMode?: boolean;
  className?: string;
}

/**
 * Renders mathematical expressions with KaTeX while preserving accessible plain-text labels.
 */
export function MathTex({
  latex,
  plainText,
  displayMode = false,
  className = "",
}: MathTexProps) {
  const html = useMemo(() => {
    try {
      return katex.renderToString(latex, {
        displayMode,
        throwOnError: false,
        strict: false,
        output: "html",
      });
    } catch {
      return "";
    }
  }, [latex, displayMode]);

  if (!html) {
    return (
      <span className={className} aria-label={plainText || latex}>
        {plainText || latex}
      </span>
    );
  }

  return (
    <span
      className={className}
      aria-label={plainText || latex}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
