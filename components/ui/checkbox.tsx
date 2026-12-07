"use client";

import { useCallback, type ComponentPropsWithRef } from "react";

export type CheckboxProps = Omit<ComponentPropsWithRef<"input">, "type" | "children"> & {
  indeterminate?: boolean;
};

/** Native checkbox with a shared appearance and optional mixed state. */
export function Checkbox({
  className,
  indeterminate = false,
  ref,
  ...props
}: CheckboxProps) {
  const attachRef = useCallback(
    (input: HTMLInputElement | null) => {
      if (input) input.indeterminate = indeterminate;
      if (typeof ref === "function") return ref(input);
      if (ref) ref.current = input;
    },
    [indeterminate, ref]
  );

  return (
    <input
      {...props}
      ref={attachRef}
      type="checkbox"
      className={className ? `ramupod-checkbox ${className}` : "ramupod-checkbox"}
    />
  );
}
