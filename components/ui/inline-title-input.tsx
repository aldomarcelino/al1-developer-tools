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
 * Never renders a border or focus ring box when clicked or focused.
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
      autoComplete={autoComplete}
      spellCheck={spellCheck}
      className={[styles.input, styles[size], mono && styles.mono, className]
        .filter(Boolean)
        .join(" ")}
    />
  );
}
