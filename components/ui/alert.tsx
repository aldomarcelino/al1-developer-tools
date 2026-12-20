"use client";

import type { ReactNode } from "react";
import { AlertTriangle, CircleAlert, CircleCheck, Info, X } from "lucide-react";
import styles from "./alert.module.css";

export type AlertVariant = "success" | "error" | "warning" | "info";
export type AlertSize = "xs" | "sm" | "md";

export type AlertProps = {
  variant?: AlertVariant;
  size?: AlertSize;
  title?: ReactNode;
  children: ReactNode;
  action?: ReactNode;
  icon?: ReactNode | false;
  onDismiss?: () => void;
  dismissLabel?: string;
  className?: string;
  role?: "status" | "alert";
};

const defaultIcons: Record<AlertVariant, typeof Info> = {
  success: CircleCheck,
  error: CircleAlert,
  warning: AlertTriangle,
  info: Info,
};

/**
 * Reusable inline status/feedback alert following Ramupod Geometric Minimalism.
 */
export function Alert({
  variant = "info",
  size = "md",
  title,
  children,
  action,
  icon,
  onDismiss,
  dismissLabel = "Dismiss",
  className = "",
  role,
}: AlertProps) {
  const Icon = defaultIcons[variant];
  const resolvedRole =
    role ?? (variant === "error" || variant === "warning" ? "alert" : "status");

  return (
    <div
      role={resolvedRole}
      data-variant={variant}
      data-size={size}
      className={[styles.alert, title ? styles.hasTitle : "", className]
        .filter(Boolean)
        .join(" ")}
    >
      <div className={styles.main}>
        {icon !== false ? (
          <span className={styles.icon} aria-hidden="true">
            {icon ?? (
              <Icon
                size={size === "xs" ? 11 : size === "sm" ? 13 : 15}
                strokeWidth={2.2}
              />
            )}
          </span>
        ) : null}
        <div className={styles.content}>
          {title ? <div className={styles.title}>{title}</div> : null}
          <div className={styles.message}>{children}</div>
        </div>
      </div>
      {action || onDismiss ? (
        <div className={styles.actions}>
          {action}
          {onDismiss ? (
            <button
              type="button"
              className={styles.dismiss}
              onClick={onDismiss}
              aria-label={dismissLabel}
            >
              <X size={15} aria-hidden="true" />
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
