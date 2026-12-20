/**
 * Canonical Ramupod brand & semantic colors.
 * Keep in sync with `styles/base/tokens.css`.
 */

export const BRAND_COLORS = {
  // 7 core brand & neutral colors
  ink: "#191a15",
  surface: "#ffffff",
  white: "#ffffff",
  black: "#000000",
  muted: "#525252",
  mutedDark: "#bcbcbc",
  gray700: "#3f3f46",
  transparent: "#00000000",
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

/** Neutral document/print export colors used outside interactive DOM CSS variables. */
export const EXPORT_COLORS = {
  paperBg: BRAND_COLORS.white,
  paperInk: BRAND_COLORS.ink,
  surfaceSubtle: "#f6f7f5",
  surfaceCode: "#f3f4f1",
  borderSoft: "#e2e4df",
  borderTable: "#d7dad4",
} as const;

/** Sample and default colors for editable image backgrounds. */
export const IMAGE_BACKGROUND_COLORS = {
  customExample: "#787878",
  cutoutDefault: "#d5e8ff",
} as const;

/** SVG mascot illustration palette centralized alongside canonical brand colors. */
export const MASCOT_PALETTE = {
  stoneMain: "#574c41",
  stoneLight: "#716355",
  stoneDark: "#3c342d",
  magmaCore: "#ffd454",
  mossDark: "#18a86b",
  leafBright: "#c9ec49",
  dustWarm: "#d9c6b0",
  dustLight: "#e6d6c3",
  blazerFill: "#2c3648",
  lapelFill: "#222a38",
  trousersFill: "#35383d",
  clipboardFill: "#c8cac4",
  charcoalFill: "#272a2e",
  slateMuted: "#8c908a",
  owlOrangeDeep: "#e36e12",
  beakGold: "#ffbd38",
  speckleLime: "#d9e655",
  coralAccent: "#ff6b4a",
  jacketFill: "#2c2d29",
  varsitySleeve: "#f4f4ee",
  backpackFill: "#3f413c",
  backpackPocket: "#2e302c",
  pantsFill: "#3a3c37",
  cuffFill: "#282a26",
  notebookCover: "#d7d8d2",
  darkInk1a: "#1a1b16",
  darkInk23: "#23241d",
  darkInk1e: "#1e1f1a",
  darkInk0d: "#0d0e0b",
  lightPaper: "#e4e6df",
  gauntletGold: "#f5b82e",
  gauntletShade: "#c98512",
  spaceBlue: "#38bdf8",
  otterHead: "#ff6b2d",
  otterHeadShade: "#d84b1e",
  otterCream: "#fde8a6",
  otterCreamShade: "#fbc15f",
  otterArm: "#e26a12",
  otterArmShade: "#c4530b",
  otterTail: "#8c3d0e",
  otterTailLight: "#a64c15",
  creatorPurple: "#7c5cd6",
  creatorPurpleDark: "#5d3eb2",
} as const;

/** CSS custom property references for React UI styles & SVG attributes. */
export const CSS_TOKENS = {
  bg: "var(--bg)",
  text: "var(--text)",
  ink: "var(--ink)",
  surface: "var(--surface)",
  white: "var(--white)",
  muted: "var(--muted)",
  mutedLight: "var(--muted-light)",
  gray700: "var(--gray-700)",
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
