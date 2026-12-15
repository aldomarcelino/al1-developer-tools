import { memo, useId } from "react";
import { brandMark } from "@/config/brand";
import { BRAND_COLORS } from "@/lib/brand-colors";
import type { MascotId } from "./types";
import styles from "./mascots.module.css";

interface MascotRendererProps {
  id: MascotId;
}

/**
 * 1. Emerald — The Athlete
 * Domed emerald capsule, athletic headband with R, singlet & shorts, wristbands,
 * running sneakers, and overhead pull-up hanging arms.
 */
function EmeraldAthleteRig() {
  return (
    <svg
      className={`${styles.svg} ${styles.emeraldSvg}`}
      viewBox="0 0 120 144"
      fill="none"
      overflow="visible"
      aria-hidden="true"
      focusable="false"
    >
      <ellipse className={styles.groundShadow} cx="60" cy="134" rx="23" ry="3.2" />

      <g className={styles.stageClipEmerald}>
        <g className={`${styles.rigBody} ${styles.emeraldBodyOrigin}`}>
          {/* Running Sneakers & Legs */}
          <g className={styles.standingLegs}>
            <g className={`${styles.legLeft} ${styles.emeraldLegLeftOrigin}`}>
              <path
                className={styles.extLimbStroke}
                d="M47 104V128"
                strokeWidth="3.2"
                strokeLinecap="round"
              />
              <path
                d="M49 128H37C35 128 34 131 36 132.5H50C51.5 132.5 51.5 128 49 128Z"
                fill={BRAND_COLORS.surface}
                stroke={BRAND_COLORS.ink}
                strokeWidth="2.1"
                strokeLinejoin="round"
              />
              <path d="M42 128L45 132.5" stroke={BRAND_COLORS.orange} strokeWidth="2" />
            </g>
            <g className={`${styles.legRight} ${styles.emeraldLegRightOrigin}`}>
              <path
                className={styles.extLimbStroke}
                d="M73 104V128"
                strokeWidth="3.2"
                strokeLinecap="round"
              />
              <path
                d="M71 128H83C85 128 86 131 84 132.5H70C68.5 132.5 68.5 128 71 128Z"
                fill={BRAND_COLORS.surface}
                stroke={BRAND_COLORS.ink}
                strokeWidth="2.1"
                strokeLinejoin="round"
              />
              <path d="M78 128L75 132.5" stroke={BRAND_COLORS.orange} strokeWidth="2" />
            </g>
          </g>

          {/* Athletic Arms with Wristbands */}
          <g className={styles.regularArms}>
            <g className={`${styles.armLeft} ${styles.emeraldArmLeftOrigin}`}>
              <path
                className={styles.extLimbStroke}
                d="M31 66C21 71 17 82 17 92"
                strokeWidth="3.2"
                strokeLinecap="round"
              />
              <rect
                x="13"
                y="83"
                width="8"
                height="5"
                rx="2"
                fill={BRAND_COLORS.surface}
                stroke={BRAND_COLORS.ink}
                strokeWidth="1.8"
              />
              <line
                x1="14"
                y1="85.5"
                x2="20"
                y2="85.5"
                stroke={BRAND_COLORS.orange}
                strokeWidth="1.6"
              />
              <circle
                cx="17"
                cy="94"
                r="4"
                fill={BRAND_COLORS.green}
                stroke={BRAND_COLORS.ink}
                strokeWidth="2.1"
              />
            </g>
            <g className={`${styles.armRight} ${styles.emeraldArmRightOrigin}`}>
              <path
                className={styles.extLimbStroke}
                d="M89 66C99 71 103 82 103 92"
                strokeWidth="3.2"
                strokeLinecap="round"
              />
              <rect
                x="99"
                y="83"
                width="8"
                height="5"
                rx="2"
                fill={BRAND_COLORS.surface}
                stroke={BRAND_COLORS.ink}
                strokeWidth="1.8"
              />
              <line
                x1="100"
                y1="85.5"
                x2="106"
                y2="85.5"
                stroke={BRAND_COLORS.orange}
                strokeWidth="1.6"
              />
              <circle
                cx="103"
                cy="94"
                r="4"
                fill={BRAND_COLORS.green}
                stroke={BRAND_COLORS.ink}
                strokeWidth="2.1"
              />
              {/* Ramupod Sport Water Bottle (held during athlete-water-break) */}
              <g className={styles.athleteBottleGroup}>
                <rect
                  x="100"
                  y="73"
                  width="9"
                  height="17"
                  rx="3"
                  fill={BRAND_COLORS.surface}
                  stroke={BRAND_COLORS.ink}
                  strokeWidth="2"
                />
                <rect
                  x="100"
                  y="79.5"
                  width="9"
                  height="5"
                  fill={BRAND_COLORS.green}
                  stroke={BRAND_COLORS.ink}
                  strokeWidth="1.2"
                />
                <rect
                  x="102"
                  y="69"
                  width="5"
                  height="4.5"
                  rx="1.5"
                  fill={BRAND_COLORS.orange}
                  stroke={BRAND_COLORS.ink}
                  strokeWidth="1.6"
                />
              </g>
            </g>
          </g>

          {/* Athletic Workout Sweat Drop */}
          <path
            className={styles.athleteSweatDrop}
            d="M91 34C93.5 38.5 95 41 95 43A4 4 0 0 1 87 43C87 41 88.5 38.5 91 34Z"
            fill={BRAND_COLORS.surface}
            stroke={BRAND_COLORS.ink}
            strokeWidth="1.7"
            strokeLinejoin="round"
          />

          {/* Overhead Pull-Up Arms when Hanging ("bergelantung") on Hero Letters */}
          <g className={styles.hangArms}>
            <path
              className={styles.extLimbStroke}
              d="M33 66C21 48 27 24 41 14"
              strokeWidth="3.2"
              strokeLinecap="round"
            />
            <ellipse
              cx="42.5"
              cy="14"
              rx="4.4"
              ry="3"
              fill={BRAND_COLORS.green}
              stroke={BRAND_COLORS.ink}
              strokeWidth="2"
            />
            <path
              className={styles.extLimbStroke}
              d="M87 66C99 48 93 24 79 14"
              strokeWidth="3.2"
              strokeLinecap="round"
            />
            <ellipse
              cx="77.5"
              cy="14"
              rx="4.4"
              ry="3"
              fill={BRAND_COLORS.green}
              stroke={BRAND_COLORS.ink}
              strokeWidth="2"
            />
          </g>

          {/* Lime Sprout Crest */}
          <g className={`${styles.sprout} ${styles.emeraldSproutOrigin}`}>
            <path
              className={styles.extLimbStroke}
              d="M60 22V14"
              strokeWidth="2.6"
              strokeLinecap="round"
            />
            <path
              d="M60 15.5C53.5 15.5 48.5 11 49.5 6.2C54 5.4 59 9.5 60 15.5Z"
              fill={BRAND_COLORS.lime}
              stroke={BRAND_COLORS.ink}
              strokeWidth="2.4"
              strokeLinejoin="round"
            />
            <path
              d="M60 15.5C61 7.5 67.5 2.5 74.5 3.5C75 10 69 15.5 60 15.5Z"
              fill={BRAND_COLORS.lime}
              stroke={BRAND_COLORS.ink}
              strokeWidth="2.4"
              strokeLinejoin="round"
            />
          </g>

          {/* Domed Emerald Body */}
          <path
            d="M30 82C30 43 42 22 60 22C78 22 90 43 90 82C90 99 78 106 60 106C42 106 30 99 30 82Z"
            fill={BRAND_COLORS.green}
            stroke={BRAND_COLORS.ink}
            strokeWidth="2.8"
            strokeLinejoin="round"
          />

          {/* Athletic Headband with Orange R */}
          <path
            d="M35.5 39Q60 32 84.5 39L86.5 47Q60 40.5 33.5 47Z"
            fill={BRAND_COLORS.surface}
            stroke={BRAND_COLORS.ink}
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path
            d="M57 38.5V43.5M57 38.5H61C62.4 38.5 62.8 40.7 61 40.9H57M60 41L62.6 43.5"
            stroke={BRAND_COLORS.orange}
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Sleeveless Jersey & Shorts */}
          <path
            d="M33.5 64Q40 66 43 63Q60 71 77 63Q80 66 86.5 64L89.5 89H30.5Z"
            fill={BRAND_COLORS.surface}
            stroke={BRAND_COLORS.ink}
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <path
            d="M43 63Q60 71 77 63"
            stroke={BRAND_COLORS.orange}
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <path
            d="M33.5 64C35 71 34 75 31.8 78M86.5 64C85 71 86 75 88.2 78"
            stroke={BRAND_COLORS.orange}
            strokeWidth="2.1"
            strokeLinecap="round"
          />
          <path
            d="M56.5 74.5V82.5M56.5 74.5H61.5C63.2 74.5 63.5 78 61.5 78.2H56.5M60.2 78.3L63.5 82.5"
            stroke={BRAND_COLORS.orange}
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M30.5 88.5H89.5C89.5 99 81 106 66 106L62 98H58L54 106C39 106 30.5 99 30.5 88.5Z"
            fill={BRAND_COLORS.surface}
            stroke={BRAND_COLORS.ink}
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <line
            x1="35"
            y1="89"
            x2="36.5"
            y2="101.5"
            stroke={BRAND_COLORS.orange}
            strokeWidth="2"
            strokeLinecap="round"
          />
          <line
            x1="85"
            y1="89"
            x2="83.5"
            y2="101.5"
            stroke={BRAND_COLORS.orange}
            strokeWidth="2"
            strokeLinecap="round"
          />

          {/* Face */}
          <g className={styles.face}>
            <g className={`${styles.eyesOpen} ${styles.emeraldEyesOrigin}`}>
              <circle cx="48.5" cy="53.8" r="3" fill={BRAND_COLORS.ink} />
              <circle cx="71.5" cy="53.8" r="3" fill={BRAND_COLORS.ink} />
            </g>
            <g
              className={styles.eyesHappy}
              stroke={BRAND_COLORS.ink}
              strokeWidth="2.3"
              strokeLinecap="round"
            >
              <path d="M45.5 54.4Q48.5 50.8 51.5 54.4" />
              <path d="M68.5 54.4Q71.5 50.8 74.5 54.4" />
            </g>
            <g
              className={styles.eyesSleep}
              stroke={BRAND_COLORS.ink}
              strokeWidth="2.2"
              strokeLinecap="round"
            >
              <path d="M45.5 53.6Q48.5 56.6 51.5 53.6" />
              <path d="M68.5 53.6Q71.5 56.6 74.5 53.6" />
            </g>
            <path
              className={styles.mouthCalm}
              d="M55.8 56.5H64.2A4.2 4.2 0 0 1 55.8 56.5Z"
              fill={BRAND_COLORS.ink}
            />
            <path
              className={styles.mouthHappy}
              d="M55.2 56H64.8A4.8 4.8 0 0 1 55.2 56Z"
              fill={BRAND_COLORS.orange}
              stroke={BRAND_COLORS.ink}
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
            <circle
              className={styles.mouthSurprised}
              cx="60"
              cy="57.2"
              r="2.5"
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
 * 2. Orange — The Gamer
 * Tall orange capsule with over-ear headphones, white `rp` T-shirt, and handheld game controller.
 */
function OrangeGamerRig() {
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
          <path d="M29.5 63Q60 72.5 90.5 63L104.5 78.5L94.5 85.5L92.5 83.5L93.5 113Q60 119 26.5 113L27.5 83.5L25.5 85.5L15.5 78.5Z" />
        </clipPath>
      </defs>

      <ellipse className={styles.groundShadow} cx="60" cy="154.5" rx="23" ry="3.4" />

      <g className={styles.stageClipPod}>
        <g className={`${styles.rigBody} ${styles.gamerBodyOrigin}`}>
          {/* Standing / Running Legs */}
          <g className={styles.standingLegs}>
            <g className={`${styles.legLeft} ${styles.gamerLegLeftOrigin}`}>
              <path
                className={styles.extLimbStroke}
                d="M47 130V152"
                strokeWidth="3.4"
                strokeLinecap="round"
              />
              <ellipse
                className={styles.extLimbFill}
                cx="44"
                cy="153"
                rx="5.2"
                ry="2.3"
                transform="rotate(-8 44 153)"
              />
            </g>
            <g className={`${styles.legRight} ${styles.gamerLegRightOrigin}`}>
              <path
                className={styles.extLimbStroke}
                d="M73 130V152"
                strokeWidth="3.4"
                strokeLinecap="round"
              />
              <ellipse
                className={styles.extLimbFill}
                cx="76"
                cy="153"
                rx="5.2"
                ry="2.3"
                transform="rotate(8 76 153)"
              />
            </g>
          </g>

          {/* Swinging Arms (when waving / running / jumping / celebrating) */}
          <g className={styles.regularArms}>
            <g className={`${styles.armLeft} ${styles.teeArmLeftOrigin}`}>
              <path
                className={styles.extLimbStroke}
                d="M20.5 82C17.5 91 16.8 100 16.8 108"
                strokeWidth="3.2"
                strokeLinecap="round"
              />
              <ellipse
                className={styles.extLimbFill}
                cx="16.6"
                cy="110"
                rx="2.7"
                ry="3.5"
              />
            </g>
            <g className={`${styles.armRight} ${styles.teeArmRightOrigin}`}>
              <path
                className={styles.extLimbStroke}
                d="M99.5 82C102.5 91 103.2 100 103.2 108"
                strokeWidth="3.2"
                strokeLinecap="round"
              />
              <ellipse
                className={styles.extLimbFill}
                cx="103.4"
                cy="110"
                rx="2.7"
                ry="3.5"
              />
            </g>
          </g>

          {/* Lime Sprout */}
          <g className={`${styles.sprout} ${styles.podSproutOrigin}`}>
            <path
              className={styles.extLimbStroke}
              d="M60 25V17"
              strokeWidth="2.6"
              strokeLinecap="round"
            />
            <path
              d="M60 18.5C53 18.5 47.5 13.5 48.5 8.5C53.5 7.5 59 12 60 18.5Z"
              fill={BRAND_COLORS.lime}
              stroke={BRAND_COLORS.ink}
              strokeWidth="2.5"
              strokeLinejoin="round"
            />
            <path
              d="M60 18.5C61 10 68 4.5 75.5 5.5C76 12.5 69.5 18.5 60 18.5Z"
              fill={BRAND_COLORS.lime}
              stroke={BRAND_COLORS.ink}
              strokeWidth="2.5"
              strokeLinejoin="round"
            />
          </g>

          {/* Orange Capsule Body */}
          <rect
            x="30"
            y="25"
            width="60"
            height="106"
            rx="30"
            fill={BRAND_COLORS.orange}
            stroke={BRAND_COLORS.ink}
            strokeWidth="2.8"
          />

          {/* Over-Ear Headphones */}
          <path
            d="M28.5 56C28.5 23 91.5 23 91.5 56"
            stroke={BRAND_COLORS.ink}
            strokeWidth="3.2"
            strokeLinecap="round"
          />
          <rect
            x="23"
            y="45"
            width="8.5"
            height="17"
            rx="4.2"
            fill={BRAND_COLORS.surface}
            stroke={BRAND_COLORS.ink}
            strokeWidth="2.2"
          />
          <rect x="28" y="46.5" width="4" height="14" rx="2" fill={BRAND_COLORS.ink} />
          <rect
            x="88.5"
            y="45"
            width="8.5"
            height="17"
            rx="4.2"
            fill={BRAND_COLORS.surface}
            stroke={BRAND_COLORS.ink}
            strokeWidth="2.2"
          />
          <rect x="88" y="46.5" width="4" height="14" rx="2" fill={BRAND_COLORS.ink} />

          {/* White Crew-Neck T-Shirt with `rp` Logo */}
          <path
            d="M29.5 63Q60 72.5 90.5 63L104.5 78.5L94.5 85.5L92.5 83.5L93.5 113Q60 119 26.5 113L27.5 83.5L25.5 85.5L15.5 78.5Z"
            fill={BRAND_COLORS.surface}
          />
          <g clipPath={`url(#${clipId})`}>
            <g
              transform="translate(24 54) scale(0.07)"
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
          <path
            d="M29.5 63Q60 72.5 90.5 63L104.5 78.5L94.5 85.5L92.5 83.5L93.5 113Q60 119 26.5 113L27.5 83.5L25.5 85.5L15.5 78.5Z"
            fill="none"
            stroke={BRAND_COLORS.ink}
            strokeWidth="2.5"
            strokeLinejoin="round"
          />

          {/* Handheld Game Controller (visible during calm / looking / sitting states) */}
          <g className={styles.gamerControllerGroup}>
            <path
              d="M21 82C21 96 31 102 44 103M99 82C99 96 89 102 76 103"
              stroke={BRAND_COLORS.ink}
              strokeWidth="3"
              strokeLinecap="round"
            />
            <rect
              x="42"
              y="96"
              width="36"
              height="16"
              rx="8"
              fill={BRAND_COLORS.surface}
              stroke={BRAND_COLORS.ink}
              strokeWidth="2.1"
            />
            <path
              d="M48 104H54M51 101V107"
              stroke={BRAND_COLORS.ink}
              strokeWidth="1.9"
              strokeLinecap="round"
            />
            <circle
              className={styles.controllerBtnA}
              cx="67.5"
              cy="102.5"
              r="1.7"
              fill={BRAND_COLORS.orange}
            />
            <circle
              className={styles.controllerBtnB}
              cx="71.5"
              cy="105.5"
              r="1.7"
              fill={BRAND_COLORS.green}
            />
          </g>

          {/* Musical Groove Notes & Soundwave beside Headphones (gamer-groove) */}
          <g className={styles.gamerNotesGroup}>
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

          {/* Unexpected Game Event Spark (!) */}
          <g className={styles.gamerAlertSparks}>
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
              <circle cx="48" cy="49" r="3" fill={BRAND_COLORS.ink} />
              <circle cx="72" cy="49" r="3" fill={BRAND_COLORS.ink} />
            </g>
            <g
              className={styles.eyesHappy}
              stroke={BRAND_COLORS.ink}
              strokeWidth="2.4"
              strokeLinecap="round"
            >
              <path d="M45 49.6Q48 46 51 49.6" />
              <path d="M69 49.6Q72 46 75 49.6" />
            </g>
            <g
              className={styles.eyesSleep}
              stroke={BRAND_COLORS.ink}
              strokeWidth="2.3"
              strokeLinecap="round"
            >
              <path d="M45 48.8Q48 52 51 48.8" />
              <path d="M69 48.8Q72 52 75 48.8" />
            </g>
            <path
              className={styles.mouthCalm}
              d="M55.8 51.6H64.2A4.2 4.2 0 0 1 55.8 51.6Z"
              fill={BRAND_COLORS.ink}
            />
            <path
              className={styles.mouthHappy}
              d="M55.2 51.4H64.8A4.8 4.8 0 0 1 55.2 51.4Z"
              fill={BRAND_COLORS.ink}
            />
            <circle
              className={styles.mouthSurprised}
              cx="60"
              cy="53.5"
              r="2.6"
              fill={BRAND_COLORS.ink}
            />
          </g>
        </g>
      </g>

      <g className={styles.sittingLegs}>
        <g className={styles.dangleLeftPod}>
          <path
            d="M49 152C47.5 158 47.5 163 48.5 167"
            className={styles.extLimbStroke}
            strokeWidth="3.3"
            strokeLinecap="round"
          />
          <ellipse className={styles.extLimbFill} cx="46.5" cy="168" rx="4.4" ry="2.1" />
        </g>
        <g className={styles.dangleRightPod}>
          <path
            d="M71 152C72.5 158 72.5 163 71.5 167"
            className={styles.extLimbStroke}
            strokeWidth="3.3"
            strokeLinecap="round"
          />
          <ellipse className={styles.extLimbFill} cx="73.5" cy="168" rx="4.4" ry="2.1" />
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
function PinkArtistRig() {
  return (
    <svg
      className={`${styles.svg} ${styles.twinSvg}`}
      viewBox="0 0 132 114"
      fill="none"
      overflow="visible"
      aria-hidden="true"
      focusable="false"
    >
      <ellipse className={styles.groundShadow} cx="66" cy="104.5" rx="28" ry="3.4" />

      <g className={styles.stageClipTwin}>
        <g className={`${styles.rigBody} ${styles.twinBodyOrigin}`}>
          <g className={styles.standingLegs}>
            <g className={`${styles.legLeft} ${styles.twinLegLeftOrigin}`}>
              <path
                className={styles.extLimbStroke}
                d="M49 79.5L46.5 101.5"
                strokeWidth="3.3"
                strokeLinecap="round"
              />
              <ellipse
                className={styles.extLimbFill}
                cx="43.8"
                cy="102.4"
                rx="4.8"
                ry="2.2"
                transform="rotate(-8 43.8 102.4)"
              />
            </g>
            <g className={`${styles.legRight} ${styles.twinLegRightOrigin}`}>
              <path
                className={styles.extLimbStroke}
                d="M83 79.5L85.5 101.5"
                strokeWidth="3.3"
                strokeLinecap="round"
              />
              <ellipse
                className={styles.extLimbFill}
                cx="88.2"
                cy="102.4"
                rx="4.8"
                ry="2.2"
                transform="rotate(8 88.2 102.4)"
              />
            </g>
          </g>

          {/* Arms — Left Arm Holds Artist Paintbrush */}
          <g className={styles.regularArms}>
            <g className={`${styles.armLeft} ${styles.twinArmLeftOrigin}`}>
              <path
                className={styles.extLimbStroke}
                d="M20.5 56C13 54 9.5 47 8.5 40"
                strokeWidth="3.1"
                strokeLinecap="round"
              />
              <path
                d="M4.5 47L11 26"
                stroke={BRAND_COLORS.ink}
                strokeWidth="2.3"
                strokeLinecap="round"
              />
              <path
                d="M9.8 29L12.5 20.5C15 22 15.5 26 13.2 29.8Z"
                fill={BRAND_COLORS.lilac}
                stroke={BRAND_COLORS.ink}
                strokeWidth="1.8"
                strokeLinejoin="round"
              />
              <path
                className={styles.artistSwish}
                d="M7 18C2 12 4 4 12 6"
                stroke={BRAND_COLORS.lime}
                strokeWidth="2.1"
                strokeLinecap="round"
              />
              <circle className={styles.extLimbFill} cx="8.5" cy="39" r="2.7" />
            </g>
            <g className={`${styles.armRight} ${styles.twinArmRightOrigin}`}>
              <path
                className={styles.extLimbStroke}
                d="M111.5 56C118.5 59 122 65.5 122.5 73"
                strokeWidth="3.2"
                strokeLinecap="round"
              />
              <circle className={styles.extLimbFill} cx="122.5" cy="74.2" r="2.8" />
            </g>
          </g>

          {/* Lime Sprout */}
          <g className={`${styles.sprout} ${styles.twinSproutOrigin}`}>
            <path
              className={styles.extLimbStroke}
              d="M66 39V22"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
            <path
              d="M66 23C59.5 23 54.5 18.5 55.5 13.8C60 13 65 17 66 23Z"
              fill={BRAND_COLORS.lime}
              stroke={BRAND_COLORS.ink}
              strokeWidth="2.4"
              strokeLinejoin="round"
            />
            <path
              d="M66 23C67 15 73.5 9.8 80.5 10.8C81 17.5 75 23 66 23Z"
              fill={BRAND_COLORS.lime}
              stroke={BRAND_COLORS.ink}
              strokeWidth="2.4"
              strokeLinejoin="round"
            />
          </g>

          {/* Living Interlocking `rp` Body (White r + Lilac p) */}
          <g
            transform="translate(8.88 -2.5) scale(0.112)"
            stroke={BRAND_COLORS.ink}
            strokeWidth="23"
            strokeLinejoin="round"
          >
            <path
              fill={BRAND_COLORS.surface}
              fillRule="evenodd"
              d={brandMark.whitePath}
            />
            <path fill={BRAND_COLORS.lilac} fillRule="evenodd" d={brandMark.accentPath} />
          </g>

          {/* Lilac Artist Beret */}
          <g transform="rotate(14 96 24)">
            <ellipse
              cx="96"
              cy="24"
              rx="18"
              ry="8.5"
              fill={BRAND_COLORS.lilac}
              stroke={BRAND_COLORS.ink}
              strokeWidth="2.4"
            />
            <path
              d="M96 15.5V11"
              stroke={BRAND_COLORS.ink}
              strokeWidth="2.4"
              strokeLinecap="round"
            />
            <path
              d="M80 28Q96 31 112 28"
              stroke={BRAND_COLORS.ink}
              strokeWidth="2.2"
              strokeLinecap="round"
            />
          </g>

          {/* Center Face Bridge */}
          <ellipse cx="66" cy="55.8" rx="5.8" ry="4.6" fill={BRAND_COLORS.surface} />
          <g className={styles.face}>
            <g className={`${styles.eyesOpen} ${styles.twinEyesOrigin}`}>
              <circle cx="59.2" cy="53" r="2.8" fill={BRAND_COLORS.ink} />
              <circle cx="72.8" cy="53" r="2.8" fill={BRAND_COLORS.ink} />
            </g>
            <g
              className={styles.eyesHappy}
              stroke={BRAND_COLORS.ink}
              strokeWidth="2.3"
              strokeLinecap="round"
            >
              <path d="M56.4 53.6Q59.2 50 62 53.6" />
              <path d="M70 53.6Q72.8 50 75.6 53.6" />
            </g>
            <g
              className={styles.eyesSleep}
              stroke={BRAND_COLORS.ink}
              strokeWidth="2.2"
              strokeLinecap="round"
            >
              <path d="M56.5 52.8Q59.2 55.8 62 52.8" />
              <path d="M70 52.8Q72.8 55.8 75.5 52.8" />
            </g>
            <path
              className={styles.mouthCalm}
              d="M62.5 56.2H69.5A3.5 3.5 0 0 1 62.5 56.2Z"
              fill={BRAND_COLORS.ink}
            />
            <path
              className={styles.mouthHappy}
              d="M62.5 55.8H69.5A3.5 3.5 0 0 1 62.5 55.8Z"
              fill={BRAND_COLORS.orange}
              stroke={BRAND_COLORS.ink}
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
            <circle
              className={styles.mouthSurprised}
              cx="66"
              cy="56.8"
              r="2.3"
              fill={BRAND_COLORS.ink}
            />
          </g>
        </g>
      </g>

      <g className={styles.sittingLegs}>
        <g className={styles.dangleLeftTwin}>
          <path
            d="M57 101C55 107 55.5 112 57.5 116.5"
            stroke={BRAND_COLORS.ink}
            strokeWidth="3.2"
            strokeLinecap="round"
          />
          <ellipse cx="59" cy="117.5" rx="4.1" ry="2" fill={BRAND_COLORS.ink} />
        </g>
        <g className={styles.dangleRightTwin}>
          <path
            d="M75 101C77 107 76.5 112 74.5 116.5"
            stroke={BRAND_COLORS.ink}
            strokeWidth="3.2"
            strokeLinecap="round"
          />
          <ellipse cx="76.5" cy="117.5" rx="4.1" ry="2" fill={BRAND_COLORS.ink} />
        </g>
      </g>

      <g className={styles.peekPaws} fill={BRAND_COLORS.ink}>
        <rect x="23" y="100.5" width="9.5" height="5.5" rx="2.7" />
        <rect x="99.5" y="100.5" width="9.5" height="5.5" rx="2.7" />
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
        <line x1="42" y1="14" x2="37" y2="8" />
        <line x1="66" y1="4" x2="66" y2="-3" stroke={BRAND_COLORS.lilac} />
        <line x1="90" y1="14" x2="95" y2="8" />
      </g>
    </svg>
  );
}

/**
 * 4. Lime — The Thinker
 * Wide squircle lime body (`#f6fa70`) with round glasses, white knit cardigan, and an open book.
 */
function LimeThinkerRig() {
  return (
    <svg
      className={`${styles.svg} ${styles.limeSvg}`}
      viewBox="0 0 132 136"
      fill="none"
      overflow="visible"
      aria-hidden="true"
      focusable="false"
    >
      <ellipse className={styles.groundShadow} cx="66" cy="128" rx="27" ry="3.4" />

      <g className={styles.stageClipLime}>
        <g className={`${styles.rigBody} ${styles.limeBodyOrigin}`}>
          <g className={styles.standingLegs}>
            <g className={`${styles.legLeft} ${styles.limeLegLeftOrigin}`}>
              <path
                className={styles.extLimbStroke}
                d="M51 108V126"
                strokeWidth="3.3"
                strokeLinecap="round"
              />
              <ellipse
                className={styles.extLimbFill}
                cx="48"
                cy="127"
                rx="4.9"
                ry="2.2"
                transform="rotate(-8 48 127)"
              />
            </g>
            <g className={`${styles.legRight} ${styles.limeLegRightOrigin}`}>
              <path
                className={styles.extLimbStroke}
                d="M81 108V126"
                strokeWidth="3.3"
                strokeLinecap="round"
              />
              <ellipse
                className={styles.extLimbFill}
                cx="84"
                cy="127"
                rx="4.9"
                ry="2.2"
                transform="rotate(8 84 127)"
              />
            </g>
          </g>

          <g className={styles.regularArms}>
            <g className={`${styles.armLeft} ${styles.limeArmLeftOrigin}`}>
              <path
                className={styles.extLimbStroke}
                d="M24 72C17 77 14 85 14 93"
                strokeWidth="3"
                strokeLinecap="round"
              />
              <circle className={styles.extLimbFill} cx="14" cy="94" r="2.6" />
            </g>
            <g className={`${styles.armRight} ${styles.limeArmRightOrigin}`}>
              <path
                className={styles.extLimbStroke}
                d="M108 72C115 77 118 85 118 93"
                strokeWidth="3"
                strokeLinecap="round"
              />
              <circle className={styles.extLimbFill} cx="118" cy="94" r="2.6" />
              {/* Magnifying Glass Prop (thinker-magnify) */}
              <g className={styles.thinkerMagnifierGroup}>
                <line
                  x1="118"
                  y1="93"
                  x2="127"
                  y2="84"
                  stroke={BRAND_COLORS.ink}
                  strokeWidth="2.6"
                  strokeLinecap="round"
                />
                <circle
                  cx="132"
                  cy="79"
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

          {/* Lime Sprout */}
          <g className={`${styles.sprout} ${styles.limeSproutOrigin}`}>
            <path
              className={styles.extLimbStroke}
              d="M66 24V15"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
            <path
              d="M66 16.5C59.5 16.5 54.5 12 55.5 7.5C60 6.7 65 10.7 66 16.5Z"
              fill={BRAND_COLORS.lime}
              stroke={BRAND_COLORS.ink}
              strokeWidth="2.4"
              strokeLinejoin="round"
            />
            <path
              d="M66 16.5C67 8.5 73.5 3.5 80.5 4.5C81 11 75 16.5 66 16.5Z"
              fill={BRAND_COLORS.lime}
              stroke={BRAND_COLORS.ink}
              strokeWidth="2.4"
              strokeLinejoin="round"
            />
          </g>

          {/* Wide Squircle Lime Body */}
          <rect
            x="24"
            y="24"
            width="84"
            height="86"
            rx="30"
            fill={BRAND_COLORS.lime}
            stroke={BRAND_COLORS.ink}
            strokeWidth="2.8"
          />

          {/* White Knit Cardigan Sweater */}
          <path
            d="M24 63Q66 72 108 63C110.5 76 110 89 105.5 98Q66 104.5 26.5 98C22 89 21.5 76 24 63Z"
            fill={BRAND_COLORS.surface}
            stroke={BRAND_COLORS.ink}
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <path
            d="M35 66.5V99.5M45 68V100.5M87 68V100.5M97 66.5V99.5"
            stroke={BRAND_COLORS.ink}
            strokeWidth="1.3"
            strokeOpacity="0.35"
            strokeLinecap="round"
          />

          {/* Open Study Book (shown in calm/reading/sitting states) */}
          <g className={styles.thinkerBookGroup}>
            <path
              d="M27 76C27 88 33 93 42 93M105 76C105 88 99 93 90 93"
              stroke={BRAND_COLORS.ink}
              strokeWidth="3"
              strokeLinecap="round"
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
              fill={BRAND_COLORS.lime}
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

          {/* Round Glasses + Gaze-Tracking Face */}
          <g className={styles.face}>
            <g stroke={BRAND_COLORS.ink} strokeWidth="2.2">
              <line x1="26" y1="47" x2="43.5" y2="49" strokeLinecap="round" />
              <line x1="88.5" y1="49" x2="106" y2="47" strokeLinecap="round" />
              <circle cx="53" cy="49.5" r="9.5" fill="none" />
              <circle cx="79" cy="49.5" r="9.5" fill="none" />
              <path d="M62.5 49Q66 47.5 69.5 49" strokeLinecap="round" />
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
              <circle cx="53" cy="49.5" r="2.7" fill={BRAND_COLORS.ink} />
              <circle cx="79" cy="49.5" r="2.7" fill={BRAND_COLORS.ink} />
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

      <g className={styles.sittingLegs}>
        <g className={styles.dangleLeftLime}>
          <path
            d="M54 127C52.5 133 52.5 138 53.5 142"
            className={styles.extLimbStroke}
            strokeWidth="3.3"
            strokeLinecap="round"
          />
          <ellipse className={styles.extLimbFill} cx="51.5" cy="143" rx="4.4" ry="2.1" />
        </g>
        <g className={styles.dangleRightLime}>
          <path
            d="M78 127C79.5 133 79.5 138 78.5 142"
            className={styles.extLimbStroke}
            strokeWidth="3.3"
            strokeLinecap="round"
          />
          <ellipse className={styles.extLimbFill} cx="80.5" cy="143" rx="4.4" ry="2.1" />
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
          {/* Standing / Walking Legs */}
          <g className={styles.standingLegs}>
            <g className={`${styles.legLeft} ${styles.hackerLegLeftOrigin}`}>
              <path
                className={styles.extLimbStroke}
                d="M51 114V136"
                strokeWidth="3.4"
                strokeLinecap="round"
              />
              <ellipse
                className={styles.extLimbFill}
                cx="48"
                cy="137"
                rx="5.2"
                ry="2.3"
                transform="rotate(-8 48 137)"
              />
            </g>
            <g className={`${styles.legRight} ${styles.hackerLegRightOrigin}`}>
              <path
                className={styles.extLimbStroke}
                d="M81 114V136"
                strokeWidth="3.4"
                strokeLinecap="round"
              />
              <ellipse
                className={styles.extLimbFill}
                cx="84"
                cy="137"
                rx="5.2"
                ry="2.3"
                transform="rotate(8 84 137)"
              />
            </g>
          </g>

          {/* Hoodie Sleeves & Articulated Arms + Props */}
          <g className={styles.regularArms}>
            <g className={`${styles.armLeft} ${styles.hackerArmLeftOrigin}`}>
              <path
                d="M27 72C16 79 14 91 21 98L30 100"
                stroke={BRAND_COLORS.ink}
                strokeWidth="7.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M27 72C16 79 14 91 21 98"
                stroke={BRAND_COLORS.surface}
                strokeOpacity="0.18"
                strokeWidth="1.9"
                strokeLinecap="round"
              />
              <circle cx="29" cy="99.5" r="3.4" fill={BRAND_COLORS.ink} />
              {/* Holographic Ramupod Hexagon Cube (hacker-cube) */}
              <g className={styles.hackerCubeGroup}>
                <polygon
                  points="14,50 25,44 36,50 36,63 25,69 14,63"
                  fill={BRAND_COLORS.surface}
                  stroke={BRAND_COLORS.ink}
                  strokeWidth="2"
                  strokeLinejoin="round"
                />
                <circle
                  cx="22"
                  cy="56.5"
                  r="3.2"
                  fill="none"
                  stroke={BRAND_COLORS.ink}
                  strokeWidth="1.6"
                />
                <circle
                  cx="28"
                  cy="56.5"
                  r="3.2"
                  fill="none"
                  stroke={BRAND_COLORS.orange}
                  strokeWidth="1.6"
                />
                <line
                  x1="25"
                  y1="38"
                  x2="25"
                  y2="41"
                  stroke={BRAND_COLORS.orange}
                  strokeWidth="2"
                  strokeLinecap="round"
                />
                <line
                  x1="10"
                  y1="44"
                  x2="13"
                  y2="46.5"
                  stroke={BRAND_COLORS.orange}
                  strokeWidth="1.9"
                  strokeLinecap="round"
                />
                <line
                  x1="40"
                  y1="44"
                  x2="37"
                  y2="46.5"
                  stroke={BRAND_COLORS.orange}
                  strokeWidth="1.9"
                  strokeLinecap="round"
                />
              </g>
            </g>

            <g className={`${styles.armRight} ${styles.hackerArmRightOrigin}`}>
              <path
                d="M105 72C116 79 118 91 111 98L102 100"
                stroke={BRAND_COLORS.ink}
                strokeWidth="7.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M105 72C116 79 118 91 111 98"
                stroke={BRAND_COLORS.surface}
                strokeOpacity="0.18"
                strokeWidth="1.9"
                strokeLinecap="round"
              />
              <circle cx="103" cy="99.5" r="3.4" fill={BRAND_COLORS.ink} />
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

          {/* Outer Dark Hoodie Shell */}
          <path
            className={styles.hackerHoodShell}
            d="M25 66C25 32 41 18 66 18C91 18 107 32 107 66V106C107 115 92 119 66 119C40 119 25 115 25 106Z"
            fill={BRAND_COLORS.ink}
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <path
            d="M35 58C35 33 48 23 66 23C84 23 97 33 97 58C97 69 83 75 66 75C49 75 35 69 35 58Z"
            fill={BRAND_COLORS.ink}
            stroke={BRAND_COLORS.surface}
            strokeOpacity="0.22"
            strokeWidth="1.8"
          />
          <path
            d="M27 110Q66 116 105 110"
            stroke={BRAND_COLORS.surface}
            strokeOpacity="0.24"
            strokeWidth="1.6"
            strokeLinecap="round"
          />

          {/* Signature Lime Sprout Peeking Inside Hoodie Forehead */}
          <g className={`${styles.sprout} ${styles.hackerSproutOrigin}`}>
            <path
              d="M66 36V29"
              stroke={BRAND_COLORS.lime}
              strokeWidth="2.2"
              strokeLinecap="round"
            />
            <path
              d="M66 30.5C60.5 30.5 56.5 26.5 57.5 22.5C61.5 21.8 65.5 25.2 66 30.5Z"
              fill={BRAND_COLORS.lime}
              stroke={BRAND_COLORS.ink}
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
            <path
              d="M66 30.5C67 23.5 72.5 19.5 78.5 20.5C78.8 26.5 73.5 30.5 66 30.5Z"
              fill={BRAND_COLORS.lime}
              stroke={BRAND_COLORS.ink}
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
          </g>

          {/* Hoodie Drawstrings + Ramupod Chest Logo */}
          <line
            x1="59"
            y1="74"
            x2="59"
            y2="83"
            stroke={BRAND_COLORS.surface}
            strokeOpacity="0.68"
            strokeWidth="1.7"
            strokeLinecap="round"
          />
          <line
            x1="73"
            y1="74"
            x2="73"
            y2="83"
            stroke={BRAND_COLORS.surface}
            strokeOpacity="0.68"
            strokeWidth="1.7"
            strokeLinecap="round"
          />
          <g transform="translate(36 69) scale(0.056)" strokeLinejoin="round">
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

          {/* White Coding Laptop (hacker-laptop) */}
          <g className={styles.hackerLaptopGroup}>
            <path
              d="M36 97L42 120H90L96 97Z"
              fill={BRAND_COLORS.surface}
              stroke={BRAND_COLORS.ink}
              strokeWidth="2.3"
              strokeLinejoin="round"
            />
            <path
              d="M34 120H98L102 124H30Z"
              fill={BRAND_COLORS.surface}
              stroke={BRAND_COLORS.ink}
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
            <circle cx="66" cy="109" r="3.4" fill={BRAND_COLORS.orange} />
          </g>

          {/* Cyber Lime Visor + Gaze Face */}
          <g className={styles.face}>
            <path
              d="M40 42H92V53C92 55.5 89.5 57 86.5 57H72L66 53L60 57H45.5C42.5 57 40 55.5 40 53Z"
              fill={BRAND_COLORS.lime}
              fillOpacity="0.25"
              stroke={BRAND_COLORS.lime}
              strokeWidth="2.3"
              strokeLinejoin="round"
            />
            <line
              x1="35"
              y1="45"
              x2="40"
              y2="45"
              stroke={BRAND_COLORS.lime}
              strokeWidth="2.2"
              strokeLinecap="round"
            />
            <line
              x1="92"
              y1="45"
              x2="97"
              y2="45"
              stroke={BRAND_COLORS.lime}
              strokeWidth="2.2"
              strokeLinecap="round"
            />
            <g className={`${styles.eyesOpen} ${styles.hackerEyesOrigin}`}>
              <circle cx="53" cy="49.5" r="2.7" fill={BRAND_COLORS.lime} />
              <circle cx="79" cy="49.5" r="2.7" fill={BRAND_COLORS.lime} />
            </g>
            <g
              className={styles.eyesHappy}
              stroke={BRAND_COLORS.lime}
              strokeWidth="2.2"
              strokeLinecap="round"
            >
              <path d="M50 50Q53 46.8 56 50" />
              <path d="M76 50Q79 46.8 82 50" />
            </g>
            <g
              className={styles.eyesSleep}
              stroke={BRAND_COLORS.lime}
              strokeWidth="2.1"
              strokeLinecap="round"
            >
              <path d="M50 49.5Q53 52.5 56 49.5" />
              <path d="M76 49.5Q79 52.5 82 49.5" />
            </g>
            <path
              className={styles.mouthCalm}
              d="M62 61Q66 64.5 70 61"
              stroke={BRAND_COLORS.lime}
              strokeWidth="2"
              strokeLinecap="round"
            />
            <path
              className={styles.mouthHappy}
              d="M61.5 60.5H70.5A4.5 4.5 0 0 1 61.5 60.5Z"
              fill={BRAND_COLORS.lime}
            />
            <circle
              className={styles.mouthSurprised}
              cx="66"
              cy="62"
              r="2.4"
              fill={BRAND_COLORS.lime}
            />
          </g>
        </g>
      </g>

      <g className={styles.sittingLegs}>
        <g className={styles.dangleLeftHacker}>
          <path
            d="M54 136C52.5 142 52.5 147 53.5 151"
            className={styles.extLimbStroke}
            strokeWidth="3.3"
            strokeLinecap="round"
          />
          <ellipse className={styles.extLimbFill} cx="51.5" cy="152" rx="4.4" ry="2.1" />
        </g>
        <g className={styles.dangleRightHacker}>
          <path
            d="M78 136C79.5 142 79.5 147 78.5 151"
            className={styles.extLimbStroke}
            strokeWidth="3.3"
            strokeLinecap="round"
          />
          <ellipse className={styles.extLimbFill} cx="80.5" cy="152" rx="4.4" ry="2.1" />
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
        <line x1="39" y1="10" x2="34" y2="4" />
        <line x1="66" y1="1" x2="66" y2="-5" stroke={BRAND_COLORS.lime} />
        <line x1="93" y1="10" x2="98" y2="4" />
      </g>
    </svg>
  );
}

/**
 * 6. The Chef
 * Egg-white character in puffed chef toque + orange apron with `rp` pocket mark,
 * spatula, mixing bowl & gleaming plated `rp` dish.
 */
function ChefRig() {
  return (
    <svg
      className={`${styles.svg} ${styles.chefSvg}`}
      viewBox="0 0 132 154"
      fill="none"
      overflow="visible"
      aria-hidden="true"
      focusable="false"
    >
      <ellipse className={styles.groundShadow} cx="66" cy="143" rx="26" ry="3.4" />

      <g className={styles.stageClipChef}>
        <g className={`${styles.rigBody} ${styles.chefBodyOrigin}`}>
          {/* Legs */}
          <g className={styles.standingLegs}>
            <g className={`${styles.legLeft} ${styles.chefLegLeftOrigin}`}>
              <path
                className={styles.extLimbStroke}
                d="M51 124V142"
                strokeWidth="3.4"
                strokeLinecap="round"
              />
              <ellipse
                className={styles.extLimbFill}
                cx="48"
                cy="143"
                rx="5.1"
                ry="2.2"
                transform="rotate(-8 48 143)"
              />
            </g>
            <g className={`${styles.legRight} ${styles.chefLegRightOrigin}`}>
              <path
                className={styles.extLimbStroke}
                d="M81 124V142"
                strokeWidth="3.4"
                strokeLinecap="round"
              />
              <ellipse
                className={styles.extLimbFill}
                cx="84"
                cy="143"
                rx="5.1"
                ry="2.2"
                transform="rotate(8 84 143)"
              />
            </g>
          </g>

          {/* Left Arm: Spatula (prep/celebrate/wave) OR Served `rp` Platter (chef-serve) */}
          <g className={styles.regularArms}>
            <g className={`${styles.armLeft} ${styles.chefArmLeftOrigin}`}>
              <path
                className={styles.extLimbStroke}
                d="M35 83C26 83 20 77 18 70"
                strokeWidth="3.1"
                strokeLinecap="round"
              />
              <circle className={styles.extLimbFill} cx="18" cy="69" r="2.7" />
              <g className={styles.chefSpatulaProp}>
                <line
                  x1="17.5"
                  y1="73"
                  x2="15.5"
                  y2="57"
                  stroke={BRAND_COLORS.ink}
                  strokeWidth="2.4"
                  strokeLinecap="round"
                />
                <rect
                  x="9.5"
                  y="42"
                  width="12"
                  height="15"
                  rx="2.5"
                  transform="rotate(-7 15.5 49.5)"
                  fill={BRAND_COLORS.surface}
                  stroke={BRAND_COLORS.ink}
                  strokeWidth="2"
                />
                <line
                  x1="13"
                  y1="45"
                  x2="13"
                  y2="53"
                  stroke={BRAND_COLORS.ink}
                  strokeWidth="1.3"
                  strokeLinecap="round"
                />
                <line
                  x1="16"
                  y1="45"
                  x2="16"
                  y2="53"
                  stroke={BRAND_COLORS.ink}
                  strokeWidth="1.3"
                  strokeLinecap="round"
                />
                <line
                  x1="19"
                  y1="45"
                  x2="19"
                  y2="53"
                  stroke={BRAND_COLORS.ink}
                  strokeWidth="1.3"
                  strokeLinecap="round"
                />
              </g>
              <g className={styles.chefServePlatter}>
                <ellipse
                  cx="14"
                  cy="65.5"
                  rx="16"
                  ry="4"
                  fill={BRAND_COLORS.surface}
                  stroke={BRAND_COLORS.ink}
                  strokeWidth="2"
                />
                <circle
                  cx="9.5"
                  cy="59.5"
                  r="4.8"
                  fill={BRAND_COLORS.surface}
                  stroke={BRAND_COLORS.ink}
                  strokeWidth="1.7"
                />
                <circle
                  cx="17.5"
                  cy="59.5"
                  r="4.8"
                  fill={BRAND_COLORS.orange}
                  stroke={BRAND_COLORS.ink}
                  strokeWidth="1.7"
                />
                <line
                  x1="6"
                  y1="50"
                  x2="4"
                  y2="46"
                  stroke={BRAND_COLORS.lime}
                  strokeWidth="1.9"
                  strokeLinecap="round"
                />
                <line
                  x1="14"
                  y1="49"
                  x2="14"
                  y2="45"
                  stroke={BRAND_COLORS.lime}
                  strokeWidth="1.9"
                  strokeLinecap="round"
                />
                <line
                  x1="22"
                  y1="50"
                  x2="24"
                  y2="46"
                  stroke={BRAND_COLORS.lime}
                  strokeWidth="1.9"
                  strokeLinecap="round"
                />
              </g>
            </g>

            {/* Right Arm + Side Mixing Bowl (chef-prep) */}
            <g className={`${styles.armRight} ${styles.chefArmRightOrigin}`}>
              <path
                className={styles.extLimbStroke}
                d="M97 83C106 86 111 91 112 96"
                strokeWidth="3.1"
                strokeLinecap="round"
              />
              <circle className={styles.extLimbFill} cx="112" cy="97" r="2.7" />
              <path
                className={styles.chefBowlProp}
                d="M101 89H123C122.5 97 118 102 112 102C106 102 101.5 97 101 89Z"
                fill={BRAND_COLORS.surface}
                stroke={BRAND_COLORS.ink}
                strokeWidth="2.1"
                strokeLinejoin="round"
              />
            </g>
          </g>

          {/* Signature Lime Sprout next to Chef Hat */}
          <g className={`${styles.sprout} ${styles.chefSproutOrigin}`}>
            <path
              className={styles.extLimbStroke}
              d="M51 39L47 32"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
            <path
              d="M47 33C41.5 34.5 36.5 31 37 26.5C41 25 45.5 28 47 33Z"
              fill={BRAND_COLORS.lime}
              stroke={BRAND_COLORS.ink}
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
            <path
              d="M47 33C47 26 52 20.5 58 21C59 27 54 32.5 47 33Z"
              fill={BRAND_COLORS.lime}
              stroke={BRAND_COLORS.ink}
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
          </g>

          {/* Egg-White Chef Body */}
          <path
            d="M32 94C32 62 45 36 66 36C87 36 100 62 100 94C100 118 87 127 66 127C45 127 32 118 32 94Z"
            fill={BRAND_COLORS.surface}
            stroke={BRAND_COLORS.ink}
            strokeWidth="2.8"
            strokeLinejoin="round"
          />

          {/* Tilted Puffed White Chef Toque Hat */}
          <g transform="rotate(14 78 30)">
            <path
              d="M62 29C58 24 60 15 68 14C71 9 82 9 86 14C94 14 97 23 92 29Z"
              fill={BRAND_COLORS.surface}
              stroke={BRAND_COLORS.ink}
              strokeWidth="2.4"
              strokeLinejoin="round"
            />
            <rect
              x="64"
              y="28"
              width="26"
              height="8.5"
              rx="2"
              fill={BRAND_COLORS.surface}
              stroke={BRAND_COLORS.ink}
              strokeWidth="2.2"
            />
            <line
              x1="72"
              y1="20"
              x2="72"
              y2="27"
              stroke={BRAND_COLORS.ink}
              strokeWidth="1.6"
              strokeLinecap="round"
            />
            <line
              x1="82"
              y1="20"
              x2="82"
              y2="27"
              stroke={BRAND_COLORS.ink}
              strokeWidth="1.6"
              strokeLinecap="round"
            />
          </g>

          {/* Apron Tie Strings */}
          <path
            d="M97 95Q106 94 109 101M97 96Q106 102 105 107"
            stroke={BRAND_COLORS.orange}
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <path
            d="M97 95Q106 94 109 101"
            stroke={BRAND_COLORS.ink}
            strokeWidth="1.1"
            strokeLinecap="round"
          />

          {/* Orange Apron + Front Pocket + White rp Mark */}
          <path
            d="M47 71V83M85 71V83"
            stroke={BRAND_COLORS.ink}
            strokeWidth="4.5"
            strokeLinecap="round"
          />
          <path
            d="M47 71V83M85 71V83"
            stroke={BRAND_COLORS.orange}
            strokeWidth="2.3"
            strokeLinecap="round"
          />
          <path
            d="M45 81H87L98 119Q66 128 34 119Z"
            fill={BRAND_COLORS.orange}
            stroke={BRAND_COLORS.ink}
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <path
            d="M51 103H81C81 114 74 119 66 119C58 119 51 114 51 103Z"
            fill={BRAND_COLORS.orange}
            stroke={BRAND_COLORS.ink}
            strokeWidth="2"
          />
          <g transform="translate(41 72.5) scale(0.048)" strokeLinejoin="round">
            <path
              fill={BRAND_COLORS.surface}
              fillRule="evenodd"
              d={brandMark.whitePath}
            />
            <path
              fill={BRAND_COLORS.surface}
              fillOpacity="0.9"
              fillRule="evenodd"
              d={brandMark.accentPath}
            />
          </g>

          {/* Front Mixing Bowl & Stirring Whisk (chef-stir) */}
          <g className={styles.chefStirGroup}>
            <path
              className={styles.chefWhisk}
              d="M66 93L55 77"
              stroke={BRAND_COLORS.ink}
              strokeWidth="2.4"
              strokeLinecap="round"
            />
            <path
              d="M51 92H81C80 103 74 108 66 108C58 108 52 103 51 92Z"
              fill={BRAND_COLORS.surface}
              stroke={BRAND_COLORS.ink}
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
            <path
              d="M55 92Q66 87 77 92"
              fill={BRAND_COLORS.lime}
              stroke={BRAND_COLORS.ink}
              strokeWidth="1.6"
            />
          </g>

          {/* Chef Expressive Face */}
          <g className={styles.face}>
            <g className={`${styles.eyesOpen} ${styles.chefEyesOrigin}`}>
              <circle cx="56" cy="59" r="2.9" fill={BRAND_COLORS.ink} />
              <circle cx="76" cy="59" r="2.9" fill={BRAND_COLORS.ink} />
            </g>
            <g
              className={styles.eyesHappy}
              stroke={BRAND_COLORS.ink}
              strokeWidth="2.2"
              strokeLinecap="round"
            >
              <path d="M53 59.5Q56 56.2 59 59.5" />
              <path d="M73 59.5Q76 56.2 79 59.5" />
            </g>
            <g
              className={styles.eyesSleep}
              stroke={BRAND_COLORS.ink}
              strokeWidth="2.1"
              strokeLinecap="round"
            >
              <path d="M53 58.8Q56 61.8 59 58.8" />
              <path d="M73 58.8Q76 61.8 79 58.8" />
            </g>
            <path
              className={styles.mouthCalm}
              d="M62.5 62.5Q66 66 69.5 62.5"
              stroke={BRAND_COLORS.ink}
              strokeWidth="2.1"
              strokeLinecap="round"
            />
            <path
              className={styles.mouthHappy}
              d="M61.8 62.2H70.2A4.2 4.2 0 0 1 61.8 62.2Z"
              fill={BRAND_COLORS.ink}
            />
            <circle
              className={styles.mouthSurprised}
              cx="66"
              cy="63.5"
              r="2.4"
              fill={BRAND_COLORS.ink}
            />
          </g>
        </g>
      </g>

      <g className={styles.sittingLegs}>
        <g className={styles.dangleLeftChef}>
          <path
            d="M54 142C52.5 148 52.5 153 53.5 157"
            className={styles.extLimbStroke}
            strokeWidth="3.3"
            strokeLinecap="round"
          />
          <ellipse className={styles.extLimbFill} cx="51.5" cy="158" rx="4.4" ry="2.1" />
        </g>
        <g className={styles.dangleRightChef}>
          <path
            d="M78 142C79.5 148 79.5 153 78.5 157"
            className={styles.extLimbStroke}
            strokeWidth="3.3"
            strokeLinecap="round"
          />
          <ellipse className={styles.extLimbFill} cx="80.5" cy="158" rx="4.4" ry="2.1" />
        </g>
      </g>

      <g className={`${styles.peekPaws} ${styles.extLimbFill}`}>
        <rect x="34" y="140" width="9.5" height="5.5" rx="2.7" />
        <rect x="88.5" y="140" width="9.5" height="5.5" rx="2.7" />
      </g>

      <g className={styles.sleepBubbles}>
        <g className={styles.zSmall}>
          <circle
            cx="106"
            cy="32"
            r="6.2"
            fill={BRAND_COLORS.surface}
            stroke={BRAND_COLORS.ink}
            strokeWidth="1.8"
          />
          <path
            d="M103.8 30H108.2L103.8 34.2H108.2"
            stroke={BRAND_COLORS.ink}
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
        <g className={styles.zLarge}>
          <circle
            cx="117"
            cy="17"
            r="8.5"
            fill={BRAND_COLORS.surface}
            stroke={BRAND_COLORS.ink}
            strokeWidth="1.9"
          />
          <path
            d="M113.8 14H120.2L113.8 20H120.2"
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
        <line x1="39" y1="14" x2="34" y2="8" />
        <line x1="66" y1="4" x2="66" y2="-2" stroke={BRAND_COLORS.lime} />
        <line x1="93" y1="14" x2="98" y2="8" />
      </g>
    </svg>
  );
}

export const MascotRenderer = memo(function MascotRenderer({ id }: MascotRendererProps) {
  switch (id) {
    case "emerald-athlete":
      return <EmeraldAthleteRig />;
    case "orange-gamer":
      return <OrangeGamerRig />;
    case "pink-artist":
      return <PinkArtistRig />;
    case "lime-thinker":
      return <LimeThinkerRig />;
    case "black-hacker":
      return <BlackHackerRig />;
    case "chef":
      return <ChefRig />;
  }
});
