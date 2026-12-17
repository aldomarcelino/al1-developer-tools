import { BRAND_COLORS, MASCOT_PALETTE } from "@/lib/brand-colors";
import type { MoodId } from "../types";

interface MoodShape {
  d: string;
  fill?: string;
  stroke?: string;
  strokeWidth?: number;
}

const ink = BRAND_COLORS.ink;
const orange = MASCOT_PALETTE.otterHead;
const coral = MASCOT_PALETTE.coralAccent;
const purple = MASCOT_PALETTE.creatorPurple;
const green = BRAND_COLORS.green;
const blue = MASCOT_PALETTE.spaceBlue;

function fill(d: string, color: string = ink): MoodShape {
  return { d, fill: color };
}

function stroke(d: string, color: string = ink, strokeWidth = 2.6): MoodShape {
  return { d, stroke: color, strokeWidth };
}

export const RAMU_MOOD_FRAME = { x: -6, size: 76 } as const;

/** Shared artwork for the interactive SVGs and the calendar / poster PNGs. */
export const RAMU_MOOD_BASE: readonly MoodShape[] = [
  fill(
    "M20 49C14 53 8 59 7 66C6 72 13 74 21 74H43C51 74 58 72 57 66C56 59 50 53 44 49Z",
    orange
  ),
  fill(
    "M21 51C22 57 25 58 24 64Q24 70 21 74H43Q40 70 40 64C39 58 42 57 43 51Z",
    MASCOT_PALETTE.otterCream
  ),
  stroke("M15 63Q19 65 21 69M49 63Q45 65 43 69", MASCOT_PALETTE.otterHeadShade, 1.6),
  fill(
    "M14 30C6 24 2 30 7 36C9 39 13 39 16 37ZM50 30C58 24 62 30 57 36C55 39 51 39 48 37Z",
    orange
  ),
  stroke("M7 31L12 34M57 31L52 34", ink, 2),
  fill(
    "M11 43C9 33 14 23 21 19C16 18 11 19 8 20C13 13 22 10 31 13C27 8 22 5 18 4C30 0 44 9 44 20C52 23 56 31 55 41C54 48 49 53 43 55Q32 59 21 55C16 52 12 48 11 43Z",
    orange
  ),
  fill("M13 23C19 17 30 14 39 17C29 16 24 21 13 23Z", MASCOT_PALETTE.otterHeadShade),
  fill(
    "M13 34C18 29 25 32 32 32C39 32 47 29 51 35C55 40 51 49 44 53C37 57 27 57 20 53C13 49 9 40 13 34Z",
    MASCOT_PALETTE.otterCream
  ),
  fill("M17 52C24 62 40 62 47 52L49 55C41 66 23 66 15 55Z", green),
  fill(
    "M17 52Q19.5 55.6 23 57.4L21.5 60.8Q18 58.8 15 55ZM47 52Q44.5 55.6 41 57.4L42.5 60.8Q46 58.8 49 55Z",
    purple
  ),
  fill("M27.5 64.9a4.5 4.5 0 1 0 9 0a4.5 4.5 0 1 0-9 0"),
  stroke(
    "M31.8 63.8C30.3 62.3 28.9 64.5 30 65.6C31.4 67 32.2 64.5 32.5 64",
    BRAND_COLORS.white,
    1
  ),
  stroke("M33 66.9V64.3a1.25 1.25 0 1 1 0 1.6", BRAND_COLORS.orange, 1),
  fill(
    "M15 38a2.8 1.6 0 1 0 5.6 0a2.8 1.6 0 1 0-5.6 0M43.4 38a2.8 1.6 0 1 0 5.6 0a2.8 1.6 0 1 0-5.6 0",
    coral
  ),
  fill(
    "M25.5 35C25.5 30.6 38.5 30.6 38.5 35C38.5 37.2 34.2 39.3 32 39.3C29.8 39.3 25.5 37.2 25.5 35Z"
  ),
];

const openEyes = [
  fill(
    "M18 31a3.8 4.1 0 1 0 7.6 0a3.8 4.1 0 1 0-7.6 0M38.4 31a3.8 4.1 0 1 0 7.6 0a3.8 4.1 0 1 0-7.6 0",
    green
  ),
  fill(
    "M19 31.1a3.2 3.6 0 1 0 6.4 0a3.2 3.6 0 1 0-6.4 0M38.6 31.1a3.2 3.6 0 1 0 6.4 0a3.2 3.6 0 1 0-6.4 0"
  ),
  fill(
    "M22.2 29.6a0.9 0.9 0 1 0 1.8 0a0.9 0.9 0 1 0-1.8 0M41.8 29.6a0.9 0.9 0 1 0 1.8 0a0.9 0.9 0 1 0-1.8 0",
    BRAND_COLORS.white
  ),
];
const raisedBrows = stroke("M18.8 24.8Q21.4 22.3 24.5 24M39.5 24Q42.6 22.3 45.2 24.8");
const smile = stroke("M23 42Q27 47 32 41.2Q37 47 41 42");
const happyEyes = stroke("M18.6 31.8Q21.8 25.1 25 31.8M39 31.8Q42.2 25.1 45.4 31.8");

export const RAMU_MOOD_EXPRESSIONS: Record<MoodId, readonly MoodShape[]> = {
  amazing: [
    happyEyes,
    fill("M22 41Q32 44.5 42 41C41 49 37 52 32 52C27 52 23 49 22 41Z"),
    fill("M25.5 49Q32 43.5 38.5 49Q36 52 32 52Q28 52 25.5 49Z", coral),
  ],
  happy: [
    happyEyes,
    fill("M24 41Q32 44 40 41C39 47 36 49 32 49C28 49 25 47 24 41Z"),
    fill("M27 47Q32 43.5 37 47Q35 49 32 49Q29 49 27 47Z", coral),
  ],
  calm: [
    raisedBrows,
    stroke("M18.7 30.7Q22 34.5 25.3 30.7M38.7 30.7Q42 34.5 45.3 30.7"),
    smile,
  ],
  neutral: [raisedBrows, ...openEyes, stroke("M26 42.5Q32 44.5 38 42.5")],
  sad: [
    ...openEyes,
    stroke("M17 28.7Q22 29.5 26 25.6M47 28.7Q42 29.5 38 25.6"),
    stroke("M27 46.2Q32 41.7 37 46.2"),
  ],
  anxious: [
    ...openEyes,
    stroke("M18 26Q21 22.3 24 24M40 24Q43 22.3 46 26"),
    stroke("M25.5 46Q32 39.5 38.5 46"),
  ],
  frustrated: [
    ...openEyes,
    stroke("M17 25.7L26 30.6M47 25.7L38 30.6", ink, 3.1),
    stroke("M27 46Q32 42 37 46"),
  ],
};

export const RAMU_MOOD_ACCENTS: Partial<Record<MoodId, readonly MoodShape[]>> = {
  amazing: [stroke("M49 12L51 7M54 16L59 12M56 20L61 19", BRAND_COLORS.orange, 3)],
  happy: [stroke("M51 13L53 8M56 18L61 15", BRAND_COLORS.orange, 3)],
  sad: [stroke("M52 8V16M59 10V20", blue, 3)],
  anxious: [fill("M53 9C56 2 62 7 57 11L51 14ZM57 17C63 13 65 19 60 21L55 21Z", blue)],
  frustrated: [
    stroke(
      "M50 13C46 11 48 6 52 7C53 3 59 4 59 8C63 9 63 14 59 15C59 19 53 20 51 16L48 18Z",
      purple,
      2
    ),
  ],
};
