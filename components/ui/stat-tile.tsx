import type { ReactNode } from "react";
import styles from "./stat-tile.module.css";

export type StatTileTone = "default" | "lime" | "lilac" | "mint" | "orange";

export interface StatTileProps {
  label: ReactNode;
  value: ReactNode;
  tone?: StatTileTone;
  mono?: boolean;
  className?: string;
}

/** Compact metric/inspector tile aligned with the product palette. */
export function StatTile({
  label,
  value,
  tone = "default",
  mono = true,
  className,
}: StatTileProps) {
  return (
    <div
      className={[styles.tile, tone !== "default" && styles[tone], className]
        .filter(Boolean)
        .join(" ")}
    >
      <div className={styles.label}>{label}</div>
      <div className={[styles.value, mono && styles.mono].filter(Boolean).join(" ")}>
        {value}
      </div>
    </div>
  );
}
