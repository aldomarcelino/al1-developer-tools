"use client";

import { useId, type ComponentPropsWithRef, type ReactNode } from "react";
import type { FieldVariant } from "./field-control";
import fieldStyles from "./field-control.module.css";
import styles from "./text-field.module.css";

export type TextFieldVariant = FieldVariant;

type FieldCopy = {
  label?: ReactNode;
  hideLabel?: boolean;
  hint?: ReactNode;
  error?: string | null;
  fieldClassName?: string;
  /** Render without a wrapper when the caller already owns the field layout. */
  standalone?: boolean;
  mono?: boolean;
  variant?: TextFieldVariant;
};

export type TextFieldProps = Omit<ComponentPropsWithRef<"input">, "children"> & FieldCopy;
export type TextAreaFieldProps = Omit<ComponentPropsWithRef<"textarea">, "children"> &
  FieldCopy;

type FieldControlProps = {
  id: string;
  "aria-labelledby"?: string;
  "aria-describedby"?: string;
  "aria-invalid"?: true;
};

export function FieldFrame({
  label,
  hideLabel,
  hint,
  error,
  fieldClassName,
  id,
  describedBy,
  children,
}: FieldCopy & {
  id?: string;
  describedBy?: string;
  children: (props: FieldControlProps) => ReactNode;
}) {
  const generatedId = useId();
  const controlId = id ?? generatedId;
  const labelId = label ? controlId + "-label" : undefined;
  const hintId = hint ? controlId + "-hint" : undefined;
  const errorId = error ? controlId + "-error" : undefined;
  const description = [errorId, hintId, describedBy].filter(Boolean).join(" ");

  return (
    <div
      className={[fieldStyles.field, styles.field, fieldClassName]
        .filter(Boolean)
        .join(" ")}
    >
      {label && (
        <label
          data-field-label=""
          id={labelId}
          htmlFor={controlId}
          className={[fieldStyles.label, hideLabel && styles.srOnly]
            .filter(Boolean)
            .join(" ")}
        >
          {label}
        </label>
      )}
      {children({
        id: controlId,
        "aria-labelledby": labelId,
        "aria-describedby": description || undefined,
        "aria-invalid": error ? true : undefined,
      })}
      {hint && <p id={hintId}>{hint}</p>}
      {error && (
        <p id={errorId} className={styles.error} role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

export function TextField({
  label,
  hideLabel,
  hint,
  error,
  fieldClassName,
  standalone = false,
  mono,
  variant = "default",
  id,
  className,
  "aria-labelledby": labelledBy,
  "aria-describedby": describedBy,
  "aria-invalid": invalid,
  ...props
}: TextFieldProps) {
  const renderControl = (control: Partial<FieldControlProps>) => (
    <input
      autoComplete="off"
      {...props}
      {...control}
      aria-labelledby={control["aria-labelledby"] ?? labelledBy}
      aria-invalid={control["aria-invalid"] ?? invalid}
      data-field-variant={variant}
      className={[fieldStyles.control, styles.control, mono && styles.mono, className]
        .filter(Boolean)
        .join(" ")}
    />
  );

  if (standalone && !label && !hint && !error && !fieldClassName) {
    return renderControl({ id, "aria-describedby": describedBy });
  }

  return (
    <FieldFrame {...{ label, hideLabel, hint, error, fieldClassName, id, describedBy }}>
      {renderControl}
    </FieldFrame>
  );
}

export function TextAreaField({
  label,
  hideLabel,
  hint,
  error,
  fieldClassName,
  standalone = false,
  mono,
  variant = "default",
  id,
  className,
  "aria-labelledby": labelledBy,
  "aria-describedby": describedBy,
  "aria-invalid": invalid,
  ...props
}: TextAreaFieldProps) {
  const renderControl = (control: Partial<FieldControlProps>) => (
    <textarea
      autoComplete="off"
      {...props}
      {...control}
      aria-labelledby={control["aria-labelledby"] ?? labelledBy}
      aria-invalid={control["aria-invalid"] ?? invalid}
      data-field-variant={variant}
      className={[fieldStyles.control, styles.control, mono && styles.mono, className]
        .filter(Boolean)
        .join(" ")}
    />
  );

  if (standalone && !label && !hint && !error && !fieldClassName) {
    return renderControl({ id, "aria-describedby": describedBy });
  }

  return (
    <FieldFrame {...{ label, hideLabel, hint, error, fieldClassName, id, describedBy }}>
      {renderControl}
    </FieldFrame>
  );
}
