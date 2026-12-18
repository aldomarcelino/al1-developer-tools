"use client";

import { CircleCheck, CircleAlert, Info, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { SnackbarMessage } from "@/hooks/use-snackbar";
import { useI18n } from "@/lib/i18n/context";
import styles from "./snackbar.module.css";

type SnackbarProps = {
  snackbar: SnackbarMessage | null;
  onDismiss: () => void;
  className?: string;
  inline?: boolean;
  dialogOverlay?: boolean;
};

/** Render a dialog overlay from within the dialog so it stays interactive. */
export function Snackbar({
  snackbar,
  onDismiss,
  className = "",
  inline = false,
  dialogOverlay = false,
}: SnackbarProps) {
  const { t } = useI18n();
  const [portalTarget, setPortalTarget] = useState<HTMLElement | null>(null);
  const overlayRef = useRef<HTMLDivElement>(null);

  // Keep the server output and the first client render identical. Portals can
  // only be attached after hydration has committed.
  useEffect(() => {
    setPortalTarget(document.body);
  }, []);

  useEffect(() => {
    const overlay = overlayRef.current;
    if (!overlay || typeof overlay.showPopover !== "function") return;
    const visible = overlay.matches(":popover-open");
    if (snackbar && !visible) overlay.showPopover();
    if (!snackbar && visible) overlay.hidePopover();
  }, [dialogOverlay, snackbar]);

  const Icon =
    snackbar?.variant === "error"
      ? CircleAlert
      : snackbar?.variant === "info"
        ? Info
        : CircleCheck;

  const content = (
    <div
      className={`${inline && !dialogOverlay ? styles.inlineRegion : styles.region} ${className}`}
      ref={dialogOverlay ? overlayRef : undefined}
      popover={dialogOverlay ? "manual" : undefined}
    >
      <div
        role={dialogOverlay ? undefined : "status"}
        aria-live={dialogOverlay ? undefined : "polite"}
        aria-atomic={dialogOverlay ? undefined : "true"}
      >
        {snackbar ? (
          <div className={styles.snackbar} data-variant={snackbar.variant}>
            <Icon className={styles.icon} size={16} aria-hidden="true" />
            <span className={styles.message} aria-hidden={dialogOverlay || undefined}>
              {snackbar.message}
            </span>
            {snackbar.action ? (
              <button
                type="button"
                className={styles.action}
                onClick={() => {
                  snackbar.action?.onClick();
                  onDismiss();
                }}
              >
                {snackbar.action.label}
              </button>
            ) : null}
            <button
              type="button"
              className={styles.dismiss}
              onClick={onDismiss}
              aria-label={t.common.dismissNotification}
            >
              <X size={16} aria-hidden="true" />
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );

  if (dialogOverlay) {
    return (
      <>
        <span
          className={styles.liveRegion}
          role="status"
          aria-live="polite"
          aria-atomic="true"
        >
          {snackbar?.message}
        </span>
        {content}
      </>
    );
  }
  if (inline) return content;
  return portalTarget ? createPortal(content, portalTarget) : null;
}
