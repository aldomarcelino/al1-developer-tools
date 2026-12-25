"use client";

import { ChevronDown } from "lucide-react";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { useI18n } from "@/lib/i18n/context";
import { ActionButton, type ActionButtonProps } from "./action-button";
import styles from "./action-menu.module.css";

export interface ActionMenuItem {
  id: string;
  label: ReactNode;
  icon?: ReactNode;
  disabled?: boolean;
  onSelect: () => void;
}

export interface ActionMenuProps {
  label: ReactNode;
  icon?: ReactNode;
  items: readonly ActionMenuItem[];
  variant?: ActionButtonProps["variant"];
  size?: ActionButtonProps["size"];
  loading?: boolean;
  disabled?: boolean;
  align?: "left" | "right";
  title?: string;
  ariaLabel?: string;
  className?: string;
}

/**
 * Reusable dropdown menu button built on ActionButton.
 * Closes on outside click, Escape, or item selection.
 */
export function ActionMenu({
  label,
  icon,
  items,
  variant = "secondary",
  size = "sm",
  loading = false,
  disabled = false,
  align = "right",
  title,
  ariaLabel,
  className = "",
}: ActionMenuProps) {
  const { locale } = useI18n();
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const menuId = useId();

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      if (!wrapperRef.current?.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <div
      ref={wrapperRef}
      className={[styles.wrapper, className].filter(Boolean).join(" ")}
    >
      <ActionButton
        variant={variant}
        size={size}
        loading={loading}
        disabled={disabled}
        title={title}
        aria-label={ariaLabel}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-controls={open ? menuId : undefined}
        onClick={() => setOpen((prev) => !prev)}
      >
        {icon}
        <span>{label}</span>
        <ChevronDown size={13} style={{ opacity: 0.72 }} aria-hidden="true" />
      </ActionButton>

      {open && (
        <>
          <div
            className={styles.sheetBackdrop}
            aria-hidden="true"
            onClick={() => setOpen(false)}
          />
          <div
            id={menuId}
            role="menu"
            className={[styles.menu, align === "left" && styles.alignLeft]
              .filter(Boolean)
              .join(" ")}
          >
            <div className={styles.sheetHandle} aria-hidden="true">
              <span />
            </div>
            <div className={styles.menuList}>
              {items.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  role="menuitem"
                  disabled={item.disabled}
                  className={styles.item}
                  onClick={() => {
                    setOpen(false);
                    item.onSelect();
                  }}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </button>
              ))}
            </div>
            <button
              type="button"
              className={styles.sheetCancel}
              onClick={() => setOpen(false)}
            >
              {locale === "id" ? "Batal" : "Cancel"}
            </button>
          </div>
        </>
      )}
    </div>
  );
}
