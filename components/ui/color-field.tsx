"use client";

import { ColorPicker } from "@/components/ui/color-picker";
import type { ComponentPropsWithoutRef, ReactNode } from "react";
import { FieldFrame, TextField, type TextFieldVariant } from "./text-field";
import styles from "./color-field.module.css";

export type ColorFieldProps = Omit<
  ComponentPropsWithoutRef<"input">,
  "children" | "type" | "value" | "onChange"
> & {
  label?: ReactNode;
  hideLabel?: boolean;
  hint?: ReactNode;
  error?: string | null;
  fieldClassName?: string;
  pickerLabel: string;
  /** A valid six-digit hex value for the picker, including while text is invalid. */
  pickerValue: string;
  value: string;
  onChange: (value: string) => void;
  variant?: TextFieldVariant;
  mono?: boolean;
};

export function ColorField({
  label,
  hideLabel,
  hint,
  error,
  fieldClassName,
  pickerLabel,
  pickerValue,
  value,
  onChange,
  variant = "default",
  mono,
  id,
  disabled,
  className,
  ...props
}: ColorFieldProps) {
  return (
    <FieldFrame
      label={label}
      hideLabel={hideLabel}
      hint={hint}
      error={error}
      fieldClassName={fieldClassName}
      id={id}
      describedBy={props["aria-describedby"]}
    >
      {(control) => (
        <div className={styles.controls}>
          <ColorPicker
            className={styles.picker}
            data-field-variant={variant}
            aria-label={pickerLabel}
            aria-describedby={control["aria-describedby"]}
            value={pickerValue}
            disabled={disabled || props.readOnly}
            onChange={(hex) => onChange(hex)}
          />
          <TextField
            {...props}
            {...control}
            standalone
            type="text"
            value={value}
            disabled={disabled}
            variant={variant}
            mono={mono}
            className={[styles.text, className].filter(Boolean).join(" ")}
            onChange={(event) => onChange(event.target.value)}
          />
        </div>
      )}
    </FieldFrame>
  );
}
