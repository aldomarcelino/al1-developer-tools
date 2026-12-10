import { BRAND_COLORS } from "../lib/brand-colors.ts";
/** Single design source for the inline mark, favicons, and generated brand assets. */
export const brand = {
  name: "Ramupod",
  wordmark: "ramupod",
  tagline: "Useful tools. Less effort.",
  positioning: "Everyday Digital Toolkit",
  description:
    "Edit and merge PDFs, compress and convert images, and format JSON with Ramupod’s free browser-based tools. No account needed.",
} as const;

export const brandMark = {
  viewBox: "0 0 1024 1024",
  standaloneViewBox: "90 270 840 480",
  capsuleViewBox: "80 260 860 500",
  aspectRatio: 840 / 480, // 1.75
  capsuleAspectRatio: 860 / 500, // 1.72
  ink: BRAND_COLORS.ink,
  white: BRAND_COLORS.surface,
  orange: BRAND_COLORS.orange,
  orangeOnLight: BRAND_COLORS.orange,
  radius: 220,
  capsuleRadius: 250,
  whitePath:
    "M 296.0 279.0 c -23.4 2.9 -50.4 11.1 -71.1 21.6 -44.9 22.8 -81.2 58.9 -103.7 103.0 -17.8 35.0 -26.2 69.8 -26.2 108.7 0.0 90.7 51.6 173.8 131.9 212.3 19.0 9.2 35.5 14.5 56.6 18.5 16.0 3.1 45.6 3.7 63.5 1.4 89.9 -11.4 167.7 -82.1 190.4 -173.0 4.1 -16.6 7.6 -42.4 7.6 -56.6 l 0.0 -2.9 -35.4 -0.0 -35.5 -0.0 -0.5 4.2 c -0.3 2.4 -0.8 7.9 -1.1 12.2 -2.2 32.2 -17.0 66.5 -40.3 93.1 -22.5 25.7 -55.9 44.5 -89.0 50.0 -13.7 2.3 -40.6 1.6 -53.3 -1.3 -20.2 -4.8 -39.5 -13.4 -55.9 -25.0 -12.1 -8.6 -28.6 -25.1 -37.3 -37.2 -12.2 -17.2 -23.1 -41.8 -27.1 -61.2 -4.4 -21.1 -4.6 -46.0 -0.6 -66.3 11.3 -57.3 51.2 -104.0 104.5 -122.3 16.6 -5.7 23.8 -6.7 47.0 -6.7 16.6 -0.0 22.7 0.4 29.3 1.8 25.1 5.6 46.8 16.3 67.2 33.3 12.5 10.4 20.8 19.9 30.5 34.7 3.1 4.9 5.9 8.7 6.0 8.5 0.2 -0.2 1.9 -4.6 3.8 -9.8 7.0 -19.1 15.7 -36.7 26.8 -54.1 2.7 -4.2 4.9 -8.0 4.9 -8.5 0.0 -1.4 -23.4 -24.4 -31.0 -30.5 -28.9 -23.1 -64.6 -39.6 -100.0 -46.1 -12.1 -2.2 -49.5 -3.3 -62.0 -1.8 z M 280.0 385.0 h 0.0 a 34.0 34.0 0 0 1 34.0 34.0 v 167.0 a 34.0 34.0 0 0 1 -34.0 34.0 h -0.0 a 34.0 34.0 0 0 1 -34.0 -34.0 v -167.0 a 34.0 34.0 0 0 1 34.0 -34.0 z M 314.0 385.0 h 34.0 a 50.0 50.0 0 0 1 50.0 50.0 v 0.0 a 50.0 50.0 0 0 1 -50.0 50.0 h -34.0 z",
  accentPath:
    "M 671.0 279.5 c -65.5 9.9 -121.2 46.1 -158.6 103.0 -20.3 30.9 -33.6 68.1 -37.3 104.0 -1.0 9.7 -2.1 32.3 -1.3 27.7 l 0.3 -2.2 35.5 -0.0 35.4 -0.0 0.0 -5.8 c 0.0 -3.1 0.7 -10.4 1.4 -16.2 4.8 -35.7 21.1 -68.5 46.6 -94.0 21.7 -21.6 47.9 -36.1 77.0 -42.5 11.8 -2.6 39.0 -3.1 52.5 -1.0 62.5 9.7 115.4 61.4 128.5 125.5 9.0 44.1 0.4 88.2 -24.4 125.5 -21.6 32.4 -54.8 56.0 -92.6 65.7 -8.9 2.3 -14.6 3.1 -25.2 3.5 l -13.8 0.6 0.0 37.0 0.0 37.0 10.3 -0.7 c 23.1 -1.5 38.9 -4.1 55.5 -9.0 25.3 -7.7 50.8 -20.9 74.7 -38.9 10.8 -8.2 33.4 -31.1 42.1 -42.7 43.4 -58.1 58.2 -129.2 41.7 -199.5 -7.3 -30.9 -22.3 -62.8 -41.1 -87.2 -36.9 -47.6 -86.8 -78.6 -143.2 -88.8 -13.2 -2.4 -50.9 -3.0 -64.0 -1.0 z M 687.5 405.1 c -34.9 4.5 -66.9 28.0 -82.1 60.3 -4.3 9.1 -8.1 22.4 -9.4 32.8 -0.6 5.2 -1.0 47.9 -1.0 115.5 l 0.0 107.3 2.3 1.4 c 9.9 6.4 48.2 19.4 61.2 20.8 l 3.0 0.3 0.3 -67.2 0.2 -67.2 5.3 2.4 c 15.0 6.6 29.8 9.1 44.5 7.4 33.5 -3.7 62.2 -22.2 79.7 -51.2 14.7 -24.4 18.9 -55.3 11.5 -84.2 -13.1 -51.1 -63.1 -85.0 -115.5 -78.4 z M 717.5 476.7 c 7.6 3.9 13.7 10.5 17.8 19.1 2.9 6.1 3.2 7.6 3.2 16.2 -0.1 8.5 -0.4 10.2 -3.2 16.2 -4.2 8.9 -10.1 15.1 -18.2 19.1 -6.1 3.0 -7.3 3.2 -16.6 3.2 -8.8 -0.0 -10.7 -0.3 -15.8 -2.7 -23.0 -10.8 -29.2 -41.2 -12.6 -61.8 7.4 -9.2 17.0 -13.2 30.4 -12.7 7.7 0.3 9.9 0.8 15.0 3.4 z M 558.2 611.7 c -3.7 10.5 -14.2 31.6 -22.5 44.8 l -7.5 12.0 4.2 5.0 c 4.5 5.2 21.3 20.7 26.6 24.5 l 3.0 2.1 0.0 -47.5 c 0.0 -26.2 -0.3 -47.6 -0.8 -47.6 -0.4 -0.0 -1.8 3.0 -3.0 6.7 z",
} as const;

export function brandMarkSvg(monochrome = false, tile = true, darkMode = false): string {
  const m = brandMark;
  if (tile) {
    const bg = monochrome ? "currentColor" : m.ink;
    const whiteFill = monochrome ? BRAND_COLORS.surface : m.white;
    const accentFill = monochrome ? BRAND_COLORS.surface : m.orange;
    return `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="${m.viewBox}" fill="none"><rect width="1024" height="1024" rx="${m.radius}" fill="${bg}"/><path fill="${whiteFill}" fill-rule="evenodd" d="${m.whitePath}"/><path fill="${accentFill}" fill-rule="evenodd" d="${m.accentPath}"/></svg>`;
  }

  const leftFill = monochrome ? "currentColor" : darkMode ? m.white : m.ink;
  const rightFill = monochrome ? "currentColor" : darkMode ? m.orange : m.orangeOnLight;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="840" height="480" viewBox="${m.standaloneViewBox}" fill="none"><path fill="${leftFill}" fill-rule="evenodd" d="${m.whitePath}"/><path fill="${rightFill}" fill-rule="evenodd" d="${m.accentPath}"/></svg>`;
}

export function brandMarkStandaloneSvg(darkMode = false): string {
  return brandMarkSvg(false, false, darkMode);
}

export function brandMarkCapsuleSvg(): string {
  const m = brandMark;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="860" height="500" viewBox="${m.capsuleViewBox}" fill="none"><rect x="80" y="260" width="860" height="500" rx="${m.capsuleRadius}" fill="${m.ink}"/><path fill="${m.white}" fill-rule="evenodd" d="${m.whitePath}"/><path fill="${m.orange}" fill-rule="evenodd" d="${m.accentPath}"/></svg>`;
}
