"use client";

import { useId, type ComponentPropsWithRef, type ReactNode } from "react";
import styles from "./text-field.module.css";

export type TextFieldVariant = "default" | "basic";

type FieldCopy = {
  label?: ReactNode;
  hideLabel?: boolean;
  hint?: ReactNode;
  error?: string | null;
  fieldClassName?: string;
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

function FieldFrame({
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
    <div className={[styles.field, fieldClassName].filter(Boolean).join(" ")}>
      {label && (
        <span
          id={labelId}
          className={[styles.label, hideLabel && styles.srOnly].filter(Boolean).join(" ")}
        >
          {label}
        </span>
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
  mono,
  variant = "default",
  id,
  className,
  "aria-describedby": describedBy,
  "aria-invalid": invalid,
  ...props
}: TextFieldProps) {
  return (
    <FieldFrame {...{ label, hideLabel, hint, error, fieldClassName, id, describedBy }}>
      {(control) => (
        <input
          autoComplete="off"
          {...props}
          {...control}
          aria-invalid={control["aria-invalid"] ?? invalid}
          className={[
            styles.control,
            variant === "basic" && styles.basic,
            mono && styles.mono,
            className,
          ]
            .filter(Boolean)
            .join(" ")}
        />
      )}
    </FieldFrame>
  );
}

export function TextAreaField({
  label,
  hideLabel,
  hint,
  error,
  fieldClassName,
  mono,
  variant = "default",
  id,
  className,
  "aria-describedby": describedBy,
  "aria-invalid": invalid,
  ...props
}: TextAreaFieldProps) {
  return (
    <FieldFrame {...{ label, hideLabel, hint, error, fieldClassName, id, describedBy }}>
      {(control) => (
        <textarea
          autoComplete="off"
          {...props}
          {...control}
          aria-invalid={control["aria-invalid"] ?? invalid}
          className={[
            styles.control,
            variant === "basic" && styles.basic,
            mono && styles.mono,
            className,
          ]
            .filter(Boolean)
            .join(" ")}
        />
      )}
    </FieldFrame>
  );
}
