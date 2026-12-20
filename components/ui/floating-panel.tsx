"use client";

import type { ReactNode } from "react";
import styles from "./floating-panel.module.css";

export interface FloatingPanelProps {
  title?: ReactNode;
  headerActions?: ReactNode;
  ariaLabel?: string;
  children: ReactNode;
  footer?: ReactNode;
  className?: string;
  bodyClassName?: string;
  as?: "aside" | "section" | "div";
}

/**
 * Reusable floating panel surface for full-canvas studio workspaces (e.g. Figma-like explorers & inspectors).
 */
export function FloatingPanel({
  title,
  headerActions,
  ariaLabel,
  children,
  footer,
  className = "",
  bodyClassName = "",
  as: Tag = "aside",
}: FloatingPanelProps) {
  return (
    <Tag
      className={[styles.panel, className].filter(Boolean).join(" ")}
      aria-label={ariaLabel}
    >
      {title !== undefined || headerActions ? (
        <div className={styles.header}>
          {title !== undefined ? <span className={styles.title}>{title}</span> : null}
          {headerActions ? (
            <div className={styles.headerActions}>{headerActions}</div>
          ) : null}
        </div>
      ) : null}
      <div className={[styles.body, bodyClassName].filter(Boolean).join(" ")}>
        {children}
      </div>
      {footer ? <div className={styles.footer}>{footer}</div> : null}
    </Tag>
  );
}
