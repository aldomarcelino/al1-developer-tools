"use client";

import type { ReactNode } from "react";
import { Checkbox } from "@/components/ui/checkbox";
import { CustomSelect } from "@/components/ui/custom-select";
import { RangeInput } from "@/components/ui/range-input";
import { TextAreaField, TextField } from "@/components/ui/text-field";
import styles from "../studio.module.css";

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className={styles.field}>
      <span>{label}</span>
      {children}
    </label>
  );
}

export function Entry({
  label,
  value,
  onChange,
  multiline = false,
  maxLength = 64000,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  multiline?: boolean;
  maxLength?: number;
}) {
  if (multiline) {
    return (
      <TextAreaField
        label={label}
        rows={4}
        value={value}
        maxLength={maxLength}
        onChange={(event) => onChange(event.target.value)}
      />
    );
  }
  return (
    <TextField
      label={label}
      value={value}
      maxLength={maxLength}
      onChange={(event) => onChange(event.target.value)}
    />
  );
}

export function Choice<T extends string>({
  label,
  value,
  options,
  onChange,
  layout = "stacked",
  variant = "default",
}: {
  label: string;
  value: T;
  options: readonly { value: T; label: string }[];
  onChange: (value: T) => void;
  layout?: "inline" | "stacked" | "side";
  variant?: "default" | "compact";
}) {
  return (
    <CustomSelect
      variant={variant}
      layout={layout}
      label={label}
      ariaLabel={label}
      value={value}
      options={options}
      onChange={(next) => onChange(next as T)}
    />
  );
}

export function Check({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <label className={styles.check}>
      <Checkbox checked={checked} onChange={(event) => onChange(event.target.checked)} />
      <span>{label}</span>
    </label>
  );
}

export function Slider({
  label,
  value,
  min,
  max,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
}) {
  return (
    <Field label={label}>
      <div className={styles.range}>
        <RangeInput
          min={min}
          max={max}
          value={value}
          onChange={(event) => onChange(Number(event.target.value))}
        />
        <output aria-hidden="true">{value}</output>
      </div>
    </Field>
  );
}

export function options<T extends string>(values: readonly T[]) {
  return values.map((value) => ({
    value,
    label: value[0].toUpperCase() + value.slice(1),
  }));
}
