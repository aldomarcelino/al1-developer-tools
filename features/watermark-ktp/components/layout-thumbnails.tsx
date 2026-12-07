"use client";

import type { WatermarkLayout } from "../types";

export function LayoutThumbnail({ layout }: { layout: WatermarkLayout }) {
  return (
    <svg width="64" height="42" viewBox="0 0 64 42" fill="none" aria-hidden="true">
      <rect
        x="2"
        y="2"
        width="60"
        height="38"
        rx="6"
        fill="var(--surface-inset)"
        stroke="var(--border-strong)"
        strokeWidth="1.5"
      />
      {layout === "diagonal" && (
        <g transform="rotate(-24 32 21)">
          <rect x="12" y="18" width="40" height="6" rx="2" fill="var(--palette-orange)" />
        </g>
      )}
      {layout === "repeated" && (
        <g transform="rotate(-24 32 21)" fill="var(--palette-orange)">
          <rect x="8" y="8" width="22" height="4" rx="1.5" />
          <rect x="36" y="8" width="22" height="4" rx="1.5" />
          <rect x="16" y="19" width="22" height="4" rx="1.5" />
          <rect x="44" y="19" width="22" height="4" rx="1.5" />
          <rect x="8" y="30" width="22" height="4" rx="1.5" />
          <rect x="36" y="30" width="22" height="4" rx="1.5" />
        </g>
      )}
      {layout === "centered" && (
        <rect x="16" y="16" width="32" height="10" rx="3" fill="var(--palette-orange)" />
      )}
      {layout === "horizontal" && (
        <rect x="10" y="25" width="44" height="6" rx="2" fill="var(--palette-orange)" />
      )}
      {layout === "border" && (
        <g fill="var(--palette-orange)">
          <rect x="14" y="6" width="36" height="3" rx="1.5" />
          <rect x="14" y="33" width="36" height="3" rx="1.5" />
          <rect x="6" y="12" width="3" height="18" rx="1.5" />
          <rect x="55" y="12" width="3" height="18" rx="1.5" />
        </g>
      )}
    </svg>
  );
}
