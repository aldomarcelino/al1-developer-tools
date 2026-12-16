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
  | "grab-btn"
  | "carry-to-center"
  | "place-btn"
  | "hop-up"
  | "hop-down"
  | "carry-to-origin"
  | "walk-home"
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

type GolemEyes = "open" | "half" | "sleep" | "petrified" | "wide";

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
  btnTx: number;
  btnTy: number;
  btnRot: number;
  btnHomeOffsetX: number;
  carryStartX: number;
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

function GolemSvgRig() {
  const stoneMain = MASCOT_PALETTE.stoneMain;
  const stoneLight = MASCOT_PALETTE.stoneLight;
  const stoneDark = MASCOT_PALETTE.stoneDark;
  const magmaOuter = BRAND_COLORS.orange;
  const magmaCore = MASCOT_PALETTE.magmaCore;
  const mossMain = BRAND_COLORS.green;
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
      <ellipse className={styles.groundShadow} cx="70" cy="145" rx="34" ry="4" />

      <g className={styles.rigBody}>
        {/* Left & Right Armored Stone Legs (standing / walking) */}
        <g className={styles.standingLegs}>
          <g className={styles.legLeft}>
            <path
              d="M44 96L59 98L57 116L42 114Z"
              fill={stoneMain}
              stroke={ink}
              strokeWidth="2.4"
              strokeLinejoin="round"
            />
            <path d="M46 99L55 101L53 111L45 109Z" fill={stoneLight} opacity="0.55" />
            <path
              className={styles.magmaGlow}
              d="M43 114Q50 118 57 115"
              stroke={magmaOuter}
              strokeWidth="3.4"
              strokeLinecap="round"
            />
            <path
              className={styles.magmaGlow}
              d="M45 114.5Q50 117.5 55 115"
              stroke={magmaCore}
              strokeWidth="1.4"
              strokeLinecap="round"
            />
            <path
              d="M41 116L58 117L57 137L39 136Z"
              fill={stoneDark}
              stroke={ink}
              strokeWidth="2.4"
              strokeLinejoin="round"
            />
            <path
              d="M43 117L55 118L53 125L44 124Z"
              fill={stoneLight}
              stroke={ink}
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
            <line
              className={styles.magmaGlow}
              x1="40"
              y1="136.5"
              x2="56"
              y2="136.5"
              stroke={magmaOuter}
              strokeWidth="2.6"
              strokeLinecap="round"
            />
            <path
              d="M36 137L58 137L59 144H34Z"
              fill={stoneMain}
              stroke={ink}
              strokeWidth="2.4"
              strokeLinejoin="round"
            />
          </g>

          <g className={styles.legRight}>
            <path
              d="M81 98L96 96L98 114L83 116Z"
              fill={stoneMain}
              stroke={ink}
              strokeWidth="2.4"
              strokeLinejoin="round"
            />
            <path d="M85 101L94 99L95 109L87 111Z" fill={stoneLight} opacity="0.55" />
            <path
              className={styles.magmaGlow}
              d="M83 115Q90 118 97 114"
              stroke={magmaOuter}
              strokeWidth="3.4"
              strokeLinecap="round"
            />
            <path
              className={styles.magmaGlow}
              d="M85 115Q90 117.5 95 114.5"
              stroke={magmaCore}
              strokeWidth="1.4"
              strokeLinecap="round"
            />
            <path
              d="M82 117L99 116L101 136L83 137Z"
              fill={stoneDark}
              stroke={ink}
              strokeWidth="2.4"
              strokeLinejoin="round"
            />
            <path
              d="M85 118L97 117L96 124L87 125Z"
              fill={stoneLight}
              stroke={ink}
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
            <line
              className={styles.magmaGlow}
              x1="84"
              y1="136.5"
              x2="100"
              y2="136.5"
              stroke={magmaOuter}
              strokeWidth="2.6"
              strokeLinecap="round"
            />
            <path
              d="M82 137L104 137L106 144H81Z"
              fill={stoneMain}
              stroke={ink}
              strokeWidth="2.4"
              strokeLinejoin="round"
            />
          </g>
        </g>

        {/* Tucked Sitting / Edge-Hanging Legs */}
        <g className={styles.sittingLegs}>
          <g className={styles.legLeft}>
            <path
              d="M42 98L58 100L56 116L36 113Z"
              fill={stoneDark}
              stroke={ink}
              strokeWidth="2.4"
              strokeLinejoin="round"
            />
            <path
              d="M34 112L54 113L53 122H32Z"
              fill={stoneMain}
              stroke={ink}
              strokeWidth="2.3"
              strokeLinejoin="round"
            />
          </g>
          <g className={styles.legRight}>
            <path
              d="M82 100L98 98L104 113L84 116Z"
              fill={stoneDark}
              stroke={ink}
              strokeWidth="2.4"
              strokeLinejoin="round"
            />
            <path
              d="M86 113L106 112L108 122H87Z"
              fill={stoneMain}
              stroke={ink}
              strokeWidth="2.3"
              strokeLinejoin="round"
            />
          </g>
        </g>

        {/* Left Heavy Stone Arm & Fist */}
        <g className={styles.armLeft}>
          <path
            d="M23 58L37 61L34 78L20 75Z"
            fill={stoneDark}
            stroke={ink}
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <path
            d="M14 75L32 72L35 103L14 106L8 91Z"
            fill={stoneMain}
            stroke={ink}
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <path d="M16 78L29 76L30 98L17 101Z" fill={stoneLight} opacity="0.48" />
          <path
            className={styles.magmaGlow}
            d="M22 74L16 88L21 103"
            stroke={magmaOuter}
            strokeWidth="2.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <polygon
            className={styles.magmaGlow}
            points="15,85 19,90 15,95 11,90"
            fill={magmaCore}
            stroke={ink}
            strokeWidth="1.4"
          />
          <line
            className={styles.magmaGlow}
            x1="15"
            y1="104.5"
            x2="33"
            y2="102.5"
            stroke={magmaOuter}
            strokeWidth="2.6"
            strokeLinecap="round"
          />
          <path
            d="M14 105L34 103L35 120L17 122L12 114Z"
            fill={stoneDark}
            stroke={ink}
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <path
            className={styles.magmaGlow}
            d="M18 117H31"
            stroke={magmaOuter}
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <line x1="21" y1="114" x2="21" y2="120" stroke={ink} strokeWidth="1.8" />
          <line x1="27" y1="113" x2="27" y2="120" stroke={ink} strokeWidth="1.8" />
        </g>

        {/* Right Heavy Stone Arm & Fist */}
        <g className={styles.armRight}>
          <path
            d="M103 61L117 58L120 75L106 78Z"
            fill={stoneDark}
            stroke={ink}
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <path
            d="M108 72L126 75L132 91L126 106L105 103Z"
            fill={stoneMain}
            stroke={ink}
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <path d="M111 76L124 78L123 101L110 98Z" fill={stoneLight} opacity="0.48" />
          <path
            className={styles.magmaGlow}
            d="M118 74L124 88L119 103"
            stroke={magmaOuter}
            strokeWidth="2.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <polygon
            className={styles.magmaGlow}
            points="125,85 129,90 125,95 121,90"
            fill={magmaCore}
            stroke={ink}
            strokeWidth="1.4"
          />
          <line
            className={styles.magmaGlow}
            x1="107"
            y1="102.5"
            x2="125"
            y2="104.5"
            stroke={magmaOuter}
            strokeWidth="2.6"
            strokeLinecap="round"
          />
          <path
            d="M106 103L126 105L128 114L123 122L105 120Z"
            fill={stoneDark}
            stroke={ink}
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <path
            className={styles.magmaGlow}
            d="M109 117H122"
            stroke={magmaOuter}
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <line x1="113" y1="113" x2="113" y2="120" stroke={ink} strokeWidth="1.8" />
          <line x1="119" y1="114" x2="119" y2="120" stroke={ink} strokeWidth="1.8" />
        </g>

        {/* Torso & Waist Magma Core */}
        <path
          d="M46 77L94 77L86 96H54Z"
          fill={stoneDark}
          stroke={ink}
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        <path
          className={styles.magmaGlow}
          d="M50 84L62 88L70 84L78 88L90 84"
          stroke={magmaOuter}
          strokeWidth="3.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          className={styles.magmaGlow}
          d="M53 85L62 88L70 84.5L78 88L87 85"
          stroke={magmaCore}
          strokeWidth="1.2"
          strokeLinecap="round"
        />
        <path
          d="M53 93H87L82 104L70 110L58 104Z"
          fill={stoneMain}
          stroke={ink}
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
        <path
          className={styles.magmaGlow}
          d="M52 95L60 105M88 95L80 105"
          stroke={magmaOuter}
          strokeWidth="2.6"
          strokeLinecap="round"
        />

        {/* Broad Chest Armor */}
        <path
          d="M34 45L54 39H86L106 45L97 79H43Z"
          fill={stoneMain}
          stroke={ink}
          strokeWidth="2.6"
          strokeLinejoin="round"
        />
        <path d="M40 48L67 49L65 69L46 66Z" fill={stoneLight} opacity="0.45" />
        <path d="M100 48L73 49L75 69L94 66Z" fill={stoneLight} opacity="0.45" />
        <path
          className={styles.magmaGlow}
          d="M43 66L65 70L70 79L75 70L97 66M70 50V79"
          stroke={magmaOuter}
          strokeWidth="3.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          className={styles.magmaGlow}
          d="M45 66.5L65 70L70 77.5L75 70L95 66.5"
          stroke={magmaCore}
          strokeWidth="1.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Ramupod "rp" Chest Emblem */}
        <g transform="translate(50.6 42.6) scale(0.038)" strokeLinejoin="round">
          <path
            fill={BRAND_COLORS.surface}
            fillRule="evenodd"
            stroke={ink}
            strokeWidth="54"
            paintOrder="stroke"
            d={brandMark.whitePath}
          />
          <path
            fill={BRAND_COLORS.orange}
            fillRule="evenodd"
            stroke={ink}
            strokeWidth="54"
            paintOrder="stroke"
            d={brandMark.accentPath}
          />
        </g>

        {/* Left Massive Shoulder Pauldron + Moss */}
        <g>
          <path
            d="M15 51L35 32L48 42L44 68L17 65Z"
            fill={stoneMain}
            stroke={ink}
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <path d="M22 49L35 37L43 44L39 58L22 57Z" fill={stoneLight} opacity="0.52" />
          <path
            className={styles.magmaGlow}
            d="M20 57L34 52L43 58"
            stroke={magmaOuter}
            strokeWidth="2.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <polygon
            className={styles.magmaGlow}
            points="27,54 31,58 27,62 23,58"
            fill={magmaCore}
            stroke={ink}
            strokeWidth="1.5"
          />
          <path
            d="M16 47C15 41 21 36 27 37C30 33 36 33 38 38C40 42 36 46 31 45C29 49 24 50 22 47C19 50 16 49 16 47Z"
            fill={mossMain}
            stroke={ink}
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path
            d="M22 44C24 41 28 41 31 43"
            stroke={mossDark}
            strokeWidth="1.8"
            strokeLinecap="round"
          />
          <path
            d="M46 42C48 39 53 40 55 44C56 47 52 50 49 48C46 49 44 45 46 42Z"
            fill={mossMain}
            stroke={ink}
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
        </g>

        {/* Right Massive Shoulder Pauldron + Moss */}
        <g>
          <path
            d="M125 51L105 32L92 42L96 68L123 65Z"
            fill={stoneMain}
            stroke={ink}
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <path
            d="M118 49L105 37L97 44L101 58L118 57Z"
            fill={stoneLight}
            opacity="0.52"
          />
          <path
            className={styles.magmaGlow}
            d="M120 57L106 52L97 58"
            stroke={magmaOuter}
            strokeWidth="2.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <polygon
            className={styles.magmaGlow}
            points="113,54 117,58 113,62 109,58"
            fill={magmaCore}
            stroke={ink}
            strokeWidth="1.5"
          />
          <path
            d="M124 47C125 41 119 36 113 37C110 33 104 33 102 38C100 42 104 46 109 45C111 49 116 50 118 47C121 50 124 49 124 47Z"
            fill={mossMain}
            stroke={ink}
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path
            d="M118 44C116 41 112 41 109 43"
            stroke={mossDark}
            strokeWidth="1.8"
            strokeLinecap="round"
          />
          <path
            d="M94 42C92 39 87 40 85 44C84 47 88 50 91 48C94 49 96 45 94 42Z"
            fill={mossMain}
            stroke={ink}
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
        </g>

        {/* Neck Magma Seam */}
        <path
          className={styles.magmaGlow}
          d="M57 42Q70 48 83 42"
          stroke={magmaOuter}
          strokeWidth="3.2"
          strokeLinecap="round"
        />

        {/* Chiseled Stone Head & Head Sprout */}
        <g className={styles.golemHead}>
          <g className={styles.sprout}>
            <path
              d="M70 19Q69 12 72 8"
              stroke={ink}
              strokeWidth="4"
              strokeLinecap="round"
            />
            <path
              d="M70 19Q69 12 72 8"
              stroke={MASCOT_PALETTE.leafBright}
              strokeWidth="2"
              strokeLinecap="round"
            />
            <path
              d="M71 10C65 10 61 6 63 3C67 2 71 5 71 10Z"
              fill={BRAND_COLORS.lime}
              stroke={ink}
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
            <path
              d="M72 9C73 3 79 1 83 4C82 9 77 11 72 9Z"
              fill={MASCOT_PALETTE.leafBright}
              stroke={ink}
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
          </g>

          <path
            d="M55 26L63 19H77L85 26L84 42L76 48H64L56 42Z"
            fill={stoneMain}
            stroke={ink}
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <path
            d="M58 27L64 21H76L82 27L79 33L70 31L61 33Z"
            fill={stoneLight}
            opacity="0.55"
          />
          <path d="M62 41H78L75 47H65Z" fill={stoneDark} opacity="0.65" />

          <g className={styles.face}>
            <path d="M58 31L67 34L66 37L58 36Z" fill={ink} />
            <path d="M82 31L73 34L74 37L82 36Z" fill={ink} />

            {/* Open Glowing Lime-Yellow Eyes */}
            <g className={styles.eyesOpen}>
              <polygon
                points="59,32 66,34.2 65.2,36.2 59.2,35.3"
                fill={BRAND_COLORS.lime}
              />
              <polygon
                points="81,32 74,34.2 74.8,36.2 80.8,35.3"
                fill={BRAND_COLORS.lime}
              />
            </g>

            {/* Startled Wide Eyes (slipping) */}
            <g className={styles.eyesWide}>
              <polygon
                points="58.5,31.2 66.5,33.5 65.6,37 58.8,36.2"
                fill={BRAND_COLORS.lime}
              />
              <polygon
                points="81.5,31.2 73.5,33.5 74.4,37 81.2,36.2"
                fill={BRAND_COLORS.lime}
              />
            </g>

            {/* Half-Lidded Drowsy Eyes */}
            <g className={styles.eyesHalf}>
              <polygon
                points="59,34 65.8,35 65.2,36.4 59.2,35.6"
                fill={BRAND_COLORS.lime}
              />
              <polygon
                points="81,34 74.2,35 74.8,36.4 80.8,35.6"
                fill={BRAND_COLORS.lime}
              />
              <line
                x1="58"
                y1="32.5"
                x2="67"
                y2="34.5"
                stroke={stoneMain}
                strokeWidth="2.2"
              />
              <line
                x1="82"
                y1="32.5"
                x2="73"
                y2="34.5"
                stroke={stoneMain}
                strokeWidth="2.2"
              />
            </g>

            {/* Closed / Sleeping Eyes */}
            <g className={styles.eyesSleep}>
              <path
                d="M59 34.5L66 35.5"
                stroke={magmaOuter}
                strokeWidth="1.5"
                strokeLinecap="round"
                opacity="0.7"
              />
              <path
                d="M81 34.5L74 35.5"
                stroke={magmaOuter}
                strokeWidth="1.5"
                strokeLinecap="round"
                opacity="0.7"
              />
            </g>

            {/* Petrified Cold Stone Eyes */}
            <g className={styles.eyesPetrified}>
              <path
                d="M59 34.5L66 35.5"
                stroke={stoneDark}
                strokeWidth="1.6"
                strokeLinecap="round"
              />
              <path
                d="M81 34.5L74 35.5"
                stroke={stoneDark}
                strokeWidth="1.6"
                strokeLinecap="round"
              />
            </g>

            <path
              d="M57 29.5L68 33M83 29.5L72 33"
              stroke={ink}
              strokeWidth="2.1"
              strokeLinecap="round"
            />
            <path
              d="M68.5 34V38.5H71.5V34"
              stroke={ink}
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <line
              className={styles.mouthCalm}
              x1="64"
              y1="42"
              x2="76"
              y2="42"
              stroke={ink}
              strokeWidth="2.1"
              strokeLinecap="round"
            />
            <ellipse
              className={styles.mouthYawn}
              cx="70"
              cy="42.5"
              rx="3.8"
              ry="2.6"
              fill={ink}
              stroke={magmaOuter}
              strokeWidth="1"
            />
          </g>
        </g>

        {/* Dedicated Edge-Hanging Gripping Arms */}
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
            rx="3.5"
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
            rx="3.5"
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
  const plankRef = useRef<HTMLSpanElement>(null);
  const actorRef = useRef<HTMLDivElement>(null);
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
    btnTx: 0,
    btnTy: 0,
    btnRot: 0,
    btnHomeOffsetX: 0,
    carryStartX: 0,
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
      (rt.state === "wake-push" && p < 0.25)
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
      rt.state === "walk-home" ||
      rt.state === "walk-edge" ||
      rt.state === "walk-center" ||
      rt.state === "lumbering"
    ) {
      // Stoic, heavy stone-golem march: firm arms at sides, clean heavy leg stomps, subtle weight shift
      const dir = rt.walkDir >= 0 ? 1 : -1;
      const isFloorWalk = rt.state === "walk-to-btn" || rt.state === "walk-home";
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
    } else if (rt.state === "carry-to-center" || rt.state === "carry-to-origin") {
      const dir = rt.state === "carry-to-center" ? -1 : 1;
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
    } else if (rt.state === "hop-up" || rt.state === "hop-down") {
      // Short, heavy step-up / step-down climb at the edge of Aldo Marcelino (no flying!)
      const step = easeInOutCubic(p);
      const effort = Math.sin(step * Math.PI);
      armL = 34 * effort;
      armR = -34 * effort;
      legLY = -Math.max(0, Math.sin(step * Math.PI)) * 4.5;
      legRY = -Math.max(0, Math.sin(step * Math.PI * 2)) * 2.5;
      bodyTilt = (rt.state === "hop-up" ? -5 : 5) * effort;
      bodySX = 1 + effort * 0.05;
      bodySY = 1 - effort * 0.05;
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

      const measureBtnHomeOffsetX = (): number => {
        const stageEl = stageRef.current;
        const bottomEl = stageEl?.closest<HTMLElement>(".footer-bottom");
        const topBtn = bottomEl?.querySelector<HTMLElement>(".footer-top-btn");
        if (!stageEl || !topBtn) return 0;
        const sRect = stageEl.getBoundingClientRect();
        const bRect = topBtn.getBoundingClientRect();
        if (Math.abs(bRect.top - sRect.top) > 52) return 0;
        const btnHomeCenterX = bRect.left + bRect.width / 2 - rt.btnTx;
        const stageCenterX = sRect.left + sRect.width / 2;
        return Math.max(0, btnHomeCenterX - stageCenterX);
      };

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
          if (rt.buttonStolen) {
            rt.state = "hop-down";
            rt.stateElapsedMs = 0;
            rt.stateDurationMs = 900;
          } else {
            rt.state = "slipping";
            rt.stateElapsedMs = 0;
            rt.stateDurationMs = 1150;
            rt.flareMs = 1200;
          }
        }
      } else if (rt.state === "slipping") {
        const btnOffset = measureBtnHomeOffsetX();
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
          const targetX = Math.max(120, rt.btnHomeOffsetX - 30);
          rt.targetX = targetX;
          rt.state = "walk-to-btn";
          rt.stateElapsedMs = 0;
          rt.stateDurationMs = clamp(Math.abs(targetX - 72) * 24, 3800, 10500);
        }
      } else if (rt.state === "walk-to-btn") {
        rt.y = FLOOR_Y;
        const arrived = stepWalkToward(rt.targetX, 34, 24);
        rt.targetLookX = rt.walkDir * 0.85;
        rt.targetLookY = 0.15;
        if (arrived) {
          rt.x = rt.targetX;
          rt.state = "grab-btn";
          rt.stateElapsedMs = 0;
          rt.stateDurationMs = 1350;
          rt.flareMs = 1100;
        }
      } else if (rt.state === "grab-btn") {
        rt.y = FLOOR_Y;
        const lift = easeInOutCubic(p);
        rt.btnTy = -15 * lift;
        rt.btnRot = (rt.buttonStolen ? 4.5 : -4.5) * lift;
        if (p >= 1) {
          rt.carryStartX = rt.x;
          if (!rt.buttonStolen) {
            rt.targetX = CENTER_DROP_X - 30;
            rt.state = "carry-to-center";
            rt.stateDurationMs = clamp(
              Math.abs(rt.targetX - rt.carryStartX) * 29,
              4600,
              11500
            );
          } else {
            rt.targetX = Math.max(120, rt.btnHomeOffsetX - 30);
            rt.state = "carry-to-origin";
            rt.stateDurationMs = clamp(
              Math.abs(rt.targetX - rt.carryStartX) * 29,
              4600,
              11500
            );
          }
          rt.stateElapsedMs = 0;
        }
      } else if (rt.state === "carry-to-center") {
        rt.y = FLOOR_Y;
        const arrived = stepWalkToward(rt.targetX, 28, 22);
        rt.btnTx = rt.x + 30 - rt.btnHomeOffsetX;
        rt.btnTy = -15 - Math.abs(Math.sin(rt.stridePhase * Math.PI * 2)) * 2.5;
        rt.btnRot = -4 + Math.sin(rt.stridePhase * Math.PI * 2) * 3;
        rt.targetLookX = -0.7;
        if (arrived) {
          rt.x = rt.targetX;
          rt.btnTx = CENTER_DROP_X - rt.btnHomeOffsetX;
          rt.state = "place-btn";
          rt.stateElapsedMs = 0;
          rt.stateDurationMs = 850;
        }
      } else if (rt.state === "carry-to-origin") {
        rt.y = FLOOR_Y;
        const arrived = stepWalkToward(rt.targetX, 28, 22);
        rt.btnTx = Math.min(0, rt.x + 30 - rt.btnHomeOffsetX);
        rt.btnTy = -15 - Math.abs(Math.sin(rt.stridePhase * Math.PI * 2)) * 2.5;
        rt.btnRot = 4 + Math.sin(rt.stridePhase * Math.PI * 2) * 3;
        rt.targetLookX = 0.7;
        if (arrived) {
          rt.x = rt.targetX;
          rt.btnTx = 0;
          rt.state = "place-btn";
          rt.stateElapsedMs = 0;
          rt.stateDurationMs = 850;
        }
      } else if (rt.state === "place-btn") {
        rt.y = FLOOR_Y;
        const set = easeInOutCubic(p);
        rt.btnTy = -15 * (1 - set);
        rt.btnRot = (rt.buttonStolen ? 4 : -4) * (1 - set);
        if (p >= 1) {
          rt.btnTy = 0;
          rt.btnRot = 0;
          if (!rt.buttonStolen) {
            rt.buttonStolen = true;
          } else {
            rt.buttonStolen = false;
            rt.btnTx = 0;
          }
          // Always walk slowly on the floor back to the edge of Aldo Marcelino (never fly!)
          rt.carryStartX = rt.x;
          rt.targetX = 56;
          rt.state = "walk-home";
          rt.stateElapsedMs = 0;
          rt.stateDurationMs = clamp(Math.abs(rt.x - 56) * 24, 2200, 10000);
        }
      } else if (rt.state === "walk-home") {
        rt.y = FLOOR_Y;
        const arrived = stepWalkToward(rt.targetX, 34, 24);
        rt.targetLookX = -0.8;
        if (arrived) {
          rt.x = rt.targetX;
          rt.carryStartX = rt.x;
          rt.state = "hop-up";
          rt.stateElapsedMs = 0;
          rt.stateDurationMs = 950;
        }
      } else if (rt.state === "hop-up") {
        // Short, grounded step-up from right next to Aldo Marcelino onto its right edge
        const t = easeInOutCubic(p);
        rt.x = rt.carryStartX + (40 - rt.carryStartX) * t;
        rt.y = FLOOR_Y * (1 - t);
        if (p >= 1) {
          rt.x = 40;
          rt.y = 0;
          rt.state = "walk-center";
          rt.stateElapsedMs = 0;
          rt.stateDurationMs = 2400;
        }
      } else if (rt.state === "hop-down") {
        // Short, grounded step-down from the right edge of Aldo Marcelino to the floor
        const t = easeInOutCubic(p);
        rt.x = 40 + 18 * t;
        rt.y = FLOOR_Y * t;
        if (p >= 1) {
          rt.x = 58;
          rt.y = FLOOR_Y;
          rt.btnHomeOffsetX = measureBtnHomeOffsetX() || rt.btnHomeOffsetX;
          rt.carryStartX = 58;
          rt.targetX = CENTER_DROP_X - 30;
          rt.state = "walk-to-btn";
          rt.stateElapsedMs = 0;
          rt.stateDurationMs = clamp(Math.abs(rt.targetX - 58) * 24, 2200, 4200);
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
          rt.state = "petrifying";
          rt.stateElapsedMs = 0;
          rt.stateDurationMs = 2200;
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
            rt.state = next.state;
            rt.stateElapsedMs = 0;
            rt.stateDurationMs = next.durationMs;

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
        rt.state !== "fall-floor" &&
        rt.state !== "walk-to-btn" &&
        rt.state !== "grab-btn" &&
        rt.state !== "carry-to-center" &&
        rt.state !== "carry-to-origin" &&
        rt.state !== "place-btn" &&
        rt.state !== "walk-home";
      const targetTilt = onPlank ? rt.x * PLANK_TILT_PER_PX + thudDip : 0;
      rt.plankTiltDeg += (targetTilt - rt.plankTiltDeg) * Math.min(1, dtMs / 240);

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
        <span ref={plankRef} className={styles.plankTilt}>
          <span className={styles.stageWrap} aria-hidden="true">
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
                <GolemSvgRig />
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
