/**
 * Canonical Ramupod brand & semantic colors.
 * Keep in sync with `styles/base/tokens.css`.
 */

export const BRAND_COLORS = {
  // 7 core brand & neutral colors
  ink: "#191a15",
  surface: "#ffffff",
  muted: "#525252",
  mutedDark: "#bcbcbc",
  orange: "#ff861f",
  lime: "#f6fa70",
  lilac: "#eea6f2",
  green: "#26d88d",

  // Semantic status colors
  success: "#28a576",
  error: "#ff0000",
  info: "#eea6f2",
  warning: "#ff861f",
};

/** CSS custom property references for React UI styles & SVG attributes. */
export const CSS_TOKENS = {
  ink: "var(--ink)",
  surface: "var(--surface)",
  muted: "var(--muted)",
  orange: "var(--palette-orange)",
  lime: "var(--palette-lime)",
  lilac: "var(--palette-lilac)",
  green: "var(--palette-green)",
  success: "var(--success)",
  error: "var(--error)",
  info: "var(--info)",
  warning: "var(--warning)",
} as const;

export type BrandColorHex = (typeof BRAND_COLORS)[keyof typeof BRAND_COLORS];
