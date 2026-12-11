"use client";

import { ArrowUpRight, Trash2, X } from "lucide-react";
import { type ReactNode, useEffect, useId, useRef } from "react";
import { useI18n } from "@/lib/i18n/context";
import styles from "./confirm-dialog.module.css";

export type ConfirmDialogTone = "danger" | "primary";

export interface ConfirmDialogProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  eyebrow?: string;
  description?: ReactNode;
  children?: ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  tone?: ConfirmDialogTone;
  confirmIcon?: ReactNode;
  confirmDisabled?: boolean;
  maxWidth?: number;
}

/** Shared native modal confirmation dialog in Ramupod's playful geometric minimalism style. */
export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  eyebrow,
  description,
  children,
  confirmLabel,
  cancelLabel,
  tone = "danger",
  confirmIcon,
  confirmDisabled = false,
  maxWidth,
}: ConfirmDialogProps) {
  const { t } = useI18n();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  const resolvedCancelLabel = cancelLabel ?? t.common.cancel;
  const badgeLabel = eyebrow ?? t.common.confirm;

  const actionIcon =
    confirmIcon !== undefined ? (
      confirmIcon
    ) : tone === "danger" ? (
      <Trash2 size={14} aria-hidden="true" />
    ) : (
      <ArrowUpRight size={15} aria-hidden="true" />
    );

  return (
    <dialog
      ref={dialogRef}
      className={styles.dialog}
      style={maxWidth ? { maxWidth } : undefined}
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          dialogRef.current?.close();
        }
      }}
    >
      {open && (
        <div className={styles.content}>
          <div className={styles.topBar}>
            <span className={styles.eyebrowPill}>
              <span className={styles.eyebrowDot} data-tone={tone} aria-hidden="true" />
              {badgeLabel}
            </span>
            <button
              type="button"
              className={styles.closeButton}
              aria-label={t.common.closeDialog}
              onClick={() => dialogRef.current?.close()}
            >
              <X size={15} aria-hidden="true" />
            </button>
          </div>

          <h2 id={titleId} className={styles.title}>
            {title}
          </h2>

          {description && <p className={styles.body}>{description}</p>}
          {children && <div className={styles.extra}>{children}</div>}

          <div className={styles.actions}>
            <button
              type="button"
              className={styles.cancelButton}
              autoFocus={tone === "danger"}
              onClick={() => dialogRef.current?.close()}
            >
              {resolvedCancelLabel}
            </button>
            <button
              type="button"
              className={styles.confirmButton}
              data-tone={tone}
              disabled={confirmDisabled}
              autoFocus={tone === "primary"}
              onClick={onConfirm}
            >
              {actionIcon}
              {confirmLabel}
            </button>
          </div>
        </div>
      )}
    </dialog>
  );
}
