"use client";

import React from "react";
import { X } from "lucide-react";
import s from "../styles.module.css";

interface ShortcutsDialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  items: { key: string; description: string }[];
}

export function ShortcutsDialog({ open, onClose, title, items }: ShortcutsDialogProps) {
  if (!open) return null;

  return (
    <div className={s.modalBackdrop} role="dialog" aria-modal="true" aria-label={title} onClick={onClose}>
      <div className={s.modalCard} onClick={(e) => e.stopPropagation()}>
        <div className={s.sectionHeading}>
          <span>{title}</span>
          <button type="button" className={s.iconBtn} onClick={onClose} aria-label="Close">
            <X size={16} />
          </button>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {items.map((item) => (
            <div
              key={item.key}
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                padding: "8px 10px",
                borderRadius: 8,
                background: "var(--surface-inset)",
                border: "1px solid var(--border)",
                gap: 12,
              }}
            >
              <span style={{ fontSize: "0.86rem" }}>{item.description}</span>
              <kbd
                style={{
                  fontFamily: "var(--font-code)",
                  fontSize: "0.78rem",
                  fontWeight: 700,
                  padding: "3px 8px",
                  borderRadius: 6,
                  background: "var(--palette-lime)",
                  color: "var(--ink)",
                  border: "1px solid var(--ink)",
                  whiteSpace: "nowrap",
                }}
              >
                {item.key}
              </kbd>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
