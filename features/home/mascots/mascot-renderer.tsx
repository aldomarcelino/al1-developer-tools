import { memo, useId } from "react";
import { brandMark } from "@/config/brand";
import { BRAND_COLORS, MASCOT_PALETTE } from "@/lib/brand-colors";
import type { MascotId } from "./types";
import styles from "./mascots.module.css";

interface MascotRendererProps {
  id: MascotId;
}

/**
 * 1. Emerald — The Jobseeker
 * Tall slender emerald pill body (`#26d88d`), emerald sprout, white dress shirt,
 * navy-slate suit blazer, lanyard ID badge with `rp`, tailored dark trousers,
 * dress shoes, `CV` clipboard, and overhead pull-up hanging arms.
 */
function EmeraldAthleteRig() {
  const blazerFill = MASCOT_PALETTE.blazerFill;
  const lapelFill = MASCOT_PALETTE.lapelFill;
  const trousersFill = MASCOT_PALETTE.trousersFill;
  const clipboardFill = MASCOT_PALETTE.clipboardFill;

  return (
    <svg
      className={`${styles.svg} ${styles.emeraldSvg}`}
      viewBox="0 0 120 144"
      fill="none"
      overflow="visible"
      aria-hidden="true"
      focusable="false"
    >
      <ellipse className={styles.groundShadow} cx="60" cy="134" rx="22" ry="3.2" />

      <g className={styles.stageClipEmerald}>
        <g className={`${styles.rigBody} ${styles.emeraldBodyOrigin}`}>
          {/* Tailored Trousers & Black Dress Shoes */}
          <g className={styles.standingLegs}>
            <g className={`${styles.legLeft} ${styles.emeraldLegLeftOrigin}`}>
              <path
                className={styles.studentDarkShell}
                d="M42 98H56L54.5 127H43.5Z"
                fill={trousersFill}
                strokeWidth="2.3"
                strokeLinejoin="round"
              />
              {/* Tiny Emerald Ankle Peek */}
              <rect
                x="45.5"
                y="126.5"
                width="6.5"
                height="3.2"
                fill={BRAND_COLORS.green}
                stroke={BRAND_COLORS.ink}
                strokeWidth="1.5"
              />
              {/* Dress Shoe */}
              <path
                className={styles.studentDarkShell}
                d="M42 129H55C57 129 57.5 133.5 55 134H38.5C36 134 37.5 129 42 129Z"
                fill={BRAND_COLORS.ink}
                strokeWidth="1.9"
                strokeLinejoin="round"
              />
            </g>
            <g className={`${styles.legRight} ${styles.emeraldLegRightOrigin}`}>
              <path
                className={styles.studentDarkShell}
                d="M64 98H78L76.5 127H65.5Z"
                fill={trousersFill}
                strokeWidth="2.3"
                strokeLinejoin="round"
              />
              {/* Tiny Emerald Ankle Peek */}
              <rect
                x="68"
                y="126.5"
                width="6.5"
                height="3.2"
                fill={BRAND_COLORS.green}
                stroke={BRAND_COLORS.ink}
                strokeWidth="1.5"
              />
              {/* Dress Shoe */}
              <path
                className={styles.studentDarkShell}
                d="M65 129H78C82.5 129 84 134 81.5 134H65C62.5 133.5 63 129 65 129Z"
                fill={BRAND_COLORS.ink}
                strokeWidth="1.9"
                strokeLinejoin="round"
              />
            </g>
          </g>

          {/* Articulated Directional Stride Legs (2-segment thigh + knee + dress shoe) */}
          <g className={styles.strideLegs}>
            <g className={styles.strideLegBack}>
              <path
                className={styles.studentDarkShell}
                d="M50 97H63L61.5 115H51.5Z"
                fill={MASCOT_PALETTE.charcoalFill}
                strokeWidth="2.2"
                strokeLinejoin="round"
              />
              <g className={styles.strideKneeBack}>
                <path
                  className={styles.studentDarkShell}
                  d="M51.5 113H61.5L60.5 127H52.5Z"
                  fill={MASCOT_PALETTE.charcoalFill}
                  strokeWidth="2.2"
                  strokeLinejoin="round"
                />
                <rect
                  x="53.5"
                  y="126.5"
                  width="6"
                  height="3"
                  fill={BRAND_COLORS.green}
                  stroke={BRAND_COLORS.ink}
                  strokeWidth="1.4"
                />
                <g className={styles.strideFootBack}>
                  <path
                    className={styles.studentDarkShell}
                    d="M51.5 129H61.5C66 129 68.5 133.8 65.5 134H51.5C49.5 134 49.8 129 51.5 129Z"
                    fill={BRAND_COLORS.ink}
                    strokeWidth="1.9"
                    strokeLinejoin="round"
                  />
                  <line
                    x1="52"
                    y1="133.2"
                    x2="65"
                    y2="133.2"
                    stroke={BRAND_COLORS.surface}
                    strokeOpacity="0.45"
                    strokeWidth="1"
                    strokeLinecap="round"
                  />
                </g>
              </g>
            </g>

            <g className={styles.strideLegFront}>
              <path
                className={styles.studentDarkShell}
                d="M57 97H70L68.5 115H58.5Z"
                fill={trousersFill}
                strokeWidth="2.3"
                strokeLinejoin="round"
              />
              <g className={styles.strideKneeFront}>
                <path
                  className={styles.studentDarkShell}
                  d="M58.5 113H68.5L67.5 127H59.5Z"
                  fill={trousersFill}
                  strokeWidth="2.3"
                  strokeLinejoin="round"
                />
                <rect
                  x="60.5"
                  y="126.5"
                  width="6"
                  height="3"
                  fill={BRAND_COLORS.green}
                  stroke={BRAND_COLORS.ink}
                  strokeWidth="1.4"
                />
                <g className={styles.strideFootFront}>
                  <path
                    className={styles.studentDarkShell}
                    d="M58.5 129H68.5C73 129 75.5 133.8 72.5 134H58.5C56.5 134 56.8 129 58.5 129Z"
                    fill={BRAND_COLORS.ink}
                    strokeWidth="1.9"
                    strokeLinejoin="round"
                  />
                  <line
                    x1="59"
                    y1="133.2"
                    x2="72"
                    y2="133.2"
                    stroke={BRAND_COLORS.surface}
                    strokeOpacity="0.55"
                    strokeWidth="1"
                    strokeLinecap="round"
                  />
                </g>
              </g>
            </g>
          </g>

          {/* Suit Sleeves, Emerald Hands, `CV` Clipboard & Props */}
          <g className={styles.regularArms}>
            <g className={`${styles.armLeft} ${styles.emeraldArmLeftOrigin}`}>
              {/* Blazer Sleeve */}
              <path
                className={styles.studentDarkShell}
                d="M37 66C27 72 24 83 28 92"
                strokeWidth="9.2"
                strokeLinecap="round"
              />
              <path
                d="M37 66C27 72 24 83 28 92"
                stroke={blazerFill}
                strokeWidth="5.4"
                strokeLinecap="round"
              />
              {/* Grey Clipboard Labeled `CV` */}
              <g transform="rotate(-12 22 83)">
                <rect
                  x="11"
                  y="69"
                  width="22"
                  height="28"
                  rx="2.6"
                  fill={clipboardFill}
                  stroke={BRAND_COLORS.ink}
                  strokeWidth="2.1"
                />
                <rect
                  x="18.5"
                  y="66.5"
                  width="7"
                  height="4.2"
                  rx="1.2"
                  fill={MASCOT_PALETTE.slateMuted}
                  stroke={BRAND_COLORS.ink}
                  strokeWidth="1.5"
                />
                <rect
                  x="13.5"
                  y="72.5"
                  width="17"
                  height="21.5"
                  rx="1"
                  fill={BRAND_COLORS.surface}
                  stroke={BRAND_COLORS.ink}
                  strokeWidth="1.2"
                />
                <text
                  x="22"
                  y="78.2"
                  textAnchor="middle"
                  fill={BRAND_COLORS.ink}
                  fontSize="5"
                  fontWeight="900"
                  fontFamily="sans-serif"
                >
                  CV
                </text>
                {/* Checklist boxes & lines */}
                <rect
                  x="15.5"
                  y="80.5"
                  width="3"
                  height="3"
                  fill="none"
                  stroke={BRAND_COLORS.ink}
                  strokeWidth="1"
                />
                <line
                  x1="20"
                  y1="82"
                  x2="28.5"
                  y2="82"
                  stroke={BRAND_COLORS.ink}
                  strokeWidth="1.2"
                  strokeLinecap="round"
                />
                <rect
                  x="15.5"
                  y="85"
                  width="3"
                  height="3"
                  fill="none"
                  stroke={BRAND_COLORS.ink}
                  strokeWidth="1"
                />
                <path
                  d="M15.8 86.5L16.8 87.6L19 84.8"
                  stroke={BRAND_COLORS.orange}
                  strokeWidth="1.3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <line
                  x1="20"
                  y1="86.5"
                  x2="28.5"
                  y2="86.5"
                  stroke={BRAND_COLORS.ink}
                  strokeWidth="1.2"
                  strokeLinecap="round"
                />
                <rect
                  x="15.5"
                  y="89.5"
                  width="3"
                  height="3"
                  fill="none"
                  stroke={BRAND_COLORS.ink}
                  strokeWidth="1"
                />
                <line
                  x1="20"
                  y1="91"
                  x2="28.5"
                  y2="91"
                  stroke={BRAND_COLORS.ink}
                  strokeWidth="1.2"
                  strokeLinecap="round"
                />
              </g>
              {/* Emerald Hand Holding Clipboard */}
              <circle
                cx="26"
                cy="91.5"
                r="4"
                fill={BRAND_COLORS.green}
                stroke={BRAND_COLORS.ink}
                strokeWidth="2"
              />
            </g>

            <g className={`${styles.armRight} ${styles.emeraldArmRightOrigin}`}>
              {/* Blazer Sleeve */}
              <path
                className={styles.studentDarkShell}
                d="M83 66C93 72 96 83 92 92"
                strokeWidth="9.2"
                strokeLinecap="round"
              />
              <path
                d="M83 66C93 72 96 83 92 92"
                stroke={blazerFill}
                strokeWidth="5.4"
                strokeLinecap="round"
              />
              {/* Standard Emerald Hand */}
              <circle
                className={styles.jobseekerOpenHand}
                cx="92"
                cy="93"
                r="4"
                fill={BRAND_COLORS.green}
                stroke={BRAND_COLORS.ink}
                strokeWidth="2"
              />
              {/* Confident Thumbs-Up Hand (jobseeker-thumbs-up / celebrating) */}
              <path
                className={styles.jobseekerThumbsHand}
                d="M88 91C88 89 90 85 92.5 85C94.5 85 94.5 88 94 89.5H96C98 89.5 98.5 95.5 95 96.5H90C88 96.5 87.5 93 88 91Z"
                fill={BRAND_COLORS.green}
                stroke={BRAND_COLORS.ink}
                strokeWidth="2"
                strokeLinejoin="round"
              />
              {/* Downward Pointing Hand + Tap Cue (jobseeker-point-upload) */}
              <g className={styles.jobseekerPointHand}>
                <path
                  d="M88.5 91H95.5V96.5C95.5 98 94 98.5 93.2 98.5V105.5C93.2 107.2 90.2 107.2 90.2 105.5V98.5C89 98.5 88.5 97.5 88.5 96Z"
                  fill={BRAND_COLORS.green}
                  stroke={BRAND_COLORS.ink}
                  strokeWidth="1.9"
                  strokeLinejoin="round"
                />
                <g className={styles.jobseekerUploadCue}>
                  <path
                    d="M86 111L91.7 116.5L97.4 111"
                    stroke={BRAND_COLORS.orange}
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <circle
                    cx="91.7"
                    cy="118.5"
                    r="2.4"
                    fill={BRAND_COLORS.lime}
                    stroke={BRAND_COLORS.ink}
                    strokeWidth="1.2"
                  />
                </g>
              </g>
              {/* Wristwatch Glint (jobseeker-check-watch) */}
              <g className={styles.jobseekerWatchGroup}>
                <rect
                  x="88.5"
                  y="86"
                  width="7"
                  height="3.5"
                  rx="1"
                  fill={BRAND_COLORS.surface}
                  stroke={BRAND_COLORS.ink}
                  strokeWidth="1.5"
                />
                <circle cx="92" cy="87.8" r="1" fill={BRAND_COLORS.orange} />
              </g>
              {/* Warm Takeaway Coffee Cup (jobseeker-coffee) */}
              <g className={styles.jobseekerCoffeeGroup}>
                <path
                  d="M89 75H99L97.5 90H90.5Z"
                  fill={BRAND_COLORS.surface}
                  stroke={BRAND_COLORS.ink}
                  strokeWidth="2"
                  strokeLinejoin="round"
                />
                <path
                  d="M89.7 80H98.3L97.8 84.5H90.2Z"
                  fill={BRAND_COLORS.orange}
                  stroke={BRAND_COLORS.ink}
                  strokeWidth="1.2"
                />
                <rect
                  x="88"
                  y="72.5"
                  width="12"
                  height="3"
                  rx="1"
                  fill={BRAND_COLORS.ink}
                />
              </g>
            </g>
          </g>

          {/* Overhead Pull-Up Arms when Hanging ("bergelantung") on Hero Letters */}
          <g className={styles.hangArms}>
            <path
              className={styles.studentDarkShell}
              d="M39 64C27 46 31 24 43 14"
              strokeWidth="8.5"
              strokeLinecap="round"
            />
            <path
              d="M39 64C27 46 31 24 43 14"
              stroke={blazerFill}
              strokeWidth="5"
              strokeLinecap="round"
            />
            <ellipse
              cx="43.5"
              cy="14"
              rx="4.2"
              ry="3"
              fill={BRAND_COLORS.green}
              stroke={BRAND_COLORS.ink}
              strokeWidth="2"
            />
            <path
              className={styles.studentDarkShell}
              d="M81 64C93 46 89 24 77 14"
              strokeWidth="8.5"
              strokeLinecap="round"
            />
            <path
              d="M81 64C93 46 89 24 77 14"
              stroke={blazerFill}
              strokeWidth="5"
              strokeLinecap="round"
            />
            <ellipse
              cx="76.5"
              cy="14"
              rx="4.2"
              ry="3"
              fill={BRAND_COLORS.green}
              stroke={BRAND_COLORS.ink}
              strokeWidth="2"
            />
          </g>

          {/* Lime Two-Leaf Sprout on Head */}
          <g className={`${styles.sprout} ${styles.emeraldSproutOrigin}`}>
            <path
              className={styles.extLimbStroke}
              d="M60 18V10"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
            <path
              d="M60 11.5C53.5 11.5 48.5 7 49.5 2.5C54 1.7 59 5.7 60 11.5Z"
              fill={BRAND_COLORS.lime}
              stroke={BRAND_COLORS.ink}
              strokeWidth="2.3"
              strokeLinejoin="round"
            />
            <path
              d="M60 11.5C61 3.5 67.5 -1 74.5 0C75 6.4 69 11.5 60 11.5Z"
              fill={BRAND_COLORS.lime}
              stroke={BRAND_COLORS.ink}
              strokeWidth="2.3"
              strokeLinejoin="round"
            />
          </g>

          {/* Tall Slender Emerald Capsule Body */}
          <path
            d="M38 68C38 33 45.5 18 60 18C74.5 18 82 33 82 68V97H38Z"
            fill={BRAND_COLORS.green}
            stroke={BRAND_COLORS.ink}
            strokeWidth="2.7"
            strokeLinejoin="round"
          />

          {/* Crisp White Dress Shirt & Collar */}
          <path
            d="M44 61L60 67L76 61L74 96H46Z"
            fill={BRAND_COLORS.surface}
            stroke={BRAND_COLORS.ink}
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path
            d="M46 60L55 68L49 71Z"
            fill={BRAND_COLORS.surface}
            stroke={BRAND_COLORS.ink}
            strokeWidth="1.9"
            strokeLinejoin="round"
          />
          <path
            d="M74 60L65 68L71 71Z"
            fill={BRAND_COLORS.surface}
            stroke={BRAND_COLORS.ink}
            strokeWidth="1.9"
            strokeLinejoin="round"
          />

          {/* Lanyard Strap + White `rp` ID Card Badge */}
          <path
            d="M52 63L60 75L68 63"
            stroke={BRAND_COLORS.ink}
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <rect
            x="53.5"
            y="75"
            width="13"
            height="16.5"
            rx="2"
            fill={BRAND_COLORS.surface}
            stroke={BRAND_COLORS.ink}
            strokeWidth="1.8"
          />
          <g transform="translate(55 75.5) scale(0.01)" strokeLinejoin="round">
            <path fill={BRAND_COLORS.ink} fillRule="evenodd" d={brandMark.whitePath} />
            <path
              fill={BRAND_COLORS.orange}
              fillRule="evenodd"
              d={brandMark.accentPath}
            />
          </g>
          <line
            x1="56"
            y1="86"
            x2="64"
            y2="86"
            stroke={BRAND_COLORS.ink}
            strokeWidth="1.3"
            strokeLinecap="round"
          />
          <line
            x1="56"
            y1="88.8"
            x2="62"
            y2="88.8"
            stroke={BRAND_COLORS.ink}
            strokeWidth="1.2"
            strokeLinecap="round"
          />

          {/* Navy-Slate Suit Blazer Panels & Notched Lapels */}
          <path
            className={styles.studentDarkShell}
            d="M36 62L49 64L52 96H36Z"
            fill={blazerFill}
            strokeWidth="2.3"
            strokeLinejoin="round"
          />
          <path
            className={styles.studentDarkShell}
            d="M84 62L71 64L68 96H84Z"
            fill={blazerFill}
            strokeWidth="2.3"
            strokeLinejoin="round"
          />
          <path
            className={styles.studentDarkShell}
            d="M37 62L48 65L44 77L38 73Z"
            fill={lapelFill}
            strokeWidth="1.9"
            strokeLinejoin="round"
          />
          <path
            className={styles.studentDarkShell}
            d="M83 62L72 65L76 77L82 73Z"
            fill={lapelFill}
            strokeWidth="1.9"
            strokeLinejoin="round"
          />
          {/* Blazer Pocket Flap */}
          <rect
            x="70.5"
            y="83"
            width="8.5"
            height="3"
            rx="1"
            fill={lapelFill}
            stroke={BRAND_COLORS.ink}
            strokeWidth="1.4"
          />

          {/* Belt & Trousers Waistband */}
          <rect
            className={styles.studentDarkShell}
            x="37"
            y="94"
            width="46"
            height="5.5"
            rx="1.5"
            fill={trousersFill}
            strokeWidth="2.1"
          />
          <rect
            x="56.5"
            y="94.2"
            width="7"
            height="5"
            rx="1"
            fill={clipboardFill}
            stroke={BRAND_COLORS.ink}
            strokeWidth="1.5"
          />

          {/* Cute Slender Jobseeker Face */}
          <g className={styles.face}>
            <g className={`${styles.eyesOpen} ${styles.emeraldEyesOrigin}`}>
              <ellipse cx="52.5" cy="44" rx="2.3" ry="3.1" fill={BRAND_COLORS.ink} />
              <ellipse cx="67.5" cy="44" rx="2.3" ry="3.1" fill={BRAND_COLORS.ink} />
            </g>
            <g
              className={styles.eyesHappy}
              stroke={BRAND_COLORS.ink}
              strokeWidth="2.2"
              strokeLinecap="round"
            >
              <path d="M49.5 44.6Q52.5 41 55.5 44.6" />
              <path d="M64.5 44.6Q67.5 41 70.5 44.6" />
            </g>
            <g
              className={styles.eyesSleep}
              stroke={BRAND_COLORS.ink}
              strokeWidth="2.1"
              strokeLinecap="round"
            >
              <path d="M49.5 43.8Q52.5 46.8 55.5 43.8" />
              <path d="M64.5 43.8Q67.5 46.8 70.5 43.8" />
            </g>
            <path
              className={styles.mouthCalm}
              d="M55.5 51Q60 54.5 64.5 51"
              stroke={BRAND_COLORS.ink}
              strokeWidth="2.1"
              strokeLinecap="round"
            />
            <path
              className={styles.mouthHappy}
              d="M55.2 50.8H64.8A4.8 4.8 0 0 1 55.2 50.8Z"
              fill={BRAND_COLORS.orange}
              stroke={BRAND_COLORS.ink}
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
            <circle
              className={styles.mouthSurprised}
              cx="60"
              cy="52"
              r="2.4"
              fill={BRAND_COLORS.ink}
            />
          </g>
        </g>
      </g>

      <g
        className={styles.celebrateSparks}
        stroke={BRAND_COLORS.ink}
        strokeWidth="2.2"
        strokeLinecap="round"
      >
        <line x1="36" y1="12" x2="31" y2="6" />
        <line x1="60" y1="2" x2="60" y2="-4" stroke={BRAND_COLORS.orange} />
        <line x1="84" y1="12" x2="89" y2="6" />
      </g>
    </svg>
  );
}

/**
 * 2. Orange — The Content Creator
 * Orange capsule (`#ff861f`) wearing studio headphones, lilac (`#eea6f2`) & white open varsity
 * bomber jacket over an `rp` white tee, slate joggers (`#525252`), sneakers, selfie vlog cam & `✌️` peace sign.
 */
function OrangeCreatorRig() {
  const clipId = useId();

  return (
    <svg
      className={`${styles.svg} ${styles.gamerSvg}`}
      viewBox="0 0 120 164"
      fill="none"
      overflow="visible"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <clipPath id={clipId}>
          <path d="M33 64Q60 72 87 64L88.5 113Q60 115.5 31.5 113Z" />
        </clipPath>
      </defs>

      <ellipse className={styles.groundShadow} cx="60" cy="154.5" rx="24" ry="3.4" />

      <g className={styles.stageClipPod}>
        <g className={`${styles.rigBody} ${styles.gamerBodyOrigin}`}>
          {/* Standing / Running Tapered Joggers & Canvas Sneakers */}
          <g className={styles.standingLegs}>
            <g className={`${styles.legLeft} ${styles.gamerLegLeftOrigin}`}>
              <path
                className={styles.studentDarkShell}
                d="M37 115H55L53.5 142.5Q45.5 144 39.5 142.5Z"
                fill={BRAND_COLORS.muted}
                strokeWidth="2.4"
                strokeLinejoin="round"
              />
              <path
                d="M40 140.5H53"
                stroke={BRAND_COLORS.ink}
                strokeWidth="1.7"
                strokeLinecap="round"
              />
              <path
                className={styles.studentDarkShell}
                d="M38.5 143H53.5C54.5 146 55 149.5 54 151.5H31.5C32 146.5 34.5 143 38.5 143Z"
                fill={BRAND_COLORS.muted}
                strokeWidth="2.1"
                strokeLinejoin="round"
              />
              <path
                d="M38.5 145.5C34.5 145.5 31.8 147.8 31.5 151.5H39.5Z"
                fill={BRAND_COLORS.surface}
                stroke={BRAND_COLORS.ink}
                strokeWidth="1.6"
                strokeLinejoin="round"
              />
              <rect
                x="30.8"
                y="150.5"
                width="24"
                height="3.8"
                rx="1.9"
                fill={BRAND_COLORS.surface}
                stroke={BRAND_COLORS.ink}
                strokeWidth="1.8"
              />
              <path
                d="M40.5 144.2L43 145.5M42 146.3L44.5 147.5"
                stroke={BRAND_COLORS.surface}
                strokeWidth="1.4"
                strokeLinecap="round"
              />
            </g>
            <g className={`${styles.legRight} ${styles.gamerLegRightOrigin}`}>
              <path
                className={styles.studentDarkShell}
                d="M65 115H83L80.5 142.5Q74.5 144 66.5 142.5Z"
                fill={BRAND_COLORS.muted}
                strokeWidth="2.4"
                strokeLinejoin="round"
              />
              <path
                d="M67 140.5H80"
                stroke={BRAND_COLORS.ink}
                strokeWidth="1.7"
                strokeLinecap="round"
              />
              <path
                className={styles.studentDarkShell}
                d="M66.5 143H81.5C85.5 143 88 146.5 88.5 151.5H66C65 149.5 65.5 146 66.5 143Z"
                fill={BRAND_COLORS.muted}
                strokeWidth="2.1"
                strokeLinejoin="round"
              />
              <path
                d="M81.5 145.5C85.5 145.5 88.2 147.8 88.5 151.5H80.5Z"
                fill={BRAND_COLORS.surface}
                stroke={BRAND_COLORS.ink}
                strokeWidth="1.6"
                strokeLinejoin="round"
              />
              <rect
                x="65.2"
                y="150.5"
                width="24"
                height="3.8"
                rx="1.9"
                fill={BRAND_COLORS.surface}
                stroke={BRAND_COLORS.ink}
                strokeWidth="1.8"
              />
              <path
                d="M79.5 144.2L77 145.5M78 146.3L75.5 147.5"
                stroke={BRAND_COLORS.surface}
                strokeWidth="1.4"
                strokeLinecap="round"
              />
            </g>
          </g>

          {/* Swinging Varsity Sleeves (when walking / running / jumping / waving / celebrating) */}
          <g className={styles.regularArms}>
            <g className={`${styles.armLeft} ${styles.teeArmLeftOrigin}`}>
              <path
                d="M30 70C20 75 16 86 18 96"
                stroke={BRAND_COLORS.ink}
                strokeWidth="11"
                strokeLinecap="round"
              />
              <path
                d="M30 70C20 75 16 86 18 96"
                stroke={BRAND_COLORS.surface}
                strokeWidth="6.6"
                strokeLinecap="round"
              />
              <rect
                x="13.5"
                y="93"
                width="9"
                height="4.8"
                rx="2.2"
                fill={BRAND_COLORS.green}
                stroke={BRAND_COLORS.ink}
                strokeWidth="1.8"
              />
              <circle
                cx="18"
                cy="100.5"
                r="4"
                fill={BRAND_COLORS.orange}
                stroke={BRAND_COLORS.ink}
                strokeWidth="2"
              />
            </g>
            <g className={`${styles.armRight} ${styles.teeArmRightOrigin}`}>
              <path
                d="M90 70C100 75 104 86 102 96"
                stroke={BRAND_COLORS.ink}
                strokeWidth="11"
                strokeLinecap="round"
              />
              <path
                d="M90 70C100 75 104 86 102 96"
                stroke={BRAND_COLORS.surface}
                strokeWidth="6.6"
                strokeLinecap="round"
              />
              <rect
                x="97.5"
                y="93"
                width="9"
                height="4.8"
                rx="2.2"
                fill={BRAND_COLORS.green}
                stroke={BRAND_COLORS.ink}
                strokeWidth="1.8"
              />
              <circle
                cx="102"
                cy="100.5"
                r="4"
                fill={BRAND_COLORS.orange}
                stroke={BRAND_COLORS.ink}
                strokeWidth="2"
              />
            </g>
          </g>

          {/* Tapered Jogger Pelvis & Waistband (bridges torso & swinging pant legs) */}
          <path
            className={styles.studentDarkShell}
            d="M33.5 109H86.5L84.5 123Q60 119.5 35.5 123Z"
            fill={BRAND_COLORS.muted}
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <path
            d="M35.5 113.5Q40 116 39 120.5M84.5 113.5Q80 116 81 120.5"
            stroke={BRAND_COLORS.ink}
            strokeWidth="1.5"
            strokeLinecap="round"
            opacity="0.72"
          />

          {/* Twin Lime Sprout */}
          <g className={`${styles.sprout} ${styles.podSproutOrigin}`}>
            <path
              className={styles.extLimbStroke}
              d="M60 23V14.5"
              strokeWidth="2.6"
              strokeLinecap="round"
            />
            <path
              d="M60 16.5C53 16.5 48 11.8 49 6.8C54 6.1 59 10.4 60 16.5Z"
              fill={BRAND_COLORS.lime}
              stroke={BRAND_COLORS.ink}
              strokeWidth="2.4"
              strokeLinejoin="round"
            />
            <path
              d="M60 16.5C61 8.4 68 3.2 75 4.4C75.5 11.2 69.2 16.5 60 16.5Z"
              fill={BRAND_COLORS.lime}
              stroke={BRAND_COLORS.ink}
              strokeWidth="2.4"
              strokeLinejoin="round"
            />
          </g>

          {/* Orange Capsule Body */}
          <rect
            x="32"
            y="23"
            width="56"
            height="92"
            rx="28"
            fill={BRAND_COLORS.orange}
            stroke={BRAND_COLORS.ink}
            strokeWidth="2.7"
          />

          {/* Studio Over-Ear Headphones */}
          <path
            className={styles.studentDarkShell}
            d="M28 53C28 19.5 92 19.5 92 53"
            strokeWidth="6.2"
            strokeLinecap="round"
          />
          <path
            d="M28 53C28 19.5 92 19.5 92 53"
            stroke={BRAND_COLORS.muted}
            strokeWidth="3.1"
            strokeLinecap="round"
          />
          <path
            d="M41 28C52 22.8 68 22.8 79 28"
            stroke={BRAND_COLORS.mutedDark}
            strokeWidth="0.95"
            strokeLinecap="round"
            opacity="0.7"
          />
          <rect
            x="20.5"
            y="42"
            width="8.5"
            height="20"
            rx="4.2"
            fill={BRAND_COLORS.muted}
            className={styles.studentDarkShell}
            strokeWidth="2.2"
          />
          <line
            x1="23.2"
            y1="46.5"
            x2="23.2"
            y2="57.5"
            stroke={BRAND_COLORS.mutedDark}
            strokeWidth="1.2"
            strokeLinecap="round"
          />
          <rect
            x="27.5"
            y="43.5"
            width="4.5"
            height="17"
            rx="2.2"
            fill={BRAND_COLORS.ink}
          />
          <rect
            x="91"
            y="42"
            width="8.5"
            height="20"
            rx="4.2"
            fill={BRAND_COLORS.muted}
            className={styles.studentDarkShell}
            strokeWidth="2.2"
          />
          <line
            x1="96.8"
            y1="46.5"
            x2="96.8"
            y2="57.5"
            stroke={BRAND_COLORS.mutedDark}
            strokeWidth="1.2"
            strokeLinecap="round"
          />
          <rect
            x="88"
            y="43.5"
            width="4.5"
            height="17"
            rx="2.2"
            fill={BRAND_COLORS.ink}
          />

          {/* Inner White Crew-Neck `rp` Tee */}
          <path
            d="M33 64Q60 72 87 64L88.5 113Q60 115.5 31.5 113Z"
            fill={BRAND_COLORS.surface}
            stroke={BRAND_COLORS.ink}
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path
            d="M42 66Q60 73.5 78 66"
            stroke={BRAND_COLORS.ink}
            strokeWidth="1.6"
            strokeLinecap="round"
          />
          <g clipPath={`url(#${clipId})`}>
            <g
              transform="translate(25.5 55.5) scale(0.066)"
              stroke={BRAND_COLORS.ink}
              strokeWidth="26"
              strokeLinejoin="round"
            >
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

          {/* Open Emerald (`#26d88d`) & White Varsity Bomber Jacket */}
          <g>
            {/* Left Jacket Front Panel & Pocket */}
            <path
              d="M32 63.5L47 67.5V114H29.5Q27.5 90 30 67Z"
              fill={BRAND_COLORS.green}
              stroke={BRAND_COLORS.ink}
              strokeWidth="2.3"
              strokeLinejoin="round"
            />
            <path
              d="M35.5 93.5L42 103L39.5 104.8L33 95.3Z"
              fill={BRAND_COLORS.surface}
              stroke={BRAND_COLORS.ink}
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
            {/* Striped Left Waistband */}
            <rect
              x="29.5"
              y="109.2"
              width="17.5"
              height="4.8"
              rx="1.2"
              fill={BRAND_COLORS.green}
              stroke={BRAND_COLORS.ink}
              strokeWidth="1.9"
            />
            <line
              x1="31"
              y1="111.6"
              x2="45.6"
              y2="111.6"
              stroke={BRAND_COLORS.surface}
              strokeWidth="1.6"
              strokeLinecap="round"
            />

            {/* Right Jacket Front Panel & Pocket */}
            <path
              d="M88 63.5L73 67.5V114H90.5Q92.5 90 90 67Z"
              fill={BRAND_COLORS.green}
              stroke={BRAND_COLORS.ink}
              strokeWidth="2.3"
              strokeLinejoin="round"
            />
            <path
              d="M84.5 93.5L78 103L80.5 104.8L87 95.3Z"
              fill={BRAND_COLORS.surface}
              stroke={BRAND_COLORS.ink}
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
            {/* Striped Right Waistband */}
            <rect
              x="73"
              y="109.2"
              width="17.5"
              height="4.8"
              rx="1.2"
              fill={BRAND_COLORS.green}
              stroke={BRAND_COLORS.ink}
              strokeWidth="1.9"
            />
            <line
              x1="74.4"
              y1="111.6"
              x2="89"
              y2="111.6"
              stroke={BRAND_COLORS.surface}
              strokeWidth="1.6"
              strokeLinecap="round"
            />

            {/* Striped Bomber Collar Wings */}
            <path
              d="M31 62.5Q39 66.5 47 67.5L47 71.5Q37.5 70 29.5 66.5Z"
              fill={BRAND_COLORS.green}
              stroke={BRAND_COLORS.ink}
              strokeWidth="1.9"
              strokeLinejoin="round"
            />
            <path
              d="M31.8 64.8Q39 68 45.2 69.2"
              stroke={BRAND_COLORS.surface}
              strokeWidth="1.3"
              strokeLinecap="round"
            />
            <path
              d="M89 62.5Q81 66.5 73 67.5L73 71.5Q82.5 70 90.5 66.5Z"
              fill={BRAND_COLORS.green}
              stroke={BRAND_COLORS.ink}
              strokeWidth="1.9"
              strokeLinejoin="round"
            />
            <path
              d="M88.2 64.8Q81 68 74.8 69.2"
              stroke={BRAND_COLORS.surface}
              strokeWidth="1.3"
              strokeLinecap="round"
            />
          </g>

          {/* Content Creator Selfie Vlog Camera & Peace Sign Pose */}
          <g className={styles.creatorPropsGroup}>
            {/* Left Arm Holding Selfie Stick & Action Vlog Camera */}
            <g className={`${styles.armLeft} ${styles.teeArmLeftOrigin}`}>
              <path
                d="M30 70C20 72 15 80 12 85C9.5 88 8 84 9 79"
                stroke={BRAND_COLORS.ink}
                strokeWidth="11.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M30 70C20 72 15 80 12 85C9.5 88 8 84 9 79"
                stroke={BRAND_COLORS.surface}
                strokeWidth="7"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <rect
                x="4.5"
                y="76"
                width="9"
                height="5"
                rx="2.2"
                transform="rotate(-12 9 78.5)"
                fill={BRAND_COLORS.green}
                stroke={BRAND_COLORS.ink}
                strokeWidth="1.8"
              />
              {/* Extendable Selfie Stick */}
              <line
                x1="7"
                y1="88"
                x2="9"
                y2="73"
                stroke={BRAND_COLORS.ink}
                strokeWidth="5.4"
                strokeLinecap="round"
              />
              <line
                x1="7"
                y1="88"
                x2="9"
                y2="73"
                stroke={BRAND_COLORS.muted}
                strokeWidth="2.8"
                strokeLinecap="round"
              />
              <line
                x1="9"
                y1="73"
                x2="11"
                y2="54"
                stroke={BRAND_COLORS.ink}
                strokeWidth="3.6"
                strokeLinecap="round"
              />
              <line
                x1="9"
                y1="73"
                x2="11"
                y2="54"
                stroke={BRAND_COLORS.mutedDark}
                strokeWidth="1.8"
                strokeLinecap="round"
              />
              {/* Orange Fist Gripping Selfie Stick */}
              <circle
                cx="8.5"
                cy="79"
                r="4.5"
                fill={BRAND_COLORS.orange}
                stroke={BRAND_COLORS.ink}
                strokeWidth="2"
              />
              <path
                d="M6.4 77.6H10.2M6.4 80.2H10.2"
                stroke={BRAND_COLORS.ink}
                strokeWidth="1.2"
                strokeLinecap="round"
              />
              {/* Action Vlog Camera */}
              <rect
                x="6"
                y="34"
                width="6"
                height="3.2"
                rx="1.2"
                fill={BRAND_COLORS.ink}
              />
              <rect
                className={styles.studentDarkShell}
                x="-2"
                y="36.5"
                width="22"
                height="17"
                rx="3.4"
                fill={BRAND_COLORS.muted}
                strokeWidth="2.2"
              />
              <rect
                x="0.8"
                y="40.5"
                width="11"
                height="9"
                rx="1.5"
                fill={BRAND_COLORS.mutedDark}
                stroke={BRAND_COLORS.ink}
                strokeWidth="1.5"
              />
              <path
                d="M2.6 42.6L5.6 47.4"
                stroke={BRAND_COLORS.surface}
                strokeWidth="1.1"
                strokeLinecap="round"
                opacity="0.75"
              />
              <circle
                cx="15.5"
                cy="46.5"
                r="2.7"
                fill={BRAND_COLORS.ink}
                stroke={BRAND_COLORS.mutedDark}
                strokeWidth="0.9"
              />
              <rect
                className={styles.creatorRecLed}
                x="14"
                y="39.5"
                width="3.2"
                height="2.4"
                rx="0.8"
                fill={BRAND_COLORS.error}
              />
            </g>

            {/* Right Arm Flashing Peace Sign (`✌️`) */}
            <g className={`${styles.armRight} ${styles.teeArmRightOrigin}`}>
              <path
                d="M90 70C101 72 107 81 105.5 87.5C104 91.5 109.5 86 111.5 78.5"
                stroke={BRAND_COLORS.ink}
                strokeWidth="11.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M90 70C101 72 107 81 105.5 87.5C104 91.5 109.5 86 111.5 78.5"
                stroke={BRAND_COLORS.surface}
                strokeWidth="7"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <rect
                x="106.5"
                y="75.5"
                width="9"
                height="5"
                rx="2.2"
                transform="rotate(14 111 78)"
                fill={BRAND_COLORS.green}
                stroke={BRAND_COLORS.ink}
                strokeWidth="1.9"
              />
              {/* Orange Peace Sign Hand */}
              <ellipse
                cx="112"
                cy="70.5"
                rx="4.6"
                ry="4.8"
                fill={BRAND_COLORS.orange}
                stroke={BRAND_COLORS.ink}
                strokeWidth="2"
              />
              <path
                d="M110.2 66.8L108.2 57.5C107.8 55.6 110.4 55 111 56.8L112.4 66"
                fill={BRAND_COLORS.orange}
                stroke={BRAND_COLORS.ink}
                strokeWidth="1.9"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M113.4 66.2L116 57.2C116.6 55.3 119.2 56.1 118.6 58L115.6 67"
                fill={BRAND_COLORS.orange}
                stroke={BRAND_COLORS.ink}
                strokeWidth="1.9"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M108.8 70.2Q111.5 68.5 113.6 70.6"
                stroke={BRAND_COLORS.ink}
                strokeWidth="1.5"
                strokeLinecap="round"
              />
            </g>
          </g>

          {/* Musical Groove Notes & Soundwave beside Headphones (`creator-groove`) */}
          <g className={styles.creatorNotesGroup}>
            <path
              d="M99 35V24L107 22V32"
              stroke={BRAND_COLORS.surface}
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <circle
              cx="97"
              cy="35.5"
              r="2.5"
              fill={BRAND_COLORS.lime}
              stroke={BRAND_COLORS.ink}
              strokeWidth="1.3"
            />
            <circle
              cx="105"
              cy="32.5"
              r="2.5"
              fill={BRAND_COLORS.lime}
              stroke={BRAND_COLORS.ink}
              strokeWidth="1.3"
            />
            <path
              d="M17 44C14 48 14 55 17 59M12.5 46C10.5 49 10.5 54 12.5 57"
              stroke={BRAND_COLORS.lime}
              strokeWidth="1.9"
              strokeLinecap="round"
            />
          </g>

          {/* Unexpected Vlog Spark (!) */}
          <g className={styles.creatorAlertSparks}>
            <path
              d="M95 16L97 25M97 29.2A1.3 1.3 0 1 0 97 29.3"
              stroke={BRAND_COLORS.lime}
              strokeWidth="2.6"
              strokeLinecap="round"
            />
          </g>

          {/* Expressive Face */}
          <g className={styles.face}>
            <g className={`${styles.eyesOpen} ${styles.podEyesOrigin}`}>
              <circle cx="47.5" cy="48" r="3" fill={BRAND_COLORS.ink} />
              <circle cx="72.5" cy="48" r="3" fill={BRAND_COLORS.ink} />
            </g>
            <g
              className={styles.eyesHappy}
              stroke={BRAND_COLORS.ink}
              strokeWidth="2.4"
              strokeLinecap="round"
            >
              <path d="M44.5 48.6Q47.5 45 50.5 48.6" />
              <path d="M69.5 48.6Q72.5 45 75.5 48.6" />
            </g>
            <g
              className={styles.eyesSleep}
              stroke={BRAND_COLORS.ink}
              strokeWidth="2.3"
              strokeLinecap="round"
            >
              <path d="M44.5 47.8Q47.5 51 50.5 47.8" />
              <path d="M69.5 47.8Q72.5 51 75.5 47.8" />
            </g>
            <path
              className={styles.mouthCalm}
              d="M55 51Q60 56.5 65 51"
              stroke={BRAND_COLORS.ink}
              strokeWidth="2.3"
              strokeLinecap="round"
            />
            <g className={styles.mouthHappy}>
              <path
                d="M54.2 50.6H65.8A5.8 5.8 0 0 1 54.2 50.6Z"
                fill={BRAND_COLORS.ink}
              />
              <path
                d="M57 54.2Q60 52.2 63 54.2A4.2 4.2 0 0 1 57 54.2Z"
                fill={BRAND_COLORS.orange}
              />
            </g>
            <circle
              className={styles.mouthSurprised}
              cx="60"
              cy="52.5"
              r="2.6"
              fill={BRAND_COLORS.ink}
            />
          </g>
        </g>
      </g>

      {/* Sitting Dangling Jogger Legs & Sneakers */}
      <g className={styles.sittingLegs}>
        <g className={styles.dangleLeftPod}>
          <path
            className={styles.studentDarkShell}
            d="M41.5 141H52.5L51 162H42Z"
            fill={BRAND_COLORS.muted}
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
          <path
            d="M42.5 162H51.5C52 164.5 51.5 167 49.5 167.5H39.5C39 164.5 40.5 162 42.5 162Z"
            fill={BRAND_COLORS.surface}
            stroke={BRAND_COLORS.ink}
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
        </g>
        <g className={styles.dangleRightPod}>
          <path
            className={styles.studentDarkShell}
            d="M67.5 141H78.5L78 162H69Z"
            fill={BRAND_COLORS.muted}
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
          <path
            d="M68.5 162H77.5C79.5 162 81 164.5 80.5 167.5H70.5C68.5 167 68 164.5 68.5 162Z"
            fill={BRAND_COLORS.surface}
            stroke={BRAND_COLORS.ink}
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
        </g>
      </g>

      <g className={`${styles.peekPaws} ${styles.extLimbFill}`}>
        <rect x="33" y="150.5" width="9" height="5.5" rx="2.7" />
        <rect x="78" y="150.5" width="9" height="5.5" rx="2.7" />
      </g>

      <g className={styles.sleepBubbles}>
        <g className={styles.zSmall}>
          <circle
            cx="93"
            cy="36"
            r="6.5"
            fill={BRAND_COLORS.surface}
            stroke={BRAND_COLORS.ink}
            strokeWidth="1.8"
          />
          <path
            d="M90.8 34H95.2L90.8 38.2H95.2"
            stroke={BRAND_COLORS.ink}
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
        <g className={styles.zLarge}>
          <circle
            cx="105"
            cy="21"
            r="8.8"
            fill={BRAND_COLORS.surface}
            stroke={BRAND_COLORS.ink}
            strokeWidth="1.9"
          />
          <path
            d="M101.8 18H108.2L101.8 24H108.2"
            stroke={BRAND_COLORS.ink}
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
      </g>

      <g
        className={styles.celebrateSparks}
        stroke={BRAND_COLORS.surface}
        strokeWidth="2.2"
        strokeLinecap="round"
      >
        <line x1="36" y1="14" x2="31" y2="8" />
        <line x1="60" y1="4" x2="60" y2="-3" stroke={BRAND_COLORS.orange} />
        <line x1="84" y1="14" x2="89" y2="8" />
      </g>
    </svg>
  );
}

/**
 * 3. Pink — The Artist
 * Interlocking white + lilac (`#eea6f2`) `rp` mark wearing a lilac beret and holding a paintbrush.
 */
/**
 * 3. Owl — Toolkit Companion
 * Cute orange-and-white owl with ear tufts, emerald 2-leaf sprout, lime-yellow eye rings,
 * white speckled belly, orange `rp` bandana neckerchief, and yellow-orange feet.
 * Supports idle, waddle walk, spread-wing flutter jump, scholarly book reading with glasses,
 * cheerful wing wave + one-foot hop, sitting, and curled nap poses.
 */
function OwlRig() {
  const owlOrange = BRAND_COLORS.orange;
  const owlOrangeDeep = MASCOT_PALETTE.owlOrangeDeep;
  const beakGold = MASCOT_PALETTE.beakGold;
  const speckleLime = MASCOT_PALETTE.speckleLime;

  return (
    <svg
      className={`${styles.svg} ${styles.owlSvg}`}
      viewBox="0 0 132 124"
      fill="none"
      overflow="visible"
      aria-hidden="true"
      focusable="false"
    >
      <ellipse className={styles.groundShadow} cx="66" cy="115" rx="25" ry="3.4" />

      <g className={styles.stageClipOwl}>
        <g className={`${styles.rigBody} ${styles.owlBodyOrigin}`}>
          {/* Standing / Waddling / Flying / Waving Owl Pose */}
          <g className={styles.owlMainPose}>
            {/* Cute Yellow-Orange 3-Toed Owl Feet */}
            <g className={styles.standingLegs}>
              <g className={`${styles.legLeft} ${styles.owlLegLeftOrigin}`}>
                <path
                  d="M55 98V111M55 111L47 113.5M55 111L52.5 115.5M55 111L60.5 114"
                  stroke={BRAND_COLORS.ink}
                  strokeWidth="4.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d="M55 98V111M55 111L47 113.5M55 111L52.5 115.5M55 111L60.5 114"
                  stroke={beakGold}
                  strokeWidth="2.3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </g>
              <g className={`${styles.legRight} ${styles.owlLegRightOrigin}`}>
                <path
                  d="M77 98V111M77 111L71.5 114M77 111L79.5 115.5M77 111L85 113.5"
                  stroke={BRAND_COLORS.ink}
                  strokeWidth="4.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d="M77 98V111M77 111L71.5 114M77 111L79.5 115.5M77 111L85 113.5"
                  stroke={beakGold}
                  strokeWidth="2.3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </g>
            </g>

            {/* Tucked / Waving Orange Owl Wings */}
            <g className={`${styles.regularArms} ${styles.owlWingsTucked}`}>
              <g className={`${styles.armLeft} ${styles.owlWingLeftOrigin}`}>
                <path
                  d="M36 66C24 72 22 86 28 94C33 97 38 92 40 83Z"
                  fill={owlOrange}
                  stroke={BRAND_COLORS.ink}
                  strokeWidth="2.3"
                  strokeLinejoin="round"
                />
                <path
                  d="M29 80L34 83M28 86L33 88"
                  stroke={BRAND_COLORS.ink}
                  strokeWidth="1.5"
                  strokeLinecap="round"
                />
              </g>
              <g className={`${styles.armRight} ${styles.owlWingRightOrigin}`}>
                <path
                  d="M96 66C108 72 110 86 104 94C99 97 94 92 92 83Z"
                  fill={owlOrange}
                  stroke={BRAND_COLORS.ink}
                  strokeWidth="2.3"
                  strokeLinejoin="round"
                />
                <path
                  d="M103 80L98 83M104 86L99 88"
                  stroke={BRAND_COLORS.ink}
                  strokeWidth="1.5"
                  strokeLinecap="round"
                />
              </g>
            </g>

            {/* Spread Feathered Flying Wings (Pose 2: active on jumping & celebrating!) */}
            <g className={styles.owlWingsSpread}>
              <g className={`${styles.armLeft} ${styles.owlWingLeftOrigin}`}>
                <path
                  d="M38 69C24 56 12 46 6 38C10 47 16 54 22 59C12 57 7 58 4 62C12 68 20 71 29 73C20 74 14 76 11 80C19 84 31 82 40 76Z"
                  fill={BRAND_COLORS.surface}
                  stroke={BRAND_COLORS.ink}
                  strokeWidth="2.1"
                  strokeLinejoin="round"
                />
                <path
                  d="M38 70C27 60 18 52 13 46C18 56 26 65 37 74Z"
                  fill={BRAND_COLORS.lime}
                  stroke={BRAND_COLORS.ink}
                  strokeWidth="1.8"
                  strokeLinejoin="round"
                />
                <path
                  d="M39 71C31 64 24 58 20 54C24 63 31 70 39 76Z"
                  fill={owlOrange}
                  stroke={BRAND_COLORS.ink}
                  strokeWidth="1.9"
                  strokeLinejoin="round"
                />
              </g>
              <g className={`${styles.armRight} ${styles.owlWingRightOrigin}`}>
                <path
                  d="M94 69C108 56 120 46 126 38C122 47 116 54 110 59C120 57 125 58 128 62C120 68 112 71 103 73C112 74 118 76 121 80C113 84 101 82 92 76Z"
                  fill={BRAND_COLORS.surface}
                  stroke={BRAND_COLORS.ink}
                  strokeWidth="2.1"
                  strokeLinejoin="round"
                />
                <path
                  d="M94 70C105 60 114 52 119 46C114 56 106 65 95 74Z"
                  fill={BRAND_COLORS.lime}
                  stroke={BRAND_COLORS.ink}
                  strokeWidth="1.8"
                  strokeLinejoin="round"
                />
                <path
                  d="M93 71C101 64 108 58 112 54C108 63 101 70 93 76Z"
                  fill={owlOrange}
                  stroke={BRAND_COLORS.ink}
                  strokeWidth="1.9"
                  strokeLinejoin="round"
                />
              </g>
            </g>

            {/* Bandana Knot Tails Behind Right Neck */}
            <path
              d="M93 62L103 56C105 59 104 63 98 65L104 69C101 71 96 69 92 65Z"
              fill={owlOrange}
              stroke={BRAND_COLORS.ink}
              strokeWidth="2.1"
              strokeLinejoin="round"
            />

            {/* Plump Orange Owl Outer Body & Ear Tufts */}
            <path
              d="M40 32L35 20L49 25C55 21 77 21 83 25L97 20L92 32C98 42 100 58 96 76C92 94 81 102 66 102C51 102 40 94 36 76C32 58 34 42 40 32Z"
              fill={owlOrange}
              stroke={BRAND_COLORS.ink}
              strokeWidth="2.4"
              strokeLinejoin="round"
            />

            {/* White Plump Speckled Owl Belly */}
            <path
              d="M42 71C42 64 90 64 90 71C90 91 80 100 66 100C52 100 42 91 42 71Z"
              fill={BRAND_COLORS.surface}
              stroke={BRAND_COLORS.ink}
              strokeWidth="1.8"
            />
            {/* Soft Lime-Yellow Belly Feather Speckles */}
            <path
              d="M52 79Q54.5 82.5 57 79M63.5 81Q66 84.5 68.5 81M75 79Q77.5 82.5 80 79M57 88Q59.5 91.5 62 88M70 88Q72.5 91.5 75 88"
              stroke={speckleLime}
              strokeWidth="2"
              strokeLinecap="round"
            />

            {/* White Owl Facial Disc */}
            <path
              d="M38 48C38 35 48 29 59 32L66 36L73 32C84 29 94 35 94 48C94 59 83 65 66 65C49 65 38 59 38 48Z"
              fill={BRAND_COLORS.surface}
              stroke={BRAND_COLORS.ink}
              strokeWidth="2"
              strokeLinejoin="round"
            />

            {/* Emerald 2-Leaf Sprout on Crown */}
            <g className={`${styles.sprout} ${styles.owlSproutOrigin}`}>
              <path
                d="M66 23V14"
                stroke={BRAND_COLORS.ink}
                strokeWidth="2.2"
                strokeLinecap="round"
              />
              <path
                d="M66 16C59.5 16 55.5 11.8 56.5 7.8C60.5 7.2 65 10.6 66 16Z"
                fill={BRAND_COLORS.green}
                stroke={BRAND_COLORS.ink}
                strokeWidth="2"
                strokeLinejoin="round"
              />
              <path
                d="M66 16C67 9.4 72.5 5.4 78.5 6.4C79 12 74 16 66 16Z"
                fill={BRAND_COLORS.green}
                stroke={BRAND_COLORS.ink}
                strokeWidth="2"
                strokeLinejoin="round"
              />
            </g>

            {/* Orange Triangular Bandana Neckerchief + White `rp` Logo */}
            <path
              d="M39 59Q66 68 93 59L89 66L66 80L43 66Z"
              fill={owlOrange}
              stroke={BRAND_COLORS.ink}
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
            <g transform="translate(56.4 61.5) scale(0.0185)">
              <path
                fill={BRAND_COLORS.surface}
                fillRule="evenodd"
                d={brandMark.whitePath}
              />
              <path
                fill={BRAND_COLORS.surface}
                fillRule="evenodd"
                d={brandMark.accentPath}
              />
            </g>

            {/* Owl Face: Lime-Yellow Eye Rings, Big Glossy Eyes & Cute Diamond Beak */}
            <g className={styles.face}>
              <circle cx="52.5" cy="46.5" r="9.5" fill={BRAND_COLORS.lime} />
              <circle cx="79.5" cy="46.5" r="9.5" fill={BRAND_COLORS.lime} />

              <g className={`${styles.eyesOpen} ${styles.owlEyesOrigin}`}>
                <circle cx="52.5" cy="46.5" r="5.6" fill={BRAND_COLORS.ink} />
                <circle cx="79.5" cy="46.5" r="5.6" fill={BRAND_COLORS.ink} />
                <circle cx="50.7" cy="44.7" r="1.9" fill={BRAND_COLORS.surface} />
                <circle cx="77.7" cy="44.7" r="1.9" fill={BRAND_COLORS.surface} />
                <circle cx="54.2" cy="48.2" r="0.85" fill={BRAND_COLORS.surface} />
                <circle cx="81.2" cy="48.2" r="0.85" fill={BRAND_COLORS.surface} />
              </g>
              <g
                className={styles.eyesHappy}
                stroke={BRAND_COLORS.ink}
                strokeWidth="2.4"
                strokeLinecap="round"
              >
                <path d="M47.5 47.5Q52.5 41.2 57.5 47.5" />
                <path d="M74.5 47.5Q79.5 41.2 84.5 47.5" />
              </g>
              <g
                className={styles.eyesSleep}
                stroke={BRAND_COLORS.ink}
                strokeWidth="2.2"
                strokeLinecap="round"
              >
                <path d="M48 46.5Q52.5 50.8 57 46.5" />
                <path d="M75 46.5Q79.5 50.8 84 46.5" />
              </g>

              {/* Cute Gold-Orange Owl Beak */}
              <path
                className={styles.mouthCalm}
                d="M61.5 50.5L66 47L70.5 50.5L66 56Z"
                fill={beakGold}
                stroke={BRAND_COLORS.ink}
                strokeWidth="1.9"
                strokeLinejoin="round"
              />
              <g className={styles.mouthHappy}>
                <path
                  d="M60.5 50.5L66 46.5L71.5 50.5L66 58Z"
                  fill={MASCOT_PALETTE.coralAccent}
                  stroke={BRAND_COLORS.ink}
                  strokeWidth="1.9"
                  strokeLinejoin="round"
                />
                <path
                  d="M60.5 50.5L66 46.5L71.5 50.5Q66 52.5 60.5 50.5Z"
                  fill={beakGold}
                  stroke={BRAND_COLORS.ink}
                  strokeWidth="1.7"
                  strokeLinejoin="round"
                />
              </g>
              <circle
                className={styles.mouthSurprised}
                cx="66"
                cy="52"
                r="3.1"
                fill={beakGold}
                stroke={BRAND_COLORS.ink}
                strokeWidth="1.9"
              />
            </g>
          </g>

          {/* Pose 3: Scholarly Sitting Owl Wearing Round Glasses & Reading Book */}
          <g className={styles.owlReadPose}>
            {/* Sitting Orange Body & Ear Tufts */}
            <path
              d="M36 41L31 30L45 34C52 30 74 30 80 34L94 30L89 41C95 51 96 68 92 86C88 103 78 111 63 111C48 111 37 103 33 86C29 68 31 51 36 41Z"
              fill={owlOrange}
              stroke={BRAND_COLORS.ink}
              strokeWidth="2.3"
              strokeLinejoin="round"
            />
            <path
              d="M35 55C35 43 45 38 56 41L63 44L70 41C81 38 91 43 91 55C91 65 80 71 63 71C46 71 35 65 35 55Z"
              fill={BRAND_COLORS.surface}
              stroke={BRAND_COLORS.ink}
              strokeWidth="2"
              strokeLinejoin="round"
            />
            {/* Emerald Sprout */}
            <path
              d="M63 32V24"
              stroke={BRAND_COLORS.ink}
              strokeWidth="2.1"
              strokeLinecap="round"
            />
            <path
              d="M63 26C57 26 53 22 54 18.5C58 18 62 21 63 26Z"
              fill={BRAND_COLORS.green}
              stroke={BRAND_COLORS.ink}
              strokeWidth="1.9"
            />
            <path
              d="M63 26C64 20 69 16.5 75 17.5C75 22.5 70 26 63 26Z"
              fill={BRAND_COLORS.green}
              stroke={BRAND_COLORS.ink}
              strokeWidth="1.9"
            />
            {/* Lime Eye Rings + Eyes + Scholarly Round Glasses */}
            <circle cx="51" cy="54" r="8.5" fill={BRAND_COLORS.lime} />
            <circle cx="75" cy="54" r="8.5" fill={BRAND_COLORS.lime} />
            <circle cx="52.5" cy="55" r="4.8" fill={BRAND_COLORS.ink} />
            <circle cx="76.5" cy="55" r="4.8" fill={BRAND_COLORS.ink} />
            <circle cx="51" cy="53.5" r="1.5" fill={BRAND_COLORS.surface} />
            <circle cx="75" cy="53.5" r="1.5" fill={BRAND_COLORS.surface} />
            <circle
              cx="51"
              cy="54"
              r="9.2"
              fill="none"
              stroke={BRAND_COLORS.ink}
              strokeWidth="2.2"
            />
            <circle
              cx="75"
              cy="54"
              r="9.2"
              fill="none"
              stroke={BRAND_COLORS.ink}
              strokeWidth="2.2"
            />
            <line
              x1="60.2"
              y1="54"
              x2="65.8"
              y2="54"
              stroke={BRAND_COLORS.ink}
              strokeWidth="2.1"
            />
            <path
              d="M59.5 58L63 55.5L66.5 58L63 62.5Z"
              fill={beakGold}
              stroke={BRAND_COLORS.ink}
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
            {/* Open White Book Held in Front + Floating `rp` Spark */}
            <path
              d="M58 80L86 73L106 80L92 106L66 101Z"
              fill={BRAND_COLORS.surface}
              stroke={BRAND_COLORS.ink}
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
            <line
              x1="86"
              y1="73"
              x2="78"
              y2="103"
              stroke={BRAND_COLORS.ink}
              strokeWidth="1.9"
            />
            {/* Tucked Orange Wing Holding Book & Sitting Feet */}
            <path
              d="M36 74C32 84 44 92 61 92"
              fill={owlOrangeDeep}
              stroke={BRAND_COLORS.ink}
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M52 109L48 115M55 110L54 116M74 109L78 115"
              stroke={beakGold}
              strokeWidth="3"
              strokeLinecap="round"
            />
            <g transform="translate(88 55) scale(0.013)">
              <path fill={BRAND_COLORS.ink} fillRule="evenodd" d={brandMark.whitePath} />
              <path
                fill={BRAND_COLORS.orange}
                fillRule="evenodd"
                d={brandMark.accentPath}
              />
            </g>
          </g>

          {/* Pose 5: Cozy Curled Sleeping Owl */}
          <g className={styles.owlSleepPose}>
            <path
              d="M44 82C58 66 90 68 102 85C106 94 102 109 88 112H40C31 112 27 105 31 97C34 89 38 86 44 82Z"
              fill={owlOrange}
              stroke={BRAND_COLORS.ink}
              strokeWidth="2.3"
              strokeLinejoin="round"
            />
            <path
              d="M66 92C78 88 90 91 93 99C88 107 75 109 65 102Z"
              fill={owlOrangeDeep}
              stroke={BRAND_COLORS.ink}
              strokeWidth="2"
              strokeLinejoin="round"
            />
            {/* White Sleeping Facial Disc + Lime Eye Rings */}
            <path
              d="M32 94C32 85 40 81 49 84L55 87L61 84C70 81 76 87 76 96C76 105 66 110 53 110C40 110 32 104 32 94Z"
              fill={BRAND_COLORS.surface}
              stroke={BRAND_COLORS.ink}
              strokeWidth="2"
              strokeLinejoin="round"
            />
            <circle cx="43" cy="96" r="6.8" fill={BRAND_COLORS.lime} />
            <circle cx="62" cy="96" r="6.8" fill={BRAND_COLORS.lime} />
            <path
              d="M38.5 96.5Q43 100.5 47.5 96.5M57.5 96.5Q62 100.5 66.5 96.5"
              stroke={BRAND_COLORS.ink}
              strokeWidth="2"
              strokeLinecap="round"
            />
            <path
              d="M49 101L52.5 98L56 101L52.5 105Z"
              fill={beakGold}
              stroke={BRAND_COLORS.ink}
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
            {/* Relaxed Emerald Sprout */}
            <path
              d="M52 78V71"
              stroke={BRAND_COLORS.ink}
              strokeWidth="2"
              strokeLinecap="round"
            />
            <path
              d="M52 73C46 73 43 69 44 66C48 66 51 69 52 73Z"
              fill={BRAND_COLORS.green}
              stroke={BRAND_COLORS.ink}
              strokeWidth="1.8"
            />
            <path
              d="M52 73C53 67 58 64 62 66C62 70 58 73 52 73Z"
              fill={BRAND_COLORS.green}
              stroke={BRAND_COLORS.ink}
              strokeWidth="1.8"
            />
          </g>
        </g>
      </g>

      {/* Sitting Dangling Orange Bird Feet */}
      <g className={styles.sittingLegs}>
        <g className={styles.dangleLeftOwl}>
          <path
            d="M56 108C54 114 54.5 119 56.5 123M56.5 123L52 125M56.5 123L61 125"
            stroke={beakGold}
            strokeWidth="3.2"
            strokeLinecap="round"
          />
        </g>
        <g className={styles.dangleRightOwl}>
          <path
            d="M76 108C78 114 77.5 119 75.5 123M75.5 123L71 125M75.5 123L80 125"
            stroke={beakGold}
            strokeWidth="3.2"
            strokeLinecap="round"
          />
        </g>
      </g>

      <g
        className={styles.peekPaws}
        fill={beakGold}
        stroke={BRAND_COLORS.ink}
        strokeWidth="1.6"
      >
        <rect x="33" y="108" width="9.5" height="5.5" rx="2.7" />
        <rect x="89.5" y="108" width="9.5" height="5.5" rx="2.7" />
      </g>

      <g className={styles.sleepBubbles}>
        <g className={styles.zSmall}>
          <circle
            cx="104"
            cy="56"
            r="6"
            fill={BRAND_COLORS.surface}
            stroke={BRAND_COLORS.ink}
            strokeWidth="1.8"
          />
          <path
            d="M101.8 54H106.2L101.8 58.2H106.2"
            stroke={BRAND_COLORS.ink}
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
        <g className={styles.zLarge}>
          <circle
            cx="115"
            cy="41"
            r="8.2"
            fill={BRAND_COLORS.surface}
            stroke={BRAND_COLORS.ink}
            strokeWidth="1.9"
          />
          <path
            d="M111.8 38H118.2L111.8 44H118.2"
            stroke={BRAND_COLORS.ink}
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
      </g>

      <g
        className={styles.celebrateSparks}
        stroke={BRAND_COLORS.ink}
        strokeWidth="2.2"
        strokeLinecap="round"
      >
        <line x1="42" y1="14" x2="37" y2="8" stroke={BRAND_COLORS.orange} />
        <line x1="66" y1="4" x2="66" y2="-3" stroke={BRAND_COLORS.green} />
        <line x1="90" y1="14" x2="95" y2="8" stroke={BRAND_COLORS.orange} />
      </g>
    </svg>
  );
}

/**
 * 4. Lime — The Student (Mahasiswa)
 * Rounded lime body (`#f6fa70`) with emerald primary sprout, round glasses,
 * sleek charcoal-and-cream college varsity jacket over a black `rp` tee,
 * dark backpack, cuffed charcoal jeans, black-and-white canvas sneakers,
 * and a `RAMU` spiral notebook.
 */
function LimeThinkerRig() {
  const jacketFill = MASCOT_PALETTE.jacketFill;
  const varsitySleeve = MASCOT_PALETTE.varsitySleeve;
  const backpackFill = MASCOT_PALETTE.backpackFill;
  const backpackPocket = MASCOT_PALETTE.backpackPocket;
  const pantsFill = MASCOT_PALETTE.pantsFill;
  const cuffFill = MASCOT_PALETTE.cuffFill;
  const notebookCover = MASCOT_PALETTE.notebookCover;

  return (
    <svg
      className={`${styles.svg} ${styles.limeSvg}`}
      viewBox="0 0 132 136"
      fill="none"
      overflow="visible"
      aria-hidden="true"
      focusable="false"
    >
      <ellipse className={styles.groundShadow} cx="66" cy="128" rx="28" ry="3.4" />

      <g className={styles.stageClipLime}>
        <g className={`${styles.rigBody} ${styles.limeBodyOrigin}`}>
          {/* Sleek Charcoal Student Backpack (behind body) */}
          <g>
            <path
              className={styles.studentDarkShell}
              d="M24 56C16.5 56 13 62 13 72V91C13 95 17 98 24 98H30V56Z"
              fill={backpackFill}
              strokeWidth="2.3"
              strokeLinejoin="round"
            />
            <path
              className={styles.studentDarkShell}
              d="M21 56V52C21 49.5 26 49.5 26 52V56"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
            <path
              className={styles.studentDarkShell}
              d="M13 78H23V93H16C14 93 13 91 13 89Z"
              fill={backpackPocket}
              strokeWidth="1.9"
              strokeLinejoin="round"
            />
          </g>

          {/* Tapered Cuffed Jeans & Classic Black-and-White Sneakers */}
          <g className={styles.standingLegs}>
            <g className={`${styles.legLeft} ${styles.limeLegLeftOrigin}`}>
              <path
                className={styles.studentDarkShell}
                d="M42 103H57L56 120H42Z"
                fill={pantsFill}
                strokeWidth="2.3"
                strokeLinejoin="round"
              />
              {/* Rolled Pant Cuff */}
              <rect
                className={styles.studentDarkShell}
                x="41"
                y="118"
                width="16"
                height="4.4"
                rx="1.5"
                fill={cuffFill}
                strokeWidth="1.9"
              />
              {/* Classic Black & White Canvas Sneaker */}
              <path
                className={styles.studentDarkShell}
                d="M39 122.5H56C58.5 122.5 59.5 127.8 56.5 128.5H37C34.8 128.5 35.5 122.5 39 122.5Z"
                fill={BRAND_COLORS.ink}
                strokeWidth="1.9"
                strokeLinejoin="round"
              />
              <path
                d="M37 126.6H57.5"
                stroke={BRAND_COLORS.surface}
                strokeWidth="2"
                strokeLinecap="round"
              />
              <path
                d="M37.5 124.5C39.5 123 42.5 123.5 43.5 126H37Z"
                fill={BRAND_COLORS.surface}
              />
            </g>

            <g className={`${styles.legRight} ${styles.limeLegRightOrigin}`}>
              <path
                className={styles.studentDarkShell}
                d="M75 103H90L90 120H76Z"
                fill={pantsFill}
                strokeWidth="2.3"
                strokeLinejoin="round"
              />
              {/* Rolled Pant Cuff */}
              <rect
                className={styles.studentDarkShell}
                x="75"
                y="118"
                width="16"
                height="4.4"
                rx="1.5"
                fill={cuffFill}
                strokeWidth="1.9"
              />
              {/* Classic Black & White Canvas Sneaker */}
              <path
                className={styles.studentDarkShell}
                d="M76 122.5H93C96.5 122.5 97.2 128.5 95 128.5H75.5C72.5 127.8 73.5 122.5 76 122.5Z"
                fill={BRAND_COLORS.ink}
                strokeWidth="1.9"
                strokeLinejoin="round"
              />
              <path
                d="M74.5 126.6H95"
                stroke={BRAND_COLORS.surface}
                strokeWidth="2"
                strokeLinecap="round"
              />
              <path
                d="M94.5 124.5C92.5 123 89.5 123.5 88.5 126H95Z"
                fill={BRAND_COLORS.surface}
              />
            </g>
          </g>

          {/* Emerald Primary Sprout on Head */}
          <g className={`${styles.sprout} ${styles.limeSproutOrigin}`}>
            <path
              className={styles.extLimbStroke}
              d="M66 24V14.5"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
            <path
              d="M66 16C59.2 16 54.2 11.4 55.2 7C59.8 6.2 64.8 10.2 66 16Z"
              fill={BRAND_COLORS.green}
              stroke={BRAND_COLORS.ink}
              strokeWidth="2.3"
              strokeLinejoin="round"
            />
            <path
              d="M66 16C67 8 73.5 3 80.5 4.2C81 10.6 75 16 66 16Z"
              fill={BRAND_COLORS.green}
              stroke={BRAND_COLORS.ink}
              strokeWidth="2.3"
              strokeLinejoin="round"
            />
          </g>

          {/* Rounded Lime Student Head & Body */}
          <rect
            x="24"
            y="24"
            width="84"
            height="82"
            rx="33"
            fill={BRAND_COLORS.lime}
            stroke={BRAND_COLORS.ink}
            strokeWidth="2.8"
          />

          {/* Charcoal Jeans Waist / Hips Base */}
          <path
            className={styles.studentDarkShell}
            d="M27 94Q66 100 105 94L98 108H34Z"
            fill={pantsFill}
            strokeWidth="2.4"
            strokeLinejoin="round"
          />

          {/* Inner White `rp` Tee */}
          <path
            d="M42 64Q66 70 90 64V99Q66 102 42 99Z"
            fill={BRAND_COLORS.surface}
            stroke={BRAND_COLORS.ink}
            strokeWidth="1.4"
          />
          <g transform="translate(49.5 64) scale(0.032)" strokeLinejoin="round">
            <path fill={BRAND_COLORS.ink} fillRule="evenodd" d={brandMark.whitePath} />
            <path
              fill={BRAND_COLORS.orange}
              fillRule="evenodd"
              d={brandMark.accentPath}
            />
          </g>

          {/* Open Charcoal Varsity Jacket with Crisp Cream Trim & `rp` Patch */}
          <path
            className={styles.studentDarkShell}
            d="M24 63L47 67V99L26 96C23 86 22.5 74 24 63Z"
            fill={jacketFill}
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <path
            className={styles.studentDarkShell}
            d="M108 63L85 67V99L106 96C109 86 109.5 74 108 63Z"
            fill={jacketFill}
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          {/* Varsity Ribbed Collar & Hem Trim */}
          <path
            d="M26 62L47 66.5L45 71L25 66Z"
            fill={varsitySleeve}
            stroke={BRAND_COLORS.ink}
            strokeWidth="1.9"
            strokeLinejoin="round"
          />
          <path
            d="M106 62L85 66.5L87 71L107 66Z"
            fill={varsitySleeve}
            stroke={BRAND_COLORS.ink}
            strokeWidth="1.9"
            strokeLinejoin="round"
          />
          <path
            d="M26 95L46 98M86 98L106 95"
            stroke={varsitySleeve}
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          {/* Subtle Jacket Snaps & Pocket */}
          <circle cx="44" cy="79" r="1.2" fill={varsitySleeve} />
          <circle cx="44" cy="86.5" r="1.2" fill={varsitySleeve} />
          <line
            x1="91"
            y1="87"
            x2="100"
            y2="83"
            stroke={varsitySleeve}
            strokeOpacity="0.65"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
          {/* Small White+Orange `rp` Varsity Chest Patch */}
          <g transform="translate(86 68) scale(0.021)" strokeLinejoin="round">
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

          {/* Jacket Sleeves, Lime Mitten Hands & RAMU Spiral Notebook */}
          <g className={styles.regularArms}>
            <g className={`${styles.armLeft} ${styles.limeArmLeftOrigin}`}>
              {/* RAMU Spiral Notebook tucked under arm */}
              <g>
                <rect
                  x="13"
                  y="76"
                  width="22"
                  height="27"
                  rx="2.5"
                  transform="rotate(-10 24 89.5)"
                  fill={notebookCover}
                  stroke={BRAND_COLORS.ink}
                  strokeWidth="2.2"
                />
                <rect
                  x="17"
                  y="81"
                  width="14.5"
                  height="6"
                  rx="1"
                  transform="rotate(-10 24 84)"
                  fill={BRAND_COLORS.surface}
                  stroke={BRAND_COLORS.ink}
                  strokeWidth="1.2"
                />
                <text
                  x="24.2"
                  y="85.4"
                  textAnchor="middle"
                  transform="rotate(-10 24 84)"
                  fill={BRAND_COLORS.ink}
                  fontSize="4.6"
                  fontWeight="900"
                  fontFamily="sans-serif"
                  letterSpacing="0.2"
                >
                  RAMU
                </text>
                <line
                  x1="12"
                  y1="80"
                  x2="15"
                  y2="79.5"
                  stroke={BRAND_COLORS.ink}
                  strokeWidth="1.7"
                  strokeLinecap="round"
                />
                <line
                  x1="13"
                  y1="85"
                  x2="16"
                  y2="84.5"
                  stroke={BRAND_COLORS.ink}
                  strokeWidth="1.7"
                  strokeLinecap="round"
                />
                <line
                  x1="14"
                  y1="90"
                  x2="17"
                  y2="89.5"
                  stroke={BRAND_COLORS.ink}
                  strokeWidth="1.7"
                  strokeLinecap="round"
                />
                <line
                  x1="15"
                  y1="95"
                  x2="18"
                  y2="94.5"
                  stroke={BRAND_COLORS.ink}
                  strokeWidth="1.7"
                  strokeLinecap="round"
                />
              </g>
              {/* Left Cream Varsity Sleeve + Lime Hand */}
              <path
                d="M24 70C15 77 15 86 24 91"
                stroke={BRAND_COLORS.ink}
                strokeWidth="9.5"
                strokeLinecap="round"
              />
              <path
                d="M24 70C15 77 15 86 24 91"
                stroke={varsitySleeve}
                strokeWidth="5.4"
                strokeLinecap="round"
              />
              <circle
                cx="26"
                cy="91.5"
                r="4.2"
                fill={BRAND_COLORS.lime}
                stroke={BRAND_COLORS.ink}
                strokeWidth="2.1"
              />
            </g>

            <g className={`${styles.armRight} ${styles.limeArmRightOrigin}`}>
              {/* Right Cream Varsity Sleeve + Cute Lime Mitten Hand */}
              <path
                d="M108 70C117 76 118 85 113 92"
                stroke={BRAND_COLORS.ink}
                strokeWidth="9.5"
                strokeLinecap="round"
              />
              <path
                d="M108 70C117 76 118 85 113 92"
                stroke={varsitySleeve}
                strokeWidth="5.4"
                strokeLinecap="round"
              />
              <path
                d="M109 92C109 89 115 89 116 93C117 97 111 99 108 95.5Z"
                fill={BRAND_COLORS.lime}
                stroke={BRAND_COLORS.ink}
                strokeWidth="2.1"
                strokeLinejoin="round"
              />
              {/* Magnifying Glass Prop (thinker-magnify) */}
              <g className={styles.thinkerMagnifierGroup}>
                <line
                  x1="115"
                  y1="92"
                  x2="126"
                  y2="83"
                  stroke={BRAND_COLORS.ink}
                  strokeWidth="2.6"
                  strokeLinecap="round"
                />
                <circle
                  cx="131"
                  cy="78"
                  r="7"
                  fill={BRAND_COLORS.surface}
                  fillOpacity="0.65"
                  stroke={BRAND_COLORS.ink}
                  strokeWidth="2.3"
                />
              </g>
              {/* Science Flask Prop (thinker-experiment) */}
              <g className={styles.thinkerFlaskGroup}>
                <path
                  d="M119 77V83L125 94H111L117 83V77Z"
                  fill={BRAND_COLORS.surface}
                  stroke={BRAND_COLORS.ink}
                  strokeWidth="2"
                  strokeLinejoin="round"
                />
                <path d="M113.5 90H122.5L124 93.2H112Z" fill={BRAND_COLORS.green} />
                <circle
                  cx="118"
                  cy="72.5"
                  r="1.8"
                  fill={BRAND_COLORS.lime}
                  stroke={BRAND_COLORS.ink}
                  strokeWidth="1.3"
                />
                <circle cx="121" cy="68.5" r="1.4" fill={BRAND_COLORS.green} />
              </g>
            </g>
          </g>

          {/* Open Study Book / RAMU Notebook (shown in reading/writing/sitting states) */}
          <g className={styles.thinkerBookGroup}>
            <path
              d="M25 71C24 84 31 91 41 91M107 71C108 84 101 91 91 91"
              stroke={BRAND_COLORS.ink}
              strokeWidth="8.5"
              strokeLinecap="round"
            />
            <path
              d="M25 71C24 84 31 91 41 91M107 71C108 84 101 91 91 91"
              stroke={varsitySleeve}
              strokeWidth="4.8"
              strokeLinecap="round"
            />
            <circle
              cx="41"
              cy="91"
              r="3.8"
              fill={BRAND_COLORS.lime}
              stroke={BRAND_COLORS.ink}
              strokeWidth="2"
            />
            <circle
              cx="91"
              cy="91"
              r="3.8"
              fill={BRAND_COLORS.lime}
              stroke={BRAND_COLORS.ink}
              strokeWidth="2"
            />
            <path
              d="M41 72L66 77L91 72V99L66 104L41 99Z"
              fill={BRAND_COLORS.surface}
              stroke={BRAND_COLORS.ink}
              strokeWidth="2.3"
              strokeLinejoin="round"
            />
            <line
              x1="66"
              y1="77"
              x2="66"
              y2="104"
              stroke={BRAND_COLORS.ink}
              strokeWidth="2"
            />
            <line
              x1="46"
              y1="80"
              x2="61"
              y2="83"
              stroke={BRAND_COLORS.ink}
              strokeWidth="1.5"
              strokeLinecap="round"
            />
            <line
              x1="46"
              y1="86"
              x2="61"
              y2="89"
              stroke={BRAND_COLORS.ink}
              strokeWidth="1.5"
              strokeLinecap="round"
            />
            <circle
              cx="77"
              cy="87"
              r="4.5"
              stroke={BRAND_COLORS.ink}
              strokeWidth="1.6"
              fill="none"
            />
            <circle
              cx="82.5"
              cy="87"
              r="4.5"
              stroke={BRAND_COLORS.orange}
              strokeWidth="1.6"
              fill="none"
            />
            {/* Animated Turning Book Page (thinker-turn-page) */}
            <path
              className={styles.thinkerPageFlip}
              d="M66 77C74 71 84 72 88 78V98C82 94 74 96 66 104Z"
              fill={BRAND_COLORS.surface}
              stroke={BRAND_COLORS.ink}
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
            {/* Writing Pencil/Stylus (thinker-write) */}
            <g className={styles.thinkerQuill}>
              <path
                d="M78 82L88 73"
                stroke={BRAND_COLORS.orange}
                strokeWidth="2.4"
                strokeLinecap="round"
              />
              <circle cx="77.5" cy="82.5" r="1.4" fill={BRAND_COLORS.ink} />
            </g>
          </g>

          {/* Floating Math Thought Glyphs (thinker-ponder) */}
          <g className={styles.thinkerMathMarks}>
            <circle
              cx="111"
              cy="28"
              r="6"
              fill={BRAND_COLORS.surface}
              stroke={BRAND_COLORS.ink}
              strokeWidth="1.7"
            />
            <path
              d="M108.5 28H113.5M111 25.5V30.5"
              stroke={BRAND_COLORS.ink}
              strokeWidth="1.6"
              strokeLinecap="round"
            />
            <circle
              cx="118"
              cy="14"
              r="4"
              fill={BRAND_COLORS.green}
              stroke={BRAND_COLORS.ink}
              strokeWidth="1.6"
            />
          </g>

          {/* Eureka Lightbulb Pop (thinker-eureka) */}
          <g className={styles.thinkerEurekaGroup}>
            <circle
              cx="66"
              cy="3"
              r="6.2"
              fill={BRAND_COLORS.lime}
              stroke={BRAND_COLORS.ink}
              strokeWidth="2"
            />
            <line
              x1="66"
              y1="-7"
              x2="66"
              y2="-10"
              stroke={BRAND_COLORS.orange}
              strokeWidth="2"
              strokeLinecap="round"
            />
            <line
              x1="56"
              y1="-2"
              x2="53.5"
              y2="-4"
              stroke={BRAND_COLORS.ink}
              strokeWidth="1.8"
              strokeLinecap="round"
            />
            <line
              x1="76"
              y1="-2"
              x2="78.5"
              y2="-4"
              stroke={BRAND_COLORS.ink}
              strokeWidth="1.8"
              strokeLinecap="round"
            />
          </g>

          {/* Round Glasses + Gaze-Tracking Student Face */}
          <g className={styles.face}>
            <g stroke={BRAND_COLORS.ink} strokeWidth="2.3">
              <line x1="25" y1="46.5" x2="43" y2="49" strokeLinecap="round" />
              <line x1="89" y1="49" x2="107" y2="46.5" strokeLinecap="round" />
              <circle cx="53" cy="49.5" r="10.2" fill="none" />
              <circle cx="79" cy="49.5" r="10.2" fill="none" />
              <path d="M63 49Q66 47.2 69 49" strokeLinecap="round" />
            </g>
            {/* Glasses Adjustment Shine */}
            <g className={styles.thinkerGlassesGlint}>
              <line
                x1="48"
                y1="45"
                x2="52"
                y2="50"
                stroke={BRAND_COLORS.surface}
                strokeWidth="2.2"
                strokeLinecap="round"
              />
              <line
                x1="74"
                y1="45"
                x2="78"
                y2="50"
                stroke={BRAND_COLORS.surface}
                strokeWidth="2.2"
                strokeLinecap="round"
              />
            </g>
            <g className={`${styles.eyesOpen} ${styles.limeEyesOrigin}`}>
              <ellipse cx="53" cy="49.5" rx="2.4" ry="3.3" fill={BRAND_COLORS.ink} />
              <ellipse cx="79" cy="49.5" rx="2.4" ry="3.3" fill={BRAND_COLORS.ink} />
            </g>
            <g
              className={styles.eyesHappy}
              stroke={BRAND_COLORS.ink}
              strokeWidth="2.2"
              strokeLinecap="round"
            >
              <path d="M50.2 50Q53 46.8 55.8 50" />
              <path d="M76.2 50Q79 46.8 81.8 50" />
            </g>
            <g
              className={styles.eyesSleep}
              stroke={BRAND_COLORS.ink}
              strokeWidth="2.1"
              strokeLinecap="round"
            >
              <path d="M50.2 49.5Q53 52.5 55.8 49.5" />
              <path d="M76.2 49.5Q79 52.5 81.8 49.5" />
            </g>
            <path
              className={styles.mouthCalm}
              d="M63 54.8Q66 57.5 69 54.8"
              stroke={BRAND_COLORS.ink}
              strokeWidth="2.1"
              strokeLinecap="round"
            />
            <path
              className={styles.mouthHappy}
              d="M62.4 54.4H69.6A3.6 3.6 0 0 1 62.4 54.4Z"
              fill={BRAND_COLORS.ink}
            />
            <circle
              className={styles.mouthSurprised}
              cx="66"
              cy="55.5"
              r="2.4"
              fill={BRAND_COLORS.ink}
            />
          </g>
        </g>
      </g>

      {/* Sitting Dangling Student Legs (charcoal jeans + rolled cuffs + B&W sneakers) */}
      <g className={styles.sittingLegs}>
        <g className={styles.dangleLeftLime}>
          <path
            className={styles.studentDarkShell}
            d="M48 124H57L55 137H47Z"
            fill={pantsFill}
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
          <rect
            className={styles.studentDarkShell}
            x="46.5"
            y="135"
            width="9.5"
            height="3.2"
            rx="1.2"
            fill={cuffFill}
            strokeWidth="1.6"
          />
          <ellipse
            className={styles.studentDarkShell}
            cx="49"
            cy="141"
            rx="5.2"
            ry="2.6"
            fill={BRAND_COLORS.ink}
            strokeWidth="1.5"
          />
          <line
            x1="45"
            y1="142.2"
            x2="53"
            y2="142.2"
            stroke={BRAND_COLORS.surface}
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </g>
        <g className={styles.dangleRightLime}>
          <path
            className={styles.studentDarkShell}
            d="M75 124H84L85 137H77Z"
            fill={pantsFill}
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
          <rect
            className={styles.studentDarkShell}
            x="76"
            y="135"
            width="9.5"
            height="3.2"
            rx="1.2"
            fill={cuffFill}
            strokeWidth="1.6"
          />
          <ellipse
            className={styles.studentDarkShell}
            cx="83"
            cy="141"
            rx="5.2"
            ry="2.6"
            fill={BRAND_COLORS.ink}
            strokeWidth="1.5"
          />
          <line
            x1="79"
            y1="142.2"
            x2="87"
            y2="142.2"
            stroke={BRAND_COLORS.surface}
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </g>
      </g>

      <g className={`${styles.peekPaws} ${styles.extLimbFill}`}>
        <rect x="34" y="124.5" width="9.5" height="5.5" rx="2.7" />
        <rect x="88.5" y="124.5" width="9.5" height="5.5" rx="2.7" />
      </g>

      <g className={styles.sleepBubbles}>
        <g className={styles.zSmall}>
          <circle
            cx="105"
            cy="28"
            r="6.2"
            fill={BRAND_COLORS.surface}
            stroke={BRAND_COLORS.ink}
            strokeWidth="1.8"
          />
          <path
            d="M102.8 26H107.2L102.8 30.2H107.2"
            stroke={BRAND_COLORS.ink}
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
        <g className={styles.zLarge}>
          <circle
            cx="116"
            cy="13"
            r="8.5"
            fill={BRAND_COLORS.surface}
            stroke={BRAND_COLORS.ink}
            strokeWidth="1.9"
          />
          <path
            d="M112.8 10H119.2L112.8 16H119.2"
            stroke={BRAND_COLORS.ink}
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
      </g>

      <g
        className={styles.celebrateSparks}
        stroke={BRAND_COLORS.ink}
        strokeWidth="2.2"
        strokeLinecap="round"
      >
        <line x1="40" y1="12" x2="35" y2="6" />
        <line x1="66" y1="2" x2="66" y2="-4" stroke={BRAND_COLORS.orange} />
        <line x1="92" y1="12" x2="97" y2="6" />
      </g>
    </svg>
  );
}

/**
 * 5. Black — The Hacker
 * Dark hoodie character with cyber lime visor, white+orange `rp` emblem, lime sprout,
 * coding laptop, coffee mug, and holographic `rp` cube.
 */
/**
 * 5. Black — The Hacker
 * Dark techwear hoodie with emerald lining & seams, lime drawstrings & sleeve stripes,
 * glowing yellow-lime cyber visor, emerald 2-leaf sprout, `rp` chest mark, and white
 * Ramupod-branded laptop for hacking the Hero switcher.
 */
function BlackHackerRig() {
  return (
    <svg
      className={`${styles.svg} ${styles.hackerSvg}`}
      viewBox="0 0 132 148"
      fill="none"
      overflow="visible"
      aria-hidden="true"
      focusable="false"
    >
      <ellipse className={styles.groundShadow} cx="66" cy="138" rx="25" ry="3.4" />

      <g className={styles.stageClipHacker}>
        <g className={`${styles.rigBody} ${styles.hackerBodyOrigin}`}>
          {/* Standing / Walking / Jumping Legs — Black Techwear Pants + Emerald Seams & Sneakers */}
          <g className={styles.standingLegs}>
            <g className={`${styles.legLeft} ${styles.hackerLegLeftOrigin}`}>
              <path
                d="M46 112L48 132H58L58 112Z"
                fill={MASCOT_PALETTE.darkInk1a}
                stroke={BRAND_COLORS.ink}
                strokeWidth="2.1"
                strokeLinejoin="round"
              />
              <path
                d="M48 114L49.5 130"
                stroke={BRAND_COLORS.green}
                strokeWidth="1.4"
                strokeLinecap="round"
              />
              {/* Black Sneaker + Lime Sole & Laces */}
              <path
                d="M43 132C41 132 39 134 39 137H59V132Z"
                fill={MASCOT_PALETTE.darkInk1a}
                stroke={BRAND_COLORS.ink}
                strokeWidth="1.9"
                strokeLinejoin="round"
              />
              <line
                x1="40"
                y1="137"
                x2="58"
                y2="137"
                stroke={BRAND_COLORS.lime}
                strokeWidth="2.1"
                strokeLinecap="round"
              />
              <path
                d="M44 134H48M44 135.5H48"
                stroke={BRAND_COLORS.surface}
                strokeWidth="1.1"
                strokeLinecap="round"
              />
            </g>
            <g className={`${styles.legRight} ${styles.hackerLegRightOrigin}`}>
              <path
                d="M74 112L74 132H84L86 112Z"
                fill={MASCOT_PALETTE.darkInk1a}
                stroke={BRAND_COLORS.ink}
                strokeWidth="2.1"
                strokeLinejoin="round"
              />
              <path
                d="M84 114L82.5 130"
                stroke={BRAND_COLORS.green}
                strokeWidth="1.4"
                strokeLinecap="round"
              />
              <path
                d="M73 132V137H93C93 134 91 132 89 132Z"
                fill={MASCOT_PALETTE.darkInk1a}
                stroke={BRAND_COLORS.ink}
                strokeWidth="1.9"
                strokeLinejoin="round"
              />
              <line
                x1="74"
                y1="137"
                x2="92"
                y2="137"
                stroke={BRAND_COLORS.lime}
                strokeWidth="2.1"
                strokeLinecap="round"
              />
              <path
                d="M84 134H88M84 135.5H88"
                stroke={BRAND_COLORS.surface}
                strokeWidth="1.1"
                strokeLinecap="round"
              />
            </g>
          </g>

          {/* Hoodie Sleeves with Emerald Accent & Lime Stripe */}
          <g className={styles.regularArms}>
            <g className={`${styles.armLeft} ${styles.hackerArmLeftOrigin}`}>
              <path
                d="M32 69C21 75 18 89 24 98L33 100"
                stroke={BRAND_COLORS.ink}
                strokeWidth="9.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M32 69C26 73 22 79 21 84"
                stroke={BRAND_COLORS.green}
                strokeWidth="4.2"
                strokeLinecap="round"
              />
              <path
                d="M27 72C19 79 18 90 24 97"
                stroke={BRAND_COLORS.lime}
                strokeWidth="1.7"
                strokeLinecap="round"
              />
              <circle
                cx="31"
                cy="99.5"
                r="4.2"
                fill={MASCOT_PALETTE.darkInk23}
                stroke={BRAND_COLORS.ink}
                strokeWidth="1.5"
              />
            </g>

            <g className={`${styles.armRight} ${styles.hackerArmRightOrigin}`}>
              <path
                d="M100 69C111 75 114 89 108 98L99 100"
                stroke={BRAND_COLORS.ink}
                strokeWidth="9.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M100 69C106 73 110 79 111 84"
                stroke={BRAND_COLORS.green}
                strokeWidth="4.2"
                strokeLinecap="round"
              />
              <path
                d="M105 72C113 79 114 90 108 97"
                stroke={BRAND_COLORS.lime}
                strokeWidth="1.7"
                strokeLinecap="round"
              />
              <circle
                cx="101"
                cy="99.5"
                r="4.2"
                fill={MASCOT_PALETTE.darkInk23}
                stroke={BRAND_COLORS.ink}
                strokeWidth="1.5"
              />
              {/* Warm Coffee Mug (hacker-coffee) */}
              <g className={styles.hackerCoffeeGroup}>
                <rect
                  x="96"
                  y="79"
                  width="13"
                  height="15"
                  rx="2.5"
                  fill={BRAND_COLORS.surface}
                  stroke={BRAND_COLORS.ink}
                  strokeWidth="2"
                />
                <path
                  d="M109 82.5C113 82.5 113 89.5 109 89.5"
                  stroke={BRAND_COLORS.ink}
                  strokeWidth="2"
                  fill="none"
                />
                <path
                  className={styles.hackerSteam}
                  d="M100.5 75C99.5 72 102 70 100.5 67M105 75C104 72 106.5 70 105 67"
                  stroke={BRAND_COLORS.lime}
                  strokeWidth="1.7"
                  strokeLinecap="round"
                />
              </g>
            </g>
          </g>

          {/* Outer Black Techwear Hoodie + Emerald Hood Rim & Kangaroo Pocket Trim */}
          <path
            className={styles.hackerHoodShell}
            d="M27 65C27 30 43 16 66 16C89 16 105 30 105 65L103 107C103 114 89 117 66 117C43 117 29 114 29 107Z"
            fill={MASCOT_PALETTE.darkInk1e}
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <path
            d="M36 53C36 28 49 19 66 19C83 19 96 28 96 53C96 64 83 70 66 70C49 70 36 64 36 53Z"
            fill={MASCOT_PALETTE.darkInk0d}
            stroke={BRAND_COLORS.green}
            strokeWidth="2.1"
          />
          {/* Subtle Glossy Visor/Mask Reflection Inside Hood */}
          <path
            d="M42 40C43 32 48 26 55 24"
            stroke={BRAND_COLORS.surface}
            strokeOpacity="0.28"
            strokeWidth="2.1"
            strokeLinecap="round"
          />
          {/* Kangaroo Pocket & Waist Trim */}
          <path
            d="M40 112L46 95H86L92 112"
            stroke={BRAND_COLORS.green}
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
          <path
            d="M30 110Q66 115 102 110"
            stroke={BRAND_COLORS.surface}
            strokeOpacity="0.2"
            strokeWidth="1.6"
            strokeLinecap="round"
          />

          {/* Signature Emerald 2-Leaf Sprout on Top of Hood */}
          <g className={`${styles.sprout} ${styles.hackerSproutOrigin}`}>
            <path
              d="M66 19V11"
              stroke={BRAND_COLORS.ink}
              strokeWidth="2.2"
              strokeLinecap="round"
            />
            <path
              d="M66 13C59.5 13 55 8.5 56 4.2C60.5 3.5 65 7.2 66 13Z"
              fill={BRAND_COLORS.green}
              stroke={BRAND_COLORS.ink}
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
            <path
              d="M66 13C67 6 73 2 79 3C79.5 9 74 13 66 13Z"
              fill={BRAND_COLORS.green}
              stroke={BRAND_COLORS.ink}
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
          </g>

          {/* Lime Hoodie Drawstrings + Right-Chest Ramupod `rp` Logo */}
          <line
            x1="58"
            y1="72"
            x2="58"
            y2="83"
            stroke={BRAND_COLORS.lime}
            strokeWidth="2"
            strokeLinecap="round"
          />
          <line
            x1="74"
            y1="72"
            x2="74"
            y2="83"
            stroke={BRAND_COLORS.lime}
            strokeWidth="2"
            strokeLinecap="round"
          />
          <g transform="translate(76 72) scale(0.022)" strokeLinejoin="round">
            <path
              fill={BRAND_COLORS.surface}
              fillRule="evenodd"
              d={brandMark.whitePath}
            />
            <path fill={BRAND_COLORS.green} fillRule="evenodd" d={brandMark.accentPath} />
          </g>

          {/* Cyber Lime Visor + Yellow Eyes & Cute White Smile */}
          <g className={styles.face}>
            <path
              d="M41 37H91V48C91 50.8 88.5 52.5 85.5 52.5H72L66 48.2L60 52.5H46.5C43.5 52.5 41 50.8 41 48Z"
              fill={BRAND_COLORS.lime}
              fillOpacity="0.16"
              stroke={BRAND_COLORS.lime}
              strokeOpacity="0.38"
              strokeWidth="5"
              strokeLinejoin="round"
            />
            <path
              d="M41 37H91V48C91 50.8 88.5 52.5 85.5 52.5H72L66 48.2L60 52.5H46.5C43.5 52.5 41 50.8 41 48Z"
              fill={BRAND_COLORS.lime}
              fillOpacity="0.18"
              stroke={BRAND_COLORS.lime}
              strokeWidth="2.3"
              strokeLinejoin="round"
            />
            <line
              x1="37"
              y1="41"
              x2="41"
              y2="41"
              stroke={BRAND_COLORS.lime}
              strokeWidth="2.1"
              strokeLinecap="round"
            />
            <line
              x1="91"
              y1="41"
              x2="95"
              y2="41"
              stroke={BRAND_COLORS.lime}
              strokeWidth="2.1"
              strokeLinecap="round"
            />
            <g className={`${styles.eyesOpen} ${styles.hackerEyesOrigin}`}>
              <rect
                x="51"
                y="42"
                width="4.4"
                height="5.6"
                rx="2.2"
                fill={BRAND_COLORS.lime}
              />
              <rect
                x="76.6"
                y="42"
                width="4.4"
                height="5.6"
                rx="2.2"
                fill={BRAND_COLORS.lime}
              />
            </g>
            <g
              className={styles.eyesHappy}
              stroke={BRAND_COLORS.lime}
              strokeWidth="2.2"
              strokeLinecap="round"
            >
              <path d="M50 45Q53 41.5 56 45" />
              <path d="M76 45Q79 41.5 82 45" />
            </g>
            <g
              className={styles.eyesSleep}
              stroke={BRAND_COLORS.lime}
              strokeWidth="2.1"
              strokeLinecap="round"
            >
              <path d="M50 44.5Q53 47.5 56 44.5" />
              <path d="M76 44.5Q79 47.5 82 44.5" />
            </g>
            <path
              className={styles.mouthCalm}
              d="M61.5 55.5Q66 59 70.5 55.5"
              stroke={BRAND_COLORS.surface}
              strokeWidth="2.2"
              strokeLinecap="round"
            />
            <path
              className={styles.mouthHappy}
              d="M61 55H71A5 5 0 0 1 61 55Z"
              fill={BRAND_COLORS.surface}
            />
            <circle
              className={styles.mouthSurprised}
              cx="66"
              cy="56.5"
              r="2.4"
              fill={BRAND_COLORS.surface}
            />
          </g>

          {/* White Ramupod Laptop + Typing Hands & Cyber Hacking Sparks */}
          <g className={styles.hackerLaptopGroup}>
            {/* Supporting Left & Typing Right Gloved Hands */}
            <path
              d="M35 88C29 94 28 103 33 108"
              stroke={BRAND_COLORS.ink}
              strokeWidth="8"
              strokeLinecap="round"
            />
            <path
              d="M34 89C30 93 29 97 30 100"
              stroke={BRAND_COLORS.lime}
              strokeWidth="1.6"
              strokeLinecap="round"
            />
            {/* White Laptop Lid + Silver Keyboard Base */}
            <path
              d="M34 85L90 89L84 114L38 111Z"
              fill={BRAND_COLORS.surface}
              stroke={BRAND_COLORS.ink}
              strokeWidth="2.3"
              strokeLinejoin="round"
            />
            <path
              d="M38 111L84 114L103 110L97 115L34 116Z"
              fill={MASCOT_PALETTE.lightPaper}
              stroke={BRAND_COLORS.ink}
              strokeWidth="2.1"
              strokeLinejoin="round"
            />
            {/* Ramupod `rp` Logo on White Laptop Lid */}
            <g transform="translate(51 90) scale(0.021)" strokeLinejoin="round">
              <path
                fill={BRAND_COLORS.green}
                fillRule="evenodd"
                d={brandMark.whitePath}
              />
              <path
                fill={BRAND_COLORS.lime}
                fillRule="evenodd"
                d={brandMark.accentPath}
              />
            </g>
            {/* Gloved Typing Hand */}
            <path
              d="M99 88C106 94 105 102 97 107L86 108"
              stroke={BRAND_COLORS.ink}
              strokeWidth="8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <circle
              cx="85"
              cy="108"
              r="4"
              fill={MASCOT_PALETTE.darkInk23}
              stroke={BRAND_COLORS.ink}
              strokeWidth="1.5"
            />
            {/* Cyber Hack Glow Streaks (visible during `hacker-hacking`) */}
            <g className={styles.hackerSparks}>
              <path
                d="M27 78L33 82M95 81L102 76M63 77L65 82"
                stroke={BRAND_COLORS.lime}
                strokeWidth="2.2"
                strokeLinecap="round"
              />
              <circle cx="106" cy="83" r="2.2" fill={BRAND_COLORS.green} />
              <circle cx="24" cy="85" r="2" fill={BRAND_COLORS.lime} />
            </g>
          </g>
        </g>
      </g>

      <g className={styles.sittingLegs}>
        <g className={styles.dangleLeftHacker}>
          <path
            d="M52 128C50 135 50 140 51 144"
            stroke={MASCOT_PALETTE.darkInk1a}
            strokeWidth="6.2"
            strokeLinecap="round"
          />
          <path
            d="M52 129L51 140"
            stroke={BRAND_COLORS.green}
            strokeWidth="1.3"
            strokeLinecap="round"
          />
          <ellipse
            cx="48"
            cy="145.5"
            rx="6.2"
            ry="3"
            fill={MASCOT_PALETTE.darkInk1a}
            stroke={BRAND_COLORS.ink}
            strokeWidth="1.5"
          />
          <line
            x1="43"
            y1="147.5"
            x2="53"
            y2="147.5"
            stroke={BRAND_COLORS.lime}
            strokeWidth="1.7"
            strokeLinecap="round"
          />
        </g>
        <g className={styles.dangleRightHacker}>
          <path
            d="M80 128C82 135 82 140 81 144"
            stroke={MASCOT_PALETTE.darkInk1a}
            strokeWidth="6.2"
            strokeLinecap="round"
          />
          <path
            d="M80 129L81 140"
            stroke={BRAND_COLORS.green}
            strokeWidth="1.3"
            strokeLinecap="round"
          />
          <ellipse
            cx="84"
            cy="145.5"
            rx="6.2"
            ry="3"
            fill={MASCOT_PALETTE.darkInk1a}
            stroke={BRAND_COLORS.ink}
            strokeWidth="1.5"
          />
          <line
            x1="79"
            y1="147.5"
            x2="89"
            y2="147.5"
            stroke={BRAND_COLORS.lime}
            strokeWidth="1.7"
            strokeLinecap="round"
          />
        </g>
      </g>

      <g className={`${styles.peekPaws} ${styles.extLimbFill}`}>
        <rect x="34" y="135" width="9.5" height="5.5" rx="2.7" />
        <rect x="88.5" y="135" width="9.5" height="5.5" rx="2.7" />
      </g>

      <g className={styles.sleepBubbles}>
        <g className={styles.zSmall}>
          <circle
            cx="106"
            cy="28"
            r="6.2"
            fill={BRAND_COLORS.surface}
            stroke={BRAND_COLORS.ink}
            strokeWidth="1.8"
          />
          <path
            d="M103.8 26H108.2L103.8 30.2H108.2"
            stroke={BRAND_COLORS.ink}
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
        <g className={styles.zLarge}>
          <circle
            cx="117"
            cy="13"
            r="8.5"
            fill={BRAND_COLORS.surface}
            stroke={BRAND_COLORS.ink}
            strokeWidth="1.9"
          />
          <path
            d="M113.8 10H120.2L113.8 16H120.2"
            stroke={BRAND_COLORS.ink}
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
      </g>

      <g
        className={styles.celebrateSparks}
        stroke={BRAND_COLORS.ink}
        strokeWidth="2.2"
        strokeLinecap="round"
      >
        <line x1="39" y1="10" x2="34" y2="4" stroke={BRAND_COLORS.green} />
        <line x1="66" y1="1" x2="66" y2="-5" stroke={BRAND_COLORS.lime} />
        <line x1="93" y1="10" x2="98" y2="4" stroke={BRAND_COLORS.green} />
      </g>
    </svg>
  );
}

/**
 * 6. Emerald — Disguised Icon Robot
 * Cute compact emerald primary (`#26d88d`) cube-bot that disguises itself seamlessly
 * inside the `.principle-icon` badges of "Less in your way. More in your flow.",
 * then wakes up with an antenna, glowing lime visor, and articulated limbs to hop
 * from icon to icon.
 */
function EmeraldRobotRig() {
  return (
    <svg
      className={`${styles.svg} ${styles.robotSvg}`}
      viewBox="0 0 68 68"
      fill="none"
      overflow="visible"
      aria-hidden="true"
      focusable="false"
    >
      <g className={`${styles.rigBody} ${styles.robotBodyOrigin}`}>
        {/* Iron Man Rocket Thruster Flames Beneath Both Boots (active during `jumping`) */}
        <g className={styles.robotThrusters}>
          {/* Left Boot Thruster Plume */}
          <path
            d="M15 83L21 114L27 83Z"
            fill={BRAND_COLORS.orange}
            stroke={BRAND_COLORS.ink}
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path d="M18 83L21 105L24 83Z" fill={BRAND_COLORS.lime} />
          <path d="M19.5 83L21 95L22.5 83Z" fill={BRAND_COLORS.surface} />
          <circle cx="16" cy="109" r="2.1" fill={BRAND_COLORS.lime} />
          {/* Right Boot Thruster Plume */}
          <path
            d="M41 83L47 114L53 83Z"
            fill={BRAND_COLORS.orange}
            stroke={BRAND_COLORS.ink}
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path d="M44 83L47 105L50 83Z" fill={BRAND_COLORS.lime} />
          <path d="M45.5 83L47 95L48.5 83Z" fill={BRAND_COLORS.surface} />
          <circle cx="52" cy="109" r="2.1" fill={BRAND_COLORS.lime} />
        </g>

        {/* Articulated Robot Legs (tucked while disguised) */}
        <g className={styles.robotLimbs}>
          <g className={`${styles.legLeft} ${styles.robotLegLeftOrigin}`}>
            <line
              x1="22"
              y1="66"
              x2="22"
              y2="79"
              stroke={BRAND_COLORS.ink}
              strokeWidth="5.6"
              strokeLinecap="round"
            />
            <rect
              x="14"
              y="77"
              width="13"
              height="6.5"
              rx="3.2"
              fill={BRAND_COLORS.ink}
            />
          </g>
          <g className={`${styles.legRight} ${styles.robotLegRightOrigin}`}>
            <line
              x1="46"
              y1="66"
              x2="46"
              y2="79"
              stroke={BRAND_COLORS.ink}
              strokeWidth="5.6"
              strokeLinecap="round"
            />
            <rect
              x="41"
              y="77"
              width="13"
              height="6.5"
              rx="3.2"
              fill={BRAND_COLORS.ink}
            />
          </g>

          {/* Articulated Robot Arms */}
          <g className={`${styles.armLeft} ${styles.robotArmLeftOrigin}`}>
            <path
              d="M0 34C-10 36 -12 46 -7 54"
              stroke={BRAND_COLORS.ink}
              strokeWidth="6"
              strokeLinecap="round"
            />
            <circle
              cx="-7"
              cy="55"
              r="4.2"
              fill={BRAND_COLORS.lime}
              stroke={BRAND_COLORS.ink}
              strokeWidth="2.1"
            />
          </g>
          <g className={`${styles.armRight} ${styles.robotArmRightOrigin}`}>
            <path
              d="M68 34C78 36 80 46 75 54"
              stroke={BRAND_COLORS.ink}
              strokeWidth="6"
              strokeLinecap="round"
            />
            <circle
              cx="75"
              cy="55"
              r="4.2"
              fill={BRAND_COLORS.lime}
              stroke={BRAND_COLORS.ink}
              strokeWidth="2.1"
            />
          </g>
        </g>

        {/* Top Springy Beacon Antenna */}
        <g
          className={`${styles.sprout} ${styles.robotAntennaOrigin} ${styles.robotAntenna}`}
        >
          <line
            x1="34"
            y1="1"
            x2="34"
            y2="-11"
            stroke={BRAND_COLORS.ink}
            strokeWidth="3.6"
            strokeLinecap="round"
          />
          <circle
            cx="34"
            cy="-13"
            r="5"
            fill={BRAND_COLORS.lime}
            stroke={BRAND_COLORS.ink}
            strokeWidth="2.4"
          />
        </g>

        {/* Emerald Icon Chassis (68x68 viewBox at 34x34px = 1:1 exact `.principle-icon` match!) */}
        <g className={styles.robotChassis}>
          {/* Side Ear Bolts */}
          <rect x="-5" y="25" width="5.5" height="18" rx="2.8" fill={BRAND_COLORS.ink} />
          <rect
            x="67.5"
            y="25"
            width="5.5"
            height="18"
            rx="2.8"
            fill={BRAND_COLORS.ink}
          />
          <rect
            x="1.5"
            y="1.5"
            width="65"
            height="65"
            rx="22.5"
            fill={BRAND_COLORS.green}
            stroke={BRAND_COLORS.ink}
            strokeWidth="3"
          />
          {/* Subtle Top Bevel Sheen */}
          <path
            d="M14 8.5H54"
            stroke={BRAND_COLORS.surface}
            strokeOpacity="0.45"
            strokeWidth="2.8"
            strokeLinecap="round"
          />
        </g>

        {/* Dark Cyber Visor Screen + Glowing Lime LED Eyes */}
        <g className={`${styles.face} ${styles.robotVisor}`}>
          <rect x="8.5" y="15" width="51" height="31" rx="12" fill={BRAND_COLORS.ink} />
          <g className={`${styles.eyesOpen} ${styles.robotEyesOrigin}`}>
            <rect
              x="18"
              y="23.5"
              width="9"
              height="11"
              rx="4.5"
              fill={BRAND_COLORS.lime}
            />
            <rect
              x="41"
              y="23.5"
              width="9"
              height="11"
              rx="4.5"
              fill={BRAND_COLORS.lime}
            />
          </g>
          <g
            className={styles.eyesHappy}
            stroke={BRAND_COLORS.lime}
            strokeWidth="3.4"
            strokeLinecap="round"
          >
            <path d="M17 30.5Q22.5 23.5 28 30.5" />
            <path d="M40 30.5Q45.5 23.5 51 30.5" />
          </g>
          <path
            className={styles.mouthCalm}
            d="M28 39.5Q34 43 40 39.5"
            stroke={BRAND_COLORS.green}
            strokeWidth="2.6"
            strokeLinecap="round"
          />
          <path
            className={styles.mouthHappy}
            d="M27 38Q34 44 41 38"
            stroke={BRAND_COLORS.lime}
            strokeWidth="3"
            strokeLinecap="round"
          />
          {/* Ramupod `rp` Chest Emblem Plate */}
          <rect
            x="21"
            y="48.5"
            width="26"
            height="14.5"
            rx="7.2"
            fill={BRAND_COLORS.ink}
          />
          <g transform="translate(24.5 46.8) scale(0.0185)" strokeLinejoin="round">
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
      </g>
    </svg>
  );
}

export const MascotRenderer = memo(function MascotRenderer({ id }: MascotRendererProps) {
  switch (id) {
    case "emerald-athlete":
      return <EmeraldAthleteRig />;
    case "orange-gamer":
      return <OrangeCreatorRig />;
    case "owl":
      return <OwlRig />;
    case "lime-thinker":
      return <LimeThinkerRig />;
    case "black-hacker":
      return <BlackHackerRig />;
    case "emerald-robot":
      return <EmeraldRobotRig />;
  }
});
