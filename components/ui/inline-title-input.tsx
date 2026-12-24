"use client";

import type { ComponentPropsWithRef } from "react";
import styles from "./inline-title-input.module.css";

export type InlineTitleInputSize = "sm" | "md" | "lg";

export type InlineTitleInputProps = Omit<
  ComponentPropsWithRef<"input">,
  "children" | "size"
> & {
  size?: InlineTitleInputSize;
  mono?: boolean;
};

/**
 * Reusable borderless inline input for document titles and filenames.
 * Keeps its transparent, borderless appearance while editing.
 */
export function InlineTitleInput({
  size = "md",
  mono = false,
  type = "text",
  autoComplete = "off",
  spellCheck = false,
  className = "",
  ...props
}: InlineTitleInputProps) {
  return (
    <input
      {...props}
      type={type}
      data-field-variant="inline"
      autoComplete={autoComplete}
      spellCheck={spellCheck}
      className={[styles.input, styles[size], mono && styles.mono, className]
        .filter(Boolean)
        .join(" ")}
    />
  );
}
