"use client";

import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";
import { TextField, type TextFieldProps } from "./text-field";
import fieldStyles from "./field-control.module.css";

export interface NumberInputProps extends Omit<
  TextFieldProps,
  "type" | "ref" | "mono" | "standalone"
> {
  /** Use text when the form needs to preserve the entered decimal separator. */
  type?: "number" | "text";
}

/**
 * Clean NumberInput component.
 * - Hides default browser spinners (increase/decrease arrows)
 * - Disables accidental mouse wheel value scrolling when hovering or focused
 */
export const NumberInput = forwardRef<HTMLInputElement, NumberInputProps>(
  function NumberInput(
    {
      className = "",
      type = "number",
      onWheel,
      variant = "default",
      label,
      hideLabel,
      hint,
      error,
      fieldClassName,
      ...props
    },
    ref
  ) {
    const inputRef = useRef<HTMLInputElement>(null);

    const framed = Boolean(label || hint || error || fieldClassName);

    useImperativeHandle(ref, () => inputRef.current as HTMLInputElement);

    useEffect(() => {
      const el = inputRef.current;
      if (!el || type !== "number") return;

      // Prevent non-passive mouse wheel delta from altering input value
      const handleWheel = (e: WheelEvent) => {
        e.preventDefault();
      };

      el.addEventListener("wheel", handleWheel, { passive: false });
      return () => {
        el.removeEventListener("wheel", handleWheel);
      };
    }, [type, framed]);

    const handleReactWheel: TextFieldProps["onWheel"] = (e) => {
      // Blur if focused to ensure no value increment occurs
      e.currentTarget.blur();
      onWheel?.(e);
    };

    const inputProps = {
      ...props,
      ref: inputRef,
      type,
      onWheel: type === "number" ? handleReactWheel : onWheel,
    };
    return framed ? (
      <TextField
        {...inputProps}
        className={`number-input-clean ${className}`.trim()}
        label={label}
        hideLabel={hideLabel}
        hint={hint}
        error={error}
        fieldClassName={fieldClassName}
        variant={variant}
      />
    ) : (
      <input
        {...inputProps}
        className={`${fieldStyles.control} number-input-clean ${className}`.trim()}
        data-field-variant={variant}
      />
    );
  }
);
