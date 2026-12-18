"use client";

import React, { forwardRef, useId, useMemo, useState } from "react";
import { flushSync } from "react-dom";
import {
  formatCurrencyInputDisplay,
  parseCurrencyInput,
  resolveCurrencyInputSpec,
  type CurrencyCode,
} from "@/lib/format/currency";
import fieldStyles from "./field-control.module.css";
import { TextField, type TextFieldProps } from "./text-field";
import textFieldStyles from "./text-field.module.css";
import styles from "./currency-text-field.module.css";

export interface CurrencyTextFieldProps extends Omit<
  TextFieldProps,
  "type" | "value" | "defaultValue" | "onChange" | "ref" | "standalone"
> {
  value: number;
  onValueChange: (value: number) => void;
  /** ISO currency code (e.g. "IDR", "USD") used to infer locale, decimals, and symbol. */
  currency?: CurrencyCode | (string & {});
  /** Override locale used for thousand and decimal separators. */
  locale?: string;
  /** Override maximum decimal places shown on blur. */
  decimals?: number;
  /** Override currency symbol (used when `prefixSymbol` is true). */
  symbol?: string;
  /**
   * Show currency symbol prefix inside the input control.
   * Pass `true` to use the resolved currency symbol, or a custom string (e.g. "Rp").
   */
  prefixSymbol?: boolean | string;
  /** Allow negative values (default: false). */
  allowNegative?: boolean;
  /** Group digits while editing a non-negative, whole-number amount. */
  groupWholeDigitsOnChange?: boolean;
  /** Report a rejected entry in whole-number editing mode. */
  onInvalidWholeInput?: () => void;
}

/**
 * Reusable locale-aware currency input built on TextField & field-control styles.
 * - Formats with locale thousand separators on blur (e.g. 15.000.000 for IDR, 1,200 for USD)
 * - Displays 0 as empty so placeholders stay visible and avoids accidental leading-zero typing
 * - Supports both framed (label/hint/error) and standalone layouts, with optional inline prefix symbol
 */
export const CurrencyTextField = forwardRef<HTMLInputElement, CurrencyTextFieldProps>(
  function CurrencyTextField(
    {
      value,
      onValueChange,
      currency = "IDR",
      locale,
      decimals,
      symbol,
      prefixSymbol = false,
      allowNegative = false,
      groupWholeDigitsOnChange = false,
      onInvalidWholeInput,
      label,
      hideLabel,
      hint,
      error,
      fieldClassName,
      placeholder = "0",
      variant = "default",
      mono = true,
      disabled,
      id,
      className = "",
      onFocus,
      onBlur,
      "aria-labelledby": labelledBy,
      "aria-describedby": describedBy,
      "aria-invalid": invalid,
      ...props
    },
    ref
  ) {
    const generatedId = useId();
    const [focused, setFocused] = useState(false);
    const [draft, setDraft] = useState("");

    const formatOptions = useMemo(
      () => ({ currency, locale, decimals, symbol, allowNegative }),
      [currency, locale, decimals, symbol, allowNegative]
    );

    const spec = useMemo(() => resolveCurrencyInputSpec(formatOptions), [formatOptions]);
    const formatWhileEditing =
      groupWholeDigitsOnChange && spec.decimals === 0 && !allowNegative;

    const resolvedPrefix =
      typeof prefixSymbol === "string" ? prefixSymbol : prefixSymbol ? spec.symbol : "";

    const formattedValue = useMemo(
      () => formatCurrencyInputDisplay(value, formatOptions),
      [value, formatOptions]
    );

    const displayValue = focused ? draft : formattedValue;

    const handleFocus = (ev: React.FocusEvent<HTMLInputElement>) => {
      setFocused(true);
      const initial = value === 0 || (!allowNegative && value < 0) ? "" : formattedValue;
      setDraft(initial);
      if (initial) {
        const target = ev.currentTarget;
        requestAnimationFrame(() => target.select());
      }
      onFocus?.(ev);
    };

    const handleBlur = (ev: React.FocusEvent<HTMLInputElement>) => {
      setFocused(false);
      onBlur?.(ev);
    };

    const handleChange = (ev: React.ChangeEvent<HTMLInputElement>) => {
      const input = ev.currentTarget;
      const raw = input.value;
      if (formatWhileEditing) {
        const separator = formatCurrencyInputDisplay(1000, formatOptions).replace(
          /\d/g,
          ""
        );
        const trimmed = raw.trim();
        const numberText =
          resolvedPrefix && trimmed.toLowerCase().startsWith(resolvedPrefix.toLowerCase())
            ? trimmed.slice(resolvedPrefix.length).trimStart()
            : trimmed;
        const digits = separator ? numberText.replaceAll(separator, "") : numberText;
        const amount = Number(digits);
        const grouped = formatCurrencyInputDisplay(amount, formatOptions);
        const edit = ev.nativeEvent as InputEvent;
        const insertsGroup = separator && edit.data === separator;
        const insertsWholeValue =
          edit.inputType === "insertFromPaste" || (edit.data?.length ?? 0) > 1;
        if (
          (trimmed &&
            (!/^\d+$/.test(digits) || !Number.isSafeInteger(amount) || amount <= 0)) ||
          insertsGroup ||
          (insertsWholeValue && digits !== numberText && numberText !== grouped)
        ) {
          onInvalidWholeInput?.();
          return;
        }

        const digitsBeforeCaret = raw
          .slice(0, input.selectionStart ?? raw.length)
          .replace(/\D/g, "").length;
        let caret = 0;
        let remaining = digitsBeforeCaret;
        while (caret < grouped.length && remaining > 0) {
          if (/\d/.test(grouped.charAt(caret))) remaining -= 1;
          caret += 1;
        }
        flushSync(() => {
          setDraft(grouped);
          onValueChange(amount);
        });
        if (input.value !== grouped) input.value = grouped;
        input.setSelectionRange(caret, caret);
        return;
      }

      setDraft(raw);
      if (!raw.trim()) {
        onValueChange(0);
        return;
      }
      const parsed = parseCurrencyInput(raw, formatOptions);
      if (parsed !== null && (allowNegative || parsed >= 0)) {
        onValueChange(parsed);
      }
    };

    const framed = Boolean(label || hint || error || fieldClassName);

    if (!resolvedPrefix) {
      return (
        <TextField
          {...props}
          ref={ref}
          id={id}
          type="text"
          inputMode={formatWhileEditing ? "numeric" : "decimal"}
          standalone={!framed}
          label={label}
          hideLabel={hideLabel}
          hint={hint}
          error={error}
          fieldClassName={fieldClassName}
          placeholder={placeholder}
          variant={variant}
          mono={mono}
          disabled={disabled}
          className={className}
          aria-labelledby={labelledBy}
          aria-describedby={describedBy}
          aria-invalid={invalid}
          value={displayValue}
          onFocus={handleFocus}
          onBlur={handleBlur}
          onChange={handleChange}
        />
      );
    }

    const controlId = id ?? generatedId;
    const labelId = label ? `${controlId}-label` : undefined;
    const hintId = hint ? `${controlId}-hint` : undefined;
    const errorId = error ? `${controlId}-error` : undefined;
    const mergedDescribedBy = [errorId, hintId, describedBy].filter(Boolean).join(" ");
    const isInvalid = Boolean(error || invalid);

    const prefixControl = (
      <div
        data-field-variant={variant}
        data-invalid={isInvalid ? "true" : undefined}
        data-disabled={disabled ? "true" : undefined}
        className={[
          fieldStyles.control,
          textFieldStyles.control,
          mono && textFieldStyles.mono,
          styles.prefixGroup,
          className,
        ]
          .filter(Boolean)
          .join(" ")}
      >
        <span className={styles.prefixSymbol} aria-hidden="true">
          {resolvedPrefix}
        </span>
        <input
          autoComplete="off"
          {...props}
          ref={ref}
          id={framed ? controlId : id}
          type="text"
          inputMode={formatWhileEditing ? "numeric" : "decimal"}
          placeholder={placeholder}
          disabled={disabled}
          aria-labelledby={framed ? (labelId ?? labelledBy) : labelledBy}
          aria-describedby={mergedDescribedBy || undefined}
          aria-invalid={isInvalid ? true : undefined}
          className={styles.prefixInput}
          value={displayValue}
          onFocus={handleFocus}
          onBlur={handleBlur}
          onChange={handleChange}
        />
      </div>
    );

    if (!framed) {
      return prefixControl;
    }

    return (
      <div
        className={[fieldStyles.field, textFieldStyles.field, fieldClassName]
          .filter(Boolean)
          .join(" ")}
      >
        {label ? (
          <label
            data-field-label=""
            id={labelId}
            htmlFor={controlId}
            className={[fieldStyles.label, hideLabel && textFieldStyles.srOnly]
              .filter(Boolean)
              .join(" ")}
          >
            {label}
          </label>
        ) : null}
        {prefixControl}
        {hint ? <p id={hintId}>{hint}</p> : null}
        {error ? (
          <p id={errorId} className={textFieldStyles.error} role="alert">
            {error}
          </p>
        ) : null}
      </div>
    );
  }
);
