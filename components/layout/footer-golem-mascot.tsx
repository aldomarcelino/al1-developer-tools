"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowUpRight } from "lucide-react";
import { brandMark } from "@/config/brand";
import { BRAND_COLORS, MASCOT_PALETTE } from "@/lib/brand-colors";
import { SETTINGS_CHANGE_EVENT, getBooleanSetting } from "@/lib/browser/settings";
import styles from "./footer-golem-mascot.module.css";

const MASCOTS_PAUSED_STORAGE_KEY = "ramupod-mascots-paused";
const REDUCED_MOTION_REST_X = 14;
const PLANK_TILT_PER_PX = 0.195;

type GolemState =
  | "petrified"
  | "petrifying"
  | "wake-push"
  | "walk-edge"
  | "slipping"
  | "fall-floor"
  | "walk-to-btn"
  | "duel-1"
  | "grab-btn"
  | "carry-to-center"
  | "place-btn"
  | "step-to-guard"
  | "guard-stolen"
  | "duel-2"
  | "duel-boss"
  | "shattering"
  | "shattered-rest"
  | "resurrecting"
  | "resurrected-ready"
  | "edge-hang"
  | "climb-up"
  | "walk-center"
  | "idle"
  | "drowsy"
  | "sleeping"
  | "looking"
  | "yawning"
  | "lumbering"
  | "waking";

type KnightState =
  | "guarding"
  | "fighting"
  | "defeated"
  | "recovering"
  | "approach-golem"
  | "retrieve-walk"
  | "retrieve-grab"
  | "retrieve-carry"
  | "retrieve-place"
  | "victory";

type GolemEyes = "open" | "half" | "sleep" | "petrified" | "wide";

interface ShatterPieceSpec {
  cx: number;
  cy: number;
  scatterDx: number;
  scatterDy: number;
  scatterRot: number;
  reassembleStart: number;
  reassembleEnd: number;
}

const SHATTER_PIECES: readonly ShatterPieceSpec[] = [
  // Lower legs / boots (lock in first)
  {
    cx: 46,
    cy: 128,
    scatterDx: -28,
    scatterDy: 12,
    scatterRot: -68,
    reassembleStart: 0.42,
    reassembleEnd: 0.62,
  },
  {
    cx: 94,
    cy: 128,
    scatterDx: 28,
    scatterDy: 12,
    scatterRot: 64,
    reassembleStart: 0.44,
    reassembleEnd: 0.64,
  },
  // Pelvis & abs core slabs
  {
    cx: 70,
    cy: 105,
    scatterDx: -6,
    scatterDy: 34,
    scatterRot: -28,
    reassembleStart: 0.5,
    reassembleEnd: 0.68,
  },
  {
    cx: 70,
    cy: 84,
    scatterDx: 12,
    scatterDy: 55,
    scatterRot: 42,
    reassembleStart: 0.54,
    reassembleEnd: 0.72,
  },
  // Left & right chest armor plates
  {
    cx: 54,
    cy: 57,
    scatterDx: -36,
    scatterDy: 81,
    scatterRot: -108,
    reassembleStart: 0.58,
    reassembleEnd: 0.76,
  },
  {
    cx: 86,
    cy: 57,
    scatterDx: 38,
    scatterDy: 80,
    scatterRot: 115,
    reassembleStart: 0.6,
    reassembleEnd: 0.78,
  },
  // Forearm & fist gauntlets
  {
    cx: 22,
    cy: 96,
    scatterDx: -54,
    scatterDy: 44,
    scatterRot: -92,
    reassembleStart: 0.64,
    reassembleEnd: 0.82,
  },
  {
    cx: 118,
    cy: 96,
    scatterDx: 56,
    scatterDy: 43,
    scatterRot: 88,
    reassembleStart: 0.66,
    reassembleEnd: 0.84,
  },
  // Towering shoulder boulder peaks
  {
    cx: 31,
    cy: 36,
    scatterDx: -45,
    scatterDy: 101,
    scatterRot: -135,
    reassembleStart: 0.7,
    reassembleEnd: 0.87,
  },
  {
    cx: 109,
    cy: 36,
    scatterDx: 46,
    scatterDy: 100,
    scatterRot: 132,
    reassembleStart: 0.72,
    reassembleEnd: 0.89,
  },
  // Chiseled Golem Head (reconstructs last as climax)
  {
    cx: 70,
    cy: 31,
    scatterDx: -16,
    scatterDy: 106,
    scatterRot: -148,
    reassembleStart: 0.76,
    reassembleEnd: 0.93,
  },
];

interface GolemRuntime {
  state: GolemState;
  stateElapsedMs: number;
  stateDurationMs: number;
  blinkTimerMs: number;
  blinkActiveMs: number;
  x: number;
  y: number;
  targetX: number;
  walkDir: number;
  stridePhase: number;
  lookX: number;
  lookY: number;
  targetLookX: number;
  targetLookY: number;
  pointerX: number | null;
  pointerY: number | null;
  hovered: boolean;
  plankTiltDeg: number;
  borderLiftPx: number;
  flareMs: number;
  lastState: GolemState;
  restCyclesSinceSlip: number;
  pendingIntroWalk: boolean;
  buttonStolen: boolean;
  encounter: 0 | 1 | 2 | 3;
  guardBaseX: number;
  guardShiftTargetX: number;
  btnTx: number;
  btnTy: number;
  btnRot: number;
  btnHomeOffsetX: number;
  btnHalfW: number;
  btnHomeCenterY: number;
  carryStartX: number;
  knightState: KnightState;
  knightElapsedMs: number;
  knightDurationMs: number;
  knightX: number;
  knightY: number;
  knightRot: number;
  knightDir: number;
  knightStride: number;
  knightVisible: boolean;
  knightFallX: number;
}

function randomBetween(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function easeInOutCubic(t: number): number {
  const x = clamp(t, 0, 1);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

function easeOutCubic(t: number): number {
  const x = clamp(t, 0, 1);
  return 1 - Math.pow(1 - x, 3);
}

function pickNextLazyState(
  prev: GolemState,
  restCyclesSinceSlip: number
): { state: GolemState; durationMs: number } {
  if (restCyclesSinceSlip >= 6) {
    return { state: "walk-edge", durationMs: 2800 };
  }

  const candidates: Array<{
    state: GolemState;
    weight: number;
    min: number;
    max: number;
  }> = [
    { state: "idle", weight: 24, min: 3800, max: 6000 },
    { state: "sleeping", weight: 20, min: 4800, max: 7600 },
    { state: "petrifying", weight: 22, min: 2200, max: 2400 },
    { state: "drowsy", weight: 14, min: 3000, max: 4600 },
    { state: "lumbering", weight: 10, min: 2400, max: 3600 },
    { state: "looking", weight: 6, min: 2800, max: 4200 },
    { state: "yawning", weight: 4, min: 2600, max: 3400 },
  ];

  const pool = candidates.filter((c) => c.state !== prev);
  const total = pool.reduce((sum, item) => sum + item.weight, 0);
  let roll = Math.random() * total;

  for (const item of pool) {
    roll -= item.weight;
    if (roll <= 0) {
      return {
        state: item.state,
        durationMs: randomBetween(item.min, item.max),
      };
    }
  }

  return { state: "idle", durationMs: 4800 };
}

function GolemSvgRig({
  setFragRef,
}: {
  setFragRef: (index: number) => (node: SVGGElement | null) => void;
}) {
  const stoneMain = MASCOT_PALETTE.stoneMain;
  const stoneLight = MASCOT_PALETTE.stoneLight;
  const stoneDark = MASCOT_PALETTE.stoneDark;
  const stoneDeep = MASCOT_PALETTE.charcoalFill;
  const magmaOuter = BRAND_COLORS.orange;
  const magmaCore = MASCOT_PALETTE.magmaCore;
  const eyeGlow = BRAND_COLORS.lime;
  const mossMain = MASCOT_PALETTE.leafBright;
  const mossRich = BRAND_COLORS.green;
  const mossDark = MASCOT_PALETTE.mossDark;
  const ink = BRAND_COLORS.ink;

  return (
    <svg
      className={styles.svg}
      viewBox="0 0 140 154"
      fill="none"
      overflow="visible"
      aria-hidden="true"
      focusable="false"
    >
      {/* Heavy shadow right atop Aldo Marcelino */}
      <ellipse className={styles.groundShadow} cx="70" cy="145" rx="38" ry="4.2" />

      <g className={styles.rigBody}>
        {/* Towering Craggy Shoulder Boulder Monoliths Behind Pauldrons */}
        <g>
          {/* Left Craggy Boulder Peak */}
          <path
            d="M15 55L13 38L22 25L35 15L46 18L51 39L45 58Z"
            fill={stoneMain}
            stroke={ink}
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <path
            d="M18 39L25 27L36 18L42 23L34 38L22 44Z"
            fill={stoneLight}
            opacity="0.58"
          />
          <path d="M35 18L45 20L49 41L36 47L33 32Z" fill={stoneDark} opacity="0.62" />
          <path
            d="M27 25L30 33L23 39M38 22L40 31"
            stroke={ink}
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Left Boulder Moss Drape */}
          <path
            d="M17 44C16 37 22 33 27 36C31 32 37 35 36 41C40 43 38 49 32 49C28 53 21 51 19 47Z"
            fill={mossRich}
            stroke={ink}
            strokeWidth="1.7"
            strokeLinejoin="round"
          />
          <path
            d="M21 41C25 38 29 38 33 41"
            stroke={mossMain}
            strokeWidth="1.6"
            strokeLinecap="round"
          />

          {/* Right Craggy Boulder Peak */}
          <path
            d="M125 55L127 38L118 24L105 14L94 18L89 39L95 58Z"
            fill={stoneMain}
            stroke={ink}
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <path d="M105 17L96 20L92 40L104 45L108 31Z" fill={stoneLight} opacity="0.55" />
          <path
            d="M106 17L117 26L123 39L119 52L104 46Z"
            fill={stoneDark}
            opacity="0.52"
          />
          <path
            d="M113 24L110 34L117 40M102 22L100 30"
            stroke={ink}
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Right Boulder Moss Drape */}
          <path
            d="M102 42C101 36 106 32 112 35C116 31 123 35 121 41C124 44 121 49 116 49C112 52 105 50 103 46Z"
            fill={mossRich}
            stroke={ink}
            strokeWidth="1.7"
            strokeLinejoin="round"
          />
          <path
            d="M107 40C111 38 115 39 118 42"
            stroke={mossMain}
            strokeWidth="1.6"
            strokeLinecap="round"
          />
        </g>

        {/* Armored Basalt Golem Legs, Glowing Knee Collars & Stomping Stone Boots */}
        <g className={styles.standingLegs}>
          <g className={styles.legLeft}>
            {/* Recessed Hip Ball Joint */}
            <path
              d="M42 98L58 100L56 121L41 119Z"
              fill={stoneDeep}
              stroke={ink}
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
            {/* Faceted Thigh Armor Plate */}
            <path
              d="M40 100L59 103L57 119L39 117Z"
              fill={stoneMain}
              stroke={ink}
              strokeWidth="2.3"
              strokeLinejoin="round"
            />
            <path d="M43 103L55 105L53 114L42 112Z" fill={stoneLight} opacity="0.52" />
            <path
              d="M45 110L48 115L52 113"
              stroke={ink}
              strokeWidth="1.4"
              strokeLinecap="round"
            />
            {/* Glowing Knee Magma Band */}
            <path
              className={styles.magmaGlow}
              d="M39 119Q48 123 57 119"
              stroke={magmaOuter}
              strokeWidth="3.8"
              strokeLinecap="round"
            />
            <path
              className={styles.magmaGlow}
              d="M41 119Q48 122.2 55 119"
              stroke={magmaCore}
              strokeWidth="1.5"
              strokeLinecap="round"
            />
            {/* Angled Shin Greave Armor */}
            <path
              d="M37 121L58 122L56 135L36 134Z"
              fill={stoneDark}
              stroke={ink}
              strokeWidth="2.3"
              strokeLinejoin="round"
            />
            <path
              d="M40 123L54 124L53 132L39 131Z"
              fill={stoneMain}
              stroke={ink}
              strokeWidth="1.4"
              strokeLinejoin="round"
            />
            {/* Glowing Ankle Magma Ring */}
            <path
              className={styles.magmaGlow}
              d="M36 135H56"
              stroke={magmaOuter}
              strokeWidth="3"
              strokeLinecap="round"
            />
            <path
              className={styles.magmaGlow}
              d="M38 135H54"
              stroke={magmaCore}
              strokeWidth="1.15"
              strokeLinecap="round"
            />
            {/* Heavy Chiseled Stone Stomping Boot */}
            <path
              d="M31 140L36 135H56L58 141L57 144H29Z"
              fill={stoneMain}
              stroke={ink}
              strokeWidth="2.3"
              strokeLinejoin="round"
            />
            <path d="M35 137H53L54 140H33Z" fill={stoneLight} opacity="0.45" />
            <path d="M31 141H57V144H29Z" fill={stoneDark} />
            <line x1="29" y1="144" x2="57" y2="144" stroke={ink} strokeWidth="2.1" />
          </g>

          <g className={styles.legRight}>
            <path
              d="M82 100L98 98L99 119L84 121Z"
              fill={stoneDeep}
              stroke={ink}
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
            <path
              d="M81 103L100 100L101 117L83 119Z"
              fill={stoneMain}
              stroke={ink}
              strokeWidth="2.3"
              strokeLinejoin="round"
            />
            <path d="M85 105L97 103L98 112L87 114Z" fill={stoneLight} opacity="0.52" />
            <path
              d="M92 109L89 114L95 113"
              stroke={ink}
              strokeWidth="1.4"
              strokeLinecap="round"
            />
            <path
              className={styles.magmaGlow}
              d="M83 119Q92 123 101 119"
              stroke={magmaOuter}
              strokeWidth="3.8"
              strokeLinecap="round"
            />
            <path
              className={styles.magmaGlow}
              d="M85 119Q92 122.2 99 119"
              stroke={magmaCore}
              strokeWidth="1.5"
              strokeLinecap="round"
            />
            <path
              d="M82 122L103 121L104 134L84 135Z"
              fill={stoneDark}
              stroke={ink}
              strokeWidth="2.3"
              strokeLinejoin="round"
            />
            <path
              d="M86 124L100 123L101 131L87 132Z"
              fill={stoneMain}
              stroke={ink}
              strokeWidth="1.4"
              strokeLinejoin="round"
            />
            <path
              className={styles.magmaGlow}
              d="M84 135H104"
              stroke={magmaOuter}
              strokeWidth="3"
              strokeLinecap="round"
            />
            <path
              className={styles.magmaGlow}
              d="M86 135H102"
              stroke={magmaCore}
              strokeWidth="1.15"
              strokeLinecap="round"
            />
            <path
              d="M84 135H104L109 140L111 144H83L82 141Z"
              fill={stoneMain}
              stroke={ink}
              strokeWidth="2.3"
              strokeLinejoin="round"
            />
            <path d="M87 137H105L107 140H86Z" fill={stoneLight} opacity="0.45" />
            <path d="M83 141H109L111 144H83Z" fill={stoneDark} />
            <line x1="83" y1="144" x2="111" y2="144" stroke={ink} strokeWidth="2.1" />
          </g>
        </g>

        {/* Tucked Sitting / Edge-Hanging Armored Legs */}
        <g className={styles.sittingLegs}>
          <g className={styles.legLeft}>
            <path
              d="M40 100L58 102L56 116L36 113Z"
              fill={stoneDark}
              stroke={ink}
              strokeWidth="2.3"
              strokeLinejoin="round"
            />
            <path
              className={styles.magmaGlow}
              d="M37 114H55"
              stroke={magmaOuter}
              strokeWidth="2.8"
              strokeLinecap="round"
            />
            <path
              d="M31 115L54 114L53 122H29Z"
              fill={stoneMain}
              stroke={ink}
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
          </g>
          <g className={styles.legRight}>
            <path
              d="M82 102L100 100L104 113L84 116Z"
              fill={stoneDark}
              stroke={ink}
              strokeWidth="2.3"
              strokeLinejoin="round"
            />
            <path
              className={styles.magmaGlow}
              d="M85 114H103"
              stroke={magmaOuter}
              strokeWidth="2.8"
              strokeLinecap="round"
            />
            <path
              d="M86 114L109 115L111 122H87Z"
              fill={stoneMain}
              stroke={ink}
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
          </g>
        </g>

        {/* Left Armored Pauldron, Heavy Bicep, Lava-Veined Forearm Gauntlet & Clenched Fist */}
        <g className={styles.armLeft}>
          {/* Recessed Shoulder & Elbow Hinge */}
          <path
            d="M21 57L38 54L39 78L19 79Z"
            fill={stoneDeep}
            stroke={ink}
            strokeWidth="2.3"
            strokeLinejoin="round"
          />
          <path
            d="M21 60L35 58L36 71L20 73Z"
            fill={stoneMain}
            stroke={ink}
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          {/* Angular Left Shoulder Pauldron Armor */}
          <path
            d="M11 54L22 44L41 47L43 61L24 66L13 62Z"
            fill={stoneDark}
            stroke={ink}
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <path
            d="M14 54L23 46L39 49L37 59L23 62Z"
            fill={stoneMain}
            stroke={ink}
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <path d="M18 51L25 47L36 49L33 55L20 56Z" fill={stoneLight} opacity="0.48" />
          <path
            className={styles.magmaGlow}
            d="M16 58L25 61L39 56"
            stroke={magmaOuter}
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            className={styles.magmaGlow}
            d="M18 58.2L25 60.6L37 56.5"
            stroke={magmaCore}
            strokeWidth="1.1"
            strokeLinecap="round"
          />
          <polygon
            className={styles.magmaGlow}
            points="21,52 24.5,54.5 21,57 17.5,54.5"
            fill={magmaCore}
            stroke={magmaOuter}
            strokeWidth="1.2"
          />

          {/* Heavy Chiseled Forearm Gauntlet */}
          <path
            d="M11 75L34 73L37 104L14 106L7 90Z"
            fill={stoneDark}
            stroke={ink}
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <path
            d="M13 78L31 76L33 98L16 100L11 89Z"
            fill={stoneMain}
            stroke={ink}
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <path d="M15 80L29 78L30 92L16 93Z" fill={stoneLight} opacity="0.44" />
          {/* Molten Forearm Magma Vein */}
          <path
            className={styles.magmaGlow}
            d="M12 76L32 74M23 76L21 89L25 103"
            stroke={magmaOuter}
            strokeWidth="3.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            className={styles.magmaGlow}
            d="M14 75.8L30 74.2M23 77L21.3 89L24.5 101"
            stroke={magmaCore}
            strokeWidth="1.25"
            strokeLinecap="round"
          />
          <polygon
            className={styles.magmaGlow}
            points="14,87 17.5,91.5 14,96 10.5,91.5"
            fill={magmaCore}
            stroke={magmaOuter}
            strokeWidth="1.2"
          />
          {/* Wrist Magma Collar & Massive Clenched Rock Fist */}
          <path
            className={styles.magmaGlow}
            d="M15 105L35 103"
            stroke={magmaOuter}
            strokeWidth="3.4"
            strokeLinecap="round"
          />
          <path
            d="M11 106L36 104L39 116L33 125L15 124L8 115Z"
            fill={stoneDark}
            stroke={ink}
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <path
            d="M14 108L32 106L34 114L15 116Z"
            fill={stoneMain}
            stroke={ink}
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <path d="M16 109L29 107L30 112L17 113Z" fill={stoneLight} opacity="0.45" />
          {/* Chiseled Clenched Finger Knuckles & Magma Rim */}
          <path
            d="M17 116V123M23 116V124M29 115V123M11 115L15 119"
            stroke={ink}
            strokeWidth="1.9"
            strokeLinecap="round"
          />
          <path
            className={styles.magmaGlow}
            d="M18 122H31"
            stroke={magmaOuter}
            strokeWidth="1.6"
            strokeLinecap="round"
          />
        </g>

        {/* Right Armored Pauldron (with Moss), Heavy Bicep, Gauntlet & Clenched Fist */}
        <g className={styles.armRight}>
          <path
            d="M102 54L119 57L121 79L101 78Z"
            fill={stoneDeep}
            stroke={ink}
            strokeWidth="2.3"
            strokeLinejoin="round"
          />
          <path
            d="M105 58L119 60L120 73L104 71Z"
            fill={stoneMain}
            stroke={ink}
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          {/* Angular Right Shoulder Pauldron Armor */}
          <path
            d="M97 47L118 44L129 54L127 62L116 66L97 61Z"
            fill={stoneDark}
            stroke={ink}
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <path
            d="M101 49L117 46L126 54L117 62L103 59Z"
            fill={stoneMain}
            stroke={ink}
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <path
            d="M104 49L115 47L122 51L120 56L107 55Z"
            fill={stoneLight}
            opacity="0.48"
          />
          <path
            className={styles.magmaGlow}
            d="M101 56L115 61L124 58"
            stroke={magmaOuter}
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            className={styles.magmaGlow}
            d="M103 56.5L115 60.6L122 58.2"
            stroke={magmaCore}
            strokeWidth="1.1"
            strokeLinecap="round"
          />
          <polygon
            className={styles.magmaGlow}
            points="119,52 122.5,54.5 119,57 115.5,54.5"
            fill={magmaCore}
            stroke={magmaOuter}
            strokeWidth="1.2"
          />
          {/* Trailing Moss Tuft Over Right Pauldron Edge */}
          <path
            d="M111 45C114 41 120 42 122 46C126 47 125 53 120 52C117 54 112 51 111 45Z"
            fill={mossRich}
            stroke={ink}
            strokeWidth="1.6"
            strokeLinejoin="round"
          />

          {/* Heavy Chiseled Right Forearm Gauntlet */}
          <path
            d="M106 73L129 75L133 90L126 106L103 104Z"
            fill={stoneDark}
            stroke={ink}
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <path
            d="M109 76L127 78L129 89L124 100L107 98Z"
            fill={stoneMain}
            stroke={ink}
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <path d="M111 78L125 80L124 93L110 92Z" fill={stoneLight} opacity="0.44" />
          <path
            className={styles.magmaGlow}
            d="M108 74L128 76M117 76L119 89L115 103"
            stroke={magmaOuter}
            strokeWidth="3.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            className={styles.magmaGlow}
            d="M110 74.2L126 75.8M117 77L118.7 89L115.5 101"
            stroke={magmaCore}
            strokeWidth="1.25"
            strokeLinecap="round"
          />
          <polygon
            className={styles.magmaGlow}
            points="126,87 129.5,91.5 126,96 122.5,91.5"
            fill={magmaCore}
            stroke={magmaOuter}
            strokeWidth="1.2"
          />
          {/* Wrist Magma Collar & Massive Clenched Rock Fist */}
          <path
            className={styles.magmaGlow}
            d="M105 103L125 105"
            stroke={magmaOuter}
            strokeWidth="3.4"
            strokeLinecap="round"
          />
          <path
            d="M104 104L129 106L132 115L125 124L107 125L101 116Z"
            fill={stoneDark}
            stroke={ink}
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <path
            d="M108 106L126 108L125 116L106 114Z"
            fill={stoneMain}
            stroke={ink}
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <path d="M111 107L124 109L123 113L110 112Z" fill={stoneLight} opacity="0.45" />
          <path
            d="M111 115V123M117 116V124M123 116V123M129 115L125 119"
            stroke={ink}
            strokeWidth="1.9"
            strokeLinecap="round"
          />
          <path
            className={styles.magmaGlow}
            d="M109 122H122"
            stroke={magmaOuter}
            strokeWidth="1.6"
            strokeLinecap="round"
          />
        </g>

        {/* Broad V-Tapered Basalt Torso Underlay & Intense Molten Magma Core Veins */}
        <path
          d="M36 46L52 40H88L104 46L101 76L93 105L70 113L47 105L39 76Z"
          fill={stoneDeep}
          stroke={ink}
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        {/* Glowing Magma Seams Separating Armor Plates */}
        <path
          className={styles.magmaGlow}
          d="M70 43V75M42 69L70 75L98 69M46 76L53 96M94 76L87 96M45 96L70 103L95 96M70 103V112"
          stroke={magmaOuter}
          strokeWidth="4.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          className={styles.magmaGlow}
          d="M70 44V74.5M43 69.2L70 74.8L97 69.2M46.5 76L53 95.5M93.5 76L87 95.5M46 96L70 103L94 96M70 103V111"
          stroke={magmaCore}
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Chiseled Left & Right Pectoral Armor Plates */}
        <path
          d="M38 47L53 43L68 48L66 71L41 66Z"
          fill={stoneMain}
          stroke={ink}
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <path
          d="M102 47L87 43L72 48L74 71L99 66Z"
          fill={stoneMain}
          stroke={ink}
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <path d="M41 50L54 46L64 50L62 61L44 58Z" fill={stoneLight} opacity="0.48" />
        <path d="M99 50L86 46L76 50L78 61L96 58Z" fill={stoneLight} opacity="0.48" />
        <path d="M43 61L65 65L66 70L42 66Z" fill={stoneDark} opacity="0.52" />
        <path d="M97 61L75 65L74 70L98 66Z" fill={stoneDark} opacity="0.52" />

        {/* Oblique Side Rib Plates */}
        <path
          d="M40 71L48 75L52 94L44 93Z"
          fill={stoneDark}
          stroke={ink}
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <path
          d="M100 71L92 75L88 94L96 93Z"
          fill={stoneDark}
          stroke={ink}
          strokeWidth="1.8"
          strokeLinejoin="round"
        />

        {/* Segmented Armored Abs Core Plates */}
        <path
          d="M50 75L70 77L90 75L87 86L70 88L53 86Z"
          fill={stoneMain}
          stroke={ink}
          strokeWidth="1.9"
          strokeLinejoin="round"
        />
        <path
          d="M55 78L70 79.5L85 78L82 84L70 85L58 84Z"
          fill={stoneLight}
          opacity="0.42"
        />
        <path
          d="M53 88L70 90L87 88L85 98L70 101L55 98Z"
          fill={stoneMain}
          stroke={ink}
          strokeWidth="1.9"
          strokeLinejoin="round"
        />

        {/* Heavy Angular Waist Belt & Pelvis Stone Guard */}
        <path
          d="M44 97L68 103L67 113L50 110Z"
          fill={stoneMain}
          stroke={ink}
          strokeWidth="1.9"
          strokeLinejoin="round"
        />
        <path
          d="M96 97L72 103L73 113L90 110Z"
          fill={stoneMain}
          stroke={ink}
          strokeWidth="1.9"
          strokeLinejoin="round"
        />
        <polygon
          points="70,101 76,108 70,114 64,108"
          fill={stoneDark}
          stroke={ink}
          strokeWidth="1.8"
        />

        {/* Moss Accents on Chest Collar Ridge */}
        <path
          d="M49 48C50 45 55 44 58 47C59 50 54 51 50 50Z"
          fill={mossRich}
          stroke={ink}
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
        <path
          d="M84 51C86 48 91 49 92 52C91 55 86 55 84 53Z"
          fill={mossRich}
          stroke={ink}
          strokeWidth="1.4"
          strokeLinejoin="round"
        />

        {/* Crisp Ramupod "rp" Chest Emblem */}
        <g transform="translate(55.4 49.5) scale(0.029)" strokeLinejoin="round">
          <path
            fill={BRAND_COLORS.surface}
            fillRule="evenodd"
            stroke={ink}
            strokeWidth="62"
            paintOrder="stroke"
            d={brandMark.whitePath}
          />
          <path
            fill={BRAND_COLORS.orange}
            fillRule="evenodd"
            stroke={ink}
            strokeWidth="62"
            paintOrder="stroke"
            d={brandMark.accentPath}
          />
        </g>

        {/* Deep Glowing Collar Recess Under Head */}
        <path
          d="M52 40H88L84 48H56Z"
          fill={stoneDeep}
          stroke={ink}
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <path
          className={styles.magmaGlow}
          d="M56 44Q70 48.5 84 44"
          stroke={magmaOuter}
          strokeWidth="3.2"
          strokeLinecap="round"
        />
        <path
          className={styles.magmaGlow}
          d="M58 44.3Q70 48 82 44.3"
          stroke={magmaCore}
          strokeWidth="1.3"
          strokeLinecap="round"
        />

        {/* Chiseled Carved Stone Golem Head, Heavy Brow, Glowing Eyes & Top Sprout */}
        <g className={styles.golemHead}>
          {/* Tiny 2-Leaf Sprout Dead-Center on Crown */}
          <g className={styles.sprout}>
            <path
              d="M70 18Q70 11 71 7"
              stroke={ink}
              strokeWidth="3.4"
              strokeLinecap="round"
            />
            <path
              d="M70 18Q70 11 71 7"
              stroke={mossMain}
              strokeWidth="1.7"
              strokeLinecap="round"
            />
            <path
              d="M70.5 9.5C64.5 9 61 5 63.5 2C67.5 1 70.5 4.5 70.5 9.5Z"
              fill={mossRich}
              stroke={ink}
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
            <path
              d="M71 8.5C72.5 3 78.5 1 82 4C80.5 8.5 75.5 10 71 8.5Z"
              fill={mossMain}
              stroke={ink}
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
          </g>

          {/* Chiseled Hexagonal Stone Cranium & Square Jaw */}
          <path
            d="M55 21L63 16H77L85 21L87 34L81 44L70 46L59 44L53 34Z"
            fill={stoneMain}
            stroke={ink}
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          {/* Temple & Cheek Facet Shadows */}
          <path d="M55 22L59 29L58 41L54 34Z" fill={stoneDark} opacity="0.65" />
          <path d="M85 22L81 29L82 41L86 34Z" fill={stoneDark} opacity="0.65" />
          {/* Crown Highlight Bevel */}
          <path d="M62 18H78L82 23L70 25L58 23Z" fill={stoneLight} opacity="0.56" />
          {/* Brow Rock Fissure */}
          <path
            d="M66 17L69 22L66 25"
            stroke={ink}
            strokeWidth="1.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Deep Dark Eye Socket Visor Band */}
          <path
            d="M56 26L70 28L84 26L83 32L75 33L70 30L65 33L57 32Z"
            fill={stoneDeep}
            stroke={ink}
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          {/* Heavy Stone Brow Ridge Overhanging Eyes */}
          <path
            d="M55 24L70 27L85 24L83 28L70 30L57 28Z"
            fill={stoneMain}
            stroke={ink}
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          {/* Chiseled Chin Bevel */}
          <path d="M62 35L78 35L77 43L70 45L63 43Z" fill={stoneDark} opacity="0.32" />

          {/* Glowing Carved Stone Face */}
          <g className={styles.face}>
            {/* Open Fierce Glowing Yellow-Lime Slanted Eyes */}
            <g className={styles.eyesOpen}>
              <polygon
                points="58.5,28 66.5,29.8 65.2,32.5 58.2,31.5"
                fill={eyeGlow}
                stroke={ink}
                strokeWidth="0.9"
                strokeLinejoin="round"
              />
              <polygon
                points="81.5,28 73.5,29.8 74.8,32.5 81.8,31.5"
                fill={eyeGlow}
                stroke={ink}
                strokeWidth="0.9"
                strokeLinejoin="round"
              />
            </g>

            {/* Startled Wide Eyes (slipping) */}
            <g className={styles.eyesWide}>
              <polygon
                points="57.8,27.2 66.8,28.8 65.5,33.2 57.5,32.2"
                fill={eyeGlow}
                stroke={magmaOuter}
                strokeWidth="1"
                strokeLinejoin="round"
              />
              <polygon
                points="82.2,27.2 73.2,28.8 74.5,33.2 82.5,32.2"
                fill={eyeGlow}
                stroke={magmaOuter}
                strokeWidth="1"
                strokeLinejoin="round"
              />
            </g>

            {/* Half-Lidded Drowsy Slit Eyes */}
            <g className={styles.eyesHalf}>
              <line
                x1="58.5"
                y1="30.5"
                x2="66"
                y2="31.2"
                stroke={eyeGlow}
                strokeWidth="2.1"
                strokeLinecap="round"
              />
              <line
                x1="74"
                y1="31.2"
                x2="81.5"
                y2="30.5"
                stroke={eyeGlow}
                strokeWidth="2.1"
                strokeLinecap="round"
              />
            </g>

            {/* Closed / Sleeping Eyes */}
            <g className={styles.eyesSleep}>
              <path
                d="M58.5 30.8Q62 32.5 65.8 31.2"
                stroke={magmaOuter}
                strokeWidth="1.8"
                strokeLinecap="round"
                opacity="0.88"
              />
              <path
                d="M74.2 31.2Q78 32.5 81.5 30.8"
                stroke={magmaOuter}
                strokeWidth="1.8"
                strokeLinecap="round"
                opacity="0.88"
              />
            </g>

            {/* Petrified Cold Stone Eyes */}
            <g className={styles.eyesPetrified}>
              <line
                x1="58.5"
                y1="30.8"
                x2="65.8"
                y2="31.2"
                stroke={stoneDark}
                strokeWidth="1.8"
                strokeLinecap="round"
              />
              <line
                x1="74.2"
                y1="31.2"
                x2="81.5"
                y2="30.8"
                stroke={stoneDark}
                strokeWidth="1.8"
                strokeLinecap="round"
              />
            </g>

            {/* Chiseled Nose Bridge Line & Stoic Stone Jaw Mouth */}
            <path
              d="M68.5 29.5L67.8 35.5H72.2L71.5 29.5Z"
              fill={stoneLight}
              opacity="0.45"
            />
            <path
              className={styles.mouthCalm}
              d="M63.2 39.2L66 38H74L76.8 39.2"
              stroke={ink}
              strokeWidth="2.1"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <polygon
              className={styles.mouthYawn}
              points="64.5,38 75.5,38 74,42.5 66,42.5"
              fill={ink}
              stroke={magmaOuter}
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
          </g>
        </g>

        {/* Dedicated Edge-Hanging Gripping Armored Stone Arms */}
        <g className={styles.hangArms}>
          {/* Left arm reaching up onto the plank tip */}
          <path
            d="M27 50L14 34L35 20"
            stroke={ink}
            strokeWidth="13"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M27 50L14 34L35 20"
            stroke={stoneMain}
            strokeWidth="8.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            className={styles.magmaGlow}
            d="M22 44L14 34L25 26"
            stroke={magmaOuter}
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <rect
            x="29"
            y="14"
            width="15"
            height="12"
            rx="2.5"
            fill={stoneDark}
            stroke={ink}
            strokeWidth="2.4"
          />
          <line x1="34" y1="15" x2="34" y2="21" stroke={ink} strokeWidth="1.6" />
          <line x1="39" y1="15" x2="39" y2="21" stroke={ink} strokeWidth="1.6" />

          {/* Right arm reaching across to grip the right tip */}
          <path
            d="M113 50L117 31L64 20"
            stroke={ink}
            strokeWidth="13"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M113 50L117 31L64 20"
            stroke={stoneMain}
            strokeWidth="8.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            className={styles.magmaGlow}
            d="M115 41L117 31L94 26"
            stroke={magmaOuter}
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <rect
            x="56"
            y="14"
            width="15"
            height="12"
            rx="2.5"
            fill={stoneDark}
            stroke={ink}
            strokeWidth="2.4"
          />
          <line x1="61" y1="15" x2="61" y2="21" stroke={ink} strokeWidth="1.6" />
          <line x1="66" y1="15" x2="66" y2="21" stroke={ink} strokeWidth="1.6" />
        </g>
      </g>

      {/* Lifeless Interlocking Boulder Shell (petrified -> split reveal) */}
      <g className={styles.boulderShell}>
        <g className={styles.boulderCore}>
          <path
            d="M40 98L56 86H84L100 98L104 144H36Z"
            fill={stoneDark}
            stroke={ink}
            strokeWidth="2.6"
            strokeLinejoin="round"
          />
          <path d="M46 104L68 96L92 104L86 138H50Z" fill={stoneMain} opacity="0.7" />
        </g>

        <g className={styles.boulderLeft}>
          <path
            d="M27 114L33 78L55 73L58 110L44 144H28Z"
            fill={stoneMain}
            stroke={ink}
            strokeWidth="2.6"
            strokeLinejoin="round"
          />
          <path d="M35 84L50 80L48 114L34 118Z" fill={stoneLight} opacity="0.4" />
        </g>

        <g className={styles.boulderRight}>
          <path
            d="M113 114L107 78L85 73L82 110L96 144H112Z"
            fill={stoneMain}
            stroke={ink}
            strokeWidth="2.6"
            strokeLinejoin="round"
          />
          <path d="M105 84L90 80L92 114L106 118Z" fill={stoneLight} opacity="0.4" />
        </g>

        <g className={styles.boulderTop}>
          <path
            d="M42 82L58 61H82L98 82L82 96H58Z"
            fill={stoneMain}
            stroke={ink}
            strokeWidth="2.6"
            strokeLinejoin="round"
          />
          <path d="M58 66H80L89 79L70 84L51 79Z" fill={stoneLight} opacity="0.48" />
          {/* Dormant moss patch atop the stone boulder */}
          <path
            d="M55 64C56 58 63 55 69 57C73 53 81 55 83 61C84 65 78 67 73 65C69 68 62 67 59 65C56 66 54 65 55 64Z"
            fill={mossDark}
            stroke={ink}
            strokeWidth="1.9"
            strokeLinejoin="round"
          />
        </g>

        {/* Spreading Surface Cracks */}
        <g className={styles.boulderCracks}>
          <path
            className={styles.boulderCrackLine}
            pathLength={100}
            d="M70 64L66 78L57 90L62 112L54 134"
            stroke={ink}
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            className={styles.boulderCrackGlow}
            pathLength={100}
            d="M70 64L66 78L57 90L62 112L54 134"
            stroke={magmaOuter}
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            className={styles.boulderCrackLine}
            pathLength={100}
            d="M66 78L82 88L94 106L87 132"
            stroke={ink}
            strokeWidth="2.3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            className={styles.boulderCrackGlow}
            pathLength={100}
            d="M66 78L82 88L94 106L87 132"
            stroke={magmaCore}
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            className={styles.boulderCrackLine}
            pathLength={100}
            d="M57 90L40 98L34 118"
            stroke={ink}
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            className={styles.boulderCrackGlow}
            pathLength={100}
            d="M57 90L40 98L34 118"
            stroke={magmaOuter}
            strokeWidth="1.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
      </g>

      {/* Falling Stone Chips & Subtle Dust Particles */}
      <g className={styles.rockShards}>
        <polygon
          className={`${styles.rockShard} ${styles.rockShardL1}`}
          points="42,96 48,99 45,105 39,102"
          fill={stoneMain}
          stroke={ink}
          strokeWidth="1.5"
        />
        <polygon
          className={`${styles.rockShard} ${styles.rockShardL2}`}
          points="33,110 38,113 35,118 30,115"
          fill={stoneDark}
          stroke={ink}
          strokeWidth="1.4"
        />
        <polygon
          className={`${styles.rockShard} ${styles.rockShardR1}`}
          points="96,95 102,99 99,105 93,101"
          fill={stoneMain}
          stroke={ink}
          strokeWidth="1.5"
        />
        <polygon
          className={`${styles.rockShard} ${styles.rockShardR2}`}
          points="104,112 109,115 106,120 101,117"
          fill={stoneDark}
          stroke={ink}
          strokeWidth="1.4"
        />
        <polygon
          className={`${styles.rockShard} ${styles.rockShardC1}`}
          points="66,94 72,96 70,102 64,99"
          fill={stoneLight}
          stroke={ink}
          strokeWidth="1.4"
        />
      </g>

      <g className={styles.dustPuffs}>
        <circle
          className={styles.dustPuff}
          cx="38"
          cy="141"
          r="7"
          fill={MASCOT_PALETTE.dustWarm}
        />
        <circle
          className={styles.dustPuff}
          cx="56"
          cy="143"
          r="6"
          fill={MASCOT_PALETTE.dustLight}
        />
        <circle
          className={styles.dustPuff}
          cx="84"
          cy="143"
          r="6"
          fill={MASCOT_PALETTE.dustLight}
        />
        <circle
          className={styles.dustPuff}
          cx="102"
          cy="141"
          r="7"
          fill={MASCOT_PALETTE.dustWarm}
        />
        <circle
          className={styles.dustPuff}
          cx="46"
          cy="122"
          r="5"
          fill={MASCOT_PALETTE.dustWarm}
        />
        <circle
          className={styles.dustPuff}
          cx="94"
          cy="122"
          r="5"
          fill={MASCOT_PALETTE.dustWarm}
        />
      </g>

      {/* Molten Resurrection Ground Ring & Scattered Shattered Stone Fragments */}
      <g className={styles.resurrectGlow}>
        <ellipse cx="70" cy="142" rx="46" ry="7" fill={magmaOuter} opacity="0.28" />
        <ellipse
          cx="70"
          cy="142"
          rx="32"
          ry="4"
          stroke={magmaCore}
          strokeWidth="1.8"
          strokeDasharray="6 4"
        />
      </g>

      <g className={styles.shatterFragments}>
        {/* 0: Left Leg & Boot Fragment */}
        <g ref={setFragRef(0)}>
          <path
            d="M36 122H56L58 142H32Z"
            fill={stoneMain}
            stroke={ink}
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
          <path d="M38 124H52L50 130H37Z" fill={stoneLight} opacity="0.45" />
          <path
            d="M37 134H56"
            stroke={magmaOuter}
            strokeWidth="2.4"
            strokeLinecap="round"
          />
        </g>

        {/* 1: Right Leg & Boot Fragment */}
        <g ref={setFragRef(1)}>
          <path
            d="M84 122H104L108 142H82Z"
            fill={stoneMain}
            stroke={ink}
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
          <path d="M88 124H102L103 130H89Z" fill={stoneLight} opacity="0.45" />
          <path
            d="M84 134H103"
            stroke={magmaOuter}
            strokeWidth="2.4"
            strokeLinecap="round"
          />
        </g>

        {/* 2: Pelvis Armor Block */}
        <g ref={setFragRef(2)}>
          <path
            d="M52 98H88L84 113L70 116L56 113Z"
            fill={stoneDark}
            stroke={ink}
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
          <polygon
            points="70,101 76,108 70,114 64,108"
            fill={stoneMain}
            stroke={ink}
            strokeWidth="1.5"
          />
        </g>

        {/* 3: Glowing Magma Abs Core Fragment */}
        <g ref={setFragRef(3)}>
          <path
            d="M51 75H89L86 96L70 99L54 96Z"
            fill={stoneMain}
            stroke={ink}
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
          <path
            d="M55 86H85M70 76V98"
            stroke={magmaOuter}
            strokeWidth="2.6"
            strokeLinecap="round"
          />
          <path
            d="M57 86H83"
            stroke={magmaCore}
            strokeWidth="1.1"
            strokeLinecap="round"
          />
        </g>

        {/* 4: Left Chest Plate Shard */}
        <g ref={setFragRef(4)}>
          <path
            d="M39 48L67 47L66 69L42 66Z"
            fill={stoneMain}
            stroke={ink}
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path d="M43 51L63 50L61 59L44 58Z" fill={stoneLight} opacity="0.45" />
          <path
            d="M44 65L65 68"
            stroke={magmaOuter}
            strokeWidth="2.2"
            strokeLinecap="round"
          />
        </g>

        {/* 5: Right Chest Plate & Moss Shard */}
        <g ref={setFragRef(5)}>
          <path
            d="M73 47L101 48L98 66L74 69Z"
            fill={stoneMain}
            stroke={ink}
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path
            d="M84 51C86 48 91 49 92 52C91 55 86 55 84 53Z"
            fill={mossRich}
            stroke={ink}
            strokeWidth="1.4"
          />
          <path
            d="M75 68L96 65"
            stroke={magmaOuter}
            strokeWidth="2.2"
            strokeLinecap="round"
          />
        </g>

        {/* 6: Left Gauntlet & Rock Fist */}
        <g ref={setFragRef(6)}>
          <path
            d="M11 76L33 74L36 105L31 122H15L8 112Z"
            fill={stoneDark}
            stroke={ink}
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
          <path d="M14 80L30 78L31 99L14 100Z" fill={stoneMain} />
          <path
            d="M22 77V104"
            stroke={magmaOuter}
            strokeWidth="2.3"
            strokeLinecap="round"
          />
        </g>

        {/* 7: Right Gauntlet & Rock Fist */}
        <g ref={setFragRef(7)}>
          <path
            d="M107 74L129 76L132 112L125 122H109L104 105Z"
            fill={stoneDark}
            stroke={ink}
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
          <path d="M110 78L126 80L126 100L109 99Z" fill={stoneMain} />
          <path
            d="M118 77V104"
            stroke={magmaOuter}
            strokeWidth="2.3"
            strokeLinecap="round"
          />
        </g>

        {/* 8: Left Towering Mossy Boulder Peak */}
        <g ref={setFragRef(8)}>
          <path
            d="M15 53L13 38L22 25L35 16L45 20L48 44L38 56Z"
            fill={stoneMain}
            stroke={ink}
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path
            d="M18 44C17 37 23 33 28 36C32 33 37 36 35 42C38 45 35 49 29 48Z"
            fill={mossRich}
            stroke={ink}
            strokeWidth="1.5"
          />
        </g>

        {/* 9: Right Towering Mossy Boulder Peak */}
        <g ref={setFragRef(9)}>
          <path
            d="M125 53L127 38L118 24L105 15L95 20L92 44L102 56Z"
            fill={stoneMain}
            stroke={ink}
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path
            d="M102 42C101 36 106 32 112 35C116 32 122 36 120 42C122 46 117 50 112 48Z"
            fill={mossRich}
            stroke={ink}
            strokeWidth="1.5"
          />
        </g>

        {/* 10: Chiseled Golem Head + Dim/Awakening Eyes + Sprout */}
        <g ref={setFragRef(10)}>
          <path
            d="M55 21L63 16H77L85 21L87 34L81 44L70 46L59 44L53 34Z"
            fill={stoneMain}
            stroke={ink}
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path
            d="M56 26L70 28L84 26L83 32L75 33L70 30L65 33L57 32Z"
            fill={stoneDeep}
            stroke={ink}
            strokeWidth="1.4"
          />
          <path
            d="M70 16Q70 11 71 8"
            stroke={mossMain}
            strokeWidth="1.8"
            strokeLinecap="round"
          />
          <path
            d="M70.5 9.5C65 9 62 5 64.5 2.5C68 1.5 70.5 5 70.5 9.5Z"
            fill={mossRich}
            stroke={ink}
            strokeWidth="1.4"
          />
          <polygon points="59,29 66,30 65,32 59,31" fill={magmaOuter} opacity="0.7" />
          <polygon points="81,29 74,30 75,32 81,31" fill={magmaOuter} opacity="0.7" />
        </g>
      </g>

      {/* Subtle Floating Golem Sparkles */}
      <g className={styles.sparkles}>
        <g className={styles.sparkA}>
          <path
            d="M93 17L94.8 21.2L99 23L94.8 24.8L93 29L91.2 24.8L87 23L91.2 21.2Z"
            fill={BRAND_COLORS.lime}
            stroke={ink}
            strokeWidth="1.3"
            strokeLinejoin="round"
          />
        </g>
        <g className={styles.sparkB}>
          <path
            d="M126 70L127.3 73L130.3 74.3L127.3 75.6L126 78.6L124.7 75.6L121.7 74.3L124.7 73Z"
            fill={BRAND_COLORS.lime}
            stroke={ink}
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
        </g>
        <g className={styles.sparkC}>
          <path
            d="M12 68L13.3 71L16.3 72.3L13.3 73.6L12 76.6L10.7 73.6L7.7 72.3L10.7 71Z"
            fill={BRAND_COLORS.lime}
            stroke={ink}
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
        </g>
      </g>

      {/* Sleep Zzz Bubbles */}
      <g className={styles.sleepBubbles}>
        <g className={styles.zSmall}>
          <circle
            cx="94"
            cy="24"
            r="6.2"
            fill={BRAND_COLORS.surface}
            stroke={ink}
            strokeWidth="1.8"
          />
          <path
            d="M91.8 22H96.2L91.8 26.2H96.2"
            stroke={ink}
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
        <g className={styles.zLarge}>
          <circle
            cx="106"
            cy="11"
            r="8.4"
            fill={BRAND_COLORS.surface}
            stroke={ink}
            strokeWidth="1.9"
          />
          <path
            d="M102.8 8.2H109.2L102.8 13.8H109.2"
            stroke={ink}
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
      </g>
    </svg>
  );
}

function OtterKnightRig() {
  const coatFill = BRAND_COLORS.orange;
  const coatShade = MASCOT_PALETTE.owlOrangeDeep;
  const creamFill = MASCOT_PALETTE.otterCream;
  const creamShade = MASCOT_PALETTE.otterCreamShade;
  const steelDark = MASCOT_PALETTE.trousersFill;
  const steelMid = MASCOT_PALETTE.slateMuted;
  const steelLight = MASCOT_PALETTE.clipboardFill;
  const goldFill = MASCOT_PALETTE.gauntletGold;
  const goldShade = MASCOT_PALETTE.gauntletShade;
  const ropeFill = MASCOT_PALETTE.dustWarm;
  const ink = BRAND_COLORS.ink;

  return (
    <svg
      className={styles.svg}
      viewBox="0 0 132 144"
      fill="none"
      overflow="visible"
      aria-hidden="true"
      focusable="false"
    >
      <ellipse className={styles.groundShadow} cx="66" cy="136" rx="30" ry="3.6" />

      <g className={styles.knightFlip}>
        <g className={styles.knightBody}>
          {/* Flat Orange & Ink Otter Tail */}
          <g className={styles.knightTail}>
            <path
              d="M84 106C98 105 112 110 116 117C118 120.5 112 124.5 99 124.5C90 124.5 84 121 82 116Z"
              fill={ink}
              stroke={ink}
              strokeWidth="2.1"
              strokeLinejoin="round"
            />
            <path
              d="M84 106.5C97 106 110 110.5 115 116.5C108 117.2 96 114 84 110.5Z"
              fill={coatFill}
            />
          </g>

          {/* Armored Steel Sabatons (Knight Boots) */}
          <g className={styles.knightLegL}>
            <path
              d="M42 108H57L55 129H43Z"
              fill={coatFill}
              stroke={ink}
              strokeWidth="2.1"
              strokeLinejoin="round"
            />
            <path
              d="M36 127C37 121 43 118 51 119C56 120 57 125 56 132H34C32 132 33 128 36 127Z"
              fill={steelDark}
              stroke={ink}
              strokeWidth="2"
              strokeLinejoin="round"
            />
            <path
              d="M39 124L52 125"
              stroke={steelMid}
              strokeWidth="1.6"
              strokeLinecap="round"
            />
          </g>
          <g className={styles.knightLegR}>
            <path
              d="M75 108H90L89 129H77Z"
              fill={coatFill}
              stroke={ink}
              strokeWidth="2.1"
              strokeLinejoin="round"
            />
            <path
              d="M96 127C95 121 89 118 81 119C76 120 75 125 76 132H98C100 132 99 128 96 127Z"
              fill={steelDark}
              stroke={ink}
              strokeWidth="2"
              strokeLinejoin="round"
            />
            <path
              d="M93 124L80 125"
              stroke={steelMid}
              strokeWidth="1.6"
              strokeLinecap="round"
            />
          </g>

          {/* Left Arm: Sword Arm + Cowboy Lasso Windup Coil */}
          <g className={styles.knightArmL}>
            {/* Steel Shoulder Pauldron */}
            <path
              d="M28 63C28 56 35 52 44 54L46 66L28 69Z"
              fill={steelDark}
              stroke={ink}
              strokeWidth="2"
              strokeLinejoin="round"
            />
            <path
              d="M31 60C34 57 39 56 43 58"
              stroke={steelLight}
              strokeWidth="1.4"
              strokeLinecap="round"
            />
            {/* Orange Otter Forearm & Steel Vambrace */}
            <path
              d="M32 68C25 73 20 82 21 90L31 92C33 85 36 78 40 73Z"
              fill={coatFill}
              stroke={ink}
              strokeWidth="2"
              strokeLinejoin="round"
            />
            <path
              d="M22 82L32 84L31 91L20 89Z"
              fill={steelDark}
              stroke={ink}
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
            {/* Gripping Paw */}
            <circle
              cx="24"
              cy="91"
              r="5"
              fill={coatFill}
              stroke={ink}
              strokeWidth="1.9"
            />
            {/* Powered-Up Left Pauldron Gold Edge & Vambrace Gem */}
            <g className={styles.knightArmorPower}>
              <path
                d="M28 63C28 56 35 52 44 54L46 66L28 69Z"
                fill={goldFill}
                opacity="0.32"
                stroke={BRAND_COLORS.lime}
                strokeWidth="1.8"
                strokeLinejoin="round"
              />
              <polygon
                points="26,84 29,87 26,90 23,87"
                fill={BRAND_COLORS.lime}
                stroke={ink}
                strokeWidth="1"
              />
            </g>

            {/* Broadsword (transforms into blazing Hero Blade after 2nd Power-Up!) */}
            <g className={styles.knightSwordGroup}>
              {/* Standard Silver Sword */}
              <g className={styles.knightSwordNormal}>
                <rect
                  x="22.2"
                  y="93"
                  width="3.6"
                  height="9"
                  rx="1.5"
                  fill={goldShade}
                  stroke={ink}
                  strokeWidth="1.6"
                />
                <circle
                  cx="24"
                  cy="103.5"
                  r="3"
                  fill={goldFill}
                  stroke={ink}
                  strokeWidth="1.6"
                />
                <path
                  d="M15 84Q24 88 33 84L32 88Q24 91 16 88Z"
                  fill={goldFill}
                  stroke={ink}
                  strokeWidth="1.7"
                  strokeLinejoin="round"
                />
                <path
                  d="M20 84L18.5 44L24 31L29.5 44L28 84Z"
                  fill={BRAND_COLORS.surface}
                  stroke={ink}
                  strokeWidth="2"
                  strokeLinejoin="round"
                />
                <path d="M24 33L29 44L27.6 83.5H24Z" fill={steelLight} />
                <line
                  x1="24"
                  y1="40"
                  x2="24"
                  y2="81"
                  stroke={steelMid}
                  strokeWidth="1.4"
                  strokeLinecap="round"
                />
              </g>

              {/* Powered-Up Blazing Champion Sword */}
              <g className={styles.knightSwordPower}>
                {/* Radiant Outer Sword Aura */}
                <path
                  d="M18 85L15 41L24 22L33 41L30 85Z"
                  fill={BRAND_COLORS.orange}
                  opacity="0.48"
                />
                <rect
                  x="22.2"
                  y="93"
                  width="3.6"
                  height="9"
                  rx="1.5"
                  fill={goldShade}
                  stroke={ink}
                  strokeWidth="1.6"
                />
                <circle
                  cx="24"
                  cy="103.5"
                  r="3.2"
                  fill={BRAND_COLORS.lime}
                  stroke={ink}
                  strokeWidth="1.5"
                />
                {/* Winged Golden Crossguard */}
                <path
                  d="M12.5 82Q24 88 35.5 82L33.5 88.5Q24 92 14.5 88.5Z"
                  fill={goldFill}
                  stroke={ink}
                  strokeWidth="1.8"
                  strokeLinejoin="round"
                />
                <polygon
                  points="24,82 26.5,86 24,90 21.5,86"
                  fill={BRAND_COLORS.lime}
                  stroke={ink}
                  strokeWidth="1"
                />
                {/* Enchanted Larger Golden-Lime Blade */}
                <path
                  d="M19 84L17 42L24 25L31 42L29 84Z"
                  fill={MASCOT_PALETTE.magmaCore}
                  stroke={ink}
                  strokeWidth="2.1"
                  strokeLinejoin="round"
                />
                <path d="M24 27L30.2 42L28.5 83.5H24Z" fill={goldFill} />
                <line
                  x1="24"
                  y1="32"
                  x2="24"
                  y2="81"
                  stroke={BRAND_COLORS.lime}
                  strokeWidth="2.2"
                  strokeLinecap="round"
                />
                {/* Enchanted Floating Glints */}
                <path
                  d="M13 48L15 44L17 48L21 50L17 52L15 56L13 52L9 50Z"
                  fill={BRAND_COLORS.lime}
                  stroke={ink}
                  strokeWidth="1"
                />
                <circle cx="33" cy="36" r="2.2" fill={BRAND_COLORS.lime} />
              </g>
            </g>

            {/* Spinning Cowboy Lasso Coil (shown during lasso-windup) */}
            <g className={styles.knightLassoCoil}>
              <ellipse
                cx="24"
                cy="30"
                rx="19"
                ry="6.5"
                fill="none"
                stroke={ink}
                strokeWidth="4.4"
              />
              <ellipse
                cx="24"
                cy="30"
                rx="19"
                ry="6.5"
                fill="none"
                stroke={ropeFill}
                strokeWidth="2.4"
              />
              <line
                x1="24"
                y1="36.5"
                x2="24"
                y2="88"
                stroke={ropeFill}
                strokeWidth="2.2"
                strokeLinecap="round"
              />
            </g>
          </g>

          {/* Plump Otter Torso, Cream Belly & Steel Breastplate */}
          <path
            d="M66 24C84 24 93 36 94 55C99 74 99 97 93 112C88 118 78 120 66 120C54 120 44 118 39 112C33 97 33 74 38 55C39 36 48 24 66 24Z"
            fill={coatFill}
          />
          <path
            d="M66 34C79 34 89 38.5 92 46C93 52.5 92 59 89 63C84 61 80 61 77 63C83 71 87 84 86 100C85 111 77 118.5 66 118.5C55 118.5 47 111 46 100C45 84 49 71 55 63C52 61 48 61 43 63C40 59 39 52.5 40 46C43 38.5 53 34 66 34Z"
            fill={creamFill}
          />
          <path
            d="M47 107Q66 114 85 107C82 115 75 118.5 66 118.5C57 118.5 50 115 47 107Z"
            fill={creamShade}
          />

          {/* Steel Breastplate + Segmented Tassets */}
          <path
            d="M40 62C49 69 83 69 92 62L94 91C84 96 48 96 38 91Z"
            fill={steelDark}
            stroke={ink}
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path
            d="M44 68C52 72 60 73 65 73L63 89C53 89 45 86 41 83Z"
            fill={steelMid}
            opacity="0.48"
          />
          <path
            d="M88 68C80 72 72 73 67 73L69 89C79 89 87 86 91 83Z"
            fill={steelMid}
            opacity="0.32"
          />
          {/* Left & Right Hip Tasset Plates */}
          <path
            d="M36 90L53 93L51 107L33 103Z"
            fill={steelDark}
            stroke={ink}
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <line x1="35" y1="97" x2="52" y2="100" stroke={steelLight} strokeWidth="1.4" />
          <path
            d="M96 90L79 93L81 107L99 103Z"
            fill={steelDark}
            stroke={ink}
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <line x1="97" y1="97" x2="80" y2="100" stroke={steelLight} strokeWidth="1.4" />

          {/* Green + Lilac Collar & Circular `rp` Medallion */}
          <g>
            <path
              d="M41 59Q66 70 91 59L92.5 64.5Q66 75.5 39.5 64.5Z"
              fill={BRAND_COLORS.green}
              stroke={ink}
              strokeWidth="1.4"
              strokeLinejoin="round"
            />
            <path
              d="M41 59L47 61.5L45.8 66.8L39.5 64.5Z"
              fill={BRAND_COLORS.lilac}
              stroke={ink}
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
            <path
              d="M91 59L85 61.5L86.2 66.8L92.5 64.5Z"
              fill={BRAND_COLORS.lilac}
              stroke={ink}
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
            <circle cx="66.8" cy="69.5" r="7" fill={BRAND_COLORS.lilac} />
            <circle cx="66" cy="69.5" r="6.7" fill={ink} stroke={ink} strokeWidth="1.2" />
            <g transform="translate(60.6 64.1) scale(0.0106)" strokeLinejoin="round">
              <path
                fill={BRAND_COLORS.surface}
                fillRule="evenodd"
                d={brandMark.whitePath}
              />
              <path
                fill={BRAND_COLORS.orange}
                fillRule="evenodd"
                d={brandMark.accentPath}
              />
            </g>
          </g>

          {/* Outer Body Ink Contour */}
          <path
            d="M66 24C84 24 93 36 94 55C99 74 99 97 93 112C88 118 78 120 66 120C54 120 44 118 39 112C33 97 33 74 38 55C39 36 48 24 66 24Z"
            stroke={ink}
            strokeWidth="2.3"
            strokeLinejoin="round"
          />

          {/* Tiny Ears Peeking Behind Helmet */}
          <path
            d="M38 40C32.5 39 31 43.5 34.5 45.2C36.8 46 38 44.5 38 42.5Z"
            fill={coatShade}
            stroke={ink}
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <path
            d="M94 40C99.5 39 101 43.5 97.5 45.2C95.2 46 94 44.5 94 42.5Z"
            fill={coatShade}
            stroke={ink}
            strokeWidth="1.8"
            strokeLinejoin="round"
          />

          {/* Knight Helmet with Lilac+Green Plume, Visor Slits & Cheek Guards */}
          <g>
            {/* Feather Plume */}
            <path
              d="M67 16C62 11 63 3 70 2C74 2 76 8 72 15Z"
              fill={BRAND_COLORS.lilac}
              stroke={ink}
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
            <path
              d="M71 15C72 9 77 5 83 7C85 11 81 16 73 16Z"
              fill={BRAND_COLORS.green}
              stroke={ink}
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
            {/* Main Steel Helmet Dome + Cheek Guards */}
            <path
              d="M36 48C37 25 49 16 66 16C83 16 95 25 96 48L93 58L85 56V43C85 33 77 29 66 29C55 29 47 33 47 43V56L39 58Z"
              fill={steelDark}
              stroke={ink}
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
            <path
              d="M41 37C45 24 55 19 66 19C77 19 87 24 91 37"
              stroke={steelLight}
              strokeWidth="2"
              strokeLinecap="round"
            />
            {/* Visor Brow Band with Breathing Slits */}
            <path
              d="M40 34Q66 25 92 34L91 40Q66 32 41 40Z"
              fill={steelMid}
              stroke={ink}
              strokeWidth="1.9"
              strokeLinejoin="round"
            />
            <g stroke={ink} strokeWidth="1.6" strokeLinecap="round">
              <line x1="50" y1="33.5" x2="50" y2="36.8" />
              <line x1="56" y1="31.8" x2="56" y2="35.2" />
              <line x1="62" y1="30.8" x2="62" y2="34.2" />
              <line x1="70" y1="30.8" x2="70" y2="34.2" />
              <line x1="76" y1="31.8" x2="76" y2="35.2" />
              <line x1="82" y1="33.5" x2="82" y2="36.8" />
            </g>
            {/* Helmet Crest Ridge */}
            <rect
              x="62.5"
              y="14"
              width="7"
              height="6"
              rx="2.5"
              fill={steelLight}
              stroke={ink}
              strokeWidth="1.7"
            />
            {/* Powered-Up Royal Gold Helmet Crest, Visor Rim & Plume Sparks */}
            <g className={styles.knightArmorPower}>
              <path
                d="M36 48C37 25 49 16 66 16C83 16 95 25 96 48"
                stroke={goldFill}
                strokeWidth="2.8"
                strokeLinecap="round"
              />
              <path
                d="M40 34Q66 25 92 34L91 40Q66 32 41 40Z"
                fill={goldFill}
                opacity="0.45"
                stroke={BRAND_COLORS.lime}
                strokeWidth="1.4"
                strokeLinejoin="round"
              />
              <rect
                x="62"
                y="13"
                width="8"
                height="7"
                rx="2.5"
                fill={BRAND_COLORS.lime}
                stroke={ink}
                strokeWidth="1.6"
              />
            </g>
          </g>

          {/* Cute Otter Face Inside Helmet */}
          <g className={styles.face}>
            <g className={styles.knightEyesOpen}>
              <circle cx="55.5" cy="43" r="3" fill={ink} />
              <circle cx="54.4" cy="41.9" r="1.05" fill={BRAND_COLORS.surface} />
              <circle cx="76.5" cy="43" r="3" fill={ink} />
              <circle cx="75.4" cy="41.9" r="1.05" fill={BRAND_COLORS.surface} />
            </g>
            <g
              className={styles.knightEyesHappy}
              stroke={ink}
              strokeWidth="2.1"
              strokeLinecap="round"
            >
              <path d="M52.5 43.5Q55.5 39.8 58.5 43.5" />
              <path d="M73.5 43.5Q76.5 39.8 79.5 43.5" />
            </g>
            <g
              className={styles.knightEyesDazed}
              stroke={ink}
              strokeWidth="1.9"
              strokeLinecap="round"
            >
              <path d="M53 41L58 45M58 41L53 45" />
              <path d="M74 41L79 45M79 41L74 45" />
            </g>

            {/* Coral Cheek Blushes */}
            <ellipse
              cx="50"
              cy="48"
              rx="3.4"
              ry="1.8"
              fill={MASCOT_PALETTE.coralAccent}
              opacity="0.86"
            />
            <ellipse
              cx="82"
              cy="48"
              rx="3.4"
              ry="1.8"
              fill={MASCOT_PALETTE.coralAccent}
              opacity="0.86"
            />

            {/* Black Otter Nose & `w` Smile */}
            <path
              d="M66 42C69.2 42 71 43.8 70.4 45.7C69.9 47.4 67.6 49 66 49C64.4 49 62.1 47.4 61.6 45.7C61 43.8 62.8 42 66 42Z"
              fill={ink}
            />
            <path
              d="M66 48.6V51M60.2 50.2Q63.1 53.5 66 51Q68.9 53.5 71.8 50.2"
              stroke={ink}
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </g>

          {/* Battered Bruises, Swollen Lump, Band-Aid & Scratches (Shown when knocked out & before Power-Up heals) */}
          <g className={styles.knightBattered}>
            {/* Purple Cheek & Coral Brow Bruises */}
            <ellipse
              cx="50"
              cy="47.5"
              rx="5.2"
              ry="3"
              fill={BRAND_COLORS.lilac}
              stroke={MASCOT_PALETTE.creatorPurpleDark}
              strokeWidth="1.2"
              opacity="0.88"
            />
            <ellipse
              cx="79.5"
              cy="39.5"
              rx="3.6"
              ry="2.2"
              fill={MASCOT_PALETTE.coralAccent}
              stroke={ink}
              strokeWidth="1"
              opacity="0.85"
            />
            {/* Swollen Cartoon Bump Atop Helmet */}
            <ellipse
              cx="57"
              cy="16.5"
              rx="4.6"
              ry="3.4"
              fill={MASCOT_PALETTE.coralAccent}
              stroke={ink}
              strokeWidth="1.5"
            />
            {/* White Criss-Cross Band-Aid on Cheek & Armor Scratches */}
            <g transform="rotate(-24 78 48.5)">
              <rect
                x="71.5"
                y="45.8"
                width="13"
                height="5.4"
                rx="2"
                fill={BRAND_COLORS.surface}
                stroke={ink}
                strokeWidth="1.3"
              />
              <line
                x1="76"
                y1="46.2"
                x2="76"
                y2="50.8"
                stroke={steelMid}
                strokeWidth="0.9"
              />
              <line
                x1="80"
                y1="46.2"
                x2="80"
                y2="50.8"
                stroke={steelMid}
                strokeWidth="0.9"
              />
            </g>
            {/* Helmet & Breastplate Crack Lines */}
            <path
              d="M73 20L76 26L73 30M53 74L59 80L56 85M75 77L71 83"
              stroke={ink}
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </g>

          {/* Right Arm: Shoulder Pauldron + Round Steel `rp` Shield */}
          <g className={styles.knightArmR}>
            <path
              d="M104 63C104 56 97 52 88 54L86 66L104 69Z"
              fill={steelDark}
              stroke={ink}
              strokeWidth="2"
              strokeLinejoin="round"
            />
            <path
              d="M101 60C98 57 93 56 89 58"
              stroke={steelLight}
              strokeWidth="1.4"
              strokeLinecap="round"
            />
            <g className={styles.knightShieldGroup}>
              <circle
                cx="96"
                cy="95"
                r="20"
                fill={steelLight}
                stroke={ink}
                strokeWidth="2.2"
              />
              <circle
                cx="96"
                cy="95"
                r="15.2"
                fill={ink}
                stroke={steelMid}
                strokeWidth="1.6"
              />
              <circle cx="96" cy="77.5" r="1.2" fill={ink} />
              <circle cx="96" cy="112.5" r="1.2" fill={ink} />
              <circle cx="78.5" cy="95" r="1.2" fill={ink} />
              <circle cx="113.5" cy="95" r="1.2" fill={ink} />
              <g transform="translate(83.2 82.2) scale(0.025)" strokeLinejoin="round">
                <path
                  fill={BRAND_COLORS.surface}
                  fillRule="evenodd"
                  d={brandMark.whitePath}
                />
                <path
                  fill={BRAND_COLORS.orange}
                  fillRule="evenodd"
                  d={brandMark.accentPath}
                />
              </g>
            </g>
            {/* Powered-Up Golden Right Pauldron & Shield Crest */}
            <g className={styles.knightArmorPower}>
              <path
                d="M104 63C104 56 97 52 88 54L86 66L104 69Z"
                fill={goldFill}
                opacity="0.32"
                stroke={BRAND_COLORS.lime}
                strokeWidth="1.8"
                strokeLinejoin="round"
              />
              <circle
                cx="96"
                cy="95"
                r="20.5"
                fill="none"
                stroke={goldFill}
                strokeWidth="3"
              />
              <circle
                cx="96"
                cy="95"
                r="17"
                fill="none"
                stroke={BRAND_COLORS.lime}
                strokeWidth="1.2"
              />
            </g>
          </g>

          {/* Powered-Up Golden Breastplate Chevron, Tasset Trim & Radiating Aura */}
          <g className={styles.knightArmorPower}>
            <path
              d="M40 62C49 69 83 69 92 62L94 91C84 96 48 96 38 91Z"
              fill={goldFill}
              opacity="0.28"
              stroke={goldFill}
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
            <path
              d="M44 74L66 86L88 74"
              stroke={BRAND_COLORS.lime}
              strokeWidth="2.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M36 90L53 93L51 107L33 103Z"
              stroke={goldFill}
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
            <path
              d="M96 90L79 93L81 107L99 103Z"
              stroke={goldFill}
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
          </g>
          <g className={styles.knightPowerAura}>
            <ellipse
              cx="66"
              cy="76"
              rx="48"
              ry="56"
              stroke={BRAND_COLORS.lime}
              strokeWidth="2"
              strokeDasharray="6 6"
              opacity="0.72"
            />
            <path
              d="M14 68L16 64L18 68L22 70L18 72L16 76L14 72L10 70Z"
              fill={BRAND_COLORS.lime}
            />
            <path
              d="M112 52L114 48L116 52L120 54L116 56L114 60L112 56L108 54Z"
              fill={MASCOT_PALETTE.magmaCore}
            />
          </g>
        </g>
      </g>

      {/* Clash Sparks (fighting Golem) */}
      <g className={styles.knightClashSparks}>
        <path
          d="M12 52L16 44L20 52L28 56L20 60L16 68L12 60L4 56Z"
          fill={MASCOT_PALETTE.magmaCore}
          stroke={ink}
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        <circle
          cx="8"
          cy="38"
          r="2.8"
          fill={BRAND_COLORS.orange}
          stroke={ink}
          strokeWidth="1.2"
        />
      </g>

      {/* Dizzy Stars (knocked out after losing to Golem) */}
      <g className={styles.knightDizzyStars}>
        <path
          d="M52 10L54 6L56 10L60 12L56 14L54 18L52 14L48 12Z"
          fill={BRAND_COLORS.lime}
          stroke={ink}
          strokeWidth="1.2"
        />
        <path
          d="M78 8L79.6 4.8L81.2 8L84.4 9.6L81.2 11.2L79.6 14.4L78 11.2L74.8 9.6Z"
          fill={MASCOT_PALETTE.magmaCore}
          stroke={ink}
          strokeWidth="1.2"
        />
      </g>

      {/* Victory Confetti Sparks */}
      <g className={styles.knightVictorySparks}>
        <rect
          x="86"
          y="8"
          width="3.8"
          height="6.4"
          rx="1"
          transform="rotate(-20 88 11)"
          fill={BRAND_COLORS.green}
        />
        <path
          d="M95 16C98 12 102 13 105 9"
          stroke={BRAND_COLORS.lilac}
          strokeWidth="2.8"
          strokeLinecap="round"
        />
        <path
          d="M104 24L106 20L108 24L112 26L108 28L106 32L104 28L100 26Z"
          fill={BRAND_COLORS.green}
        />
        <path
          d="M28 18C31 15 35 15 38 12"
          stroke={BRAND_COLORS.lilac}
          strokeWidth="2.6"
          strokeLinecap="round"
        />
        <circle cx="24" cy="28" r="2.4" fill={MASCOT_PALETTE.spaceBlue} />
      </g>

      {/* Super Mario Style Power-Up Mushroom (drops onto battered Knight) */}
      <g className={styles.knightPowerup}>
        <circle cx="66" cy="-10" r="17" fill={BRAND_COLORS.lime} opacity="0.34" />
        {/* Stem */}
        <path
          d="M57 -6C57 -1 59 2 66 2C73 2 75 -1 75 -6Z"
          fill={creamFill}
          stroke={ink}
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <line
          x1="63"
          y1="-5"
          x2="63"
          y2="-2"
          stroke={ink}
          strokeWidth="1.7"
          strokeLinecap="round"
        />
        <line
          x1="69"
          y1="-5"
          x2="69"
          y2="-2"
          stroke={ink}
          strokeWidth="1.7"
          strokeLinecap="round"
        />
        {/* Standard Orange Mario Mushroom Cap (1st Power-Up) */}
        <g className={styles.knightPowerupNormal}>
          <path
            d="M49 -5C49 -19 57 -24 66 -24C75 -24 83 -19 83 -5Z"
            fill={coatFill}
            stroke={ink}
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
          <circle cx="56.5" cy="-12" r="3.4" fill={BRAND_COLORS.surface} />
          <circle cx="66" cy="-17.5" r="4.1" fill={BRAND_COLORS.surface} />
          <circle cx="75.5" cy="-12" r="3.4" fill={BRAND_COLORS.surface} />
        </g>

        {/* Golden-Lime Super Champion Mushroom Cap (2nd Power-Up before Boss Fight!) */}
        <g className={styles.knightPowerupGold}>
          <circle
            cx="66"
            cy="-12"
            r="22"
            fill={MASCOT_PALETTE.magmaCore}
            opacity="0.42"
          />
          <path
            d="M49 -5C49 -19 57 -24 66 -24C75 -24 83 -19 83 -5Z"
            fill={BRAND_COLORS.lime}
            stroke={ink}
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
          <circle
            cx="56.5"
            cy="-12"
            r="3.5"
            fill={goldFill}
            stroke={ink}
            strokeWidth="0.9"
          />
          <circle
            cx="66"
            cy="-17.5"
            r="4.2"
            fill={goldFill}
            stroke={ink}
            strokeWidth="0.9"
          />
          <circle
            cx="75.5"
            cy="-12"
            r="3.5"
            fill={goldFill}
            stroke={ink}
            strokeWidth="0.9"
          />
        </g>
      </g>

      {/* Mario Healing Burst `+` Plus Signs & Sparkles */}
      <g className={styles.knightHealSparks}>
        <path
          d="M28 42H36M32 38V46"
          stroke={BRAND_COLORS.green}
          strokeWidth="3.2"
          strokeLinecap="round"
        />
        <path
          d="M96 36H104M100 32V40"
          stroke={BRAND_COLORS.lime}
          strokeWidth="3.2"
          strokeLinecap="round"
        />
        <path
          d="M62 2H70M66 -2V6"
          stroke={BRAND_COLORS.green}
          strokeWidth="3.4"
          strokeLinecap="round"
        />
        <path
          d="M40 16L42.5 11L45 16L50 18.5L45 21L42.5 26L40 21L35 18.5Z"
          fill={BRAND_COLORS.lime}
          stroke={ink}
          strokeWidth="1.3"
        />
        <path
          d="M86 14L88.5 9L91 14L96 16.5L91 19L88.5 24L86 19L81 16.5Z"
          fill={MASCOT_PALETTE.magmaCore}
          stroke={ink}
          strokeWidth="1.3"
        />
      </g>
    </svg>
  );
}

interface FooterCreatorMascotProps {
  designedBy: string;
  creatorName: string;
  creatorPortfolio: string;
}

export function FooterCreatorMascot({
  designedBy,
  creatorName,
  creatorPortfolio,
}: FooterCreatorMascotProps) {
  const [paused, setPaused] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [inView, setInView] = useState(false);
  const [tabVisible, setTabVisible] = useState(true);

  const stageRef = useRef<HTMLSpanElement>(null);
  const knightStageRef = useRef<HTMLSpanElement>(null);
  const stageWrapRef = useRef<HTMLSpanElement>(null);
  const plankRef = useRef<HTMLSpanElement>(null);
  const actorRef = useRef<HTMLDivElement>(null);
  const knightRef = useRef<HTMLDivElement>(null);
  const fragRefs = useRef<(SVGGElement | null)[]>([]);
  const setFragRef = useCallback(
    (index: number) => (node: SVGGElement | null) => {
      fragRefs.current[index] = node;
    },
    []
  );
  const hasPlayedIntroRef = useRef(false);

  const runtimeRef = useRef<GolemRuntime>({
    state: "petrified",
    stateElapsedMs: 0,
    stateDurationMs: 2100,
    blinkTimerMs: 3600,
    blinkActiveMs: 0,
    x: 0,
    y: 0,
    targetX: 0,
    walkDir: 1,
    stridePhase: 0,
    lookX: 0,
    lookY: 0,
    targetLookX: 0,
    targetLookY: 0,
    pointerX: null,
    pointerY: null,
    hovered: false,
    plankTiltDeg: 0,
    borderLiftPx: -13,
    flareMs: 0,
    lastState: "petrified",
    restCyclesSinceSlip: 0,
    pendingIntroWalk: true,
    buttonStolen: false,
    encounter: 0,
    guardBaseX: 250,
    guardShiftTargetX: 250,
    btnTx: 0,
    btnTy: 0,
    btnRot: 0,
    btnHomeOffsetX: 0,
    btnHalfW: 62,
    btnHomeCenterY: 10,
    carryStartX: 0,
    knightState: "guarding",
    knightElapsedMs: 0,
    knightDurationMs: 2000,
    knightX: 0,
    knightY: 26,
    knightRot: 0,
    knightDir: -1,
    knightStride: 0,
    knightVisible: false,
    knightFallX: 0,
  });

  // Sync persisted pause state & system reduced-motion preference after hydration
  useEffect(() => {
    const syncPaused = () => {
      setPaused(getBooleanSetting(MASCOTS_PAUSED_STORAGE_KEY, false));
    };
    syncPaused();

    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const syncReduced = () => setReducedMotion(media.matches);
    syncReduced();

    const syncVisibility = () => setTabVisible(!document.hidden);
    syncVisibility();

    const handleStorage = (event: StorageEvent) => {
      if (event.key === MASCOTS_PAUSED_STORAGE_KEY || event.key === null) {
        syncPaused();
      }
    };

    media.addEventListener("change", syncReduced);
    document.addEventListener("visibilitychange", syncVisibility);
    window.addEventListener(SETTINGS_CHANGE_EVENT, syncPaused);
    window.addEventListener("storage", handleStorage);

    return () => {
      media.removeEventListener("change", syncReduced);
      document.removeEventListener("visibilitychange", syncVisibility);
      window.removeEventListener(SETTINGS_CHANGE_EVENT, syncPaused);
      window.removeEventListener("storage", handleStorage);
    };
  }, []);

  // Observe when the footer enters view so the petrified-to-stand intro plays on arrival
  useEffect(() => {
    const stageEl = stageRef.current;
    if (!stageEl || typeof IntersectionObserver === "undefined") {
      setInView(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        setInView(entry.isIntersecting);
        if (entry.isIntersecting && !hasPlayedIntroRef.current) {
          hasPlayedIntroRef.current = true;
          const rt = runtimeRef.current;
          rt.state = "petrified";
          rt.stateElapsedMs = 0;
          rt.stateDurationMs = 1900;
          rt.x = 0;
          rt.y = 0;
          rt.borderLiftPx = -13;
          rt.pendingIntroWalk = true;
        }
      },
      { threshold: 0.15 }
    );
    observer.observe(stageEl);
    return () => observer.disconnect();
  }, []);

  // Gentle cursor awareness when pointer moves near the footer
  useEffect(() => {
    if (paused || reducedMotion || !inView) return;

    const onPointerMove = (event: PointerEvent) => {
      runtimeRef.current.pointerX = event.clientX;
      runtimeRef.current.pointerY = event.clientY;
    };

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    return () => window.removeEventListener("pointermove", onPointerMove);
  }, [inView, paused, reducedMotion]);

  const applyFrameToDom = useCallback(() => {
    const actorEl = actorRef.current;
    const plankEl = plankRef.current;
    const stageEl = stageRef.current;
    if (!actorEl || !plankEl || !stageEl) return;

    const rt = runtimeRef.current;
    const p = clamp(rt.stateElapsedMs / Math.max(1, rt.stateDurationMs), 0, 1);

    let eyes: GolemEyes = "open";
    if (rt.state === "petrified") {
      eyes = "petrified";
    } else if (rt.state === "petrifying") {
      eyes = p < 0.35 ? "half" : p < 0.65 ? "sleep" : "petrified";
    } else if (rt.state === "wake-push") {
      eyes = p < 0.42 ? "petrified" : p < 0.65 ? "half" : "open";
    } else if (rt.state === "slipping" || rt.state === "fall-floor") {
      eyes = "wide";
    } else if (rt.state === "duel-boss") {
      eyes = p > 0.3 && p < 0.42 ? "wide" : p > 0.8 ? "wide" : "open";
    } else if (rt.state === "shattering") {
      eyes = "wide";
    } else if (rt.state === "resurrecting") {
      eyes = p > 0.9 ? "wide" : "open";
    } else if (rt.state === "grab-btn") {
      eyes = "half";
    } else if (rt.state === "sleeping" || rt.blinkActiveMs > 0) {
      eyes = "sleep";
    } else if (
      rt.state === "drowsy" ||
      rt.state === "yawning" ||
      rt.state === "edge-hang" ||
      rt.state === "climb-up"
    ) {
      eyes = "half";
    }

    const magmaState =
      rt.state === "petrified" ||
      (rt.state === "petrifying" && p > 0.65) ||
      (rt.state === "wake-push" && p < 0.25) ||
      rt.state === "shattered-rest"
        ? "cold"
        : "warm";

    const isCrouched =
      rt.state === "petrified" ||
      (rt.state === "petrifying" && p > 0.55) ||
      rt.state === "sleeping" ||
      rt.state === "edge-hang" ||
      (rt.state === "wake-push" && p < 0.7);

    if (actorEl.dataset.state !== rt.state) actorEl.dataset.state = rt.state;
    if (actorEl.dataset.eyes !== eyes) actorEl.dataset.eyes = eyes;
    if (actorEl.dataset.magma !== magmaState) actorEl.dataset.magma = magmaState;
    const crouchAttr = isCrouched ? "true" : "false";
    if (actorEl.dataset.crouch !== crouchAttr) actorEl.dataset.crouch = crouchAttr;

    const flare = rt.flareMs > 0 ? "true" : "false";
    if (actorEl.dataset.flare !== flare) actorEl.dataset.flare = flare;

    let armL = 0;
    let armR = 0;
    let legLX = 0;
    let legLY = 0;
    let legLRot = 0;
    let legRX = 0;
    let legRY = 0;
    let legRRot = 0;
    let headY = 0;
    let headRot = 0;
    let bobY = 0;
    let bodyTilt = 0;
    let bodySX = 1;
    let bodySY = 1;
    let golemRot = 0;
    let boulderOp = 0;
    let boulderSplit = 0;
    let rigReveal = 1;
    let trembleX = 0;
    let trembleY = 0;
    let crackOffset = 100;
    let crackGlow = 0;
    let shardT = 0;
    let shardOp = 0;
    let dustOp = 0;
    let dustScale = 0.6;
    let dustY = 0;
    let shatterOp = 0;
    let resurrectGlowOp = 0;

    if (rt.state === "petrified") {
      boulderOp = 1;
      rigReveal = 0;
      bodySX = 0.72;
      bodySY = 0.56;
      armL = -16;
      armR = 16;
    } else if (rt.state === "petrifying") {
      if (p < 0.45) {
        // Curls heavy torso & arms inward before encasing in stone
        const u = easeInOutCubic(p / 0.45);
        bodySX = 1 - u * 0.16;
        bodySY = 1 - u * 0.26;
        armL = -16 * u;
        armR = 16 * u;
        bodyTilt = u * 4;
      } else {
        // Stone boulder shell reforms smoothly around the resting golem
        const u = easeInOutCubic((p - 0.45) / 0.55);
        rigReveal = 1 - u;
        boulderOp = u;
        boulderSplit = (1 - u) * 0.42;
        bodySX = 0.84 - u * 0.12;
        bodySY = 0.74 - u * 0.18;
        armL = -16;
        armR = 16;
        dustOp = Math.sin(u * Math.PI) * 0.48;
        dustScale = 0.75 + u * 0.45;
        dustY = -u * 5;
      }
    } else if (rt.state === "wake-push") {
      if (p < 0.18) {
        // Phase 1: Stone boulder begins trembling & hairline cracks appear
        const u = p / 0.18;
        boulderOp = 1;
        rigReveal = 0;
        bodySX = 0.72;
        bodySY = 0.56;
        armL = -16;
        armR = 16;
        trembleX = Math.sin(p * 95) * 1.1 * u;
        trembleY = Math.cos(p * 125) * 0.55 * u;
        crackOffset = 100 - u * 55;
        crackGlow = u * 0.45;
      } else if (p < 0.38) {
        // Phase 2: Cracks spread, small stone chips fall, dust appears
        const u = (p - 0.18) / 0.2;
        boulderOp = 1;
        rigReveal = 0;
        bodySX = 0.72;
        bodySY = 0.56;
        armL = -16;
        armR = 16;
        trembleX = Math.sin(p * 120) * 1.35 * (1 - u * 0.25);
        trembleY = Math.cos(p * 140) * 0.65 * (1 - u * 0.25);
        crackOffset = 45 * (1 - u);
        crackGlow = 0.45 + u * 0.55;
        shardT = u * 0.62;
        shardOp = Math.min(1, u * 2.2);
        dustOp = u * 0.72;
        dustScale = 0.55 + u * 0.4;
        dustY = -u * 4;
      } else if (p < 0.56) {
        // Phase 3: Boulder chunks split apart, revealing head, arms & tucked legs
        const u = easeInOutCubic((p - 0.38) / 0.18);
        boulderOp = 1 - u;
        boulderSplit = u;
        rigReveal = u;
        bodySX = 0.74 + u * 0.2;
        bodySY = 0.58 + u * 0.2;
        armL = -16 + u * 44;
        armR = 16 - u * 44;
        crackOffset = 0;
        crackGlow = 1;
        shardT = 0.62 + u * 0.38;
        shardOp = 1 - u * 0.65;
        dustOp = 0.72 + u * 0.12;
        dustScale = 0.95 + u * 0.35;
        dustY = -4 - u * 4;
      } else if (p < 0.82) {
        // Phase 4: Hands plant onto Aldo Marcelino as brace, pushing torso upward
        const u = easeInOutCubic((p - 0.56) / 0.26);
        bodyTilt = 6 * (1 - u);
        bodySX = 0.94 + u * 0.03;
        bodySY = 0.78 + u * 0.26;
        armL = 28 * (1 - u);
        armR = -28 * (1 - u);
        shardT = 1;
        shardOp = Math.max(0, 0.35 * (1 - u * 1.4));
        dustOp = 0.84 * (1 - u * 0.55);
        dustScale = 1.3 + u * 0.25;
        dustY = -8 - u * 5;
      } else {
        // Phase 5: Stands upright with a heavy thud & settle, dust fades out
        const u = (p - 0.82) / 0.18;
        if (u < 0.45) {
          const v = easeInOutCubic(u / 0.45);
          bodySX = 0.97 + v * 0.09;
          bodySY = 1.04 - v * 0.1;
        } else {
          const v = easeInOutCubic((u - 0.45) / 0.55);
          bodySX = 1.06 - v * 0.06;
          bodySY = 0.94 + v * 0.06;
        }
        dustOp = 0.38 * (1 - u);
        dustScale = 1.55 + u * 0.2;
        dustY = -13 - u * 4;
      }
    } else if (
      rt.state === "walk-to-btn" ||
      rt.state === "step-to-guard" ||
      rt.state === "walk-edge" ||
      rt.state === "walk-center" ||
      rt.state === "lumbering"
    ) {
      // Stoic, heavy stone-golem march: firm arms at sides, clean heavy leg stomps, subtle weight shift
      const dir = rt.walkDir >= 0 ? 1 : -1;
      const isFloorWalk = rt.state === "walk-to-btn" || rt.state === "step-to-guard";
      const theta = rt.stridePhase * Math.PI * 2;
      const s = Math.sin(theta);
      const c = Math.cos(theta);
      const leftLift = Math.max(0, s);
      const rightLift = Math.max(0, -s);
      const footPlant = Math.pow(Math.abs(c), 4);
      const strideAmp = isFloorWalk ? 1 : 0.82;

      // Grounded heavy footsteps without goofy sideways leg splaying
      legLX = -c * 1.8 * dir * strideAmp;
      legRX = c * 1.8 * dir * strideAmp;
      legLY = -Math.pow(leftLift, 0.85) * 4.4 * strideAmp;
      legRY = -Math.pow(rightLift, 0.85) * 4.4 * strideAmp;
      legLRot = c * 3.8 * dir * strideAmp;
      legRRot = -c * 3.8 * dir * strideAmp;

      // Heavy stone arms stay firm and steady at the Golem's sides
      armL = 0;
      armR = 0;

      // Subtle, heavy weight transfer & solid footstrike
      bobY = (-Math.abs(s) * 1.6 + footPlant * 0.9) * strideAmp;
      bodySX = 1 + footPlant * 0.018 * strideAmp;
      bodySY = 1 - footPlant * 0.018 * strideAmp;
      bodyTilt = -s * 1.8 * strideAmp;
      headY = footPlant * 0.6 * strideAmp;
      headRot = s * 1.0 * strideAmp;
    } else if (rt.state === "guard-stolen") {
      // Alert guarding: weight shifts while scanning between the stolen button & returning Knight
      const theta = rt.stridePhase * Math.PI * 2;
      const s = Math.sin(theta);
      const breath = Math.sin(rt.stateElapsedMs * 0.0026);
      const stanceFlex = Math.max(0, Math.sin(rt.stateElapsedMs * 0.0014));
      legLX = -s * 1.2;
      legRX = s * 1.2;
      legLY = -Math.max(0, s) * 2.2;
      legRY = -Math.max(0, -s) * 2.2;
      armL = 10 + stanceFlex * 8 + breath * 2;
      armR = -10 - stanceFlex * 8 - breath * 2;
      bobY = -Math.abs(s) * 1.1 + breath * 0.8;
      bodyTilt = -rt.lookX * 2.2;
      headRot = rt.lookX * 4.5;
      headY = stanceFlex * 0.8;
    } else if (rt.state === "resurrected-ready") {
      // Roaring / flexing chest after full stone reconstruction
      const roar = Math.sin(p * Math.PI);
      armL = -26 * roar;
      armR = 26 * roar;
      bodySX = 1 + roar * 0.07;
      bodySY = 1 - roar * 0.05;
      headRot = -6 * roar;
    } else if (rt.state === "fall-floor") {
      if (p < 0.65) {
        const u = p / 0.65;
        bodyTilt = -16 + u * 28;
        armL = 88 - u * 20;
        armR = -88 + u * 20;
        legLRot = -18;
        legRRot = 18;
      } else {
        // Heavy thud squash + dust puff on landing on footer floor
        const u = (p - 0.65) / 0.35;
        const thud = Math.sin(u * Math.PI);
        bodySX = 1 + thud * 0.16;
        bodySY = 1 - thud * 0.16;
        dustOp = thud * 0.72;
        dustScale = 0.8 + u * 0.65;
        dustY = -u * 5;
      }
    } else if (rt.state === "grab-btn") {
      const strain = Math.sin(p * Math.PI);
      const lift = easeInOutCubic(p);
      bodyTilt = 10 * (1 - lift) - 4 * lift;
      bodySX = 1 + strain * 0.08;
      bodySY = 1 - strain * 0.08;
      armL = 32 + lift * 44;
      armR = -32 - lift * 44;
      trembleX = strain * Math.sin(p * 65) * 0.9;
    } else if (rt.state === "duel-1") {
      if (p < 0.32) {
        // Clash 1: heavy guard swipe
        const q = p / 0.32;
        const swing = Math.sin(q * Math.PI);
        armL = 52 * swing;
        armR = -18 * swing;
        bodyTilt = -6 * swing;
      } else if (p < 0.64) {
        // Wind-up haymaker right fist
        const wind = easeInOutCubic((p - 0.32) / 0.32);
        armR = -84 * wind;
        armL = 22 * wind;
        bodyTilt = -9 * wind;
        trembleX = Math.sin(p * 75) * 0.6 * wind;
      } else if (p < 0.82) {
        // Haymaker slam knocking Knight away
        const smash = easeInOutCubic((p - 0.64) / 0.18);
        armR = -84 + smash * 158;
        armL = 22 - smash * 36;
        bodyTilt = -9 + smash * 24;
        bodySX = 1 + Math.sin(smash * Math.PI) * 0.09;
        bodySY = 1 - Math.sin(smash * Math.PI) * 0.09;
      } else {
        const settle = (p - 0.82) / 0.18;
        armR = 74 * (1 - settle);
        armL = -14 * (1 - settle);
        bodyTilt = 15 * (1 - settle);
      }
    } else if (rt.state === "duel-2") {
      if (p < 0.28) {
        // Absorb fast slash & push back with shoulder tackle
        const q = p / 0.28;
        const shove = Math.sin(q * Math.PI);
        bodyTilt = 9 * shove;
        armR = 38 * shove;
        armL = -26 * shove;
      } else if (p < 0.56) {
        // Left boulder sweep forcing Knight back + wind double smash
        const q = (p - 0.28) / 0.28;
        const sweep = Math.sin(q * Math.PI);
        armL = -64 + sweep * 116;
        armR = -78 * easeInOutCubic(q);
        bodyTilt = -8 * sweep;
      } else if (p < 0.78) {
        // Twin-fist ground slam launching Knight!
        const slam = easeInOutCubic((p - 0.56) / 0.22);
        armL = -52 + slam * 118;
        armR = -78 + slam * 144;
        bodyTilt = 18 * Math.sin(slam * Math.PI);
        bodySX = 1 + Math.sin(slam * Math.PI) * 0.12;
        bodySY = 1 - Math.sin(slam * Math.PI) * 0.12;
        dustOp = Math.sin(slam * Math.PI) * 0.65;
        dustScale = 0.7 + slam * 0.6;
      } else {
        const settle = (p - 0.78) / 0.22;
        armL = 66 * (1 - settle);
        armR = 66 * (1 - settle);
      }
    } else if (rt.state === "duel-boss") {
      if (p < 0.18) {
        // Phase 1: Swat back at Knight's opening flurry
        const q = p / 0.18;
        const swipe = Math.sin(q * Math.PI * 2);
        armL = 42 * swipe;
        armR = -32 * swipe;
        bodyTilt = swipe * 5;
      } else if (p < 0.38) {
        // Phase 2: Overhead floor smash -> Knight leaps & lands counter blow -> Golem staggers!
        const q = (p - 0.18) / 0.2;
        if (q < 0.55) {
          const smash = easeInOutCubic(q / 0.55);
          armR = -112 + smash * 182;
          armL = -88 + smash * 150;
          bodyTilt = -12 + smash * 26;
          dustOp = smash > 0.7 ? (1 - smash) * 2.2 : 0;
          dustScale = 1.2;
        } else {
          const hit = Math.sin(((q - 0.55) / 0.45) * Math.PI);
          bodyTilt = -14 * hit;
          headRot = -14 * hit;
          armL = 36 * hit;
          armR = -36 * hit;
          trembleX = Math.sin(p * 110) * 1.6 * hit;
        }
      } else if (p < 0.58) {
        // Phase 3: Enraged twin boulder hooks (Knight blocks 1 & ducks 2!)
        const q = (p - 0.38) / 0.2;
        const hook = Math.sin(q * Math.PI * 2);
        armL = -52 + hook * 98;
        armR = -52 - hook * 98;
        bodyTilt = hook * 11;
      } else if (p < 0.82) {
        // Phase 4: Reeling under Knight's 3-hit blazing sword combo!
        const q = (p - 0.58) / 0.24;
        const jolt = Math.sin(q * Math.PI * 3);
        bodyTilt = -10 - Math.abs(jolt) * 7;
        headRot = jolt * 11;
        armL = 28 + jolt * 18;
        armR = -28 - jolt * 18;
        trembleX = Math.sin(p * 140) * 1.8;
        bodySX = 1 - Math.abs(jolt) * 0.06;
        bodySY = 1 + Math.abs(jolt) * 0.05;
      } else {
        // Phase 5: Overwhelmed stone core fractures violently right before shattering!
        const q = (p - 0.82) / 0.18;
        trembleX = Math.sin(p * 170) * (1.8 + q * 2.6);
        trembleY = Math.cos(p * 150) * (1 + q * 1.4);
        bodySX = 1 + q * 0.09;
        bodySY = 1 - q * 0.08;
        armL = -36 * q;
        armR = 36 * q;
        headRot = -12 * q;
      }
    } else if (rt.state === "shattering") {
      // Intact body vanishes right as fragments burst outward and bounce onto the floor
      rigReveal = p < 0.12 ? 1 - p / 0.12 : 0;
      shatterOp = 1;
      resurrectGlowOp = p < 0.35 ? 1 - p / 0.35 : 0;
      if (p > 0.6) {
        const land = (p - 0.6) / 0.4;
        dustOp = Math.sin(land * Math.PI) * 0.78;
        dustScale = 1.15 + land * 0.55;
        dustY = -land * 4;
      }
    } else if (rt.state === "shattered-rest") {
      rigReveal = 0;
      shatterOp = 1;
      resurrectGlowOp = 0;
    } else if (rt.state === "resurrecting") {
      shatterOp = p > 0.92 ? Math.max(0, 1 - (p - 0.92) / 0.07) : 1;
      rigReveal = p > 0.76 ? easeInOutCubic((p - 0.76) / 0.18) : 0;
      resurrectGlowOp =
        p < 0.25 ? p / 0.25 : p > 0.88 ? Math.max(0, 1 - (p - 0.88) / 0.12) : 1;
      if (p >= 0.92) {
        const land = (p - 0.92) / 0.08;
        const thud = Math.sin(land * Math.PI);
        bodySX = 1 + thud * 0.1;
        bodySY = 1 - thud * 0.09;
      }
    } else if (rt.state === "carry-to-center") {
      const dir = -1;
      const theta = rt.stridePhase * Math.PI * 2;
      const s = Math.sin(theta);
      const c = Math.cos(theta);
      const leftLift = Math.max(0, s);
      const rightLift = Math.max(0, -s);
      const footPlant = Math.pow(Math.abs(c), 4);

      legLX = -c * 1.6 * dir;
      legRX = c * 1.6 * dir;
      legLY = -Math.pow(leftLift, 0.85) * 4.0;
      legRY = -Math.pow(rightLift, 0.85) * 4.0;
      legLRot = c * 3.4 * dir;
      legRRot = -c * 3.4 * dir;
      // Arms stay firmly locked holding the Back to Top button
      armL = 72;
      armR = -72;
      bobY = -Math.abs(s) * 1.4 + footPlant * 1.0;
      bodySX = 1 + footPlant * 0.022;
      bodySY = 1 - footPlant * 0.022;
      bodyTilt = dir * 1.6 - s * 1.8;
      headY = footPlant * 0.8;
      headRot = s * 1.0;
    } else if (rt.state === "place-btn") {
      const set = easeInOutCubic(p);
      armL = 72 * (1 - set);
      armR = -72 * (1 - set);
      bodyTilt = 6 * Math.sin(set * Math.PI);
    } else if (rt.state === "slipping") {
      const flail = Math.sin(p * Math.PI * 5);
      if (p < 0.62) {
        bodyTilt = -18 + flail * 4;
        armL = 72 + flail * 24;
        armR = -80 - flail * 24;
        legLRot = -24 + flail * 10;
        legRRot = -14 - flail * 10;
        legLY = -2;
      } else {
        const reach = (p - 0.62) / 0.38;
        bodyTilt = -16 * (1 - reach);
        armL = 72 + reach * 78;
        armR = -80 - reach * 72;
        legLRot = -20 * (1 - reach);
        legRRot = -12 * (1 - reach);
      }
    } else if (rt.state === "edge-hang") {
      const swing = Math.sin(p * Math.PI * 3.5) * (4.5 - p * 2.2);
      const kick = Math.sin(p * Math.PI * 5);
      golemRot = -rt.plankTiltDeg * 0.92 + swing;
      legLRot = kick * 12;
      legRRot = -kick * 12;
      bodyTilt = swing * 0.4;
    } else if (rt.state === "climb-up") {
      const pull = easeInOutCubic(p);
      golemRot = -rt.plankTiltDeg * 0.45 * (1 - pull);
      armL = 135 * (1 - pull) + 12 * pull;
      armR = -135 * (1 - pull) - 12 * pull;
      legLY = -Math.sin(pull * Math.PI) * 5;
      legRY = -Math.sin(pull * Math.PI) * 3;
      bodySX = 1.04 - pull * 0.04;
      bodySY = 0.94 + pull * 0.06;
    } else if (rt.state === "yawning") {
      armL = 18;
      armR = -18;
    } else if (rt.state === "waking") {
      armR = -114;
      armL = 8;
    } else if (rt.state === "sleeping") {
      armL = 6;
      armR = -6;
    }

    actorEl.style.setProperty("--golem-x", `${rt.x.toFixed(2)}px`);
    actorEl.style.setProperty("--golem-y", `${rt.y.toFixed(2)}px`);
    actorEl.style.setProperty("--golem-rot", `${golemRot.toFixed(2)}deg`);
    actorEl.style.setProperty("--bob-y", `${bobY.toFixed(2)}px`);
    actorEl.style.setProperty("--body-tilt", `${bodyTilt.toFixed(2)}deg`);
    actorEl.style.setProperty("--body-sx", bodySX.toFixed(3));
    actorEl.style.setProperty("--body-sy", bodySY.toFixed(3));
    actorEl.style.setProperty("--arm-l-rot", `${armL.toFixed(1)}deg`);
    actorEl.style.setProperty("--arm-r-rot", `${armR.toFixed(1)}deg`);
    actorEl.style.setProperty("--leg-l-x", `${legLX.toFixed(2)}px`);
    actorEl.style.setProperty("--leg-l-y", `${legLY.toFixed(2)}px`);
    actorEl.style.setProperty("--leg-l-rot", `${legLRot.toFixed(1)}deg`);
    actorEl.style.setProperty("--leg-r-x", `${legRX.toFixed(2)}px`);
    actorEl.style.setProperty("--leg-r-y", `${legRY.toFixed(2)}px`);
    actorEl.style.setProperty("--leg-r-rot", `${legRRot.toFixed(1)}deg`);
    actorEl.style.setProperty("--head-y", `${headY.toFixed(2)}px`);
    actorEl.style.setProperty("--head-rot", `${headRot.toFixed(1)}deg`);
    actorEl.style.setProperty("--look-x", `${(rt.lookX * 1.4).toFixed(2)}px`);
    actorEl.style.setProperty("--look-y", `${(rt.lookY * 0.9).toFixed(2)}px`);
    actorEl.style.setProperty("--boulder-op", boulderOp.toFixed(3));
    actorEl.style.setProperty("--boulder-split", boulderSplit.toFixed(3));
    actorEl.style.setProperty("--rig-reveal", rigReveal.toFixed(3));
    actorEl.style.setProperty("--tremble-x", `${trembleX.toFixed(2)}px`);
    actorEl.style.setProperty("--tremble-y", `${trembleY.toFixed(2)}px`);
    actorEl.style.setProperty("--crack-offset", crackOffset.toFixed(1));
    actorEl.style.setProperty("--crack-glow", crackGlow.toFixed(2));
    actorEl.style.setProperty("--shard-t", shardT.toFixed(3));
    actorEl.style.setProperty("--shard-op", shardOp.toFixed(3));
    actorEl.style.setProperty("--dust-op", dustOp.toFixed(3));
    actorEl.style.setProperty("--dust-scale", dustScale.toFixed(3));
    actorEl.style.setProperty("--dust-y", `${dustY.toFixed(2)}px`);
    actorEl.style.setProperty("--shatter-op", shatterOp.toFixed(3));
    actorEl.style.setProperty("--resurrect-glow-op", resurrectGlowOp.toFixed(3));

    // Animate individual shattered stone fragments (scatter, bounce, tremble, levitate & reconstruct)
    for (let i = 0; i < SHATTER_PIECES.length; i += 1) {
      const fragEl = fragRefs.current[i];
      if (!fragEl) continue;
      if (shatterOp <= 0.01) {
        if (fragEl.hasAttribute("transform")) fragEl.removeAttribute("transform");
        continue;
      }
      const spec = SHATTER_PIECES[i];
      let fx = 0;
      let fy = 0;
      let frot = 0;
      if (rt.state === "shattering") {
        const dropU = easeOutCubic(Math.min(1, p / 0.72));
        const arcLift = Math.sin(Math.min(1, p / 0.72) * Math.PI) * (18 + (i % 3) * 6);
        const bounceU = p > 0.72 ? (p - 0.72) / 0.28 : 0;
        const bounce =
          bounceU > 0
            ? Math.abs(Math.sin(bounceU * Math.PI * 1.6)) * (5 * (1 - bounceU))
            : 0;
        fx = spec.scatterDx * dropU;
        fy = spec.scatterDy * (dropU * dropU) - arcLift - bounce;
        frot = spec.scatterRot * dropU;
      } else if (rt.state === "shattered-rest") {
        fx = spec.scatterDx;
        fy = spec.scatterDy;
        frot = spec.scatterRot;
      } else if (rt.state === "resurrecting") {
        if (p < 0.26) {
          // Tremble & rattle violently on the floor as magma wakes
          const amp = (p / 0.26) * 2.1;
          fx = spec.scatterDx + Math.sin(p * 130 + i * 2.3) * amp;
          fy = spec.scatterDy + Math.cos(p * 150 + i * 1.7) * (amp * 0.55);
          frot = spec.scatterRot + Math.sin(p * 95 + i) * amp * 2.2;
        } else if (p < 0.44) {
          // Levitate upward & slowly align upright
          const lev = easeInOutCubic((p - 0.26) / 0.18);
          const liftAmt = 14 + (i % 4) * 4;
          fx = spec.scatterDx * (1 - lev * 0.18);
          fy = spec.scatterDy - lev * liftAmt + Math.sin(p * 24 + i) * 1.8;
          frot = spec.scatterRot * (1 - lev * 0.35);
        } else {
          // Staggered bottom-up reconstruction into Golem's body
          const lockU = easeInOutCubic(
            clamp(
              (p - spec.reassembleStart) / (spec.reassembleEnd - spec.reassembleStart),
              0,
              1
            )
          );
          const rem = 1 - lockU;
          const liftAmt = 14 + (i % 4) * 4;
          fx = spec.scatterDx * 0.82 * rem;
          fy = (spec.scatterDy - liftAmt) * rem;
          frot = spec.scatterRot * 0.65 * rem;
        }
      }
      fragEl.setAttribute(
        "transform",
        `translate(${fx.toFixed(1)} ${fy.toFixed(1)}) rotate(${frot.toFixed(1)} ${spec.cx} ${spec.cy})`
      );
    }

    // "Aldo Marcelino" tilt directly follows the golem's horizontal position
    plankEl.style.setProperty("--maker-tilt", `${rt.plankTiltDeg.toFixed(2)}deg`);

    // Move the entire horizontal footer border line up or down with the golem
    const bottomEl = stageEl.closest<HTMLElement>(".footer-bottom");
    if (bottomEl) {
      const makerEl = stageEl.closest(".footer-maker");
      const canMoveBorder =
        makerEl &&
        makerEl.getBoundingClientRect().top - bottomEl.getBoundingClientRect().top < 24;
      const borderOffsetY = canMoveBorder ? -rt.borderLiftPx : 0;
      bottomEl.style.setProperty("--footer-border-y", `${borderOffsetY.toFixed(2)}px`);

      const topBtn = bottomEl.querySelector<HTMLElement>(".footer-top-btn");
      if (topBtn) {
        topBtn.style.setProperty("--btn-tx", `${rt.btnTx.toFixed(2)}px`);
        topBtn.style.setProperty("--btn-ty", `${rt.btnTy.toFixed(2)}px`);
        topBtn.style.setProperty("--btn-rot", `${rt.btnRot.toFixed(2)}deg`);
      }
    }

    // Apply Otter Knight pose & cowboy lasso rope overlay
    const knightEl = knightRef.current;
    if (knightEl) {
      if (knightEl.dataset.knightState !== rt.knightState) {
        knightEl.dataset.knightState = rt.knightState;
      }
      const visStr = rt.knightVisible ? "true" : "false";
      if (knightEl.dataset.visible !== visStr) knightEl.dataset.visible = visStr;

      const kp = clamp(rt.knightElapsedMs / Math.max(1, rt.knightDurationMs), 0, 1);
      const isBattered =
        rt.knightState === "defeated" || (rt.knightState === "recovering" && kp < 0.58);
      const isClash =
        rt.knightState === "fighting" &&
        (rt.encounter === 1
          ? kp >= 0.06 && kp <= 0.72
          : rt.encounter === 2
            ? kp >= 0.06 && kp <= 0.76
            : (kp >= 0.04 && kp <= 0.16) ||
              (kp >= 0.3 && kp <= 0.38) ||
              (kp >= 0.42 && kp <= 0.5) ||
              (kp >= 0.6 && kp <= 0.84));
      const isHealing = rt.knightState === "recovering" && kp >= 0.56 && kp <= 0.92;
      const isSuperPower = rt.knightState === "recovering" && rt.encounter === 2;
      const isPowered =
        (rt.knightState === "recovering" && rt.encounter === 2 && kp >= 0.58) ||
        (rt.knightState === "approach-golem" && rt.encounter === 2) ||
        (rt.knightState === "fighting" && rt.encounter === 3) ||
        rt.knightState === "retrieve-walk" ||
        rt.knightState === "retrieve-grab" ||
        rt.knightState === "retrieve-carry" ||
        rt.knightState === "retrieve-place" ||
        rt.knightState === "victory";
      if (knightEl.dataset.battered !== (isBattered ? "true" : "false")) {
        knightEl.dataset.battered = isBattered ? "true" : "false";
      }
      if (knightEl.dataset.clash !== (isClash ? "true" : "false")) {
        knightEl.dataset.clash = isClash ? "true" : "false";
      }
      if (knightEl.dataset.healing !== (isHealing ? "true" : "false")) {
        knightEl.dataset.healing = isHealing ? "true" : "false";
      }
      if (knightEl.dataset.superPower !== (isSuperPower ? "true" : "false")) {
        knightEl.dataset.superPower = isSuperPower ? "true" : "false";
      }
      if (knightEl.dataset.powered !== (isPowered ? "true" : "false")) {
        knightEl.dataset.powered = isPowered ? "true" : "false";
      }

      let kBob = 0;
      let kTilt = 0;
      let kSX = 1;
      let kSY = 1;
      let kArmL = 0;
      let kArmR = 0;
      let kLegLX = 0;
      let kLegLY = 0;
      let kLegLRot = 0;
      let kLegRX = 0;
      let kLegRY = 0;
      let kLegRRot = 0;
      let kTailRot = 0;
      let powerupOp = 0;
      let powerupY = -28;
      let powerupScale = 1;
      let healOp = 0;
      let healY = 0;
      let healScale = 1;
      let healBright = 1;

      if (rt.knightState === "guarding") {
        // Natural alert idle guarding: steady breathing, shield ready, occasional lookout nod
        const breath = Math.sin(rt.knightElapsedMs * 0.0028);
        const lookScan = Math.sin(rt.knightElapsedMs * 0.0011);
        kBob = breath * 0.8;
        kTilt = lookScan > 0.65 ? -4 : lookScan < -0.65 ? 3 : 0;
        kArmL = -6 + breath * 3;
        kArmR = 4 + (lookScan > 0.5 ? -8 : 0);
        kTailRot = Math.sin(rt.knightElapsedMs * 0.0021) * 4;
      } else if (rt.knightState === "fighting") {
        if (rt.encounter === 1) {
          if (kp < 0.34) {
            const swing = Math.sin((kp / 0.34) * Math.PI * 2);
            kArmL = -36 + swing * 58;
            kArmR = 14;
            kTilt = -9;
            kBob = -Math.abs(swing) * 2.5;
          } else if (kp < 0.64) {
            const jar = Math.sin(((kp - 0.34) / 0.3) * Math.PI);
            kArmL = 18;
            kArmR = -44;
            kTilt = 9 * jar;
            kSX = 1 + jar * 0.08;
            kSY = 1 - jar * 0.08;
          } else {
            kArmL = 48;
            kArmR = -38;
            kTilt = 16;
          }
        } else if (rt.encounter === 2) {
          if (kp < 0.28) {
            const rush = Math.sin((kp / 0.28) * Math.PI * 2);
            kArmL = -54 + rush * 76;
            kArmR = 10;
            kTilt = -12;
          } else if (kp < 0.52) {
            // Brief back-dodge under boulder sweep
            const dodge = Math.sin(((kp - 0.28) / 0.24) * Math.PI);
            kSY = 1 - dodge * 0.14;
            kSX = 1 + dodge * 0.1;
            kArmL = 16;
            kArmR = -38;
            kTilt = 12 * dodge;
          } else if (kp < 0.68) {
            // Desperate shield charge before Golem's twin smash
            const leap = Math.sin(((kp - 0.52) / 0.16) * Math.PI);
            kArmR = -48;
            kArmL = -68 + leap * 84;
            kTilt = -14 * leap;
          } else {
            kArmL = 52;
            kArmR = -40;
            kTilt = 18;
          }
        } else {
          // Encounter 3 (Boss Battle): dynamic combos, jump-dodge & counterattack, shield block, duck & finisher!
          if (kp < 0.18) {
            const flurry = Math.sin((kp / 0.18) * Math.PI * 3);
            kArmL = -44 + flurry * 68;
            kArmR = 12;
            kTilt = -10;
            kBob = -Math.abs(flurry) * 2.5;
          } else if (kp < 0.38) {
            // Leap high over smash & strike downward mid-air!
            const q = (kp - 0.18) / 0.2;
            kArmL = q < 0.5 ? -128 : -128 + easeOutCubic((q - 0.5) / 0.5) * 145;
            kArmR = -18;
            kTilt = q < 0.5 ? -12 : 10;
          } else if (kp < 0.58) {
            // Shield block blow 1 -> duck low under blow 2!
            const q = (kp - 0.38) / 0.2;
            if (q < 0.5) {
              kArmR = -52;
              kArmL = 22;
              kTilt = 12 * Math.sin((q / 0.5) * Math.PI);
            } else {
              const duck = Math.sin(((q - 0.5) / 0.5) * Math.PI);
              kSY = 1 - duck * 0.2;
              kSX = 1 + duck * 0.14;
              kBob = duck * 4;
              kArmL = -30;
              kArmR = -20;
            }
          } else if (kp < 0.84) {
            // Blazing 3-hit counter combo finishing with soaring overhead cleave!
            const q = (kp - 0.58) / 0.26;
            const combo = Math.sin(q * Math.PI * 3.5);
            kArmL = -68 + combo * 92;
            kArmR = 18;
            kTilt = -14;
            kBob = -Math.abs(combo) * 3.2;
          } else {
            // Watch Golem fracture in triumphant guard pose
            kArmL = -88;
            kArmR = 24;
            kTilt = -6;
          }
        }
      } else if (rt.knightState === "defeated") {
        kArmL = 36 + Math.sin(rt.knightElapsedMs * 0.006) * 2.5;
        kArmR = -28;
        kBob = Math.sin(rt.knightElapsedMs * 0.005) * 0.6;
      } else if (rt.knightState === "recovering") {
        if (kp < 0.28) {
          const up = easeInOutCubic(kp / 0.28);
          kSX = 1 + Math.sin(up * Math.PI) * 0.1;
          kSY = 1 - Math.sin(up * Math.PI) * 0.1;
          kArmL = 36 * (1 - up);
          kArmR = -28 * (1 - up);
        } else if (kp < 0.58) {
          const m = (kp - 0.28) / 0.3;
          powerupOp = m < 0.2 ? m / 0.2 : m > 0.85 ? (1 - m) / 0.15 : 1;
          powerupY = -36 + easeInOutCubic(m) * 46;
          powerupScale = m < 0.25 ? 0.45 + (m / 0.25) * 0.65 : 1.05;
          kBob = Math.sin(m * Math.PI) * 2;
          kArmL = -24 * Math.sin(m * Math.PI);
          kArmR = 24 * Math.sin(m * Math.PI);
        } else if (kp < 0.9) {
          const h = (kp - 0.58) / 0.32;
          const step = Math.floor(h * 7);
          const marioPulse = step % 2 === 0 ? 1.24 : 0.94;
          const scaleMix = step >= 6 ? 1 : marioPulse;
          kSX = scaleMix;
          kSY = scaleMix;
          healBright = step % 2 === 0 ? 1.42 : 1.0;
          healOp = Math.sin(h * Math.PI);
          healY = -h * 18;
          healScale = 0.85 + h * 0.4;
          kArmL = -108 * Math.sin(h * Math.PI);
          kArmR = 32 * Math.sin(h * Math.PI);
        } else {
          const ready = (kp - 0.9) / 0.1;
          kBob = -Math.sin(ready * Math.PI) * 3;
          kArmL = -14;
          kArmR = 8;
        }
      } else if (
        rt.knightState === "approach-golem" ||
        rt.knightState === "retrieve-walk"
      ) {
        const theta = rt.knightStride * Math.PI * 2;
        const s = Math.sin(theta);
        const c = Math.cos(theta);
        kBob = -Math.abs(s) * 2.2;
        kTilt = -6;
        kLegLX = -c * 2.8;
        kLegRX = c * 2.8;
        kLegLY = -Math.max(0, s) * 4.5;
        kLegRY = -Math.max(0, -s) * 4.5;
        kLegLRot = c * 11;
        kLegRRot = -c * 11;
        kArmL = rt.knightState === "approach-golem" ? -28 + s * 10 : -8 + s * 8;
        kArmR = 12 - s * 8;
        kTailRot = s * 7;
      } else if (rt.knightState === "retrieve-grab") {
        const lift = easeInOutCubic(kp);
        const squat = Math.sin(kp * Math.PI);
        kSX = 1 + squat * 0.08;
        kSY = 1 - squat * 0.09;
        kArmL = -20 - lift * 118;
        kArmR = 20 + lift * 118;
      } else if (rt.knightState === "retrieve-carry") {
        const theta = rt.knightStride * Math.PI * 2;
        const s = Math.sin(theta);
        const c = Math.cos(theta);
        kBob = -Math.abs(s) * 1.8;
        kTilt = -4 + s * 2;
        kArmL = -138;
        kArmR = 138;
        kLegLX = -c * 2.6;
        kLegRX = c * 2.6;
        kLegLY = -Math.max(0, s) * 4.2;
        kLegRY = -Math.max(0, -s) * 4.2;
        kLegLRot = c * 10;
        kLegRRot = -c * 10;
        kTailRot = s * 6;
      } else if (rt.knightState === "retrieve-place") {
        const set = easeInOutCubic(kp);
        const bend = Math.sin(set * Math.PI);
        kSX = 1 + bend * 0.06;
        kSY = 1 - bend * 0.07;
        kTilt = bend * 8;
        kArmL = -138 * (1 - set);
        kArmR = 138 * (1 - set);
      } else if (rt.knightState === "victory") {
        if (kp < 0.25) {
          const stepBack = rt.knightStride * Math.PI * 2;
          const s = Math.sin(stepBack);
          kBob = -Math.abs(s) * 2.2;
          kLegLX = -Math.cos(stepBack) * 2.2;
          kLegRX = Math.cos(stepBack) * 2.2;
          kArmL = -20;
          kArmR = 16;
        } else {
          const hop = Math.abs(Math.sin(((kp - 0.25) / 0.75) * Math.PI * 3));
          kBob = -hop * 9.5;
          kArmL = -118;
          kArmR = 26;
          kTailRot = Math.sin(kp * Math.PI * 8) * 10;
        }
      }

      knightEl.style.setProperty("--knight-x", `${rt.knightX.toFixed(2)}px`);
      knightEl.style.setProperty("--knight-y", `${rt.knightY.toFixed(2)}px`);
      knightEl.style.setProperty("--knight-rot", `${rt.knightRot.toFixed(2)}deg`);
      knightEl.style.setProperty("--knight-dir", String(rt.knightDir));
      knightEl.style.setProperty("--knight-bob", `${kBob.toFixed(2)}px`);
      knightEl.style.setProperty("--knight-tilt", `${kTilt.toFixed(2)}deg`);
      knightEl.style.setProperty("--knight-sx", kSX.toFixed(3));
      knightEl.style.setProperty("--knight-sy", kSY.toFixed(3));
      knightEl.style.setProperty("--knight-arm-l", `${kArmL.toFixed(1)}deg`);
      knightEl.style.setProperty("--knight-arm-r", `${kArmR.toFixed(1)}deg`);
      knightEl.style.setProperty("--knight-leg-lx", `${kLegLX.toFixed(2)}px`);
      knightEl.style.setProperty("--knight-leg-ly", `${kLegLY.toFixed(2)}px`);
      knightEl.style.setProperty("--knight-leg-lrot", `${kLegLRot.toFixed(1)}deg`);
      knightEl.style.setProperty("--knight-leg-rx", `${kLegRX.toFixed(2)}px`);
      knightEl.style.setProperty("--knight-leg-ry", `${kLegRY.toFixed(2)}px`);
      knightEl.style.setProperty("--knight-leg-rrot", `${kLegRRot.toFixed(1)}deg`);
      knightEl.style.setProperty("--knight-tail-rot", `${kTailRot.toFixed(1)}deg`);
      knightEl.style.setProperty("--powerup-op", powerupOp.toFixed(2));
      knightEl.style.setProperty("--powerup-y", `${powerupY.toFixed(1)}px`);
      knightEl.style.setProperty("--powerup-scale", powerupScale.toFixed(2));
      knightEl.style.setProperty("--heal-op", healOp.toFixed(2));
      knightEl.style.setProperty("--heal-y", `${healY.toFixed(1)}px`);
      knightEl.style.setProperty("--heal-scale", healScale.toFixed(2));
      knightEl.style.setProperty("--heal-bright", healBright.toFixed(2));
    }
  }, []);

  const shouldAnimate = !paused && !reducedMotion && inView && tabVisible;

  useEffect(() => {
    if (!shouldAnimate) {
      const rt = runtimeRef.current;
      rt.state = "idle";
      rt.x = reducedMotion || paused ? REDUCED_MOTION_REST_X : 0;
      rt.y = 0;
      rt.blinkActiveMs = 0;
      rt.flareMs = 0;
      rt.lookX = 0;
      rt.lookY = 0;
      rt.borderLiftPx = 0;
      rt.btnTx = 0;
      rt.btnTy = 0;
      rt.btnRot = 0;
      rt.buttonStolen = false;
      rt.encounter = 0;
      rt.knightState = "guarding";
      rt.knightElapsedMs = 0;
      rt.knightRot = 0;
      rt.knightDir = -1;
      rt.knightVisible = false;
      rt.plankTiltDeg = rt.x * PLANK_TILT_PER_PX;
      applyFrameToDom();
      return;
    }

    let rafId = 0;
    let lastTime = performance.now();

    const tick = (now: number) => {
      const dtMs = Math.min(80, Math.max(0, now - lastTime));
      lastTime = now;
      const rt = runtimeRef.current;

      rt.stateElapsedMs += dtMs;
      if (rt.flareMs > 0) rt.flareMs = Math.max(0, rt.flareMs - dtMs);

      const p = clamp(rt.stateElapsedMs / Math.max(1, rt.stateDurationMs), 0, 1);

      // Slow, heavy golem blink cycle during resting/looking states
      if (
        rt.state !== "petrified" &&
        rt.state !== "sleeping" &&
        rt.state !== "slipping"
      ) {
        if (rt.blinkActiveMs > 0) {
          rt.blinkActiveMs = Math.max(0, rt.blinkActiveMs - dtMs);
        } else {
          rt.blinkTimerMs -= dtMs;
          if (rt.blinkTimerMs <= 0) {
            rt.blinkActiveMs = 260;
            rt.blinkTimerMs = randomBetween(4600, 9200);
          }
        }
      }

      const actorH = actorRef.current?.offsetHeight || 70;
      const hangDropPx = actorH * ((144 - 20) / 154);
      const FLOOR_Y = 26;
      const CENTER_DROP_X = 168;
      const dtSec = dtMs / 1000;

      // Step-pulsed bipedal movement: advances forward during foot swing, settles firmly at footstrike
      const stepWalkToward = (
        targetX: number,
        baseSpeedPxPerSec: number,
        strideLengthPx: number
      ): boolean => {
        const dx = targetX - rt.x;
        if (Math.abs(dx) <= 1.2) {
          rt.x = targetX;
          return true;
        }
        const dir = Math.sign(dx);
        rt.walkDir = dir;
        const theta = rt.stridePhase * Math.PI * 2;
        // Gentle, steady heavy march (0.72x at footplant, 1.28x mid-step — no jerky stutter)
        const pulse = (0.72 + 0.56 * Math.sin(theta) * Math.sin(theta)) / 1.0;
        const moveDist = Math.min(Math.abs(dx), baseSpeedPxPerSec * pulse * dtSec);
        rt.x += dir * moveDist;
        rt.stridePhase = (rt.stridePhase + moveDist / strideLengthPx) % 1;
        return Math.abs(targetX - rt.x) <= 1.2;
      };

      const measureBtnMetrics = (): {
        offsetX: number;
        halfW: number;
        centerY: number;
      } => {
        const stageEl = stageRef.current;
        const wrapEl = knightStageRef.current ?? stageWrapRef.current;
        const bottomEl = stageEl?.closest<HTMLElement>(".footer-bottom");
        const topBtn = bottomEl?.querySelector<HTMLElement>(".footer-top-btn");
        if (!stageEl || !topBtn) return { offsetX: 0, halfW: 62, centerY: 10 };
        const sRect = stageEl.getBoundingClientRect();
        const bRect = topBtn.getBoundingClientRect();
        if (Math.abs(bRect.top - sRect.top) > 52) {
          return { offsetX: 0, halfW: 62, centerY: 10 };
        }
        const btnHomeCenterX = bRect.left + bRect.width / 2 - rt.btnTx;
        const stageCenterX = sRect.left + sRect.width / 2;
        const wrapBottom = wrapEl?.getBoundingClientRect().bottom ?? sRect.top;
        return {
          offsetX: Math.max(0, btnHomeCenterX - stageCenterX),
          halfW: bRect.width / 2,
          centerY: bRect.top + bRect.height / 2 - rt.btnTy - wrapBottom,
        };
      };

      const btnMetrics = measureBtnMetrics();
      if (btnMetrics.offsetX >= 240) {
        rt.btnHomeOffsetX = btnMetrics.offsetX;
        rt.btnHalfW = btnMetrics.halfW;
        rt.btnHomeCenterY = btnMetrics.centerY;
        rt.knightVisible = true;
      } else {
        rt.knightVisible = false;
      }
      const guardX = Math.max(120, rt.btnHomeOffsetX - rt.btnHalfW - 14);

      // Advance choreographed sequences & lazy resting behavior
      if (rt.state === "petrified") {
        rt.x = 0;
        rt.y = 0;
        rt.borderLiftPx = -13;
        if (p >= 1) {
          rt.state = "wake-push";
          rt.stateElapsedMs = 0;
          rt.stateDurationMs = 4600;
          rt.flareMs = 2200;
        }
      } else if (rt.state === "wake-push") {
        rt.x = 0;
        rt.y = 0;
        if (p < 0.56) {
          const tremble = p < 0.38 ? Math.cos(p * 125) * 0.45 : 0;
          rt.borderLiftPx = -13 + tremble;
        } else if (p < 0.82) {
          const lift = easeInOutCubic((p - 0.56) / 0.26);
          rt.borderLiftPx = -13 + lift * 24;
        } else {
          const settle = easeInOutCubic((p - 0.82) / 0.18);
          rt.borderLiftPx = 11 * (1 - settle);
        }
        if (p >= 1) {
          rt.y = 0;
          rt.borderLiftPx = 0;
          rt.state = "idle";
          rt.stateElapsedMs = 0;
          rt.stateDurationMs = 2400;
          rt.pendingIntroWalk = true;
        }
      } else if (rt.state === "walk-edge") {
        rt.y = 0;
        rt.borderLiftPx += (0 - rt.borderLiftPx) * Math.min(1, dtMs / 240);
        const arrived = stepWalkToward(40, 22, 22);
        if (arrived) {
          rt.x = 40;
          rt.state = "slipping";
          rt.stateElapsedMs = 0;
          rt.stateDurationMs = 1150;
          rt.flareMs = 1200;
        }
      } else if (rt.state === "slipping") {
        const btnOffset = btnMetrics.offsetX;
        if (btnOffset >= 240) {
          // Slip right off the tilted edge and prepare to tumble down to the floor
          const skid = easeInOutCubic(p);
          rt.x = 40 + 18 * skid;
          rt.y = skid * 5;
          if (p >= 1) {
            rt.btnHomeOffsetX = btnOffset;
            rt.x = 58;
            rt.y = 5;
            rt.state = "fall-floor";
            rt.stateElapsedMs = 0;
            rt.stateDurationMs = 780;
            rt.flareMs = 600;
          }
        } else {
          // Narrow-screen fallback: grab edge & climb back up
          if (p < 0.62) {
            const skid = easeInOutCubic(p / 0.62);
            rt.x = 40 + 18 * skid;
            rt.y = skid * 3;
          } else {
            const fall = (p - 0.62) / 0.38;
            rt.x = 58 + 4 * fall;
            rt.y = 3 + (hangDropPx - 3) * (fall * fall);
          }
          if (p >= 1) {
            rt.x = 62;
            rt.y = hangDropPx;
            rt.state = "edge-hang";
            rt.stateElapsedMs = 0;
            rt.stateDurationMs = 2600;
          }
        }
      } else if (rt.state === "fall-floor") {
        if (p < 0.65) {
          const u = p / 0.65;
          rt.x = 58 + 14 * u;
          rt.y = 5 + (FLOOR_Y - 5) * (u * u);
        } else {
          rt.x = 72;
          rt.y = FLOOR_Y;
        }
        if (p >= 1) {
          rt.x = 72;
          rt.y = FLOOR_Y;
          rt.carryStartX = 72;
          const stopBeforeKnight =
            rt.knightVisible && !rt.buttonStolen
              ? Math.max(110, guardX - 30)
              : Math.max(120, rt.btnHomeOffsetX - 30);
          rt.targetX = stopBeforeKnight;
          rt.state = "walk-to-btn";
          rt.stateElapsedMs = 0;
          rt.stateDurationMs = clamp(Math.abs(stopBeforeKnight - 72) * 24, 3800, 10500);
        }
      } else if (rt.state === "walk-to-btn") {
        rt.y = FLOOR_Y;
        const arrived = stepWalkToward(rt.targetX, 34, 24);
        rt.targetLookX = rt.walkDir * 0.85;
        rt.targetLookY = 0.15;
        if (arrived) {
          rt.x = rt.targetX;
          if (!rt.knightVisible) {
            rt.buttonStolen = false;
            rt.btnTx = 0;
            rt.btnTy = 0;
            rt.btnRot = 0;
            rt.state = "edge-hang";
            rt.stateElapsedMs = 0;
            rt.stateDurationMs = 1200;
          } else if (!rt.buttonStolen) {
            // Encounter 1: Knight stands guard and battles Golem at Back to Top!
            const duelDur = randomBetween(2850, 3250);
            rt.encounter = 1;
            rt.state = "duel-1";
            rt.stateElapsedMs = 0;
            rt.stateDurationMs = duelDur;
            rt.flareMs = duelDur;
            rt.knightState = "fighting";
            rt.knightElapsedMs = 0;
            rt.knightDurationMs = duelDur;
          }
        }
      } else if (rt.state === "duel-1") {
        rt.y = FLOOR_Y;
        if (p >= 0.84) {
          const stepIn = easeInOutCubic((p - 0.84) / 0.16);
          const duelX = Math.max(110, guardX - 30);
          const grabX = Math.max(120, rt.btnHomeOffsetX - 30);
          rt.x = duelX + (grabX - duelX) * stepIn;
        }
        if (p >= 1) {
          rt.x = Math.max(120, rt.btnHomeOffsetX - 30);
          rt.state = "grab-btn";
          rt.stateElapsedMs = 0;
          rt.stateDurationMs = 1200;
          rt.flareMs = 1100;
        }
      } else if (rt.state === "grab-btn") {
        rt.y = FLOOR_Y;
        const lift = easeInOutCubic(p);
        rt.btnTy = -15 * lift;
        rt.btnRot = -4.5 * lift;
        if (p >= 1) {
          // Golem only steals and carries the button away — never voluntarily returns it
          rt.carryStartX = rt.x;
          rt.targetX = CENTER_DROP_X - 30;
          rt.state = "carry-to-center";
          rt.stateElapsedMs = 0;
          rt.stateDurationMs = clamp(
            Math.abs(rt.targetX - rt.carryStartX) * 28,
            4200,
            10500
          );
        }
      } else if (rt.state === "carry-to-center") {
        rt.y = FLOOR_Y;
        const arrived = stepWalkToward(rt.targetX, 29, 22);
        rt.btnTx = rt.x + 30 - rt.btnHomeOffsetX;
        rt.btnTy = -15 - Math.abs(Math.sin(rt.stridePhase * Math.PI * 2)) * 2.5;
        rt.btnRot = -4 + Math.sin(rt.stridePhase * Math.PI * 2) * 3;
        rt.targetLookX = -0.7;
        if (arrived) {
          rt.x = rt.targetX;
          rt.btnTx = CENTER_DROP_X - rt.btnHomeOffsetX;
          rt.state = "place-btn";
          rt.stateElapsedMs = 0;
          rt.stateDurationMs = 820;
        }
      } else if (rt.state === "place-btn") {
        rt.y = FLOOR_Y;
        const set = easeInOutCubic(p);
        rt.btnTy = -15 * (1 - set);
        rt.btnRot = -4 * (1 - set);
        if (p >= 1) {
          rt.btnTy = 0;
          rt.btnRot = 0;
          rt.buttonStolen = true;
          rt.guardBaseX = CENTER_DROP_X + rt.btnHalfW + 30;
          rt.guardShiftTargetX = rt.guardBaseX;
          rt.targetX = rt.guardBaseX;
          rt.state = "step-to-guard";
          rt.stateElapsedMs = 0;
          rt.stateDurationMs = clamp(Math.abs(rt.targetX - rt.x) * 24, 1500, 3400);
        }
      } else if (rt.state === "step-to-guard") {
        rt.y = FLOOR_Y;
        const arrived = stepWalkToward(rt.guardBaseX, 38, 22);
        rt.targetLookX = 0.6;
        if (arrived) {
          rt.x = rt.guardBaseX;
          rt.state = "guard-stolen";
          rt.stateElapsedMs = 0;
          rt.stateDurationMs = 15000;
          rt.flareMs = 900;
        }
      } else if (rt.state === "guard-stolen") {
        rt.y = FLOOR_Y;
        // Stance & lookout variations while actively protecting the stolen button
        const scanCycle = (rt.stateElapsedMs % 3200) / 3200;
        rt.targetLookX = scanCycle < 0.32 ? -0.9 : 0.9;
        rt.targetLookY = 0.1;
        if (Math.abs(rt.x - rt.guardShiftTargetX) > 1.5) {
          stepWalkToward(rt.guardShiftTargetX, 16, 18);
        } else if (
          Math.floor(rt.stateElapsedMs / 1800) !==
          Math.floor((rt.stateElapsedMs - dtMs) / 1800)
        ) {
          const offset = rt.x > rt.guardBaseX ? -7 : 7;
          rt.guardShiftTargetX = rt.guardBaseX + offset;
          rt.flareMs = 550;
        }

        // Wait if narrow screen shrunk so button stays anchored
        if (!rt.knightVisible) {
          rt.btnTx = 0;
          rt.btnTy = 0;
          rt.btnRot = 0;
          rt.buttonStolen = false;
          rt.state = "walk-center";
          rt.stateElapsedMs = 0;
          rt.stateDurationMs = 2000;
        }
      } else if (rt.state === "duel-2") {
        rt.y = FLOOR_Y;
        if (p < 0.28) {
          rt.targetLookX = 0.9;
        } else if (p < 0.56) {
          rt.x += (rt.guardBaseX + 4 - rt.x) * Math.min(1, dtMs / 120);
        } else {
          rt.x += (rt.guardBaseX - rt.x) * Math.min(1, dtMs / 180);
        }
        if (p >= 1) {
          rt.x = rt.guardBaseX;
          rt.state = "guard-stolen";
          rt.stateElapsedMs = 0;
          rt.stateDurationMs = randomBetween(5000, 6400);
          rt.guardShiftTargetX = rt.guardBaseX;
        }
      } else if (rt.state === "duel-boss") {
        rt.y = FLOOR_Y;
        rt.targetLookX = 0.95;
        if (p >= 0.3 && p < 0.42) {
          // Staggers backward from Knight's mid-air counter strike!
          const stag = Math.sin(((p - 0.3) / 0.12) * Math.PI);
          rt.x = rt.guardBaseX - stag * 10;
        } else if (p >= 0.42 && p < 0.58) {
          // Charges forward throwing double hooks
          const chg = Math.sin(((p - 0.42) / 0.16) * Math.PI);
          rt.x = rt.guardBaseX + chg * 7;
        } else if (p >= 0.58 && p < 0.84) {
          // Knocked reeling back under 3-hit sword combo
          const reel = easeInOutCubic((p - 0.58) / 0.26);
          rt.x = rt.guardBaseX - reel * 8;
        } else {
          rt.x += (rt.guardBaseX - rt.x) * Math.min(1, dtMs / 140);
        }
        if (p >= 1) {
          rt.x = rt.guardBaseX;
          rt.state = "shattering";
          rt.stateElapsedMs = 0;
          rt.stateDurationMs = 1250;
          rt.flareMs = 900;
        }
      } else if (rt.state === "shattering") {
        rt.y = FLOOR_Y;
        if (p >= 1) {
          rt.state = "shattered-rest";
          rt.stateElapsedMs = 0;
          rt.stateDurationMs = 99999;
        }
      } else if (rt.state === "shattered-rest") {
        rt.y = FLOOR_Y;
        // Scattered stones stay visible on floor until Knight finishes restoring Back to Top + brief delay
        if (
          rt.knightVisible &&
          !rt.buttonStolen &&
          rt.knightState === "guarding" &&
          rt.knightElapsedMs >= rt.knightDurationMs
        ) {
          rt.state = "resurrecting";
          rt.stateElapsedMs = 0;
          rt.stateDurationMs = 4200;
          rt.flareMs = 4200;
        } else if (!rt.knightVisible && rt.stateElapsedMs >= 2200) {
          rt.state = "resurrecting";
          rt.stateElapsedMs = 0;
          rt.stateDurationMs = 4200;
        }
      } else if (rt.state === "resurrecting") {
        rt.y = FLOOR_Y;
        rt.targetLookX = 0.85;
        if (p >= 1) {
          rt.state = "resurrected-ready";
          rt.stateElapsedMs = 0;
          rt.stateDurationMs = randomBetween(1900, 2600);
          rt.flareMs = 1600;
        }
      } else if (rt.state === "resurrected-ready") {
        rt.y = FLOOR_Y;
        rt.targetLookX = 0.9;
        rt.targetLookY = 0.1;
        if (p >= 1) {
          rt.encounter = 0;
          rt.btnHomeOffsetX = btnMetrics.offsetX || rt.btnHomeOffsetX;
          if (rt.knightVisible) {
            rt.targetX = Math.max(110, guardX - 30);
            rt.state = "walk-to-btn";
            rt.stateElapsedMs = 0;
            rt.stateDurationMs = clamp(Math.abs(rt.targetX - rt.x) * 24, 2400, 10500);
          } else {
            rt.state = "walk-center";
            rt.stateElapsedMs = 0;
            rt.stateDurationMs = 2400;
          }
        }
      } else if (rt.state === "edge-hang") {
        rt.x = 62;
        if (p < 0.22) {
          const bounce = Math.sin((p / 0.22) * Math.PI);
          rt.y = hangDropPx + bounce * 3.5;
        } else if (p < 0.62) {
          const tryPull = Math.sin(((p - 0.22) / 0.4) * Math.PI);
          rt.y = hangDropPx - tryPull * 6.5;
          if (tryPull > 0.6) rt.flareMs = 220;
        } else {
          rt.y = hangDropPx;
        }
        if (p >= 1) {
          rt.y = hangDropPx;
          rt.state = "climb-up";
          rt.stateElapsedMs = 0;
          rt.stateDurationMs = 1800;
          rt.flareMs = 900;
        }
      } else if (rt.state === "climb-up") {
        if (p < 0.55) {
          const haul = easeInOutCubic(p / 0.55);
          rt.x = 62 - 12 * haul;
          rt.y = hangDropPx - (hangDropPx - 16) * haul;
        } else {
          const stepUp = easeInOutCubic((p - 0.55) / 0.45);
          rt.x = 50 - 10 * stepUp;
          rt.y = 16 * (1 - stepUp);
        }
        if (p >= 1) {
          rt.x = 40;
          rt.y = 0;
          rt.state = "walk-center";
          rt.stateElapsedMs = 0;
          rt.stateDurationMs = 2500;
        }
      } else if (rt.state === "petrifying") {
        // Keep feet anchored at y = 0 on Aldo Marcelino while curling & lowering the border line smoothly to -13
        const curlT = easeInOutCubic(p);
        rt.x += (0 - rt.x) * Math.min(1, dtMs / 320);
        rt.y += (0 - rt.y) * Math.min(1, dtMs / 240);
        const targetBorder = -13 * curlT;
        rt.borderLiftPx += (targetBorder - rt.borderLiftPx) * Math.min(1, dtMs / 180);
        if (p >= 1) {
          rt.x = 0;
          rt.y = 0;
          rt.borderLiftPx = -13;
          rt.state = "petrified";
          rt.stateElapsedMs = 0;
          rt.stateDurationMs = randomBetween(3200, 4800);
          rt.pendingIntroWalk = true;
        }
      } else if (rt.state === "walk-center") {
        rt.y = 0;
        const arrived = stepWalkToward(0, 22, 22);
        if (arrived) {
          rt.x = 0;
          rt.restCyclesSinceSlip = 0;
          if (rt.buttonStolen && rt.knightVisible) {
            // Golem goes straight to sleep so Otter Knight can sneak & lasso Back to Top!
            rt.state = "sleeping";
            rt.stateElapsedMs = 0;
            rt.stateDurationMs = 12000;
            rt.targetLookX = 0;
            rt.targetLookY = 0;
          } else {
            rt.state = "petrifying";
            rt.stateElapsedMs = 0;
            rt.stateDurationMs = 2200;
          }
        }
      } else {
        // Ongoing lazy resting loop around center
        const isSitting = rt.state === "sleeping";
        const targetY = isSitting ? 13 : 0;
        const targetBorderLift = isSitting ? -12 : 0;
        rt.y += (targetY - rt.y) * Math.min(1, dtMs / 420);
        rt.borderLiftPx += (targetBorderLift - rt.borderLiftPx) * Math.min(1, dtMs / 420);

        if (rt.state === "lumbering") {
          const arrived = stepWalkToward(rt.targetX, 18, 22);
          if (arrived) {
            rt.x = rt.targetX;
            rt.state = "drowsy";
            rt.stateElapsedMs = 0;
            rt.stateDurationMs = randomBetween(3200, 4800);
          }
        }

        if (rt.stateElapsedMs >= rt.stateDurationMs) {
          rt.lastState = rt.state;
          if (rt.pendingIntroWalk) {
            rt.pendingIntroWalk = false;
            rt.state = "walk-edge";
            rt.stateElapsedMs = 0;
            rt.stateDurationMs = 2400;
            rt.targetX = 40;
          } else {
            rt.restCyclesSinceSlip += 1;
            const next = pickNextLazyState(rt.lastState, rt.restCyclesSinceSlip);
            // Don't start another heist while Knight is actively rescuing the button
            if (next.state === "walk-edge" && rt.buttonStolen) {
              rt.state = "sleeping";
              rt.stateElapsedMs = 0;
              rt.stateDurationMs = 6000;
            } else {
              rt.state = next.state;
              rt.stateElapsedMs = 0;
              rt.stateDurationMs = next.durationMs;
            }

            if (rt.state === "walk-edge") {
              rt.restCyclesSinceSlip = 0;
              rt.targetX = 40;
            } else if (rt.state === "lumbering") {
              const sign = rt.x > 6 ? -1 : rt.x < -6 ? 1 : Math.random() < 0.5 ? -1 : 1;
              rt.targetX = clamp(rt.x + sign * randomBetween(14, 24), -26, 26);
            } else if (rt.state === "looking") {
              rt.targetLookX = Math.random() < 0.5 ? -0.9 : 0.9;
              rt.targetLookY = 0.25;
            } else {
              rt.targetLookX = 0;
              rt.targetLookY = rt.state === "drowsy" ? 0.4 : 0;
            }
          }
        }
      }

      // Sluggish cursor gaze when awake & resting
      if (
        (rt.state === "idle" || rt.state === "looking" || rt.state === "drowsy") &&
        rt.pointerX !== null &&
        rt.pointerY !== null &&
        actorRef.current
      ) {
        const rect = actorRef.current.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        const dist = Math.hypot(rt.pointerX - cx, rt.pointerY - cy);
        if (dist < 220) {
          rt.targetLookX = clamp((rt.pointerX - cx) / 140, -1, 1);
          rt.targetLookY = clamp((rt.pointerY - cy) / 140, -0.5, 0.8);
        } else if (rt.state !== "looking") {
          rt.targetLookX = 0;
          rt.targetLookY = 0;
        }
      }

      const gazeRate = Math.min(1, dtMs / 460);
      rt.lookX += (rt.targetLookX - rt.lookX) * gazeRate;
      rt.lookY += (rt.targetLookY - rt.lookY) * gazeRate;

      // Plank tilt smoothly follows the golem's X position ONLY while standing on Aldo Marcelino
      let thudDip = 0;
      if (rt.state === "wake-push" && p >= 0.88) {
        thudDip = Math.sin(((p - 0.88) / 0.12) * Math.PI) * 1.4;
      }
      const onPlank =
        rt.y <= 4 &&
        rt.x >= -45 &&
        rt.x <= 58 &&
        (rt.state === "petrified" ||
          rt.state === "petrifying" ||
          rt.state === "wake-push" ||
          rt.state === "walk-edge" ||
          rt.state === "slipping" ||
          rt.state === "edge-hang" ||
          rt.state === "climb-up" ||
          rt.state === "walk-center" ||
          rt.state === "idle" ||
          rt.state === "drowsy" ||
          rt.state === "sleeping" ||
          rt.state === "looking" ||
          rt.state === "yawning" ||
          rt.state === "lumbering" ||
          rt.state === "waking");
      const targetTilt = onPlank ? rt.x * PLANK_TILT_PER_PX + thudDip : 0;
      rt.plankTiltDeg += (targetTilt - rt.plankTiltDeg) * Math.min(1, dtMs / 240);

      // Advance Otter Knight Defense, Encounters 1-3, Recovery & Retrieval Choreography
      if (rt.knightVisible) {
        rt.knightElapsedMs += dtMs;
        const kp = clamp(rt.knightElapsedMs / Math.max(1, rt.knightDurationMs), 0, 1);

        if (rt.knightState === "guarding") {
          rt.knightX = guardX;
          rt.knightY = FLOOR_Y;
          rt.knightRot = 0;
          rt.knightDir = -1;
        } else if (rt.knightState === "fighting") {
          rt.knightDir = -1;
          if (rt.encounter === 1) {
            const koX = Math.min(
              rt.btnHomeOffsetX + 12,
              Math.max(guardX + 42, rt.btnHomeOffsetX + 4)
            );
            if (kp < 0.34) {
              const q = kp / 0.34;
              rt.knightX = guardX - Math.sin(q * Math.PI) * 8;
              rt.knightY = FLOOR_Y;
              rt.knightRot = 0;
            } else if (kp < 0.64) {
              const q = (kp - 0.34) / 0.3;
              rt.knightX = guardX - Math.sin(q * Math.PI) * 10;
              rt.knightY = FLOOR_Y - Math.sin(q * Math.PI) * 3;
              rt.knightRot = 0;
            } else {
              const knock = easeInOutCubic((kp - 0.64) / 0.36);
              const bounce =
                knock > 0.78 ? Math.sin(((knock - 0.78) / 0.22) * Math.PI) * 4 : 0;
              rt.knightX = guardX + (koX - guardX) * knock;
              rt.knightY = FLOOR_Y + 4 - Math.sin(knock * Math.PI) * 12 - bounce;
              rt.knightRot = knock * 78;
            }
            if (kp >= 1) {
              rt.knightFallX = koX;
              rt.knightX = koX;
              rt.knightY = FLOOR_Y + 4;
              rt.knightRot = 78;
              rt.knightState = "defeated";
              rt.knightElapsedMs = 0;
              rt.knightDurationMs = 99999;
            }
          } else if (rt.encounter === 2) {
            const startX = rt.guardBaseX + 32;
            const koX = Math.min(
              rt.btnHomeOffsetX + 6,
              Math.max(rt.guardBaseX + 106, guardX - 18)
            );
            if (kp < 0.28) {
              const q = kp / 0.28;
              rt.knightX = startX - Math.sin(q * Math.PI) * 9;
              rt.knightY = FLOOR_Y;
              rt.knightRot = 0;
            } else if (kp < 0.52) {
              const dodge = Math.sin(((kp - 0.28) / 0.24) * Math.PI);
              rt.knightX = startX + dodge * 10;
              rt.knightY = FLOOR_Y;
              rt.knightRot = dodge * 5;
            } else if (kp < 0.68) {
              const dash = Math.sin(((kp - 0.52) / 0.16) * Math.PI);
              rt.knightX = startX - dash * 10;
              rt.knightY = FLOOR_Y - dash * 4;
              rt.knightRot = 0;
            } else {
              const knock = easeInOutCubic((kp - 0.68) / 0.32);
              const bounce =
                knock > 0.78 ? Math.sin(((knock - 0.78) / 0.22) * Math.PI) * 4.5 : 0;
              rt.knightX = startX + (koX - startX) * knock;
              rt.knightY = FLOOR_Y + 4 - Math.sin(knock * Math.PI) * 14 - bounce;
              rt.knightRot = knock * 78;
            }
            if (kp >= 1) {
              rt.knightFallX = koX;
              rt.knightX = koX;
              rt.knightY = FLOOR_Y + 4;
              rt.knightRot = 78;
              rt.knightState = "defeated";
              rt.knightElapsedMs = 0;
              rt.knightDurationMs = 99999;
            }
          } else {
            // Encounter 3 (Boss Fight!): Knight dodges, leaps & counters, blocks, ducks, and shatters Golem!
            const startX = rt.guardBaseX + 32;
            rt.knightRot = 0;
            if (kp < 0.18) {
              const q = kp / 0.18;
              rt.knightX =
                startX - Math.sin(q * Math.PI) * 8 + (q > 0.7 ? (q - 0.7) * 20 : 0);
              rt.knightY = FLOOR_Y;
            } else if (kp < 0.38) {
              // Leap high over Golem's smash & strike downward onto his shoulder!
              const q = (kp - 0.18) / 0.2;
              rt.knightX = startX - Math.sin(q * Math.PI) * 10;
              rt.knightY = FLOOR_Y - Math.sin(q * Math.PI) * 19;
            } else if (kp < 0.58) {
              const q = (kp - 0.38) / 0.2;
              rt.knightX =
                q < 0.5 ? startX + Math.sin((q / 0.5) * Math.PI) * 6 : startX + 2;
              rt.knightY = FLOOR_Y;
            } else if (kp < 0.84) {
              // Surge inside & deliver blazing 3-hit combo!
              const q = (kp - 0.58) / 0.26;
              const jumpHit = q > 0.65 ? Math.sin(((q - 0.65) / 0.35) * Math.PI) * 12 : 0;
              rt.knightX = startX - Math.sin(q * Math.PI) * 11;
              rt.knightY = FLOOR_Y - jumpHit;
            } else {
              rt.knightX = startX;
              rt.knightY = FLOOR_Y;
            }
            if (kp >= 1) {
              rt.knightX = startX;
              rt.knightY = FLOOR_Y;
              rt.knightRot = 0;
              rt.knightState = "retrieve-walk";
              rt.knightElapsedMs = 0;
              rt.knightDurationMs = clamp(
                Math.abs(startX - CENTER_DROP_X) * 22,
                1600,
                3800
              );
            }
          }
        } else if (rt.knightState === "defeated") {
          const koX = rt.knightFallX || rt.btnHomeOffsetX + 4;
          rt.knightX = koX;
          rt.knightY = FLOOR_Y + 4;
          rt.knightRot = 78;
          // After Encounter 1: recover once Golem starts guarding; After Encounter 2: recover after Golem guards & checks around
          const readyForRound2 =
            rt.encounter === 1 &&
            rt.state === "guard-stolen" &&
            rt.stateElapsedMs >= 1100;
          const readyForRound3 =
            rt.encounter === 2 &&
            rt.state === "guard-stolen" &&
            rt.stateElapsedMs >= 2600;
          if (readyForRound2 || readyForRound3) {
            rt.knightFallX = koX;
            rt.knightState = "recovering";
            rt.knightElapsedMs = 0;
            rt.knightDurationMs = 2400;
          }
        } else if (rt.knightState === "recovering") {
          const koX = rt.knightFallX || rt.btnHomeOffsetX + 4;
          rt.knightX = koX;
          rt.knightDir = -1;
          if (kp < 0.28) {
            // Stand upright in exact fall spot — no awkward teleport/slide back to guardX
            const up = easeInOutCubic(kp / 0.28);
            rt.knightY = FLOOR_Y + 4 * (1 - up) - Math.sin(up * Math.PI) * 4;
            rt.knightRot = 78 * (1 - up);
          } else {
            rt.knightY = FLOOR_Y;
            rt.knightRot = 0;
          }
          if (kp >= 1) {
            rt.knightX = koX;
            rt.knightY = FLOOR_Y;
            rt.knightRot = 0;
            rt.knightState = "approach-golem";
            rt.knightElapsedMs = 0;
            rt.knightDurationMs = 6000;
          }
        } else if (rt.knightState === "approach-golem") {
          rt.knightDir = -1;
          rt.knightY = FLOOR_Y;
          rt.knightRot = 0;
          const targetDuelX = rt.guardBaseX + 32;
          const speed = rt.encounter === 2 ? 78 : 66;
          const dist = Math.abs(rt.knightX - targetDuelX);
          const step = Math.min(dist, speed * dtSec);
          rt.knightX += Math.sign(targetDuelX - rt.knightX) * step;
          rt.knightStride = (rt.knightStride + step / 18) % 1;
          if (
            Math.abs(rt.knightX - targetDuelX) <= 2.5 &&
            (rt.state === "guard-stolen" || rt.state === "step-to-guard")
          ) {
            rt.knightX = targetDuelX;
            rt.x = rt.guardBaseX;
            if (rt.encounter === 1) {
              const duel2Dur = randomBetween(3300, 3800);
              rt.encounter = 2;
              rt.state = "duel-2";
              rt.stateElapsedMs = 0;
              rt.stateDurationMs = duel2Dur;
              rt.flareMs = duel2Dur;
              rt.knightState = "fighting";
              rt.knightElapsedMs = 0;
              rt.knightDurationMs = duel2Dur;
            } else {
              const bossDur = randomBetween(7200, 7900);
              rt.encounter = 3;
              rt.state = "duel-boss";
              rt.stateElapsedMs = 0;
              rt.stateDurationMs = bossDur;
              rt.flareMs = bossDur;
              rt.knightState = "fighting";
              rt.knightElapsedMs = 0;
              rt.knightDurationMs = bossDur;
            }
          }
        } else if (rt.knightState === "retrieve-walk") {
          rt.knightDir = -1;
          rt.knightY = FLOOR_Y;
          rt.knightRot = 0;
          const dist = Math.abs(rt.knightX - CENTER_DROP_X);
          const step = Math.min(dist, 54 * dtSec);
          rt.knightX -= step;
          rt.knightStride = (rt.knightStride + step / 16) % 1;
          if (Math.abs(rt.knightX - CENTER_DROP_X) <= 2) {
            rt.knightX = CENTER_DROP_X;
            rt.knightDir = 1;
            rt.knightState = "retrieve-grab";
            rt.knightElapsedMs = 0;
            rt.knightDurationMs = 720;
          }
        } else if (rt.knightState === "retrieve-grab") {
          rt.knightX = CENTER_DROP_X;
          rt.knightY = FLOOR_Y;
          rt.knightDir = 1;
          const lift = easeInOutCubic(kp);
          rt.btnTy = -18 * lift;
          rt.btnRot = 3.5 * lift;
          if (kp >= 1) {
            rt.knightState = "retrieve-carry";
            rt.knightElapsedMs = 0;
            rt.knightDurationMs = clamp(
              Math.abs(rt.btnHomeOffsetX - CENTER_DROP_X) * 21,
              2600,
              7500
            );
          }
        } else if (rt.knightState === "retrieve-carry") {
          rt.knightDir = 1;
          rt.knightY = FLOOR_Y;
          const dist = Math.abs(rt.btnHomeOffsetX - rt.knightX);
          const step = Math.min(dist, 48 * dtSec);
          rt.knightX += Math.sign(rt.btnHomeOffsetX - rt.knightX) * step;
          rt.knightStride = (rt.knightStride + step / 16) % 1;
          rt.btnTx = rt.knightX - rt.btnHomeOffsetX;
          rt.btnTy = -18 - Math.abs(Math.sin(rt.knightStride * Math.PI * 2)) * 2.2;
          rt.btnRot = Math.sin(rt.knightStride * Math.PI * 2) * 2.8;
          if (Math.abs(rt.knightX - rt.btnHomeOffsetX) <= 2) {
            rt.knightX = rt.btnHomeOffsetX;
            rt.btnTx = 0;
            rt.knightState = "retrieve-place";
            rt.knightElapsedMs = 0;
            rt.knightDurationMs = 900;
          }
        } else if (rt.knightState === "retrieve-place") {
          rt.knightX = rt.btnHomeOffsetX;
          rt.knightY = FLOOR_Y;
          rt.knightDir = 1;
          const set = easeInOutCubic(kp);
          rt.btnTx = 0;
          rt.btnTy = -18 * (1 - set);
          rt.btnRot = 3.5 * (1 - set);
          if (kp >= 1) {
            rt.btnTx = 0;
            rt.btnTy = 0;
            rt.btnRot = 0;
            rt.buttonStolen = false;
            rt.knightState = "victory";
            rt.knightElapsedMs = 0;
            rt.knightDurationMs = 2200;
          }
        } else if (rt.knightState === "victory") {
          rt.knightY = FLOOR_Y;
          if (kp < 0.25) {
            const stepU = easeInOutCubic(kp / 0.25);
            rt.knightDir = -1;
            const prevX = rt.knightX;
            rt.knightX = rt.btnHomeOffsetX + (guardX - rt.btnHomeOffsetX) * stepU;
            rt.knightStride = (rt.knightStride + Math.abs(rt.knightX - prevX) / 14) % 1;
          } else {
            rt.knightX = guardX;
            rt.knightDir = -1;
          }
          if (kp >= 1) {
            rt.knightX = guardX;
            rt.knightState = "guarding";
            rt.knightElapsedMs = 0;
            rt.knightDurationMs = randomBetween(1800, 2600);
          }
        }
      }

      applyFrameToDom();
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [applyFrameToDom, paused, reducedMotion, shouldAnimate]);

  const handleGolemPoke = () => {
    if (paused || reducedMotion) return;
    const rt = runtimeRef.current;
    if (rt.state === "petrified") {
      rt.state = "wake-push";
      rt.stateElapsedMs = 0;
      rt.stateDurationMs = 4600;
      rt.flareMs = 2200;
    } else if (rt.state === "guard-stolen") {
      rt.flareMs = 1400;
    } else if (
      rt.state === "idle" ||
      rt.state === "drowsy" ||
      rt.state === "sleeping" ||
      rt.state === "looking" ||
      rt.state === "yawning" ||
      rt.state === "lumbering"
    ) {
      rt.state = "waking";
      rt.stateElapsedMs = 0;
      rt.stateDurationMs = 2100;
      rt.blinkActiveMs = 0;
      rt.flareMs = 1900;
    }
    applyFrameToDom();
  };

  const handleGolemHover = (hovered: boolean) => {
    const rt = runtimeRef.current;
    rt.hovered = hovered;
    if (hovered && rt.state === "sleeping" && !paused && !reducedMotion) {
      rt.state = "drowsy";
      rt.stateElapsedMs = 0;
      rt.stateDurationMs = 3400;
      rt.flareMs = 900;
      applyFrameToDom();
    }
  };

  return (
    <div className="footer-maker">
      <span className="footer-maker-prefix">{designedBy}</span>{" "}
      <span ref={stageRef} className="footer-maker-stage">
        <span ref={knightStageRef} className={styles.knightStageWrap} aria-hidden="true">
          <div
            ref={knightRef}
            className={styles.knightActor}
            data-knight-state="guarding"
            data-visible="false"
          >
            <OtterKnightRig />
          </div>
        </span>

        <span ref={plankRef} className={styles.plankTilt}>
          <span ref={stageWrapRef} className={styles.stageWrap} aria-hidden="true">
            <div
              ref={actorRef}
              className={styles.golemActor}
              data-state="petrified"
              data-eyes="petrified"
              data-magma="cold"
              data-crouch="true"
              data-flare="false"
              data-paused={shouldAnimate ? "false" : "true"}
            >
              <button
                type="button"
                tabIndex={-1}
                aria-hidden="true"
                className={styles.hitTarget}
                onMouseDown={(event) => event.preventDefault()}
                onPointerEnter={() => handleGolemHover(true)}
                onPointerLeave={() => handleGolemHover(false)}
                onClick={handleGolemPoke}
              >
                <GolemSvgRig setFragRef={setFragRef} />
              </button>
            </div>
          </span>

          <a
            href={creatorPortfolio}
            target="_blank"
            rel="noopener noreferrer author"
            translate="no"
            className="footer-maker-link"
          >
            {creatorName}
            <ArrowUpRight size={12} aria-hidden="true" />
          </a>
        </span>
      </span>
    </div>
  );
}
