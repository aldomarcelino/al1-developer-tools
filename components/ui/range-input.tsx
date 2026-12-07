import type { ComponentPropsWithRef } from "react";

export type RangeInputProps = Omit<
  ComponentPropsWithRef<"input">,
  "type" | "children"
> & {
  /** Use the parent element as the visible track, as in an image comparison. */
  overlay?: boolean;
};

/** Native slider with shared styling and an optional transparent interaction layer. */
export function RangeInput({ className, overlay = false, ...props }: RangeInputProps) {
  const baseClass = overlay
    ? "ramupod-range-input ramupod-range-overlay"
    : "ramupod-range-input";
  return (
    <input
      {...props}
      type="range"
      className={className ? `${baseClass} ${className}` : baseClass}
    />
  );
}
