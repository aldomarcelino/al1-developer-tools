"use client";

import { X } from "lucide-react";
import { type CSSProperties, type ReactNode, useEffect, useId, useRef } from "react";
import { useI18n } from "@/lib/i18n/context";
import styles from "./modal-dialog.module.css";

export interface ModalDialogProps {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  eyebrow?: ReactNode;
  ariaLabel?: string;
  maxWidth?: number;
  children: ReactNode;
  footer?: ReactNode;
  className?: string;
  bodyClassName?: string;
  dismissible?: boolean;
}

/**
 * Reusable native modal `<dialog>` shell following Ramupod's geometric minimalism.
 * Handles top-layer stacking, Esc dismissal, light dismiss with fallback, and scroll containment.
 */
export function ModalDialog({
  open,
  onClose,
  title,
  eyebrow,
  ariaLabel,
  maxWidth = 780,
  children,
  footer,
  className = "",
  bodyClassName = "",
  dismissible = true,
}: ModalDialogProps) {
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

  // Fallback light-dismiss for browsers without native `closedby="any"` (e.g. Safari)
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || !open || !dismissible) return;
    if ("closedBy" in HTMLDialogElement.prototype) return;

    const isOutside = (e: PointerEvent) => {
      if (e.target !== dialog) return false;
      const rect = dialog.getBoundingClientRect();
      return (
        e.clientX < rect.left ||
        e.clientX > rect.right ||
        e.clientY < rect.top ||
        e.clientY > rect.bottom
      );
    };

    let pressedOutside = false;
    const onPointerDown = (e: PointerEvent) => {
      pressedOutside = isOutside(e);
    };
    const onPointerUp = (e: PointerEvent) => {
      if (pressedOutside && isOutside(e)) {
        dialog.close();
      }
      pressedOutside = false;
    };

    dialog.addEventListener("pointerdown", onPointerDown);
    dialog.addEventListener("pointerup", onPointerUp);
    return () => {
      dialog.removeEventListener("pointerdown", onPointerDown);
      dialog.removeEventListener("pointerup", onPointerUp);
    };
  }, [dismissible, open]);

  return (
    <dialog
      ref={dialogRef}
      {...({ closedby: dismissible ? "any" : "none" } as Record<string, string>)}
      className={[styles.dialog, className].filter(Boolean).join(" ")}
      style={{ "--modal-max-width": `${maxWidth}px` } as CSSProperties}
      aria-labelledby={ariaLabel ? undefined : titleId}
      aria-label={ariaLabel}
      onClose={onClose}
      onCancel={(event) => {
        if (!dismissible) event.preventDefault();
      }}
    >
      {open && (
        <>
          <div className={styles.header}>
            <div className={styles.titleGroup}>
              {eyebrow ? <span className={styles.eyebrow}>{eyebrow}</span> : null}
              <h1 id={titleId} className={styles.title}>
                {title}
              </h1>
            </div>
            <button
              type="button"
              className={styles.closeButton}
              aria-label={t.common.closeDialog}
              disabled={!dismissible}
              onClick={() => dialogRef.current?.close()}
            >
              <X size={15} aria-hidden="true" />
            </button>
          </div>
          <div className={[styles.body, bodyClassName].filter(Boolean).join(" ")}>
            {children}
          </div>
          {footer ? <div className={styles.footer}>{footer}</div> : null}
        </>
      )}
    </dialog>
  );
}
