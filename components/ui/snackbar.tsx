"use client";

import { CircleCheck, CircleAlert, Info, X } from "lucide-react";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import type { SnackbarMessage } from "@/hooks/use-snackbar";
import { useI18n } from "@/lib/i18n/context";
import styles from "./snackbar.module.css";

type SnackbarProps = {
  snackbar: SnackbarMessage | null;
  onDismiss: () => void;
  className?: string;
  inline?: boolean;
};

/** Use inline placement inside native dialogs so feedback stays in the modal top layer. */
export function Snackbar({
  snackbar,
  onDismiss,
  className = "",
  inline = false,
}: SnackbarProps) {
  const { t } = useI18n();
  const [portalTarget, setPortalTarget] = useState<HTMLElement | null>(null);

  // Keep the server output and the first client render identical. Portals can
  // only be attached after hydration has committed.
  useEffect(() => {
    setPortalTarget(document.body);
  }, []);

  const Icon =
    snackbar?.variant === "error"
      ? CircleAlert
      : snackbar?.variant === "info"
        ? Info
        : CircleCheck;

  const content = (
    <div className={`${inline ? styles.inlineRegion : styles.region} ${className}`}>
      <div role="status" aria-live="polite" aria-atomic="true">
        {snackbar ? (
          <div className={styles.snackbar} data-variant={snackbar.variant}>
            <Icon className={styles.icon} size={16} aria-hidden="true" />
            <span className={styles.message}>{snackbar.message}</span>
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

  if (inline) return content;
  return portalTarget ? createPortal(content, portalTarget) : null;
}
