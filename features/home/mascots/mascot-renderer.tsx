import { memo } from "react";
import { brandMark } from "@/config/brand";
import { BRAND_COLORS, EXPORT_COLORS, MASCOT_PALETTE } from "@/lib/brand-colors";
import type { MascotId } from "./types";
import styles from "./mascots.module.css";

interface MascotRendererProps {
  id: MascotId;
}

/**
 * 1. Ramu Jobseeker ("Berang-berang"): The Hero Jobseeker Mascot
 * Updated to the new Ramu character sheet: swept double spiky orange hair tuft,
 * mint-green iris ring eyes & expressive eyebrows, rounded cream cheeks tapering to the collar,
 * wider oval nose, coral blushes, two-tone orange+ink tail, dressed in crisp white collared
 * shirt, black necktie, green lanyard with orange ID badge, charcoal briefcase & raised `CV ✓` card.
 */
function OrangeOtterRig() {
  const coatFill = BRAND_COLORS.orange;
  const coatShade = MASCOT_PALETTE.owlOrangeDeep;
  const creamFill = MASCOT_PALETTE.otterCream;
  const creamShade = MASCOT_PALETTE.otterCreamShade;
  const armFill = BRAND_COLORS.orange;
  const armShade = MASCOT_PALETTE.otterArmShade;
  const pawFill = BRAND_COLORS.ink;
  const shirtFill = BRAND_COLORS.surface;
  const shirtShade = EXPORT_COLORS.borderSoft;
  const briefcaseBody = MASCOT_PALETTE.charcoalFill;
  const briefcaseFlap = MASCOT_PALETTE.backpackFill;

  return (
    <svg
      className={`${styles.svg} ${styles.emeraldSvg}`}
      viewBox="0 0 120 144"
      fill="none"
      overflow="visible"
      aria-hidden="true"
      focusable="false"
    >
      <ellipse className={styles.groundShadow} cx="60" cy="134" rx="26" ry="3.4" />

      <g className={styles.stageClipEmerald}>
        <g className={`${styles.rigBody} ${styles.emeraldBodyOrigin}`}>
          {/* Two-Tone Ramu Otter Tail Behind Left Hip/Briefcase (orange top + ink underside) */}
          <g className={`${styles.sprout} ${styles.emeraldSproutOrigin}`}>
            <path
              d="M36 105C22 106 8 109.5 4.5 117.5C2.5 122.5 9.5 128 24.5 128C32 128 36 123.5 38 117.5Z"
              fill={BRAND_COLORS.ink}
              stroke={BRAND_COLORS.ink}
              strokeWidth="2.1"
              strokeLinejoin="round"
            />
            <path
              d="M36.5 106C23 106.8 10 110.2 6.5 116.5C12.5 118.8 24 118.2 36.8 113.5Z"
              fill={coatFill}
            />
          </g>

          {/* Standing Sturdy Otter Legs & Ink Flat Paws */}
          <g className={styles.standingLegs}>
            <g className={`${styles.legLeft} ${styles.emeraldLegLeftOrigin}`}>
              <path
                d="M34 102H51L48.5 128.5H34.5Z"
                fill={coatFill}
                stroke={BRAND_COLORS.ink}
                strokeWidth="2.2"
                strokeLinejoin="round"
              />
              <path
                d="M45 107C48.2 114 48.2 121.5 46.5 128H42.8C44.5 121.5 44.5 114 45 107Z"
                fill={armShade}
                opacity="0.5"
              />
              <path
                d="M28.5 130.8C28.5 127.4 33.8 126.2 40.5 126.5C45.4 126.7 48.5 128.5 48.1 131.2C47.8 132.2 44.8 132.4 40 132.4C33.8 132.4 28.5 132.2 28.5 130.8Z"
                fill={pawFill}
                stroke={BRAND_COLORS.ink}
                strokeWidth="1.9"
                strokeLinejoin="round"
              />
            </g>
            <g className={`${styles.legRight} ${styles.emeraldLegRightOrigin}`}>
              <path
                d="M69 102H86L85.5 128.5H71.5Z"
                fill={coatFill}
                stroke={BRAND_COLORS.ink}
                strokeWidth="2.2"
                strokeLinejoin="round"
              />
              <path
                d="M75 107C71.8 114 71.8 121.5 73.5 128H77.2C75.5 121.5 75.5 114 75 107Z"
                fill={armShade}
                opacity="0.5"
              />
              <path
                d="M71.9 131.2C71.5 128.5 74.6 126.7 79.5 126.5C86.2 126.2 91.5 127.4 91.5 130.8C91.5 132.2 86.2 132.4 80 132.4C75.2 132.4 72.2 132.2 71.9 131.2Z"
                fill={pawFill}
                stroke={BRAND_COLORS.ink}
                strokeWidth="1.9"
                strokeLinejoin="round"
              />
            </g>
          </g>

          {/* Articulated Directional Stride Legs (2-segment orange fur + dark otter paws) */}
          <g className={styles.strideLegs}>
            <g className={styles.strideLegBack}>
              <path
                d="M49 97H63L61.5 116H51Z"
                fill={coatShade}
                stroke={BRAND_COLORS.ink}
                strokeWidth="2.2"
                strokeLinejoin="round"
              />
              <g className={styles.strideKneeBack}>
                <path
                  d="M51 114H61.5L60.5 128.5H52Z"
                  fill={coatShade}
                  stroke={BRAND_COLORS.ink}
                  strokeWidth="2.2"
                  strokeLinejoin="round"
                />
                <g className={styles.strideFootBack}>
                  <path
                    d="M50.5 128.5H61.8C66.5 128.5 68.5 133.2 65.5 133.4H50.5C48.5 133.4 48.9 128.5 50.5 128.5Z"
                    fill={pawFill}
                    stroke={BRAND_COLORS.ink}
                    strokeWidth="1.9"
                    strokeLinejoin="round"
                  />
                </g>
              </g>
            </g>

            <g className={styles.strideLegFront}>
              <path
                d="M57 97H71L69.5 116H59Z"
                fill={coatFill}
                stroke={BRAND_COLORS.ink}
                strokeWidth="2.3"
                strokeLinejoin="round"
              />
              <g className={styles.strideKneeFront}>
                <path
                  d="M59 114H69.5L68 128.5H59.5Z"
                  fill={coatFill}
                  stroke={BRAND_COLORS.ink}
                  strokeWidth="2.3"
                  strokeLinejoin="round"
                />
                <g className={styles.strideFootFront}>
                  <path
                    d="M58 128.5H69.2C73.8 128.5 75.8 133.2 72.8 133.4H58C56 133.4 56.4 128.5 58 128.5Z"
                    fill={pawFill}
                    stroke={BRAND_COLORS.ink}
                    strokeWidth="1.9"
                    strokeLinejoin="round"
                  />
                </g>
              </g>
            </g>
          </g>

          {/* Small Rounded Ramu Side Ears */}
          <g>
            <path
              d="M30 36.5C22.8 35.2 20.5 41 25.4 43.2C28 44.2 30.2 42.4 30.2 39.8Z"
              fill={coatFill}
              stroke={BRAND_COLORS.ink}
              strokeWidth="2"
              strokeLinejoin="round"
            />
            <path
              d="M28.2 38.8C25.7 38.3 24.8 40.4 26.4 41.3"
              stroke={BRAND_COLORS.ink}
              strokeWidth="1.4"
              strokeLinecap="round"
            />
            <path
              d="M90 36.5C97.2 35.2 99.5 41 94.6 43.2C92 44.2 89.8 42.4 89.8 39.8Z"
              fill={coatFill}
              stroke={BRAND_COLORS.ink}
              strokeWidth="2"
              strokeLinejoin="round"
            />
            <path
              d="M91.8 38.8C94.3 38.3 95.2 40.4 93.6 41.3"
              stroke={BRAND_COLORS.ink}
              strokeWidth="1.4"
              strokeLinecap="round"
            />
          </g>

          {/* Ramu Head with Swept Double Hair Tuft, Rounded Cheeks & Tapered Neck + Lower Body */}
          <path
            d="M75.5 22C85.5 26 91 34.8 92 44.5C92.6 51.2 90 56.2 87.5 58.5C94 72 94.5 96 89 111.5C84 118 73.5 120 60 120C46.5 120 36 118 31 111.5C25.5 96 26 72 32.5 58.5C30 56.2 27.4 51.2 28 44.5C28.8 36.2 32.5 29 39 24.5C35.8 22.8 33.4 20.8 32.8 18.8C36.6 13.8 45.2 13 54 14.2C52 10.4 49.4 7.2 46.5 5.8C58.2 4.2 71 9.5 75.5 22Z"
            fill={coatFill}
          />
          {/* Subtle Orange Flank Shading */}
          <path
            d="M82 95C85 104 84 112 80 116C85 114.5 88 111.5 89.5 107.5C92.5 99 93 89 91.5 80C88.5 85 85.5 90.5 82 95Z"
            fill={coatShade}
            opacity="0.58"
          />
          {/* Ramu Scalloped Cream Face Mask + Lower Belly Visible Beneath Dress Shirt */}
          <path
            d="M60 31.8C64.6 31.8 68.4 30.2 73.6 30.6C81.8 31.2 88.2 36.2 90.6 44.2C91.4 50.4 89.2 55.8 85.5 59.5H34.5C30.8 55.8 28.6 50.4 29.4 44.2C31.8 36.2 38.2 31.2 46.4 30.6C51.6 30.2 55.4 31.8 60 31.8ZM38.5 98H81.5C80.5 111.5 72.5 118.8 60 118.8C47.5 118.8 39.5 111.5 38.5 98Z"
            fill={creamFill}
          />
          {/* Golden-Apricot Chin Crescent & Lower Belly Shading */}
          <path d="M51 54.5Q60 57 69 54.5Q60 61.5 51 54.5Z" fill={creamShade} />
          <path
            d="M41.5 108Q60 114 78.5 108C76 115 69.5 118.8 60 118.8C50.5 118.8 44 115 41.5 108Z"
            fill={creamShade}
          />

          {/* Jobseeker Costume: Crisp White Collared Dress Shirt */}
          <path
            d="M32 58.5C38 62.5 49 65.5 60 65.5C71 65.5 82 62.5 88 58.5C92.5 69.5 93.5 84.5 90.5 99.5C83.5 105.5 71 106.5 60.5 102.2C50 106.5 36.5 105.5 29.5 99.5C26.5 84.5 27.5 69.5 32 58.5Z"
            fill={shirtFill}
            stroke={BRAND_COLORS.ink}
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
          {/* Subtle Shirt Hem & Under-Collar Soft Shading */}
          <path
            d="M30.4 95.5C37.5 101.2 49.5 101.8 60.5 98.2C71.5 101.8 83 101.2 89.6 95.5L90.2 99.2C83.5 105 71 106 60.5 101.8C50 106 36.5 105 29.8 99.2Z"
            fill={shirtShade}
            opacity="0.72"
          />

          {/* Green Lanyard Diagonal Strap (Tucked Under Left Collar) */}
          <path
            d="M32.8 58.8L54.2 73.2L51.2 77.2L30.8 64Z"
            fill={BRAND_COLORS.green}
            stroke={BRAND_COLORS.ink}
            strokeWidth="1.5"
            strokeLinejoin="round"
          />

          {/* Black Necktie (Center-Right of Collar Opening) */}
          <g>
            <path
              d="M65.8 70.2L70.8 70.2L74.5 92.8L68.3 100.8L62.1 92.8Z"
              fill={MASCOT_PALETTE.charcoalFill}
              stroke={BRAND_COLORS.ink}
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
            <path
              d="M68.3 71L70.5 71L73.7 92.4L68.3 99.6Z"
              fill={BRAND_COLORS.ink}
              opacity="0.55"
            />
            <path
              d="M63.8 63.6H72.8L71.1 70.8H65.5Z"
              fill={MASCOT_PALETTE.charcoalFill}
              stroke={BRAND_COLORS.ink}
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
          </g>

          {/* Folded White Dress Shirt Collar Flaps */}
          <path
            d="M32.5 58.5C41 61.5 51.5 63.2 61.8 64.6L53.5 72.2C44.5 69.8 36.5 65.5 31 61.5Z"
            fill={shirtFill}
            stroke={BRAND_COLORS.ink}
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <path
            d="M87.5 58.5C80.5 61.2 73.5 63 67.5 64.4L75.2 72C81.8 69.5 86.2 65.5 89 61.5Z"
            fill={shirtFill}
            stroke={BRAND_COLORS.ink}
            strokeWidth="1.8"
            strokeLinejoin="round"
          />

          {/* Orange Jobseeker ID Card Badge with Dark Clip */}
          <g>
            <rect
              x="44.2"
              y="74.5"
              width="15.5"
              height="18.2"
              rx="2.6"
              fill={coatFill}
              stroke={BRAND_COLORS.ink}
              strokeWidth="1.7"
            />
            <rect
              x="46.4"
              y="77.2"
              width="11.1"
              height="13.2"
              rx="1.3"
              fill={shirtFill}
              stroke={BRAND_COLORS.ink}
              strokeWidth="1"
            />
            <line
              x1="48.5"
              y1="81"
              x2="55.3"
              y2="81"
              stroke={MASCOT_PALETTE.slateMuted}
              strokeWidth="1.8"
              strokeLinecap="round"
            />
            <line
              x1="48.5"
              y1="84.4"
              x2="55.3"
              y2="84.4"
              stroke={MASCOT_PALETTE.slateMuted}
              strokeWidth="1.8"
              strokeLinecap="round"
            />
            <line
              x1="48.5"
              y1="87.8"
              x2="52.6"
              y2="87.8"
              stroke={MASCOT_PALETTE.slateMuted}
              strokeWidth="1.8"
              strokeLinecap="round"
            />
            <rect
              x="49.5"
              y="71.2"
              width="5"
              height="5.2"
              rx="1.4"
              fill={MASCOT_PALETTE.charcoalFill}
              stroke={BRAND_COLORS.ink}
              strokeWidth="1.4"
            />
          </g>

          {/* Clean Outer Ink Contour Around Ramu Hair Tuft, Head & Lower Body */}
          <path
            d="M32.5 58.5C30 56.2 27.4 51.2 28 44.5C28.8 36.2 32.5 29 39 24.5C35.8 22.8 33.4 20.8 32.8 18.8C36.6 13.8 45.2 13 54 14.2C52 10.4 49.4 7.2 46.5 5.8C58.2 4.2 71 9.5 75.5 22C85.5 26 91 34.8 92 44.5C92.6 51.2 90 56.2 87.5 58.5M89.6 100C89.8 104.5 89.5 108.5 89 111.5C84 118 73.5 120 60 120C46.5 120 36 118 31 111.5C30.5 108.5 30.2 104.5 30.4 100"
            stroke={BRAND_COLORS.ink}
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Expressive New Ramu Face: Eyebrows, Green-Ringed Eyes, Oval Nose & Coral-Tongue Smiles */}
          <g className={styles.face}>
            {/* Expressive Curved Dark Eyebrows */}
            <g stroke={BRAND_COLORS.ink} strokeWidth="2.1" strokeLinecap="round">
              <path d="M41.8 30.8Q46.2 28.4 50.6 30.2" />
              <path d="M69.4 30.2Q73.8 28.4 78.2 30.8" />
            </g>

            {/* Ramu Eyes with Mint-Green Outer Iris Ring, Dark Pupil & Catchlight */}
            <g className={`${styles.eyesOpen} ${styles.emeraldEyesOrigin}`}>
              <ellipse cx="46.2" cy="38.2" rx="4.3" ry="4.6" fill={BRAND_COLORS.green} />
              <ellipse cx="47.2" cy="38.2" rx="3.3" ry="3.7" fill={BRAND_COLORS.ink} />
              <circle cx="46" cy="36.8" r="1.25" fill={BRAND_COLORS.surface} />
              <ellipse cx="73.8" cy="38.2" rx="4.3" ry="4.6" fill={BRAND_COLORS.green} />
              <ellipse cx="72.8" cy="38.2" rx="3.3" ry="3.7" fill={BRAND_COLORS.ink} />
              <circle cx="71.6" cy="36.8" r="1.25" fill={BRAND_COLORS.surface} />
            </g>
            <g
              className={styles.eyesHappy}
              stroke={BRAND_COLORS.ink}
              strokeWidth="2.3"
              strokeLinecap="round"
            >
              <path d="M43.2 39Q47 34.8 50.8 39" />
              <path d="M69.2 39Q73 34.8 76.8 39" />
            </g>
            <g
              className={styles.eyesSleep}
              stroke={BRAND_COLORS.ink}
              strokeWidth="2.2"
              strokeLinecap="round"
            >
              <path d="M43.4 38.6Q47 41.8 50.6 38.6" />
              <path d="M69.4 38.6Q73 41.8 76.6 38.6" />
            </g>

            {/* Rosy Coral Cheek Blushes */}
            <ellipse
              cx="39.5"
              cy="44.2"
              rx="3.9"
              ry="2.2"
              fill={MASCOT_PALETTE.coralAccent}
              opacity="0.9"
            />
            <ellipse
              cx="80.5"
              cy="44.2"
              rx="3.9"
              ry="2.2"
              fill={MASCOT_PALETTE.coralAccent}
              opacity="0.9"
            />

            {/* Soft Rounded Dark Bean Nose */}
            <path
              d="M60 37.6C64.8 37.6 67.2 39.7 66.5 42.2C65.8 44.5 62.6 45.6 60 45.6C57.4 45.6 54.2 44.5 53.5 42.2C52.8 39.7 55.2 37.6 60 37.6Z"
              fill={BRAND_COLORS.ink}
            />

            {/* Cute Wide `w` Ramu Mouth & Sheet-Matched Happy / Surprised Variants */}
            <g className={styles.mouthCalm}>
              <path
                d="M60 45.4V47.6M52.4 47Q56.2 51.2 60 47.6Q63.8 51.2 67.6 47"
                stroke={BRAND_COLORS.ink}
                strokeWidth="2.1"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </g>
            <g className={styles.mouthHappy}>
              <path
                d="M53.4 47.6H66.6A6.6 6.2 0 0 1 53.4 47.6Z"
                fill={BRAND_COLORS.ink}
                stroke={BRAND_COLORS.ink}
                strokeWidth="1.4"
                strokeLinejoin="round"
              />
              <path
                d="M56.2 51.4Q60 49.4 63.8 51.4A4.6 3.2 0 0 1 56.2 51.4Z"
                fill={MASCOT_PALETTE.coralAccent}
              />
            </g>
            <g className={styles.mouthSurprised}>
              <ellipse cx="60" cy="49.8" rx="2.7" ry="3.4" fill={BRAND_COLORS.ink} />
              <ellipse
                cx="60"
                cy="51.3"
                rx="1.6"
                ry="1.3"
                fill={MASCOT_PALETTE.coralAccent}
              />
            </g>
          </g>

          {/* White Rolled-Cuff Dress Sleeves, Orange Otter Paws, Briefcase & Raised `CV ✓` Card */}
          <g className={styles.regularArms}>
            {/* Viewer-Left Arm (Otter's Right Arm): Rolled White Cuff + Orange Paw + Charcoal Briefcase */}
            <g className={`${styles.armLeft} ${styles.emeraldArmLeftOrigin}`}>
              {/* Dark Briefcase Held at Left Side */}
              <g className={styles.jobseekerBriefcase}>
                {/* Briefcase Handle */}
                <path
                  className={styles.studentDarkShell}
                  d="M16.5 96.5V92C16.5 89.2 18.8 87.5 21.8 87.5H25.2C28.2 87.5 30.5 89.2 30.5 92V96.5"
                  strokeWidth="3.8"
                  strokeLinecap="round"
                  fill="none"
                />
                {/* Briefcase Body */}
                <rect
                  className={styles.studentDarkShell}
                  x="4.5"
                  y="95.5"
                  width="38"
                  height="28.5"
                  rx="4.6"
                  fill={briefcaseBody}
                  strokeWidth="2.2"
                />
                {/* Briefcase Flap */}
                <path
                  className={styles.studentDarkShell}
                  d="M4.5 100.1C4.5 97.6 6.5 95.5 9.1 95.5H37.9C40.5 95.5 42.5 97.6 42.5 100.1V107.8C42.5 110.2 40.5 111.8 37.8 111.8H9.2C6.5 111.8 4.5 110.2 4.5 107.8Z"
                  fill={briefcaseFlap}
                  strokeWidth="2"
                  strokeLinejoin="round"
                />
                {/* Bright Orange Square Clasp */}
                <rect
                  x="20.4"
                  y="108.5"
                  width="6.2"
                  height="6.2"
                  rx="1.4"
                  fill={coatFill}
                  stroke={BRAND_COLORS.ink}
                  strokeWidth="1.6"
                />
              </g>

              {/* White Short Sleeve + Rolled Cuff */}
              <path
                d="M32 61.5C24.5 66 20 73.5 19.5 80L31.5 83.2C32.8 78.2 35.5 74 39 70.5Z"
                fill={shirtFill}
                stroke={BRAND_COLORS.ink}
                strokeWidth="2"
                strokeLinejoin="round"
              />
              <path
                d="M18.6 77.5L32.4 81L31.2 85.4L17.4 82Z"
                fill={shirtFill}
                stroke={BRAND_COLORS.ink}
                strokeWidth="1.8"
                strokeLinejoin="round"
              />
              {/* Orange Otter Paw Gripping Briefcase Handle */}
              <path
                d="M19.5 82.8C18.5 88.2 21 92.6 25 92.6C28.8 92.6 31.2 88.5 30.2 83.8Z"
                fill={armFill}
                stroke={BRAND_COLORS.ink}
                strokeWidth="2"
                strokeLinejoin="round"
              />
              <g stroke={BRAND_COLORS.ink} strokeWidth="1.4" strokeLinecap="round">
                <line x1="22.8" y1="90.6" x2="22.8" y2="92.3" />
                <line x1="25.2" y1="90.8" x2="25.2" y2="92.5" />
                <line x1="27.6" y1="90.5" x2="27.6" y2="92.2" />
              </g>
            </g>

            {/* Viewer-Right Arm (Otter's Left Arm): White Sleeve + Raised `CV ✓` Card & Action Paws */}
            <g className={`${styles.armRight} ${styles.emeraldArmRightOrigin}`}>
              {/* White Short Sleeve + Rolled Cuff */}
              <path
                d="M88 61.5C95.5 66.5 100 74.5 100.5 81L88.5 84C87.2 79 84.5 74.5 81 70.8Z"
                fill={shirtFill}
                stroke={BRAND_COLORS.ink}
                strokeWidth="2"
                strokeLinejoin="round"
              />
              <path
                d="M101.4 78.5L87.6 82L88.8 86.2L102.6 82.8Z"
                fill={shirtFill}
                stroke={BRAND_COLORS.ink}
                strokeWidth="1.8"
                strokeLinejoin="round"
              />

              {/* Default Jobseeker Pose: Raised `CV ✓` Card Held in Orange Paw */}
              <g className={styles.jobseekerOpenHand}>
                <g transform="rotate(9 101 64)">
                  <rect
                    x="84.5"
                    y="40"
                    width="32"
                    height="41"
                    rx="4.2"
                    fill={shirtFill}
                    stroke={BRAND_COLORS.ink}
                    strokeWidth="2.3"
                  />
                  <text
                    x="95.5"
                    y="53"
                    textAnchor="middle"
                    fill={BRAND_COLORS.ink}
                    fontSize="8.8"
                    fontWeight="900"
                    fontFamily="sans-serif"
                  >
                    CV
                  </text>
                  <path
                    d="M104.2 49.4L106.8 52.3L111.8 46.2"
                    stroke={coatFill}
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <line
                    x1="90"
                    y1="59.5"
                    x2="111"
                    y2="59.5"
                    stroke={MASCOT_PALETTE.slateMuted}
                    strokeWidth="2.1"
                    strokeLinecap="round"
                  />
                  <line
                    x1="90"
                    y1="65"
                    x2="111"
                    y2="65"
                    stroke={MASCOT_PALETTE.slateMuted}
                    strokeWidth="2.1"
                    strokeLinecap="round"
                  />
                  <line
                    x1="90"
                    y1="70.5"
                    x2="108.5"
                    y2="70.5"
                    stroke={MASCOT_PALETTE.slateMuted}
                    strokeWidth="2.1"
                    strokeLinecap="round"
                  />
                  <line
                    x1="90"
                    y1="76"
                    x2="100"
                    y2="76"
                    stroke={MASCOT_PALETTE.slateMuted}
                    strokeWidth="2.1"
                    strokeLinecap="round"
                  />
                </g>
                {/* Orange Otter Paw + Dark Finger Pad Holding Bottom of CV Card */}
                <path
                  d="M90.5 84C90.2 90 94.5 94.2 99.8 93.4C104.5 92.6 107.2 87.8 105.5 82.2C104.2 78.2 99.5 77 95 79Z"
                  fill={armFill}
                  stroke={BRAND_COLORS.ink}
                  strokeWidth="2.1"
                  strokeLinejoin="round"
                />
                <ellipse cx="99.6" cy="80.2" rx="3.4" ry="2.4" fill={BRAND_COLORS.ink} />
              </g>

              {/* Simple Open Orange Paw Used When Waving / Climbing / Coffee / Checking Watch */}
              <g className={styles.jobseekerActionPaw}>
                <path
                  d="M89.8 83.8C89 89.2 92 93.5 96.2 93.2C100.2 92.8 102.5 88.5 101.2 83.2Z"
                  fill={armFill}
                  stroke={BRAND_COLORS.ink}
                  strokeWidth="2"
                  strokeLinejoin="round"
                />
                <g stroke={BRAND_COLORS.ink} strokeWidth="1.4" strokeLinecap="round">
                  <line x1="93.2" y1="90.8" x2="93.3" y2="92.8" />
                  <line x1="95.8" y1="91.2" x2="95.9" y2="93.2" />
                  <line x1="98.3" y1="90.7" x2="98.5" y2="92.7" />
                </g>
              </g>

              {/* Cute Otter Thumbs-Up Paw (points straight up when rotated ~-120deg) */}
              <path
                className={styles.jobseekerThumbsHand}
                d="M90 86.5C89.5 84.2 93 83 95.8 85L98.8 90.2C100.5 93 96.5 95.5 94.2 92.8L90.8 90.5C89.5 89.5 90 87.8 90 86.5Z"
                fill={armFill}
                stroke={BRAND_COLORS.ink}
                strokeWidth="1.9"
                strokeLinejoin="round"
              />

              {/* Downward Pointing Otter Paw + Tap Cue (jobseeker-point-upload) */}
              <g className={styles.jobseekerPointHand}>
                <path
                  d="M91 84.5H97V90.2C97 91.7 95.8 92.2 95 92.2V99C95 100.7 92 100.7 92 99V92.2C91.2 92.2 91 91.2 91 90Z"
                  fill={armFill}
                  stroke={BRAND_COLORS.ink}
                  strokeWidth="1.9"
                  strokeLinejoin="round"
                />
                <g className={styles.jobseekerUploadCue}>
                  <path
                    d="M88 104.5L93.5 110L99 104.5"
                    stroke={BRAND_COLORS.orange}
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <circle
                    cx="93.5"
                    cy="112"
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
                  x="91.5"
                  y="81.8"
                  width="7.4"
                  height="3.8"
                  rx="1.1"
                  fill={BRAND_COLORS.surface}
                  stroke={BRAND_COLORS.ink}
                  strokeWidth="1.5"
                />
                <circle cx="95.2" cy="83.7" r="1.2" fill={BRAND_COLORS.orange} />
              </g>

              {/* Warm Takeaway Coffee Cup (jobseeker-coffee) */}
              <g className={styles.jobseekerCoffeeGroup}>
                <path
                  d="M90 73H100L98.5 88H91.5Z"
                  fill={BRAND_COLORS.surface}
                  stroke={BRAND_COLORS.ink}
                  strokeWidth="2"
                  strokeLinejoin="round"
                />
                <path
                  d="M90.7 78H99.3L98.8 82.5H91.2Z"
                  fill={BRAND_COLORS.orange}
                  stroke={BRAND_COLORS.ink}
                  strokeWidth="1.2"
                />
                <rect
                  x="89"
                  y="70.5"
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
              d="M35 62C22 45 26 24 37 14"
              stroke={BRAND_COLORS.ink}
              strokeWidth="8.6"
              strokeLinecap="round"
            />
            <path
              d="M35 62C22 45 26 24 37 14"
              stroke={armFill}
              strokeWidth="5.2"
              strokeLinecap="round"
            />
            <path
              d="M35 62C29.5 54 27.5 45.5 28 37.5"
              stroke={shirtFill}
              strokeWidth="6.2"
              strokeLinecap="round"
            />
            <ellipse
              cx="37.5"
              cy="14"
              rx="4.2"
              ry="3"
              fill={armFill}
              stroke={BRAND_COLORS.ink}
              strokeWidth="2"
            />
            <path
              d="M85 62C98 45 94 24 83 14"
              stroke={BRAND_COLORS.ink}
              strokeWidth="8.6"
              strokeLinecap="round"
            />
            <path
              d="M85 62C98 45 94 24 83 14"
              stroke={armFill}
              strokeWidth="5.2"
              strokeLinecap="round"
            />
            <path
              d="M85 62C90.5 54 92.5 45.5 92 37.5"
              stroke={shirtFill}
              strokeWidth="6.2"
              strokeLinecap="round"
            />
            <ellipse
              cx="82.5"
              cy="14"
              rx="4.2"
              ry="3"
              fill={armFill}
              stroke={BRAND_COLORS.ink}
              strokeWidth="2"
            />
          </g>
        </g>
      </g>

      <g className={styles.celebrateSparks}>
        <path
          d="M27 12C29 9 33 9 35 6"
          stroke={BRAND_COLORS.lilac}
          strokeWidth="2.6"
          strokeLinecap="round"
        />
        <rect
          x="74"
          y="3"
          width="3.6"
          height="6"
          rx="1"
          transform="rotate(-20 75 6)"
          fill={BRAND_COLORS.green}
        />
        <path
          d="M84 11C87 7 91 8 94 4"
          stroke={BRAND_COLORS.lilac}
          strokeWidth="2.8"
          strokeLinecap="round"
        />
        <path
          d="M93 20L95 16L97 20L101 22L97 24L95 28L93 24L89 22Z"
          fill={MASCOT_PALETTE.magmaCore}
        />
        <circle cx="24" cy="24" r="2.2" fill={MASCOT_PALETTE.spaceBlue} />
      </g>
    </svg>
  );
}

/**
 * 2. Creator Otter ("Ramu"): The Content Creator (All Tools)
 * Built on the default Ramupod orange otter (`#ff861f` coat, buttercream cheeks,
 * flat wagging paddle tail) customized with a bright orange hoodie (`rp` chest badge
 * & drawstrings), sleek black studio headphones with `rp` earcups, dark
 * content gear backpack, and a vlog camera with fluffy deadcat mic & play screen.
 */
function OrangeCreatorRig() {
  const coatFill = BRAND_COLORS.orange;
  const coatShade = MASCOT_PALETTE.owlOrangeDeep;
  const creamFill = MASCOT_PALETTE.otterCream;
  const creamShade = MASCOT_PALETTE.otterCreamShade;
  const armShade = MASCOT_PALETTE.otterArmShade;
  const backpackFill = MASCOT_PALETTE.backpackFill;
  const backpackPocket = MASCOT_PALETTE.backpackPocket;
  const phoneShell = MASCOT_PALETTE.darkInk1e;
  const phoneInner = MASCOT_PALETTE.darkInk0d;

  return (
    <svg
      className={`${styles.svg} ${styles.gamerSvg}`}
      viewBox="0 0 120 164"
      fill="none"
      overflow="visible"
      aria-hidden="true"
      focusable="false"
    >
      <ellipse className={styles.groundShadow} cx="60" cy="154.5" rx="25" ry="3.4" />

      <g className={styles.stageClipPod}>
        <g className={`${styles.rigBody} ${styles.gamerBodyOrigin}`}>
          {/* Two-Tone Ramu Otter Tail Behind Hip (orange top + ink underside) */}
          <g className={`${styles.sprout} ${styles.podSproutOrigin}`}>
            <path
              d="M84 122C98 121 112 125.5 116 133.5C118 138 111 144 97 144C88.5 144 83 139.5 81.5 133.5Z"
              fill={BRAND_COLORS.ink}
              stroke={BRAND_COLORS.ink}
              strokeWidth="2.1"
              strokeLinejoin="round"
            />
            <path
              d="M84.5 123C97.5 122.4 110.5 126.5 114.5 132.5C108 134.8 96.5 134 84 129.5Z"
              fill={coatFill}
            />
          </g>

          {/* Dark Content Gear Backpack Behind Body */}
          <g>
            <path
              className={styles.studentDarkShell}
              d="M20 62C12 62 9 68 9 79V100C9 105 13 108 21 108H29V62Z"
              fill={backpackFill}
              strokeWidth="2.3"
              strokeLinejoin="round"
            />
            <path
              className={styles.studentDarkShell}
              d="M17 62V58C17 55.5 22 55.5 22 58V62"
              strokeWidth="2.1"
              strokeLinecap="round"
            />
            <path
              className={styles.studentDarkShell}
              d="M9 85H19V101H12.5C10.5 101 9 99 9 96.5Z"
              fill={backpackPocket}
              strokeWidth="1.9"
              strokeLinejoin="round"
            />
            <circle cx="15" cy="92.5" r="2.2" fill={BRAND_COLORS.orange} />
          </g>

          {/* Short Chubby Bare Otter Legs & Ink Flat Paws Beneath Long Hoodie */}
          <g className={styles.standingLegs}>
            <g className={`${styles.legLeft} ${styles.gamerLegLeftOrigin}`}>
              <path
                d="M36 133H53.5L51.5 149.5H36Z"
                fill={coatFill}
                stroke={BRAND_COLORS.ink}
                strokeWidth="2.2"
                strokeLinejoin="round"
              />
              <path
                d="M48 136C51 141 51 145 49.5 149H45.8C47.5 145 47.5 140 48 136Z"
                fill={armShade}
                opacity="0.52"
              />
              <path
                d="M31 151.6C31 147.8 36.5 146.8 44 147C49.5 147.2 52.5 149 52 152C51.7 153.2 48 153.6 43 153.6C36 153.6 31 153.2 31 151.6Z"
                fill={BRAND_COLORS.ink}
                stroke={BRAND_COLORS.ink}
                strokeWidth="1.9"
                strokeLinejoin="round"
              />
            </g>
            <g className={`${styles.legRight} ${styles.gamerLegRightOrigin}`}>
              <path
                d="M66.5 133H84L83.5 149.5H68.5Z"
                fill={coatFill}
                stroke={BRAND_COLORS.ink}
                strokeWidth="2.2"
                strokeLinejoin="round"
              />
              <path
                d="M72 136C69 141 69 145 70.5 149H74.2C72.5 145 72.5 140 72 136Z"
                fill={armShade}
                opacity="0.52"
              />
              <path
                d="M68 152C67.5 149 70.5 147.2 76 147C83.5 146.8 89 147.8 89 151.6C89 153.2 84 153.6 77 153.6C72 153.6 68.3 153.2 68 152Z"
                fill={BRAND_COLORS.ink}
                stroke={BRAND_COLORS.ink}
                strokeWidth="1.9"
                strokeLinejoin="round"
              />
            </g>
          </g>

          {/* Moving Hoodie Sleeves (left arm STILL carries compact vlog camera!) */}
          <g className={styles.regularArms}>
            <g className={`${styles.armLeft} ${styles.teeArmLeftOrigin}`}>
              <path
                d="M31 70C20 75 16 86 19 96"
                stroke={BRAND_COLORS.ink}
                strokeWidth="11.2"
                strokeLinecap="round"
              />
              <path
                d="M31 70C20 75 16 86 19 96"
                stroke={coatFill}
                strokeWidth="6.8"
                strokeLinecap="round"
              />
              {/* Compact Held Vlog Camera while Walking/Running */}
              <g transform="rotate(-14 14 96)">
                <ellipse
                  cx="13"
                  cy="84"
                  rx="4.8"
                  ry="2.8"
                  fill={MASCOT_PALETTE.slateMuted}
                  stroke={BRAND_COLORS.ink}
                  strokeWidth="1.4"
                />
                <rect
                  x="6"
                  y="86.5"
                  width="15"
                  height="11.5"
                  rx="2.6"
                  fill={MASCOT_PALETTE.darkInk23}
                  stroke={BRAND_COLORS.ink}
                  strokeWidth="1.8"
                />
                <rect
                  x="8.2"
                  y="89"
                  width="8.4"
                  height="6.4"
                  rx="1.2"
                  fill={BRAND_COLORS.orange}
                  stroke={BRAND_COLORS.ink}
                  strokeWidth="1"
                />
                <path d="M11.3 90.6L14.2 92.2L11.3 93.8Z" fill={BRAND_COLORS.surface} />
                <circle
                  className={styles.creatorRecLed}
                  cx="18.6"
                  cy="89.5"
                  r="1.3"
                  fill={BRAND_COLORS.error}
                />
              </g>
              <ellipse
                cx="19.5"
                cy="98"
                rx="4.5"
                ry="3.4"
                fill={coatFill}
                stroke={BRAND_COLORS.ink}
                strokeWidth="2"
              />
              <ellipse cx="19.5" cy="99" rx="2.6" ry="1.6" fill={creamFill} />
            </g>

            <g className={`${styles.armRight} ${styles.teeArmRightOrigin}`}>
              <path
                d="M89 70C100 75 104 86 101 96"
                stroke={BRAND_COLORS.ink}
                strokeWidth="11.2"
                strokeLinecap="round"
              />
              <path
                d="M89 70C100 75 104 86 101 96"
                stroke={coatFill}
                strokeWidth="6.8"
                strokeLinecap="round"
              />
              <ellipse
                cx="100.5"
                cy="98"
                rx="4.5"
                ry="3.4"
                fill={coatFill}
                stroke={BRAND_COLORS.ink}
                strokeWidth="2"
              />
              <ellipse cx="100.5" cy="99" rx="2.6" ry="1.6" fill={creamFill} />
              <g stroke={BRAND_COLORS.ink} strokeWidth="1.4" strokeLinecap="round">
                <line x1="98.4" y1="99.5" x2="98.2" y2="101.4" />
                <line x1="100.5" y1="99.8" x2="100.5" y2="101.8" />
                <line x1="102.6" y1="99.5" x2="102.8" y2="101.4" />
              </g>
            </g>
          </g>

          {/* Ramu Head with Rounded Cheeks, Tapered Neck & Long Cozy Hoodie Body */}
          <path
            d="M60 25C80.5 25 90.5 36.5 91.8 49C92.4 55 90.5 59 88.5 61.5C93.5 83 94 114 89 135C82 137.5 38 137.5 31 135C26 114 26.5 83 31.5 61.5C29.5 59 27.6 55 28.2 49C29.5 36.5 39.5 25 60 25Z"
            fill={coatFill}
          />
          {/* Subtle Right-Flank Hood/Body Shading */}
          <path
            d="M78 62C87 80 89 110 83.5 135H89C94 114 94 82 88.5 61.5C85 61 81.5 61 78 62Z"
            fill={coatShade}
            opacity="0.58"
          />
          {/* Ramu Scalloped Buttercream Cheeks & Muzzle Mask */}
          <path
            d="M60 36.8C64.6 36.8 68.4 35.2 73.6 35.6C81.8 36.2 88.2 41.2 90.2 49.2C91 55.2 88.6 60.5 83 64C76 67.5 44 67.5 37 64C31.4 60.5 29 55.2 29.8 49.2C31.8 41.2 38.2 36.2 46.4 35.6C51.6 35.2 55.4 36.8 60 36.8Z"
            fill={creamFill}
          />
          {/* Subtle Lower Muzzle / Chin Shadow */}
          <path d="M51 59.5Q60 62 69 59.5Q60 65.5 51 59.5Z" fill={creamShade} />

          {/* Clean Outer Ramu Head & Long Hoodie Contour */}
          <path
            d="M60 25C80.5 25 90.5 36.5 91.8 49C92.4 55 90.5 59 88.5 61.5C93.5 83 94 114 89 135C82 137.5 38 137.5 31 135C26 114 26.5 83 31.5 61.5C29.5 59 27.6 55 28.2 49C29.5 36.5 39.5 25 60 25Z"
            stroke={BRAND_COLORS.ink}
            strokeWidth="2.4"
            strokeLinejoin="round"
          />

          {/* Bright Orange Hoodie Hood Collar, Shoulder Straps, Drawstrings & `rp` Chest Badge */}
          <g>
            {/* Dark Backpack Shoulder Straps */}
            <path
              d="M36 62C34 72 34 81 36 90"
              stroke={MASCOT_PALETTE.darkInk1a}
              strokeWidth="4.4"
              strokeLinecap="round"
            />
            <path
              d="M84 62C86 72 86 81 84 90"
              stroke={MASCOT_PALETTE.darkInk1a}
              strokeWidth="4.4"
              strokeLinecap="round"
            />

            {/* Cozy Draped Hoodie Collar Fold */}
            <path
              d="M31 61Q60 72 89 61C90 67.5 85 73 60 74.5C35 73 30 67.5 31 61Z"
              fill={coatFill}
              stroke={BRAND_COLORS.ink}
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
            <path
              d="M37 64.5Q60 73 83 64.5"
              stroke={coatShade}
              strokeWidth="2.1"
              strokeLinecap="round"
            />

            {/* Crisp White Hoodie Drawstrings */}
            <path
              d="M52 72.5V86.5"
              stroke={BRAND_COLORS.ink}
              strokeWidth="3.6"
              strokeLinecap="round"
            />
            <path
              d="M52 72.5V86.5"
              stroke={BRAND_COLORS.surface}
              strokeWidth="2"
              strokeLinecap="round"
            />
            <path
              d="M68 72.5V86.5"
              stroke={BRAND_COLORS.ink}
              strokeWidth="3.6"
              strokeLinecap="round"
            />
            <path
              d="M68 72.5V86.5"
              stroke={BRAND_COLORS.surface}
              strokeWidth="2"
              strokeLinecap="round"
            />

            {/* Centered Black Circular `rp` Hoodie Chest Branding */}
            <circle
              cx="60"
              cy="86"
              r="8.8"
              fill={BRAND_COLORS.ink}
              stroke={BRAND_COLORS.ink}
              strokeWidth="1.4"
            />
            <g transform="translate(53.4 79.4) scale(0.0129)" strokeLinejoin="round">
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

            {/* Hoodie Kangaroo Pocket & Ribbed Hem Trim */}
            <path
              d="M36 125L43 107H77L84 125"
              stroke={coatShade}
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M31 129.5Q60 133.5 89 129.5L89 135.5Q60 138.5 31 135.5Z"
              fill={coatShade}
              stroke={BRAND_COLORS.ink}
              strokeWidth="2.1"
              strokeLinejoin="round"
            />
          </g>

          {/* Sleek Black Studio Over-Ear Headphones with Circular `rp` Earcup Detail */}
          <g>
            <path
              className={styles.studentDarkShell}
              d="M27 52C27 17.5 93 17.5 93 52"
              strokeWidth="6.4"
              strokeLinecap="round"
            />
            <path
              d="M27 52C27 17.5 93 17.5 93 52"
              stroke={phoneShell}
              strokeWidth="3.5"
              strokeLinecap="round"
            />
            <path
              d="M40 27C52 21.8 68 21.8 80 27"
              stroke={BRAND_COLORS.surface}
              strokeWidth="1.1"
              strokeLinecap="round"
              opacity="0.32"
            />

            {/* Left Earcup Cushion + Black Shell + Mini `rp` Mark */}
            <rect
              x="25.5"
              y="42"
              width="5"
              height="18"
              rx="2.5"
              fill={BRAND_COLORS.ink}
            />
            <ellipse
              className={styles.studentDarkShell}
              cx="23.5"
              cy="51"
              rx="6.2"
              ry="9.6"
              fill={phoneShell}
              strokeWidth="2.2"
            />
            <ellipse cx="23.5" cy="51" rx="3.8" ry="6.2" fill={phoneInner} />
            <circle cx="23.5" cy="51" r="2.2" fill={BRAND_COLORS.surface} />
            <circle cx="24.2" cy="51" r="1.1" fill={coatFill} />

            {/* Right Earcup Cushion + Black Shell + Mini `rp` Mark */}
            <rect
              x="89.5"
              y="42"
              width="5"
              height="18"
              rx="2.5"
              fill={BRAND_COLORS.ink}
            />
            <ellipse
              className={styles.studentDarkShell}
              cx="96.5"
              cy="51"
              rx="6.2"
              ry="9.6"
              fill={phoneShell}
              strokeWidth="2.2"
            />
            <ellipse cx="96.5" cy="51" rx="3.8" ry="6.2" fill={phoneInner} />
            <circle cx="96.5" cy="51" r="2.2" fill={BRAND_COLORS.surface} />
            <circle cx="97.2" cy="51" r="1.1" fill={coatFill} />
          </g>

          {/* Signature Swept Double Ramu Hair Tuft Popping Above Studio Headphone Arch */}
          <g>
            <path
              d="M37.5 32.5C34.2 29.8 32 27.6 31.5 25.4C35.6 20.2 44.5 19.2 53.6 20.4C51.6 16.4 49 13 46 11.4C58 9.6 71 15.2 75.8 28.2C78.8 30 81.2 32.2 82.8 34.4H36.8Z"
              fill={coatFill}
            />
            <path
              d="M36 30.8C33.8 28.8 32 27 31.5 25.4C35.6 20.2 44.5 19.2 53.6 20.4C51.6 16.4 49 13 46 11.4C58 9.6 71 15.2 75.8 28.2"
              stroke={BRAND_COLORS.ink}
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </g>

          {/* Content Creator Raised Vlog Camera (with deadcat mic & play screen) + Wave/Peace Paw */}
          <g className={styles.creatorPropsGroup}>
            {/* Left Arm Holding Selfie Vlog Camera with Fluffy Deadcat Mic */}
            <g className={`${styles.armLeft} ${styles.teeArmLeftOrigin}`}>
              <path
                d="M30 70C20 73 14 82 11 87C9 90 7.5 86 8.5 81"
                stroke={BRAND_COLORS.ink}
                strokeWidth="11.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M30 70C20 73 14 82 11 87C9 90 7.5 86 8.5 81"
                stroke={coatFill}
                strokeWidth="7"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {/* Extendable Camera Grip Pole */}
              <line
                x1="7"
                y1="88"
                x2="9.5"
                y2="60"
                stroke={BRAND_COLORS.ink}
                strokeWidth="5"
                strokeLinecap="round"
              />
              <line
                x1="7"
                y1="88"
                x2="9.5"
                y2="60"
                stroke={MASCOT_PALETTE.darkInk23}
                strokeWidth="2.6"
                strokeLinecap="round"
              />
              {/* Orange 4-Claw Otter Fist Gripping Camera */}
              <circle
                cx="8.5"
                cy="79.5"
                r="4.6"
                fill={coatFill}
                stroke={BRAND_COLORS.ink}
                strokeWidth="2"
              />
              <ellipse cx="8.5" cy="80.5" rx="2.5" ry="1.6" fill={creamFill} />
              <path
                d="M6.4 78.6H10.4M6.6 81.2H10.2"
                stroke={BRAND_COLORS.ink}
                strokeWidth="1.2"
                strokeLinecap="round"
              />

              {/* Fluffy Grey Deadcat Windscreen Mic */}
              <path
                d="M2.5 39C1.5 34.5 6 32.5 9.5 34.5C12.5 31.5 18 34 17 38.5C19 41 16.5 43.5 12 43.2H6C2.5 43.2 0.8 40.8 2.5 39Z"
                fill={MASCOT_PALETTE.slateMuted}
                stroke={BRAND_COLORS.ink}
                strokeWidth="1.8"
                strokeLinejoin="round"
              />
              {/* Vlog Camera Body + Orange Play Screen + REC LED */}
              <rect
                className={styles.studentDarkShell}
                x="-2"
                y="41.5"
                width="23"
                height="16.5"
                rx="3.4"
                fill={MASCOT_PALETTE.darkInk23}
                strokeWidth="2.2"
              />
              <rect
                x="1"
                y="44.8"
                width="12"
                height="9.8"
                rx="1.6"
                fill={coatFill}
                stroke={BRAND_COLORS.ink}
                strokeWidth="1.4"
              />
              <path d="M5.5 47.2L9.8 49.7L5.5 52.2Z" fill={BRAND_COLORS.surface} />
              <circle
                cx="16.8"
                cy="51.2"
                r="2.6"
                fill={BRAND_COLORS.ink}
                stroke={BRAND_COLORS.mutedDark}
                strokeWidth="0.9"
              />
              <rect
                className={styles.creatorRecLed}
                x="15.2"
                y="44.5"
                width="3.2"
                height="2.4"
                rx="0.8"
                fill={BRAND_COLORS.error}
              />
            </g>

            {/* Right Arm Flashing Cheerful Peace Sign (`✌️`) */}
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
                stroke={coatFill}
                strokeWidth="7"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <ellipse
                cx="112"
                cy="71"
                rx="4.8"
                ry="4.8"
                fill={coatFill}
                stroke={BRAND_COLORS.ink}
                strokeWidth="2"
              />
              <ellipse cx="112" cy="72" rx="2.6" ry="2.2" fill={creamFill} />
              <path
                d="M110.2 66.8L108.2 57.5C107.8 55.6 110.4 55 111 56.8L112.4 66"
                fill={coatFill}
                stroke={BRAND_COLORS.ink}
                strokeWidth="1.9"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M113.4 66.2L116 57.2C116.6 55.3 119.2 56.1 118.6 58L115.6 67"
                fill={coatFill}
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

          {/* Musical Groove Notes & Soundwave beside Purple Headphones (`creator-groove`) */}
          <g className={styles.creatorNotesGroup}>
            <path
              d="M99 35V24L107 22V32"
              stroke={BRAND_COLORS.ink}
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
              d="M15 44C12 48 12 55 15 59M10.5 46C8.5 49 8.5 54 10.5 57"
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

          {/* Expressive New Ramu Creator Face: Eyebrows, Green-Ringed Eyes, Bean Nose & Smiles */}
          <g className={styles.face}>
            {/* Expressive Curved Dark Eyebrows */}
            <g stroke={BRAND_COLORS.ink} strokeWidth="2.1" strokeLinecap="round">
              <path d="M41.8 36.8Q46.2 34.4 50.6 36.2" />
              <path d="M69.4 36.2Q73.8 34.4 78.2 36.8" />
            </g>

            {/* Ramu Eyes with Mint-Green Outer Iris Ring, Glossy Dark Pupil & Catchlight */}
            <g className={`${styles.eyesOpen} ${styles.podEyesOrigin}`}>
              <ellipse cx="46.2" cy="44.2" rx="4.2" ry="4.5" fill={BRAND_COLORS.green} />
              <ellipse cx="47.2" cy="44.2" rx="3.2" ry="3.6" fill={BRAND_COLORS.ink} />
              <circle cx="46" cy="42.8" r="1.2" fill={BRAND_COLORS.surface} />
              <ellipse cx="73.8" cy="44.2" rx="4.2" ry="4.5" fill={BRAND_COLORS.green} />
              <ellipse cx="72.8" cy="44.2" rx="3.2" ry="3.6" fill={BRAND_COLORS.ink} />
              <circle cx="71.6" cy="42.8" r="1.2" fill={BRAND_COLORS.surface} />
            </g>
            <g
              className={styles.eyesHappy}
              stroke={BRAND_COLORS.ink}
              strokeWidth="2.3"
              strokeLinecap="round"
            >
              <path d="M43.2 45Q47 40.8 50.8 45" />
              <path d="M69.2 45Q73 40.8 76.8 45" />
            </g>
            <g
              className={styles.eyesSleep}
              stroke={BRAND_COLORS.ink}
              strokeWidth="2.2"
              strokeLinecap="round"
            >
              <path d="M43.4 44.6Q47 47.8 50.6 44.6" />
              <path d="M69.4 44.6Q73 47.8 76.6 44.6" />
            </g>

            {/* Rosy Coral Cheek Blushes */}
            <ellipse
              cx="39.8"
              cy="50.2"
              rx="3.8"
              ry="2.1"
              fill={MASCOT_PALETTE.coralAccent}
              opacity="0.9"
            />
            <ellipse
              cx="80.2"
              cy="50.2"
              rx="3.8"
              ry="2.1"
              fill={MASCOT_PALETTE.coralAccent}
              opacity="0.9"
            />

            {/* Soft Rounded Dark Bean Nose */}
            <path
              d="M60 44C64.6 44 67 46 66.3 48.5C65.6 50.8 62.6 51.8 60 51.8C57.4 51.8 54.4 50.8 53.7 48.5C53 46 55.4 44 60 44Z"
              fill={BRAND_COLORS.ink}
            />

            {/* Cute Wide `w` Ramu Mouth & Sheet-Matched Happy / Surprised Variants */}
            <g className={styles.mouthCalm}>
              <path
                d="M60 51.6V53.8M52.6 53.2Q56.3 57.2 60 53.8Q63.7 57.2 67.4 53.2"
                stroke={BRAND_COLORS.ink}
                strokeWidth="2.1"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </g>
            <g className={styles.mouthHappy}>
              <path
                d="M53.4 53.6H66.6A6.6 6.2 0 0 1 53.4 53.6Z"
                fill={BRAND_COLORS.ink}
                stroke={BRAND_COLORS.ink}
                strokeWidth="1.4"
                strokeLinejoin="round"
              />
              <path
                d="M56.2 57.4Q60 55.4 63.8 57.4A4.6 3.2 0 0 1 56.2 57.4Z"
                fill={MASCOT_PALETTE.coralAccent}
              />
            </g>
            <g className={styles.mouthSurprised}>
              <ellipse cx="60" cy="55.8" rx="2.7" ry="3.4" fill={BRAND_COLORS.ink} />
              <ellipse
                cx="60"
                cy="57.3"
                rx="1.6"
                ry="1.3"
                fill={MASCOT_PALETTE.coralAccent}
              />
            </g>
          </g>
        </g>
      </g>

      {/* Sitting Short Dangling Orange Otter Legs & Ink Paws */}
      <g className={styles.sittingLegs}>
        <g className={styles.dangleLeftPod}>
          <path
            d="M41.5 145.5H52.5L51 160H42Z"
            fill={coatFill}
            stroke={BRAND_COLORS.ink}
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
          <path
            d="M42.5 160H51.5C52 162.5 51.5 165 49.5 165.5H39.5C39 162.5 40.5 160 42.5 160Z"
            fill={BRAND_COLORS.ink}
            stroke={BRAND_COLORS.ink}
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
        </g>
        <g className={styles.dangleRightPod}>
          <path
            d="M67.5 145.5H78.5L78 160H69Z"
            fill={coatFill}
            stroke={BRAND_COLORS.ink}
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
          <path
            d="M68.5 160H77.5C79.5 160 81 162.5 80.5 165.5H70.5C68.5 165 68 162.5 68.5 160Z"
            fill={BRAND_COLORS.ink}
            stroke={BRAND_COLORS.ink}
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
        </g>
      </g>

      <g className={styles.peekPaws}>
        <rect
          x="33"
          y="150.5"
          width="9"
          height="5.5"
          rx="2.7"
          fill={coatFill}
          stroke={BRAND_COLORS.ink}
          strokeWidth="1.8"
        />
        <rect
          x="78"
          y="150.5"
          width="9"
          height="5.5"
          rx="2.7"
          fill={coatFill}
          stroke={BRAND_COLORS.ink}
          strokeWidth="1.8"
        />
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

      <g className={styles.celebrateSparks}>
        <path
          d="M28 14C30 11 34 11 36 8"
          stroke={BRAND_COLORS.lilac}
          strokeWidth="2.6"
          strokeLinecap="round"
        />
        <rect
          x="74"
          y="4"
          width="3.6"
          height="6"
          rx="1"
          transform="rotate(-20 75 7)"
          fill={BRAND_COLORS.green}
        />
        <path
          d="M84 12C87 8 91 9 94 5"
          stroke={BRAND_COLORS.lilac}
          strokeWidth="2.8"
          strokeLinecap="round"
        />
        <path
          d="M93 21L95 17L97 21L101 23L97 25L95 29L93 25L89 23Z"
          fill={BRAND_COLORS.green}
        />
        <circle cx="24" cy="25" r="2.2" fill={MASCOT_PALETTE.spaceBlue} />
      </g>
    </svg>
  );
}

/**
 * 3. Pink: The Artist
 * Interlocking white + lilac (`#eea6f2`) `rp` mark wearing a lilac beret and holding a paintbrush.
 */
/**
 * 3. Default Otter ("Berang-berang"): Toolkit Explorer
 * Cute rounded default otter matched with Ramupod orange primary (`#ff861f`),
 * warm cream face & belly patch, green backwards snapback cap, green + lilac collar
 * with circular `rp` medallion, curved orange arms with 4 tiny dark claws, flat wagging tail,
 * cozy pillow-nap pose, and confetti sparks.
 */
function DefaultOtterRig() {
  const coatFill = BRAND_COLORS.orange;
  const coatShade = MASCOT_PALETTE.owlOrangeDeep;
  const creamFill = MASCOT_PALETTE.otterCream;
  const creamShade = MASCOT_PALETTE.otterCreamShade;
  const armFill = BRAND_COLORS.orange;
  const armShade = MASCOT_PALETTE.otterArmShade;
  const pawFill = BRAND_COLORS.ink;

  return (
    <svg
      className={`${styles.svg} ${styles.defaultOtterSvg}`}
      viewBox="0 0 120 144"
      fill="none"
      overflow="visible"
      aria-hidden="true"
      focusable="false"
    >
      <g className={styles.otterMainPose}>
        <ellipse className={styles.groundShadow} cx="60" cy="134" rx="26" ry="3.4" />

        <g className={styles.stageClipDefaultOtter}>
          <g className={`${styles.rigBody} ${styles.defaultOtterBodyOrigin}`}>
            {/* Flat Otter Tail (orange top ridge + dark ink underside, wags via --sprout-rot) */}
            <g className={`${styles.sprout} ${styles.defaultOtterSproutOrigin}`}>
              <path
                className={styles.studentDarkShell}
                d="M80 105C94 104 109 109.5 113.5 116.5C115.5 119.8 109.5 124 96.5 124.2C88 124.3 82 120.5 79.5 115.5Z"
                fill={pawFill}
                strokeWidth="2.2"
                strokeLinejoin="round"
              />
              <path
                d="M81 105.5C94 105 107.5 110 112.5 116.2C105 116.8 93 113.5 81 110Z"
                fill={coatFill}
              />
            </g>

            {/* Standing Sturdy Otter Legs & Ink Flat Paws */}
            <g className={styles.standingLegs}>
              <g className={`${styles.legLeft} ${styles.emeraldLegLeftOrigin}`}>
                <path
                  d="M32 102H51L48 128.5H32.5Z"
                  fill={coatFill}
                  stroke={BRAND_COLORS.ink}
                  strokeWidth="2.2"
                  strokeLinejoin="round"
                />
                <path
                  d="M45 108C48.5 115 48.5 122 46.5 128H42.5C44.5 122 44.5 115 45 108Z"
                  fill={armShade}
                  opacity="0.52"
                />
                <path
                  className={styles.studentDarkShell}
                  d="M27.5 130.8C27.5 127.4 33 126.2 40 126.5C45 126.7 48.2 128.5 47.8 131.2C47.5 132.2 44.5 132.4 39.5 132.4C33 132.4 27.5 132.2 27.5 130.8Z"
                  fill={pawFill}
                  strokeWidth="1.9"
                  strokeLinejoin="round"
                />
              </g>
              <g className={`${styles.legRight} ${styles.emeraldLegRightOrigin}`}>
                <path
                  d="M69 102H88L87.5 128.5H72Z"
                  fill={coatFill}
                  stroke={BRAND_COLORS.ink}
                  strokeWidth="2.2"
                  strokeLinejoin="round"
                />
                <path
                  d="M75 108C71.5 115 71.5 122 73.5 128H77.5C75.5 122 75.5 115 75 108Z"
                  fill={armShade}
                  opacity="0.52"
                />
                <path
                  className={styles.studentDarkShell}
                  d="M72.2 131.2C71.8 128.5 75 126.7 80 126.5C87 126.2 92.5 127.4 92.5 130.8C92.5 132.2 87 132.4 80.5 132.4C75.5 132.4 72.5 132.2 72.2 131.2Z"
                  fill={pawFill}
                  strokeWidth="1.9"
                  strokeLinejoin="round"
                />
              </g>
            </g>

            {/* Articulated Directional Stride Legs (2-segment orange fur + dark otter paws) */}
            <g className={styles.strideLegs}>
              <g className={styles.strideLegBack}>
                <path
                  d="M49 97H63L61.5 116H51Z"
                  fill={coatShade}
                  stroke={BRAND_COLORS.ink}
                  strokeWidth="2.2"
                  strokeLinejoin="round"
                />
                <g className={styles.strideKneeBack}>
                  <path
                    d="M51 114H61.5L60.5 128.5H52Z"
                    fill={coatShade}
                    stroke={BRAND_COLORS.ink}
                    strokeWidth="2.2"
                    strokeLinejoin="round"
                  />
                  <g className={styles.strideFootBack}>
                    <path
                      className={styles.studentDarkShell}
                      d="M50.5 128.5H61.8C66.5 128.5 68.5 133.2 65.5 133.4H50.5C48.5 133.4 48.9 128.5 50.5 128.5Z"
                      fill={pawFill}
                      strokeWidth="1.9"
                      strokeLinejoin="round"
                    />
                  </g>
                </g>
              </g>

              <g className={styles.strideLegFront}>
                <path
                  d="M57 97H71L69.5 116H59Z"
                  fill={coatFill}
                  stroke={BRAND_COLORS.ink}
                  strokeWidth="2.3"
                  strokeLinejoin="round"
                />
                <g className={styles.strideKneeFront}>
                  <path
                    d="M59 114H69.5L68 128.5H59.5Z"
                    fill={coatFill}
                    stroke={BRAND_COLORS.ink}
                    strokeWidth="2.3"
                    strokeLinejoin="round"
                  />
                  <g className={styles.strideFootFront}>
                    <path
                      className={styles.studentDarkShell}
                      d="M58 128.5H69.2C73.8 128.5 75.8 133.2 72.8 133.4H58C56 133.4 56.4 128.5 58 128.5Z"
                      fill={pawFill}
                      strokeWidth="1.9"
                      strokeLinejoin="round"
                    />
                  </g>
                </g>
              </g>
            </g>

            {/* Small Rounded Side Ears */}
            <g>
              <path
                d="M31 38.5C24.5 37.5 22.5 42.5 26.8 44.5C29.2 45.4 31 43.8 31 41.5Z"
                fill={coatShade}
                stroke={BRAND_COLORS.ink}
                strokeWidth="2"
                strokeLinejoin="round"
              />
              <path
                d="M29.4 40.5C27 40 26 42 27.6 42.8"
                stroke={BRAND_COLORS.ink}
                strokeWidth="1.4"
                strokeLinecap="round"
              />
              <path
                d="M89 38.5C95.5 37.5 97.5 42.5 93.2 44.5C90.8 45.4 89 43.8 89 41.5Z"
                fill={coatShade}
                stroke={BRAND_COLORS.ink}
                strokeWidth="2"
                strokeLinejoin="round"
              />
              <path
                d="M90.6 40.5C93 40 94 42 92.4 42.8"
                stroke={BRAND_COLORS.ink}
                strokeWidth="1.4"
                strokeLinecap="round"
              />
            </g>

            {/* Plump Pear Otter Body: Orange Crown & Coat + Cream Face & Belly */}
            <path
              d="M60 22C80 22 89 35 90 54C95 73 95 96 89 111.5C84 117.5 73 119.5 60 119.5C47 119.5 36 117.5 31 111.5C25 96 25 73 30 54C31 35 40 22 60 22Z"
              fill={coatFill}
            />
            <path
              d="M78 58C87 72 88.5 94 82 114C86 112 88 109.5 89 106C94 92 94 72 89 55C85.5 55.5 81.5 56.5 78 58Z"
              fill={coatShade}
              opacity="0.58"
            />
            <path
              d="M60 32.5C74 32.5 85 37 88.5 44.5C89.5 51.5 88.5 58 85.5 62.5C80.5 60 76.5 59.5 73 61.5C79.5 69.5 83.5 82.5 82.5 99C81.5 110.5 73 118 60 118C47 118 38.5 110.5 37.5 99C36.5 82.5 40.5 69.5 47 61.5C43.5 59.5 39.5 60 34.5 62.5C31.5 58 30.5 51.5 31.5 44.5C35 37 46 32.5 60 32.5Z"
              fill={creamFill}
            />
            <path d="M51 55.5Q60 58 69 55.5Q60 62 51 55.5Z" fill={creamShade} />
            <path
              d="M39.5 106Q60 113 80.5 106C77.5 114 70 118 60 118C50 118 42.5 114 39.5 106Z"
              fill={creamShade}
            />

            {/* Green + Lilac Collar & Circular `rp` Medallion */}
            <g>
              <path
                d="M33.5 59.2Q60 71 86.5 59.2L88 64.8Q60 76.6 32 64.8Z"
                fill={BRAND_COLORS.green}
                stroke={BRAND_COLORS.ink}
                strokeWidth="1.4"
                strokeLinejoin="round"
              />
              <path
                d="M33.5 59.2L39.5 61.8L38.2 67.3L32 64.8Z"
                fill={BRAND_COLORS.lilac}
                stroke={BRAND_COLORS.ink}
                strokeWidth="1.2"
                strokeLinejoin="round"
              />
              <path
                d="M86.5 59.2L80.5 61.8L81.8 67.3L88 64.8Z"
                fill={BRAND_COLORS.lilac}
                stroke={BRAND_COLORS.ink}
                strokeWidth="1.2"
                strokeLinejoin="round"
              />
              <circle cx="60.8" cy="70.5" r="7.4" fill={BRAND_COLORS.lilac} />
              <circle
                cx="60"
                cy="70.5"
                r="7.1"
                fill={BRAND_COLORS.ink}
                stroke={BRAND_COLORS.ink}
                strokeWidth="1.2"
              />
              <g transform="translate(54.27 64.77) scale(0.0112)" strokeLinejoin="round">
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

            {/* Clean Outer Ink Contour */}
            <path
              d="M60 22C80 22 89 35 90 54C95 73 95 96 89 111.5C84 117.5 73 119.5 60 119.5C47 119.5 36 117.5 31 111.5C25 96 25 73 30 54C31 35 40 22 60 22Z"
              stroke={BRAND_COLORS.ink}
              strokeWidth="2.4"
              strokeLinejoin="round"
            />

            {/* Backwards Snapback Cap (Visor Peeking Back-Right + Forehead Keyhole Strap) */}
            <g>
              <path
                d="M80 23.5C90 23 100 25.5 101 29.8C101.6 32.5 96.5 34.2 86.5 32.5L81 30.5Z"
                fill={MASCOT_PALETTE.mossDark}
                stroke={BRAND_COLORS.ink}
                strokeWidth="2.1"
                strokeLinejoin="round"
              />
              <path
                d="M34 30.5C35.5 19.5 45.5 13.5 60 13.5C74.5 13.5 84.5 19.5 86 30.5Q77 32 70 30.5C68.5 23.8 64.5 21 60 21C55.5 21 51.5 23.8 50 30.5Q43 32 34 30.5Z"
                fill={BRAND_COLORS.green}
                stroke={BRAND_COLORS.ink}
                strokeWidth="2.2"
                strokeLinejoin="round"
              />
              <path
                d="M47 16.5C43.5 21 42.5 25.5 42.5 30M73 16.5C76.5 21 77.5 25.5 77.5 30"
                stroke={MASCOT_PALETTE.mossDark}
                strokeWidth="1.4"
                strokeLinecap="round"
              />
              <ellipse
                cx="60"
                cy="13.5"
                rx="3.4"
                ry="1.9"
                fill={BRAND_COLORS.lilac}
                stroke={BRAND_COLORS.ink}
                strokeWidth="1.6"
              />
              <rect
                x="49.5"
                y="27"
                width="21"
                height="3.8"
                rx="1.8"
                fill={BRAND_COLORS.surface}
                stroke={BRAND_COLORS.ink}
                strokeWidth="1.6"
              />
              <circle cx="55.5" cy="28.9" r="0.75" fill={BRAND_COLORS.ink} />
              <circle cx="60" cy="28.9" r="0.75" fill={BRAND_COLORS.ink} />
              <circle cx="64.5" cy="28.9" r="0.75" fill={BRAND_COLORS.ink} />
            </g>

            {/* Cute Expressive Otter Face */}
            <g className={styles.face}>
              <g className={`${styles.eyesOpen} ${styles.emeraldEyesOrigin}`}>
                <circle cx="47.5" cy="40" r="3.3" fill={BRAND_COLORS.ink} />
                <circle cx="46.3" cy="38.8" r="1.15" fill={BRAND_COLORS.surface} />
                <circle cx="72.5" cy="40" r="3.3" fill={BRAND_COLORS.ink} />
                <circle cx="71.3" cy="38.8" r="1.15" fill={BRAND_COLORS.surface} />
              </g>
              <g
                className={styles.eyesHappy}
                stroke={BRAND_COLORS.ink}
                strokeWidth="2.2"
                strokeLinecap="round"
              >
                <path d="M44 40.5Q47.5 36.5 51 40.5" />
                <path d="M69 40.5Q72.5 36.5 76 40.5" />
              </g>
              <g
                className={styles.eyesSleep}
                stroke={BRAND_COLORS.ink}
                strokeWidth="2.1"
                strokeLinecap="round"
              >
                <path d="M44 40Q47.5 43.2 51 40" />
                <path d="M69 40Q72.5 43.2 76 40" />
              </g>

              <ellipse
                cx="41.5"
                cy="45.4"
                rx="3.8"
                ry="2"
                fill={MASCOT_PALETTE.coralAccent}
                opacity="0.86"
              />
              <ellipse
                cx="78.5"
                cy="45.4"
                rx="3.8"
                ry="2"
                fill={MASCOT_PALETTE.coralAccent}
                opacity="0.86"
              />

              <path
                d="M60 39C63.6 39 65.5 41 64.9 43.1C64.4 45 61.9 46.8 60 46.8C58.1 46.8 55.6 45 55.1 43.1C54.5 41 56.4 39 60 39Z"
                fill={BRAND_COLORS.ink}
              />

              <g className={styles.mouthCalm}>
                <path
                  d="M60 46.4V49M53.4 48.2Q56.7 51.8 60 49Q63.3 51.8 66.6 48.2"
                  stroke={BRAND_COLORS.ink}
                  strokeWidth="2.1"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </g>
              <g className={styles.mouthHappy}>
                <path
                  d="M54.5 48.8H65.5A5.5 5.1 0 0 1 54.5 48.8Z"
                  fill={BRAND_COLORS.orange}
                  stroke={BRAND_COLORS.ink}
                  strokeWidth="1.9"
                  strokeLinejoin="round"
                />
                <path
                  d="M60 46.4V48.8"
                  stroke={BRAND_COLORS.ink}
                  strokeWidth="1.9"
                  strokeLinecap="round"
                />
              </g>
              <ellipse
                className={styles.mouthSurprised}
                cx="60"
                cy="50.6"
                rx="2.3"
                ry="2.6"
                fill={BRAND_COLORS.ink}
              />
            </g>

            {/* Curved Orange Otter Arms Resting Inward Over Belly with 4 Dark Claws */}
            <g className={styles.regularArms}>
              <g className={`${styles.armLeft} ${styles.emeraldArmLeftOrigin}`}>
                <path
                  d="M34 73.5C37 81 42 86.5 48 89.5C45.5 84.5 40.5 78.5 36.5 73Z"
                  fill={BRAND_COLORS.ink}
                />
                <path
                  d="M32.5 62C27.5 73 33.5 85.5 44.5 91.5C48 93.3 51.2 90.2 50 85.6C48 78 42.5 69.5 36.5 63.5"
                  fill={armFill}
                  stroke={BRAND_COLORS.ink}
                  strokeWidth="2.1"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d="M32.5 73.5C35.5 81 40.5 86 46.5 89C44 82.8 39 76.5 35.5 72Z"
                  fill={coatShade}
                />
                <ellipse cx="46.2" cy="91.2" rx="3.4" ry="2.2" fill={creamFill} />
                <g stroke={BRAND_COLORS.ink} strokeWidth="1.65" strokeLinecap="round">
                  <line x1="42.4" y1="88.6" x2="43.1" y2="91.4" />
                  <line x1="44.7" y1="89.4" x2="45.2" y2="92.2" />
                  <line x1="47.1" y1="89.5" x2="47.4" y2="92.3" />
                  <line x1="49.4" y1="88.8" x2="49.5" y2="91.6" />
                </g>
              </g>

              <g className={`${styles.armRight} ${styles.emeraldArmRightOrigin}`}>
                <path
                  d="M86 73.5C83 81 78 86.5 72 89.5C74.5 84.5 79.5 78.5 83.5 73Z"
                  fill={BRAND_COLORS.ink}
                />
                <path
                  d="M87.5 62C92.5 73 86.5 85.5 75.5 91.5C72 93.3 68.8 90.2 70 85.6C72 78 77.5 69.5 83.5 63.5"
                  fill={armFill}
                  stroke={BRAND_COLORS.ink}
                  strokeWidth="2.1"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d="M87.5 73.5C84.5 81 79.5 86 73.5 89C76 82.8 81 76.5 84.5 72Z"
                  fill={coatShade}
                />
                <ellipse cx="73.8" cy="91.2" rx="3.4" ry="2.2" fill={creamFill} />
                <g stroke={BRAND_COLORS.ink} strokeWidth="1.65" strokeLinecap="round">
                  <line x1="70.5" y1="88.8" x2="70.6" y2="91.6" />
                  <line x1="72.6" y1="89.5" x2="72.9" y2="92.3" />
                  <line x1="74.8" y1="89.4" x2="75.3" y2="92.2" />
                  <line x1="76.9" y1="88.6" x2="77.6" y2="91.4" />
                </g>
              </g>
            </g>
          </g>
        </g>

        {/* Sitting Dangling Otter Paws Over Card/Ledge Edges */}
        <g className={styles.sittingLegs}>
          <g className={styles.dangleLeftOtter}>
            <path
              d="M44 120L42 131"
              stroke={coatFill}
              strokeWidth="6.5"
              strokeLinecap="round"
            />
            <ellipse
              className={styles.studentDarkShell}
              cx="41.5"
              cy="132"
              rx="5.5"
              ry="3"
              fill={pawFill}
              strokeWidth="1.8"
            />
          </g>
          <g className={styles.dangleRightOtter}>
            <path
              d="M76 120L78 131"
              stroke={coatFill}
              strokeWidth="6.5"
              strokeLinecap="round"
            />
            <ellipse
              className={styles.studentDarkShell}
              cx="78.5"
              cy="132"
              rx="5.5"
              ry="3"
              fill={pawFill}
              strokeWidth="1.8"
            />
          </g>
        </g>

        {/* Peeking Otter Paws */}
        <g
          className={styles.peekPaws}
          fill={armFill}
          stroke={BRAND_COLORS.ink}
          strokeWidth="1.7"
        >
          <rect x="33" y="122" width="10" height="5.8" rx="2.9" />
          <rect x="77" y="122" width="10" height="5.8" rx="2.9" />
        </g>

        {/* Celebration Confetti Sparks (matching Default Otter Image 1) */}
        <g className={styles.celebrateSparks}>
          <rect
            x="74"
            y="3"
            width="3.6"
            height="6"
            rx="1"
            transform="rotate(-20 75 6)"
            fill={BRAND_COLORS.green}
          />
          <path
            d="M84 11C87 7 91 8 94 4"
            stroke={BRAND_COLORS.lilac}
            strokeWidth="2.8"
            strokeLinecap="round"
          />
          <path
            d="M94 17L96 13L98 17L102 19L98 21L96 25L94 21L90 19Z"
            fill={BRAND_COLORS.green}
          />
          <path
            d="M25 14C28 11 32 11 35 8"
            stroke={BRAND_COLORS.lilac}
            strokeWidth="2.6"
            strokeLinecap="round"
          />
          <circle cx="24" cy="24" r="2.2" fill={MASCOT_PALETTE.spaceBlue} />
        </g>
      </g>

      {/* Soundly Sleeping Otter on Cozy Cream & Mint Pillow */}
      <g className={styles.otterSleepPose}>
        <ellipse className={styles.groundShadow} cx="58" cy="134" rx="54" ry="3.6" />

        <g className={styles.otterSleepBody}>
          {/* Cozy Buttercream & Mint-Green Pillow */}
          <path
            d="M-3 121C-5 124 -4 128 0 129.5C9 132.5 23 132.5 32 128.5C35 126.5 35 121 32 118.5Z"
            fill={BRAND_COLORS.green}
            stroke={BRAND_COLORS.ink}
            strokeWidth="1.9"
            strokeLinejoin="round"
          />
          <path
            d="M-4 118C-2 112 7 109.5 18 110.5C27 111.5 34 114 35 119C32 124.5 24 127.5 13 127C4 126.5 -2 123 -4 118Z"
            fill={creamFill}
            stroke={BRAND_COLORS.ink}
            strokeWidth="1.9"
            strokeLinejoin="round"
          />
          <path
            d="M5 115.5Q16 119 27 116"
            stroke={creamShade}
            strokeWidth="2"
            strokeLinecap="round"
          />

          {/* Stretched-Out Orange Tail */}
          <path
            d="M95 111C109 113 122 117.5 123 121.5C123.5 124.2 114 125.5 100 121.5L92 117Z"
            fill={coatFill}
            stroke={BRAND_COLORS.ink}
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
          <path
            d="M100 120.5C111 123.5 119 123.5 121.5 121.5C116 122.2 108 120.5 100 118Z"
            fill={coatShade}
          />

          {/* Hind Leg & Paw Stretched Back */}
          <path
            d="M84 115C90 122 97 127 103.5 126.5C106.5 126.2 107 122 102 119C97.5 116 93.5 111 89 109Z"
            fill={coatFill}
            stroke={BRAND_COLORS.ink}
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <g stroke={BRAND_COLORS.ink} strokeWidth="1.35" strokeLinecap="round">
            <line x1="103" y1="122" x2="105.6" y2="122.4" />
            <line x1="102.6" y1="124" x2="105.3" y2="124.6" />
            <line x1="101.6" y1="125.7" x2="104" y2="126.5" />
          </g>

          {/* Plump Sleeping Otter Torso & Warm Cream Belly */}
          <path
            d="M39 95C54 88 81 89 94 103C100 110 99 121 90 124.5C75 128 53 127.5 42 122.5Z"
            fill={coatFill}
            stroke={BRAND_COLORS.ink}
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path
            d="M52 93.5C68 90.5 84 95 92 105.5C82 97.5 67 93.5 52 93.5Z"
            fill={coatShade}
            opacity="0.55"
          />
          <path
            d="M55 119.5C67 118 79 118.5 85 123C76 126.2 62 126.2 54 123.2Z"
            fill={creamFill}
          />

          {/* Green + Lilac Collar & Circular `rp` Medallion */}
          <path
            d="M39 91.5C47 96 51 108 45.5 122.5L39.2 120.5C44.2 108 41 97.5 33.5 94.5Z"
            fill={BRAND_COLORS.green}
            stroke={BRAND_COLORS.ink}
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <path
            d="M39 91.5C43 94 45.8 97.8 47.2 102.5L41.8 103.5C40.5 99.5 38 96.2 34.5 94.5Z"
            fill={BRAND_COLORS.lilac}
            stroke={BRAND_COLORS.ink}
            strokeWidth="1.2"
            strokeLinejoin="round"
          />

          {/* Cozy Front Paw Tucked Beside Pillow */}
          <path
            d="M55 117C53 123.5 44 129.5 34.5 129.8C30 130 28 127.2 30.2 124.5C34 120 42 117 48.5 114.5"
            fill={armFill}
            stroke={BRAND_COLORS.ink}
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <g stroke={BRAND_COLORS.ink} strokeWidth="1.35" strokeLinecap="round">
            <line x1="30.5" y1="126.2" x2="28.5" y2="127.5" />
            <line x1="32" y1="127.8" x2="30.2" y2="129.2" />
            <line x1="34.2" y1="128.6" x2="32.8" y2="130" />
          </g>

          {/* Circular `rp` Medallion Resting Over Collar & Arm */}
          <circle cx="38.2" cy="121.2" r="6.3" fill={BRAND_COLORS.lilac} />
          <circle
            cx="37.4"
            cy="121"
            r="6"
            fill={BRAND_COLORS.ink}
            stroke={BRAND_COLORS.ink}
            strokeWidth="1.1"
          />
          <g transform="translate(32.55 116.15) scale(0.0095)" strokeLinejoin="round">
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

          {/* Peaceful Head Resting on Pillow (slightly tilted) */}
          <g transform="rotate(-11 21 102)">
            {/* Side Ears */}
            <path
              d="M2.5 100.5C-2.5 99.5 -3.8 104 0.2 105.5C2.2 106.2 3.5 104.5 3.5 102.5Z"
              fill={coatShade}
              stroke={BRAND_COLORS.ink}
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
            <path
              d="M36.5 89.5C41.5 88.5 43.2 93 39.2 94.8C37.2 95.6 35.8 94 35.8 91.8Z"
              fill={coatShade}
              stroke={BRAND_COLORS.ink}
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
            <path
              d="M37.5 91.2C39.2 90.8 40 92.4 38.6 93.2"
              stroke={BRAND_COLORS.ink}
              strokeWidth="1.2"
              strokeLinecap="round"
            />

            {/* Head Dome + Cream Face Mask */}
            <path
              d="M20 82C32 82 40 91 39.5 102.5C39 112 31 118.5 20 118.5C9 118.5 1.5 112 1 102.5C0.5 91 8 82 20 82Z"
              fill={coatFill}
            />
            <path
              d="M20 91.5C29.5 91.5 37 96 38.5 103.5C38 112 30.5 118 20 118C9.5 118 2 112 1.8 103.5C3 96 10.5 91.5 20 91.5Z"
              fill={creamFill}
            />
            <path
              d="M20 82C32 82 40 91 39.5 102.5C39 112 31 118.5 20 118.5C9 118.5 1.5 112 1 102.5C0.5 91 8 82 20 82Z"
              stroke={BRAND_COLORS.ink}
              strokeWidth="2.1"
              strokeLinejoin="round"
            />

            {/* Backwards Snapback Cap on Sleeping Head */}
            <g>
              <path
                d="M34 84C41 84 47.5 86 48 89C48.3 91 44.5 92 38 90.5L34.5 89Z"
                fill={MASCOT_PALETTE.mossDark}
                stroke={BRAND_COLORS.ink}
                strokeWidth="1.8"
                strokeLinejoin="round"
              />
              <path
                d="M3 89C4.5 81 11 77 20 77C29 77 35.5 81 37 89Q31.5 90 27 89C25.8 84.4 23.2 82.4 20 82.4C16.8 82.4 14.2 84.4 13 89Q8.5 90 3 89Z"
                fill={BRAND_COLORS.green}
                stroke={BRAND_COLORS.ink}
                strokeWidth="1.9"
                strokeLinejoin="round"
              />
              <ellipse
                cx="20"
                cy="77"
                rx="2.6"
                ry="1.5"
                fill={BRAND_COLORS.lilac}
                stroke={BRAND_COLORS.ink}
                strokeWidth="1.4"
              />
              <rect
                x="12.8"
                y="86.6"
                width="14.4"
                height="2.9"
                rx="1.4"
                fill={BRAND_COLORS.surface}
                stroke={BRAND_COLORS.ink}
                strokeWidth="1.35"
              />
            </g>

            {/* Cute Tiny Cream Eyebrow Dots */}
            <ellipse cx="13.5" cy="90.5" rx="1.6" ry="1.05" fill={creamFill} />
            <ellipse cx="26.5" cy="90.5" rx="1.6" ry="1.05" fill={creamFill} />

            {/* Closed Peaceful Sleeping Eyes */}
            <path
              d="M8.5 99.5Q12 103 15.2 99"
              stroke={BRAND_COLORS.ink}
              strokeWidth="2"
              strokeLinecap="round"
            />
            <path
              d="M24.8 99Q28 103 31.5 99.5"
              stroke={BRAND_COLORS.ink}
              strokeWidth="2"
              strokeLinecap="round"
            />

            {/* Rosy Coral Cheek Blushes */}
            <ellipse
              cx="8"
              cy="105"
              rx="3.4"
              ry="1.9"
              fill={MASCOT_PALETTE.coralAccent}
              opacity="0.86"
            />
            <ellipse
              cx="32"
              cy="105"
              rx="3.4"
              ry="1.9"
              fill={MASCOT_PALETTE.coralAccent}
              opacity="0.86"
            />

            {/* Rounded Black Nose + Content `w` Smile */}
            <path
              d="M20 99C23 99 24.6 100.6 24.1 102.3C23.6 103.9 21.5 105.2 20 105.2C18.5 105.2 16.4 103.9 15.9 102.3C15.4 100.6 17 99 20 99Z"
              fill={BRAND_COLORS.ink}
            />
            <path
              d="M20 105V107.2M14.4 106.5Q17.2 109.6 20 107.2Q22.8 109.6 25.6 106.5"
              stroke={BRAND_COLORS.ink}
              strokeWidth="1.9"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </g>
        </g>

        {/* Floating Green/Lilac Zs and Dream Bubbles */}
        <g className={styles.zSmall}>
          <circle
            cx="6"
            cy="75"
            r="4.2"
            fill="none"
            stroke={MASCOT_PALETTE.spaceBlue}
            strokeWidth="1.5"
          />
          <circle
            cx="9.5"
            cy="83"
            r="1.8"
            fill="none"
            stroke={MASCOT_PALETTE.spaceBlue}
            strokeWidth="1.2"
          />
          <path
            d="M47 73H52.5L47 78.5H52.5"
            stroke={BRAND_COLORS.green}
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="50.8" cy="61.3" r="2.7" fill={BRAND_COLORS.green} />
        </g>
        <g className={styles.zLarge}>
          <path
            d="M57 62H64.5L57 70H64.5"
            stroke={BRAND_COLORS.lilac}
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M69 49H79.5L69 60.5H79.5"
            stroke={BRAND_COLORS.lilac}
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M15 68L16.4 64.5L17.8 68L21.2 69.4L17.8 70.8L16.4 74.2L15 70.8L11.5 69.4Z"
            fill={BRAND_COLORS.lilac}
          />
          <path
            d="M1 86L2 83.5L3 86L5.5 87L3 88L2 90.5L1 88L-1.5 87Z"
            fill={MASCOT_PALETTE.magmaCore}
          />
        </g>
      </g>
    </svg>
  );
}

/**
 * 4. Slim Otter Mahasiswa ("Scholar Otter"): Pick a Toolkit Section
 * Slim silhouette matched to the Ramupod student mascot: open dark navy varsity jacket
 * with orange striped ribbing, green + lilac `rp` collar & lilac Student ID lanyard,
 * round thin-framed glasses, backpack with mini otter keychain, stacked books, and
 * coffee cup + pencil.
 */
function ScholarOtterRig() {
  const coatFill = BRAND_COLORS.orange;
  const coatShade = MASCOT_PALETTE.owlOrangeDeep;
  const creamFill = MASCOT_PALETTE.otterCream;
  const creamShade = MASCOT_PALETTE.otterCreamShade;
  const jacketFill = MASCOT_PALETTE.blazerFill;
  const jacketRim = BRAND_COLORS.orange;
  const backpackFill = MASCOT_PALETTE.backpackFill;
  const backpackPocket = MASCOT_PALETTE.backpackPocket;
  const sleeveFill = MASCOT_PALETTE.dustWarm;

  return (
    <svg
      className={`${styles.svg} ${styles.limeSvg}`}
      viewBox="0 0 116 142"
      fill="none"
      overflow="visible"
      aria-hidden="true"
      focusable="false"
    >
      <ellipse className={styles.groundShadow} cx="58" cy="134" rx="25" ry="3.2" />

      <g className={styles.stageClipLime}>
        <g className={`${styles.rigBody} ${styles.limeBodyOrigin}`}>
          {/* Two-Tone Ramu Otter Tail Behind Right Hip (orange ridge + ink underside) */}
          <g className={`${styles.sprout} ${styles.limeSproutOrigin}`}>
            <path
              d="M78 107C92 106 105 110.5 108.5 118.5C110.5 123 104 128 91.5 128C83.5 128 78.5 123.5 76 117.5Z"
              fill={BRAND_COLORS.ink}
              stroke={BRAND_COLORS.ink}
              strokeWidth="2.1"
              strokeLinejoin="round"
            />
            <path
              d="M79 108C91.5 107.4 103.5 111.5 107 117.5C101 119.8 90 119 78.5 114.5Z"
              fill={coatFill}
            />
          </g>

          {/* Student Backpack Behind Right Shoulder + Pocket & Hanging Mini Otter Keychain */}
          <g>
            <path
              className={styles.studentDarkShell}
              d="M74 56L89 53C96 55 101 64 101 76V99C101 103 96 106 89 106H76Z"
              fill={backpackFill}
              strokeWidth="2.3"
              strokeLinejoin="round"
            />
            <path
              className={styles.studentDarkShell}
              d="M84 55C84 50 90 50 90 54"
              strokeWidth="2.1"
              strokeLinecap="round"
            />
            {/* Side Zip Pocket */}
            <path
              className={styles.studentDarkShell}
              d="M87 77H99V96C99 98.5 96.5 100 94 100H87Z"
              fill={backpackPocket}
              strokeWidth="1.9"
              strokeLinejoin="round"
            />
            {/* Silver Keyring + Cute Hanging Miniature Otter Head Keychain */}
            <circle
              cx="96"
              cy="81"
              r="2.4"
              fill="none"
              stroke={MASCOT_PALETTE.slateMuted}
              strokeWidth="1.4"
            />
            <line
              x1="96"
              y1="83.4"
              x2="96"
              y2="86"
              stroke={MASCOT_PALETTE.slateMuted}
              strokeWidth="1.3"
            />
            {/* Miniature Ramu Head Keychain with Mini Swept Hair Tuft */}
            <path
              d="M93.5 85.8C94.5 83.8 97.2 84.2 98 86"
              fill={coatFill}
              stroke={BRAND_COLORS.ink}
              strokeWidth="1.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <circle
              cx="96"
              cy="89.5"
              r="4.2"
              fill={coatFill}
              stroke={BRAND_COLORS.ink}
              strokeWidth="1.4"
            />
            <ellipse cx="96" cy="90.6" rx="2.9" ry="2.1" fill={creamFill} />
            <circle cx="94.6" cy="89.2" r="0.85" fill={BRAND_COLORS.green} />
            <circle cx="94.8" cy="89.2" r="0.6" fill={BRAND_COLORS.ink} />
            <circle cx="97.4" cy="89.2" r="0.85" fill={BRAND_COLORS.green} />
            <circle cx="97.2" cy="89.2" r="0.6" fill={BRAND_COLORS.ink} />
            <ellipse cx="96" cy="90.3" rx="0.95" ry="0.6" fill={BRAND_COLORS.ink} />
          </g>

          {/* Slim Bare Otter Legs & Dark Flat Paws */}
          <g className={styles.standingLegs}>
            <g className={`${styles.legLeft} ${styles.limeLegLeftOrigin}`}>
              <path
                d="M39 115H51L49.5 129H39.5Z"
                fill={coatFill}
                stroke={BRAND_COLORS.ink}
                strokeWidth="2.1"
                strokeLinejoin="round"
              />
              <path
                d="M34 131.5C34 128.5 39 127.6 45 127.8C49 128 51.5 129.5 51 132.2C50.7 133.4 48 133.8 43.8 133.8C38.2 133.8 34 133.2 34 131.5Z"
                fill={BRAND_COLORS.ink}
                stroke={BRAND_COLORS.ink}
                strokeWidth="1.8"
                strokeLinejoin="round"
              />
            </g>

            <g className={`${styles.legRight} ${styles.limeLegRightOrigin}`}>
              <path
                d="M65 115H77L76.5 129H66.5Z"
                fill={coatFill}
                stroke={BRAND_COLORS.ink}
                strokeWidth="2.1"
                strokeLinejoin="round"
              />
              <path
                d="M65 132.2C64.5 129.5 67 128 71 127.8C77 127.6 82 128.5 82 131.5C82 133.2 77.8 133.8 72.2 133.8C68 133.8 65.3 133.4 65 132.2Z"
                fill={BRAND_COLORS.ink}
                stroke={BRAND_COLORS.ink}
                strokeWidth="1.8"
                strokeLinejoin="round"
              />
            </g>
          </g>

          {/* Small Rounded Ramu Side Ears */}
          <g>
            <path
              d="M28.5 34.5C22.2 33.4 20.2 38.2 24.4 40.2C26.7 41.1 28.5 39.4 28.5 37.2Z"
              fill={coatFill}
              stroke={BRAND_COLORS.ink}
              strokeWidth="1.9"
              strokeLinejoin="round"
            />
            <path
              d="M27 36.4C24.8 36 24 37.8 25.4 38.6"
              stroke={BRAND_COLORS.ink}
              strokeWidth="1.3"
              strokeLinecap="round"
            />
            <path
              d="M87.5 34.5C93.8 33.4 95.8 38.2 91.6 40.2C89.3 41.1 87.5 39.4 87.5 37.2Z"
              fill={coatFill}
              stroke={BRAND_COLORS.ink}
              strokeWidth="1.9"
              strokeLinejoin="round"
            />
            <path
              d="M89 36.4C91.2 36 92 37.8 90.6 38.6"
              stroke={BRAND_COLORS.ink}
              strokeWidth="1.3"
              strokeLinecap="round"
            />
          </g>

          {/* Slim Ramu Body with Swept Double Hair Tuft, Rounded Cheeks & Tapered Neck */}
          <path
            d="M72.5 18.5C82.5 22.5 87.8 31.2 88.8 41.5C89.4 47.8 87.5 52.5 85.2 55.5C89.5 74 88.5 99 85 117C78 120 38 120 31 117C27.5 99 26.5 74 30.8 55.5C28.5 52.5 26.6 47.8 27.2 41.5C28 33.5 31.5 26.5 37.8 22C34.8 20.4 32.5 18.5 32 16.5C35.6 11.8 43.8 11 52 12.2C50 8.5 47.6 5.5 44.8 4.2C56 2.8 68 7.8 72.5 18.5Z"
            fill={coatFill}
          />
          <path
            d="M78 55C84 72 85 95 81 117H85C89 98 89 73 85.2 55.5C82.5 55 80.5 55 78 55Z"
            fill={coatShade}
            opacity="0.48"
          />
          {/* Ramu Scalloped Cream Face Mask + Warm Belly */}
          <path
            d="M58 29C62.2 29 65.8 27.6 70.6 28C78.4 28.6 84.8 33.4 87.2 41.2C88 46.8 86.2 52 83.2 56H32.8C29.8 52 28 46.8 28.8 41.2C31.2 33.4 37.6 28.6 45.4 28C50.2 27.6 53.8 29 58 29ZM37 55.5H79V117Q58 120 37 117Z"
            fill={creamFill}
          />
          {/* Subtle Chin & Lower Belly Shading */}
          <path d="M50 53Q58 55.5 66 53Q58 58.5 50 53Z" fill={creamShade} />
          <path
            d="M38 109Q58 114 78 109Q76 118 58 119Q40 118 38 109Z"
            fill={creamShade}
          />
          {/* Slim Outer Ramu Hair Tuft & Body Ink Contour */}
          <path
            d="M72.5 18.5C82.5 22.5 87.8 31.2 88.8 41.5C89.4 47.8 87.5 52.5 85.2 55.5C89.5 74 88.5 99 85 117C78 120 38 120 31 117C27.5 99 26.5 74 30.8 55.5C28.5 52.5 26.6 47.8 27.2 41.5C28 33.5 31.5 26.5 37.8 22C34.8 20.4 32.5 18.5 32 16.5C35.6 11.8 43.8 11 52 12.2C50 8.5 47.6 5.5 44.8 4.2C56 2.8 68 7.8 72.5 18.5Z"
            stroke={BRAND_COLORS.ink}
            strokeWidth="2.2"
            strokeLinejoin="round"
          />

          {/* Green + Lilac Collar with `rp` Medallion + Lilac Lanyard & Student ID Card */}
          <g>
            <path
              d="M34 55.5Q58 65.5 82 55.5L83 60.5Q58 70.5 33 60.5Z"
              fill={BRAND_COLORS.green}
              stroke={BRAND_COLORS.ink}
              strokeWidth="1.3"
              strokeLinejoin="round"
            />
            <path
              d="M34 55.5L39.5 57.8L38.2 62.5L33 60.5Z"
              fill={BRAND_COLORS.lilac}
              stroke={BRAND_COLORS.ink}
              strokeWidth="1.1"
              strokeLinejoin="round"
            />
            <path
              d="M82 55.5L76.5 57.8L77.8 62.5L83 60.5Z"
              fill={BRAND_COLORS.lilac}
              stroke={BRAND_COLORS.ink}
              strokeWidth="1.1"
              strokeLinejoin="round"
            />
            {/* Lilac Lanyard Ribbon V-Strap Down to ID Card */}
            <path
              d="M47 64L56 83L60 83L69 64"
              fill="none"
              stroke={BRAND_COLORS.lilac}
              strokeWidth="2.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M47 64L56 83M69 64L60 83"
              stroke={BRAND_COLORS.ink}
              strokeWidth="0.9"
              opacity="0.45"
            />
            {/* Circular Black + Lilac `rp` Collar Medallion */}
            <circle cx="58.6" cy="65.5" r="6.6" fill={BRAND_COLORS.lilac} />
            <circle
              cx="58"
              cy="65.5"
              r="6.2"
              fill={BRAND_COLORS.ink}
              stroke={BRAND_COLORS.ink}
              strokeWidth="1.1"
            />
            <g transform="translate(52.9 60.4) scale(0.0099)" strokeLinejoin="round">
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

            {/* Hanging Student ID Card Badge */}
            <rect
              x="51"
              y="84"
              width="14"
              height="16.5"
              rx="2.2"
              fill={BRAND_COLORS.surface}
              stroke={BRAND_COLORS.lilac}
              strokeWidth="2"
            />
            <rect
              x="51"
              y="84"
              width="14"
              height="16.5"
              rx="2.2"
              fill="none"
              stroke={BRAND_COLORS.ink}
              strokeWidth="1.1"
            />
            <rect
              x="55"
              y="82"
              width="6"
              height="3.2"
              rx="1"
              fill={MASCOT_PALETTE.slateMuted}
              stroke={BRAND_COLORS.ink}
              strokeWidth="1"
            />
            <rect
              x="54.2"
              y="87.5"
              width="7.6"
              height="5.2"
              rx="1"
              fill={MASCOT_PALETTE.clipboardFill}
            />
            <line
              x1="54.2"
              y1="95"
              x2="61.8"
              y2="95"
              stroke={MASCOT_PALETTE.slateMuted}
              strokeWidth="1.4"
              strokeLinecap="round"
            />
            <line
              x1="54.2"
              y1="97.8"
              x2="59.8"
              y2="97.8"
              stroke={MASCOT_PALETTE.slateMuted}
              strokeWidth="1.2"
              strokeLinecap="round"
            />
          </g>

          {/* Tailored Open Dark Navy/Charcoal Varsity Jacket with Orange Ribbing */}
          <path
            className={styles.studentDarkShell}
            d="M27 56L46 61.5V115L29.5 113C26.5 100 26 78 27 56Z"
            fill={jacketFill}
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path
            className={styles.studentDarkShell}
            d="M89 56L70 61.5V115L86.5 113C89.5 100 90 78 89 56Z"
            fill={jacketFill}
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          {/* Backpack Shoulder Straps Peeking Over Jacket Shoulders */}
          <path
            d="M29 56C33 54 37 56 38 64L34 65C32 60 30 58 29 56Z"
            fill={backpackFill}
            stroke={BRAND_COLORS.ink}
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <path
            d="M87 56C83 54 79 56 78 64L82 65C84 60 86 58 87 56Z"
            fill={backpackFill}
            stroke={BRAND_COLORS.ink}
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          {/* Striped Orange + Dark Varsity Collar */}
          <path
            d="M27 56L46 61.5L44.5 66L26.5 60.5Z"
            fill={BRAND_COLORS.ink}
            stroke={BRAND_COLORS.ink}
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <path
            d="M28 57.5L45 62.5"
            stroke={jacketRim}
            strokeWidth="1.6"
            strokeLinecap="round"
          />
          <path
            d="M89 56L70 61.5L71.5 66L89.5 60.5Z"
            fill={BRAND_COLORS.ink}
            stroke={BRAND_COLORS.ink}
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <path
            d="M88 57.5L71 62.5"
            stroke={jacketRim}
            strokeWidth="1.6"
            strokeLinecap="round"
          />
          {/* Striped Orange Hem Band, Snap Buttons & Pocket Welt */}
          <path
            d="M29.5 110.5L46 112.5M70 112.5L86.5 110.5"
            stroke={jacketRim}
            strokeWidth="2.3"
            strokeLinecap="round"
          />
          <path
            d="M30 114L46 115.5M70 115.5L86 114"
            stroke={jacketRim}
            strokeWidth="1.3"
            strokeLinecap="round"
          />
          <line
            x1="75"
            y1="96"
            x2="83.5"
            y2="92"
            stroke={jacketRim}
            strokeWidth="2.1"
            strokeLinecap="round"
          />
          <circle cx="43.5" cy="73" r="1.15" fill={MASCOT_PALETTE.slateMuted} />
          <circle cx="43.5" cy="84" r="1.15" fill={MASCOT_PALETTE.slateMuted} />
          <circle cx="43.5" cy="95" r="1.15" fill={MASCOT_PALETTE.slateMuted} />
          <circle cx="43.5" cy="105" r="1.15" fill={MASCOT_PALETTE.slateMuted} />

          {/* Slim Jacket Arms with Striped Orange Cuffs, Stacked Books (Left) & Coffee Cup + Pencil (Right) */}
          <g className={styles.regularArms}>
            <g className={`${styles.armLeft} ${styles.limeArmLeftOrigin}`}>
              {/* Stacked Books Held Under Left Arm (dark navy + orange hardcover + bookmark tabs) */}
              <g transform="rotate(-14 25 88)">
                <rect
                  x="13"
                  y="71"
                  width="18"
                  height="26"
                  rx="2.2"
                  fill={jacketFill}
                  stroke={BRAND_COLORS.ink}
                  strokeWidth="2"
                />
                <path
                  d="M29 73H35V95H29Z"
                  fill={BRAND_COLORS.surface}
                  stroke={BRAND_COLORS.ink}
                  strokeWidth="1.7"
                />
                <path
                  d="M33 72H37.5V96H33Z"
                  fill={coatFill}
                  stroke={BRAND_COLORS.ink}
                  strokeWidth="1.7"
                />
                {/* Bookmark Ribbons */}
                <path
                  d="M30 95L30 100.5L32 98.8L34 100.5L34 95"
                  fill={BRAND_COLORS.green}
                  stroke={BRAND_COLORS.ink}
                  strokeWidth="0.9"
                />
                <path
                  d="M35 92L39.5 92L38 93.8L39.5 95.5L35 95.5"
                  fill={MASCOT_PALETTE.coralAccent}
                  stroke={BRAND_COLORS.ink}
                  strokeWidth="0.9"
                />
              </g>

              {/* Slim Dark Sleeve & Orange-Striped Cuff */}
              <path
                d="M26 64C16 71 14 82 23 89"
                stroke={BRAND_COLORS.ink}
                strokeWidth="10"
                strokeLinecap="round"
              />
              <path
                d="M26 64C16 71 14 82 23 89"
                stroke={jacketFill}
                strokeWidth="6"
                strokeLinecap="round"
              />
              <path
                d="M17 85L24 89"
                stroke={jacketRim}
                strokeWidth="3.2"
                strokeLinecap="round"
              />
              {/* Orange 4-Claw Otter Paw Hugging Books */}
              <ellipse
                cx="26"
                cy="90"
                rx="4.6"
                ry="3.6"
                fill={coatFill}
                stroke={BRAND_COLORS.ink}
                strokeWidth="1.9"
              />
              <g stroke={BRAND_COLORS.ink} strokeWidth="1.35" strokeLinecap="round">
                <line x1="27.5" y1="88" x2="29.8" y2="87.5" />
                <line x1="28.2" y1="90" x2="30.6" y2="89.8" />
                <line x1="27.8" y1="92" x2="30.1" y2="92.2" />
              </g>
            </g>

            <g className={`${styles.armRight} ${styles.limeArmRightOrigin}`}>
              {/* Slim Dark Sleeve & Orange-Striped Cuff */}
              <path
                d="M90 64C98 72 98 83 90 90"
                stroke={BRAND_COLORS.ink}
                strokeWidth="10"
                strokeLinecap="round"
              />
              <path
                d="M90 64C98 72 98 83 90 90"
                stroke={jacketFill}
                strokeWidth="6"
                strokeLinecap="round"
              />
              <path
                d="M95 85L89 90"
                stroke={jacketRim}
                strokeWidth="3.2"
                strokeLinecap="round"
              />

              {/* Takeaway Coffee Cup + Pencil Tucked Behind Cup */}
              <g transform="rotate(-8 87 89)">
                {/* Yellow-Orange Pencil + Pink Eraser */}
                <path
                  d="M92 67L95 68L92.5 82L89.5 81Z"
                  fill={MASCOT_PALETTE.beakGold}
                  stroke={BRAND_COLORS.ink}
                  strokeWidth="1.3"
                  strokeLinejoin="round"
                />
                <rect
                  x="92.2"
                  y="64.5"
                  width="3.2"
                  height="3"
                  rx="0.8"
                  transform="rotate(14 93.8 66)"
                  fill={MASCOT_PALETTE.coralAccent}
                  stroke={BRAND_COLORS.ink}
                  strokeWidth="1.1"
                />
                {/* Coffee Cup Body + Kraft Sleeve + Dark Lid */}
                <path
                  d="M80 79H94L91.8 97.5H82.2Z"
                  fill={BRAND_COLORS.surface}
                  stroke={BRAND_COLORS.ink}
                  strokeWidth="1.8"
                  strokeLinejoin="round"
                />
                <path
                  d="M81 84.5H93L92.2 92H81.8Z"
                  fill={sleeveFill}
                  stroke={BRAND_COLORS.ink}
                  strokeWidth="1.2"
                  strokeLinejoin="round"
                />
                <path
                  d="M79 79H95L93.5 75.5H80.5Z"
                  fill={BRAND_COLORS.ink}
                  stroke={BRAND_COLORS.ink}
                  strokeWidth="1.4"
                  strokeLinejoin="round"
                />
              </g>

              {/* Orange Otter Paw Holding Coffee Cup */}
              <ellipse
                cx="89"
                cy="91"
                rx="4.4"
                ry="3.4"
                fill={coatFill}
                stroke={BRAND_COLORS.ink}
                strokeWidth="1.9"
              />
              <g stroke={BRAND_COLORS.ink} strokeWidth="1.3" strokeLinecap="round">
                <line x1="86" y1="89.5" x2="84.2" y2="89.2" />
                <line x1="85.8" y1="91.4" x2="84" y2="91.2" />
                <line x1="86.2" y1="93.2" x2="84.5" y2="93.2" />
              </g>

              {/* Magnifying Glass Prop (thinker-magnify) */}
              <g className={styles.thinkerMagnifierGroup}>
                <line
                  x1="93"
                  y1="88"
                  x2="104"
                  y2="79"
                  stroke={BRAND_COLORS.ink}
                  strokeWidth="2.5"
                  strokeLinecap="round"
                />
                <circle
                  cx="109"
                  cy="74"
                  r="6.8"
                  fill={BRAND_COLORS.surface}
                  fillOpacity="0.65"
                  stroke={BRAND_COLORS.ink}
                  strokeWidth="2.2"
                />
              </g>
              {/* Science Flask Prop (thinker-experiment) */}
              <g className={styles.thinkerFlaskGroup}>
                <path
                  d="M101 74V80L107 90H93L99 80V74Z"
                  fill={BRAND_COLORS.surface}
                  stroke={BRAND_COLORS.ink}
                  strokeWidth="2"
                  strokeLinejoin="round"
                />
                <path d="M95.5 86H104.5L106 89.2H94Z" fill={BRAND_COLORS.green} />
                <circle
                  cx="100"
                  cy="69.5"
                  r="1.7"
                  fill={BRAND_COLORS.lime}
                  stroke={BRAND_COLORS.ink}
                  strokeWidth="1.2"
                />
                <circle cx="103" cy="65.5" r="1.3" fill={BRAND_COLORS.green} />
              </g>
            </g>
          </g>

          {/* Open Study Book Held Facing Reader (hardcover & spine face viewer, pages face Otter!) */}
          <g className={styles.thinkerBookGroup}>
            <path
              d="M27 66C26 79 31 86 38 86M89 66C90 79 85 86 78 86"
              stroke={BRAND_COLORS.ink}
              strokeWidth="8.5"
              strokeLinecap="round"
            />
            <path
              d="M27 66C26 79 31 86 38 86M89 66C90 79 85 86 78 86"
              stroke={jacketFill}
              strokeWidth="4.8"
              strokeLinecap="round"
            />
            {/* Hanging Green Bookmark Ribbon Beneath Spine */}
            <path
              d="M47 95V102.5L49.5 100.5L52 102.5V96"
              fill={BRAND_COLORS.green}
              stroke={BRAND_COLORS.ink}
              strokeWidth="1.3"
              strokeLinejoin="round"
            />
            {/* White Paper Pages Peeking Along Top Edge (facing reader) */}
            <path
              d="M39 70L58 73.5L77 70L74.5 65.5L58 69L41.5 65.5Z"
              fill={BRAND_COLORS.surface}
              stroke={BRAND_COLORS.ink}
              strokeWidth="1.7"
              strokeLinejoin="round"
            />
            {/* Animated Turning Page Corner Peeking Over Top Rim */}
            <path
              className={styles.thinkerPageFlip}
              d="M58 69C64 62 71 63 74.5 65.5L58 70.5Z"
              fill={BRAND_COLORS.surface}
              stroke={BRAND_COLORS.ink}
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
            {/* Left & Right Hardcover Panels Facing Outward */}
            <path
              d="M38 69.5L58 73.5V98L38 93.5Z"
              fill={jacketFill}
              stroke={BRAND_COLORS.ink}
              strokeWidth="2.1"
              strokeLinejoin="round"
            />
            <path
              d="M78 69.5L58 73.5V98L78 93.5Z"
              fill={jacketFill}
              stroke={BRAND_COLORS.ink}
              strokeWidth="2.1"
              strokeLinejoin="round"
            />
            {/* Center Book Spine Ridge */}
            <rect
              x="56.3"
              y="73"
              width="3.4"
              height="25"
              rx="1"
              fill={BRAND_COLORS.ink}
            />
            {/* Subtle Orange Stripe on Back Cover & Mini `rp` Mark on Front Cover */}
            <line
              x1="42"
              y1="76"
              x2="53"
              y2="78.5"
              stroke={coatFill}
              strokeWidth="2.2"
              strokeLinecap="round"
            />
            <line
              x1="42"
              y1="81"
              x2="50"
              y2="82.8"
              stroke={MASCOT_PALETTE.slateMuted}
              strokeWidth="1.6"
              strokeLinecap="round"
            />
            <g transform="translate(62.8 78.2) scale(0.0115)" strokeLinejoin="round">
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
            {/* Quill/Pencil Tip Peeking Above Top Pages While Writing */}
            <g className={styles.thinkerQuill}>
              <path
                d="M66 69L74 60"
                stroke={BRAND_COLORS.orange}
                strokeWidth="2.2"
                strokeLinecap="round"
              />
              <circle cx="65.5" cy="69.5" r="1.2" fill={BRAND_COLORS.ink} />
            </g>
            {/* Otter Paws Gripping Outer Edges of Hardcover */}
            <circle
              cx="38"
              cy="84"
              r="3.7"
              fill={coatFill}
              stroke={BRAND_COLORS.ink}
              strokeWidth="1.9"
            />
            <circle
              cx="78"
              cy="84"
              r="3.7"
              fill={coatFill}
              stroke={BRAND_COLORS.ink}
              strokeWidth="1.9"
            />
          </g>

          {/* Floating Math Thought Glyphs (thinker-ponder) */}
          <g className={styles.thinkerMathMarks}>
            <circle
              cx="96"
              cy="22"
              r="5.6"
              fill={BRAND_COLORS.surface}
              stroke={BRAND_COLORS.ink}
              strokeWidth="1.7"
            />
            <path
              d="M93.5 22H98.5M96 19.5V24.5"
              stroke={BRAND_COLORS.ink}
              strokeWidth="1.5"
              strokeLinecap="round"
            />
            <circle
              cx="102"
              cy="9"
              r="3.8"
              fill={BRAND_COLORS.green}
              stroke={BRAND_COLORS.ink}
              strokeWidth="1.5"
            />
          </g>

          {/* Eureka Lightbulb Pop (thinker-eureka) Cleared Above Ramu Hair Tuft */}
          <g className={styles.thinkerEurekaGroup}>
            <circle
              cx="58"
              cy="-6"
              r="5.6"
              fill={BRAND_COLORS.lime}
              stroke={BRAND_COLORS.ink}
              strokeWidth="1.9"
            />
            <line
              x1="58"
              y1="-14.5"
              x2="58"
              y2="-17.5"
              stroke={BRAND_COLORS.orange}
              strokeWidth="2"
              strokeLinecap="round"
            />
            <line
              x1="48.5"
              y1="-10"
              x2="46"
              y2="-12"
              stroke={BRAND_COLORS.ink}
              strokeWidth="1.7"
              strokeLinecap="round"
            />
            <line
              x1="67.5"
              y1="-10"
              x2="70"
              y2="-12"
              stroke={BRAND_COLORS.ink}
              strokeWidth="1.7"
              strokeLinecap="round"
            />
          </g>

          {/* Round Thin-Framed Glasses + Expressive New Ramu Face */}
          <g className={styles.face}>
            {/* Expressive Curved Dark Eyebrows */}
            <g stroke={BRAND_COLORS.ink} strokeWidth="1.95" strokeLinecap="round">
              <path d="M41.2 28.8Q45.4 26.6 49.6 28.2" />
              <path d="M66.4 28.2Q70.6 26.6 74.8 28.8" />
            </g>

            {/* Ramu Eyes with Mint-Green Outer Iris Ring, Dark Pupil & Catchlight */}
            <g className={`${styles.eyesOpen} ${styles.limeEyesOrigin}`}>
              <ellipse cx="45.8" cy="36.2" rx="3.9" ry="4.2" fill={BRAND_COLORS.green} />
              <ellipse cx="46.7" cy="36.2" rx="3" ry="3.4" fill={BRAND_COLORS.ink} />
              <circle cx="45.6" cy="34.9" r="1.1" fill={BRAND_COLORS.surface} />
              <ellipse cx="70.2" cy="36.2" rx="3.9" ry="4.2" fill={BRAND_COLORS.green} />
              <ellipse cx="69.3" cy="36.2" rx="3" ry="3.4" fill={BRAND_COLORS.ink} />
              <circle cx="68.2" cy="34.9" r="1.1" fill={BRAND_COLORS.surface} />
            </g>
            <g
              className={styles.eyesHappy}
              stroke={BRAND_COLORS.ink}
              strokeWidth="2.1"
              strokeLinecap="round"
            >
              <path d="M43.4 36.8Q46.6 33 49.8 36.8" />
              <path d="M66.2 36.8Q69.4 33 72.6 36.8" />
            </g>
            <g
              className={styles.eyesSleep}
              stroke={BRAND_COLORS.ink}
              strokeWidth="2"
              strokeLinecap="round"
            >
              <path d="M43.4 36.4Q46.6 39.4 49.8 36.4" />
              <path d="M66.2 36.4Q69.4 39.4 72.6 36.4" />
            </g>

            {/* Thin Round Eyeglasses Framing Ramu's Green-Ringed Eyes */}
            <g stroke={BRAND_COLORS.ink} strokeWidth="2">
              <line x1="28.5" y1="34.4" x2="39" y2="36" strokeLinecap="round" />
              <line x1="77" y1="36" x2="87.5" y2="34.4" strokeLinecap="round" />
              <circle cx="46.6" cy="36.2" r="7.5" fill="none" />
              <circle cx="69.4" cy="36.2" r="7.5" fill="none" />
              <path d="M54.1 35.8Q58 34.2 61.9 35.8" strokeLinecap="round" />
            </g>
            {/* Glasses Reflection Glint */}
            <g className={styles.thinkerGlassesGlint}>
              <line
                x1="42.5"
                y1="32.2"
                x2="46"
                y2="37.2"
                stroke={BRAND_COLORS.surface}
                strokeWidth="2"
                strokeLinecap="round"
              />
              <line
                x1="65.5"
                y1="32.2"
                x2="69"
                y2="37.2"
                stroke={BRAND_COLORS.surface}
                strokeWidth="2"
                strokeLinecap="round"
              />
            </g>

            {/* Soft Coral Cheek Blushes */}
            <ellipse
              cx="37.4"
              cy="42.4"
              rx="3.5"
              ry="1.9"
              fill={MASCOT_PALETTE.coralAccent}
              opacity="0.88"
            />
            <ellipse
              cx="78.6"
              cy="42.4"
              rx="3.5"
              ry="1.9"
              fill={MASCOT_PALETTE.coralAccent}
              opacity="0.88"
            />

            {/* Soft Rounded Dark Bean Nose */}
            <path
              d="M58 36.6C62.2 36.6 64.4 38.5 63.8 40.8C63.2 43 60.4 44 58 44C55.6 44 52.8 43 52.2 40.8C51.6 38.5 53.8 36.6 58 36.6Z"
              fill={BRAND_COLORS.ink}
            />

            {/* Cute Wide `w` Ramu Mouth & Sheet-Matched Happy / Surprised Variants */}
            <g className={styles.mouthCalm}>
              <path
                d="M58 43.8V45.8M51.2 45.2Q54.6 49 58 45.8Q61.4 49 64.8 45.2"
                stroke={BRAND_COLORS.ink}
                strokeWidth="1.95"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </g>
            <g className={styles.mouthHappy}>
              <path
                d="M52 45.8H64A6 5.6 0 0 1 52 45.8Z"
                fill={BRAND_COLORS.ink}
                stroke={BRAND_COLORS.ink}
                strokeWidth="1.3"
                strokeLinejoin="round"
              />
              <path
                d="M54.6 49.2Q58 47.4 61.4 49.2A4.2 2.9 0 0 1 54.6 49.2Z"
                fill={MASCOT_PALETTE.coralAccent}
              />
            </g>
            <g className={styles.mouthSurprised}>
              <ellipse cx="58" cy="48" rx="2.5" ry="3.1" fill={BRAND_COLORS.ink} />
              <ellipse
                cx="58"
                cy="49.4"
                rx="1.5"
                ry="1.2"
                fill={MASCOT_PALETTE.coralAccent}
              />
            </g>
          </g>
        </g>
      </g>

      {/* Sitting Short Dangling Bare Otter Legs & Ink Paws */}
      <g className={styles.sittingLegs}>
        <g className={styles.dangleLeftLime}>
          <path
            d="M42 128H50L48.5 139H41.5Z"
            fill={coatFill}
            stroke={BRAND_COLORS.ink}
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <ellipse
            cx="43.5"
            cy="141.5"
            rx="5"
            ry="2.4"
            fill={BRAND_COLORS.ink}
            stroke={BRAND_COLORS.ink}
            strokeWidth="1.5"
          />
        </g>
        <g className={styles.dangleRightLime}>
          <path
            d="M66 128H74L74.5 139H67.5Z"
            fill={coatFill}
            stroke={BRAND_COLORS.ink}
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <ellipse
            cx="72.5"
            cy="141.5"
            rx="5"
            ry="2.4"
            fill={BRAND_COLORS.ink}
            stroke={BRAND_COLORS.ink}
            strokeWidth="1.5"
          />
        </g>
      </g>

      <g className={styles.peekPaws}>
        <rect
          x="30"
          y="130"
          width="9"
          height="5.2"
          rx="2.5"
          fill={coatFill}
          stroke={BRAND_COLORS.ink}
          strokeWidth="1.7"
        />
        <rect
          x="77"
          y="130"
          width="9"
          height="5.2"
          rx="2.5"
          fill={coatFill}
          stroke={BRAND_COLORS.ink}
          strokeWidth="1.7"
        />
      </g>

      <g className={styles.sleepBubbles}>
        <g className={styles.zSmall}>
          <circle
            cx="93"
            cy="26"
            r="6"
            fill={BRAND_COLORS.surface}
            stroke={BRAND_COLORS.ink}
            strokeWidth="1.7"
          />
          <path
            d="M91 24H95L91 28H95"
            stroke={BRAND_COLORS.ink}
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
        <g className={styles.zLarge}>
          <circle
            cx="104"
            cy="12"
            r="8.2"
            fill={BRAND_COLORS.surface}
            stroke={BRAND_COLORS.ink}
            strokeWidth="1.8"
          />
          <path
            d="M101 9.5H107L101 15H107"
            stroke={BRAND_COLORS.ink}
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
      </g>

      {/* Teal Paper Airplane + Confetti Sparks Matching Student Card */}
      <g className={styles.celebrateSparks}>
        <path d="M10 38L24 41L15 47L17 42Z" fill={BRAND_COLORS.green} opacity="0.72" />
        <rect
          x="76"
          y="5"
          width="3.6"
          height="6"
          rx="1"
          transform="rotate(-20 77 8)"
          fill={BRAND_COLORS.green}
        />
        <path
          d="M84 12C87 8 91 9 94 5"
          stroke={BRAND_COLORS.lilac}
          strokeWidth="2.8"
          strokeLinecap="round"
        />
        <path
          d="M94 21L96 17L98 21L102 23L98 25L96 29L94 25L90 23Z"
          fill={BRAND_COLORS.green}
        />
        <path
          d="M14 96C17 94 20 96 23 94"
          stroke={BRAND_COLORS.lilac}
          strokeWidth="2.6"
          strokeLinecap="round"
        />
        <circle cx="14" cy="82" r="2.2" fill={MASCOT_PALETTE.spaceBlue} />
      </g>
    </svg>
  );
}

/**
 * 5. Black: The Hacker
 * Dark hoodie character with cyber lime visor, white+orange `rp` emblem, lime sprout,
 * coding laptop, coffee mug, and holographic `rp` cube.
 */
/**
 * 5. Black: The Hacker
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
          {/* Wide Flat Black Otter Paddle Tail Behind Lower Hoodie */}
          <g className={styles.hackerTail}>
            <path
              className={styles.hackerHoodShell}
              d="M92 104C108 103 124 109 128.5 117C130.5 120.5 124 125.5 110 125.5C100.5 125.5 94 121.5 91 115.5Z"
              fill={MASCOT_PALETTE.darkInk1a}
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
            <path
              d="M95 106.5C108 106.2 120.5 110.8 125 116.2C117 117.5 106.5 115.8 95 113Z"
              fill={MASCOT_PALETTE.darkInk23}
              opacity="0.7"
            />
          </g>

          {/* Standing / Walking / Jumping Legs: Black Techwear Pants + Emerald Seams & Sneakers */}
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
                className={styles.hackerOpenHandRight}
                cx="101"
                cy="99.5"
                r="4.2"
                fill={MASCOT_PALETTE.darkInk23}
                stroke={BRAND_COLORS.ink}
                strokeWidth="1.5"
              />
              {/* Plot-Twist Gold Infinity Gauntlet (visible during `hacker-restore`) */}
              <g className={styles.hackerGauntletGroup}>
                {/* Metallic Gold Cuff & Palm */}
                <path
                  d="M98 86L113 88L111 94L97 92Z"
                  fill={MASCOT_PALETTE.gauntletShade}
                  stroke={BRAND_COLORS.ink}
                  strokeWidth="1.8"
                  strokeLinejoin="round"
                />
                <path
                  d="M95 92L112 93L111 105L94 104Z"
                  fill={MASCOT_PALETTE.gauntletGold}
                  stroke={BRAND_COLORS.ink}
                  strokeWidth="2"
                  strokeLinejoin="round"
                />
                {/* Snapping Fingers (Index extended + Thumb & Middle pressed together) */}
                <path
                  d="M96 104L94 113"
                  stroke={BRAND_COLORS.ink}
                  strokeWidth="4.2"
                  strokeLinecap="round"
                />
                <path
                  d="M96 104L94 113"
                  stroke={MASCOT_PALETTE.gauntletGold}
                  strokeWidth="2.1"
                  strokeLinecap="round"
                />
                <path
                  d="M111 98Q115 105 107 109L102 104"
                  stroke={BRAND_COLORS.ink}
                  strokeWidth="4.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  fill="none"
                />
                <path
                  d="M111 98Q115 105 107 109L102 104"
                  stroke={MASCOT_PALETTE.gauntletGold}
                  strokeWidth="2.1"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  fill="none"
                />
                {/* All 6 Infinity Stones */}
                <circle
                  cx="103"
                  cy="98.5"
                  r="2.4"
                  fill={BRAND_COLORS.lime}
                  stroke={BRAND_COLORS.ink}
                  strokeWidth="1"
                />
                <circle
                  cx="97.4"
                  cy="102.2"
                  r="1.5"
                  fill={BRAND_COLORS.lilac}
                  stroke={BRAND_COLORS.ink}
                  strokeWidth="0.8"
                />
                <circle
                  cx="101"
                  cy="102.7"
                  r="1.5"
                  fill={MASCOT_PALETTE.spaceBlue}
                  stroke={BRAND_COLORS.ink}
                  strokeWidth="0.8"
                />
                <circle
                  cx="104.8"
                  cy="102.7"
                  r="1.5"
                  fill={MASCOT_PALETTE.coralAccent}
                  stroke={BRAND_COLORS.ink}
                  strokeWidth="0.8"
                />
                <circle
                  cx="108.4"
                  cy="102"
                  r="1.5"
                  fill={BRAND_COLORS.orange}
                  stroke={BRAND_COLORS.ink}
                  strokeWidth="0.8"
                />
                <circle
                  cx="111.2"
                  cy="97.2"
                  r="1.5"
                  fill={BRAND_COLORS.green}
                  stroke={BRAND_COLORS.ink}
                  strokeWidth="0.8"
                />
                {/* Comic Finger-Snap Shockwave Burst (active during `data-snap="true"`) */}
                <g className={styles.hackerSnapBurst}>
                  <circle
                    cx="107"
                    cy="110"
                    r="8.5"
                    fill="none"
                    stroke={BRAND_COLORS.lime}
                    strokeWidth="2"
                  />
                  <line
                    x1="107"
                    y1="115"
                    x2="107"
                    y2="123"
                    stroke={BRAND_COLORS.lime}
                    strokeWidth="2.2"
                    strokeLinecap="round"
                  />
                  <line
                    x1="114"
                    y1="112"
                    x2="120"
                    y2="117"
                    stroke={BRAND_COLORS.orange}
                    strokeWidth="2.2"
                    strokeLinecap="round"
                  />
                  <line
                    x1="100"
                    y1="114"
                    x2="95"
                    y2="120"
                    stroke={BRAND_COLORS.lilac}
                    strokeWidth="2.2"
                    strokeLinecap="round"
                  />
                  <line
                    x1="116"
                    y1="106"
                    x2="123"
                    y2="107"
                    stroke={BRAND_COLORS.green}
                    strokeWidth="2.2"
                    strokeLinecap="round"
                  />
                  <circle cx="107" cy="110" r="3" fill={BRAND_COLORS.surface} />
                </g>
              </g>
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
            {/* Matrix Binary Glow Streaks (visible during `hacker-hacking` & `hacker-remote`) */}
            <g className={styles.hackerSparks}>
              <text
                x="28"
                y="82"
                fill={BRAND_COLORS.lime}
                stroke={BRAND_COLORS.ink}
                strokeWidth="2"
                paintOrder="stroke"
                fontFamily="monospace"
                fontSize="8"
                fontWeight="900"
              >
                1
              </text>
              <text
                x="97"
                y="80"
                fill={BRAND_COLORS.green}
                stroke={BRAND_COLORS.ink}
                strokeWidth="2"
                paintOrder="stroke"
                fontFamily="monospace"
                fontSize="8"
                fontWeight="900"
              >
                0
              </text>
              <text
                x="63"
                y="81"
                fill={BRAND_COLORS.lime}
                stroke={BRAND_COLORS.ink}
                strokeWidth="2"
                paintOrder="stroke"
                fontFamily="monospace"
                fontSize="7.5"
                fontWeight="900"
              >
                1
              </text>
              <circle cx="106" cy="86" r="1.8" fill={BRAND_COLORS.green} />
              <circle cx="24" cy="87" r="1.6" fill={BRAND_COLORS.lime} />
            </g>
          </g>

          {/* Floating Holographic Cyber Cube (visible during `hacker-cube`) */}
          <g className={styles.hackerCubeGroup}>
            <polygon
              points="112,50 124,56 112,62 100,56"
              fill={BRAND_COLORS.lime}
              stroke={BRAND_COLORS.ink}
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
            <polygon
              points="100,56 112,62 112,75 100,69"
              fill={BRAND_COLORS.green}
              stroke={BRAND_COLORS.ink}
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
            <polygon
              points="124,56 112,62 112,75 124,69"
              fill={MASCOT_PALETTE.darkInk1e}
              stroke={BRAND_COLORS.ink}
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
            <path
              d="M115 65L120 63M115 69L119 67"
              stroke={BRAND_COLORS.lime}
              strokeWidth="1.5"
              strokeLinecap="round"
            />
            <circle cx="96" cy="49" r="1.8" fill={BRAND_COLORS.lime} />
            <circle cx="127" cy="48" r="1.6" fill={BRAND_COLORS.green} />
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
 * 6. Otter Bot ("emerald-robot"): Disguised Icon Otter Robot
 * Cute compact emerald primary (`#26d88d`) mecha-otter that disguises inside
 * the `.principle-icon` badges of "Less in your way. More in your flow.",
 * then wakes with a springy antenna, cyber otter visor + diamond nose & `w` smile,
 * flat mechanical emerald-and-ink otter tail, and rocket-boot limbs to hop between icons.
 */
function EmeraldRobotRig() {
  const coatFill = BRAND_COLORS.green;
  const coatShade = MASCOT_PALETTE.mossDark;
  const creamFill = MASCOT_PALETTE.otterCream;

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
        {/* Rocket Thruster Flames Beneath Both Boots (active during `jumping`) */}
        <g className={styles.robotThrusters}>
          <path
            d="M15 80L21 111L27 80Z"
            fill={BRAND_COLORS.orange}
            stroke={BRAND_COLORS.ink}
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path d="M18 80L21 102L24 80Z" fill={BRAND_COLORS.lime} />
          <path d="M19.5 80L21 92L22.5 80Z" fill={BRAND_COLORS.surface} />
          <circle cx="16" cy="106" r="2.1" fill={BRAND_COLORS.lime} />
          <path
            d="M41 80L47 111L53 80Z"
            fill={BRAND_COLORS.orange}
            stroke={BRAND_COLORS.ink}
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path d="M44 80L47 102L50 80Z" fill={BRAND_COLORS.lime} />
          <path d="M45.5 80L47 92L48.5 80Z" fill={BRAND_COLORS.surface} />
          <circle cx="52" cy="106" r="2.1" fill={BRAND_COLORS.lime} />
        </g>

        {/* Articulated Mecha-Otter Tail & Limbs (transform open in `robot-reveal`, fold into icon on `robot-fold`) */}
        <g className={styles.robotLimbs}>
          {/* Flat Mechanical Otter Paddle Tail */}
          <g className={styles.robotTail}>
            <path
              d="M61 48C74 47 84 52 86.5 58.5C88 61.8 82.5 66 70 66C62.5 66 58 62.5 57.5 57.5Z"
              fill={BRAND_COLORS.ink}
              stroke={BRAND_COLORS.ink}
              strokeWidth="2.1"
              strokeLinejoin="round"
            />
            <path
              d="M62 49C73 48.5 82.5 52.8 85.2 58C79 58.8 69.5 56.2 62 53Z"
              fill={coatFill}
            />
            <circle cx="71" cy="53" r="1.4" fill={BRAND_COLORS.surface} opacity="0.7" />
          </g>

          {/* Short Stumpy Otter Robot Legs & Piston Rocket Boots */}
          <g className={`${styles.legLeft} ${styles.robotLegLeftOrigin}`}>
            <g className={styles.robotLegPistonLeft}>
              <line
                x1="22"
                y1="65"
                x2="22"
                y2="75"
                stroke={coatFill}
                strokeWidth="8.5"
                strokeLinecap="round"
              />
              <line
                x1="22"
                y1="65"
                x2="22"
                y2="75"
                stroke={BRAND_COLORS.ink}
                strokeWidth="3.6"
                strokeLinecap="round"
              />
              <rect
                x="13.5"
                y="74"
                width="13.5"
                height="6.5"
                rx="3.2"
                fill={BRAND_COLORS.ink}
              />
            </g>
          </g>
          <g className={`${styles.legRight} ${styles.robotLegRightOrigin}`}>
            <g className={styles.robotLegPistonRight}>
              <line
                x1="46"
                y1="65"
                x2="46"
                y2="75"
                stroke={coatFill}
                strokeWidth="8.5"
                strokeLinecap="round"
              />
              <line
                x1="46"
                y1="65"
                x2="46"
                y2="75"
                stroke={BRAND_COLORS.ink}
                strokeWidth="3.6"
                strokeLinecap="round"
              />
              <rect
                x="41"
                y="74"
                width="13.5"
                height="6.5"
                rx="3.2"
                fill={BRAND_COLORS.ink}
              />
            </g>
          </g>

          {/* Articulated Mecha-Otter Arms with Unfolding Panels & Claw Paws */}
          <g className={`${styles.armLeft} ${styles.robotArmLeftOrigin}`}>
            <g className={styles.robotArmShellLeft}>
              <path
                d="M1 35C-9 37 -11 46 -6 53"
                stroke={BRAND_COLORS.ink}
                strokeWidth="8"
                strokeLinecap="round"
              />
              <path
                d="M1 35C-9 37 -11 46 -6 53"
                stroke={coatFill}
                strokeWidth="4.4"
                strokeLinecap="round"
              />
              <circle
                cx="-6"
                cy="54"
                r="4.5"
                fill={creamFill}
                stroke={BRAND_COLORS.ink}
                strokeWidth="2.1"
              />
              <g stroke={BRAND_COLORS.ink} strokeWidth="1.4" strokeLinecap="round">
                <line x1="-8" y1="55.2" x2="-8" y2="57.2" />
                <line x1="-6" y1="55.6" x2="-6" y2="57.8" />
                <line x1="-4" y1="55.2" x2="-4" y2="57.2" />
              </g>
            </g>
          </g>
          <g className={`${styles.armRight} ${styles.robotArmRightOrigin}`}>
            <g className={styles.robotArmShellRight}>
              <path
                d="M67 35C77 37 79 46 74 53"
                stroke={BRAND_COLORS.ink}
                strokeWidth="8"
                strokeLinecap="round"
              />
              <path
                d="M67 35C77 37 79 46 74 53"
                stroke={coatFill}
                strokeWidth="4.4"
                strokeLinecap="round"
              />
              <circle
                cx="74"
                cy="54"
                r="4.5"
                fill={creamFill}
                stroke={BRAND_COLORS.ink}
                strokeWidth="2.1"
              />
              <g stroke={BRAND_COLORS.ink} strokeWidth="1.4" strokeLinecap="round">
                <line x1="72" y1="55.2" x2="72" y2="57.2" />
                <line x1="74" y1="55.6" x2="74" y2="57.8" />
                <line x1="76" y1="55.2" x2="76" y2="57.2" />
              </g>
            </g>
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

        {/* Emerald Mecha-Otter Armor Chassis + Parting Transformers Doors */}
        <g className={styles.robotChassis}>
          {/* Folding Metal Otter Ears */}
          <g className={styles.robotEarLeft}>
            <path
              d="M4 21C-2.5 20 -4 25.5 0.5 27.8C2.8 29 4.5 27.2 4.5 24.5Z"
              fill={coatShade}
              stroke={BRAND_COLORS.ink}
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
            <circle cx="0.5" cy="24.2" r="1.4" fill={BRAND_COLORS.ink} />
          </g>
          <g className={styles.robotEarRight}>
            <path
              d="M64 21C70.5 20 72 25.5 67.5 27.8C65.2 29 63.5 27.2 63.5 24.5Z"
              fill={coatShade}
              stroke={BRAND_COLORS.ink}
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
            <circle cx="67.5" cy="24.2" r="1.4" fill={BRAND_COLORS.ink} />
          </g>

          {/* Inner Core Armor Cube (68x68 matches `.principle-icon` 34x34px!) */}
          <rect
            x="1.5"
            y="1.5"
            width="65"
            height="65"
            rx="22.5"
            fill={coatFill}
            stroke={BRAND_COLORS.ink}
            strokeWidth="3"
          />
          <path
            d="M16 7.5H52"
            stroke={BRAND_COLORS.surface}
            strokeOpacity="0.48"
            strokeWidth="2.6"
            strokeLinecap="round"
          />

          {/* Sliding Left & Right Transformers Armor Chest Doors */}
          <g className={styles.robotDoorLeft}>
            <path
              d="M11 43H34V63.5H16C11 61 9 52 11 43Z"
              fill={coatShade}
              stroke={BRAND_COLORS.ink}
              strokeWidth="2"
              strokeLinejoin="round"
            />
            <line
              x1="28"
              y1="47"
              x2="28"
              y2="59"
              stroke={BRAND_COLORS.lime}
              strokeWidth="1.6"
              strokeLinecap="round"
            />
          </g>
          <g className={styles.robotDoorRight}>
            <path
              d="M34 43H57C59 52 57 61 52 63.5H34Z"
              fill={coatShade}
              stroke={BRAND_COLORS.ink}
              strokeWidth="2"
              strokeLinejoin="round"
            />
            <line
              x1="40"
              y1="47"
              x2="40"
              y2="59"
              stroke={BRAND_COLORS.lime}
              strokeWidth="1.6"
              strokeLinecap="round"
            />
          </g>

          {/* Lilac Collar Trim Revealed Inside Armor Doors */}
          <path
            className={styles.robotCoreChest}
            d="M8 48.5Q34 56 60 48.5V54Q34 61 8 54Z"
            fill={BRAND_COLORS.lilac}
            stroke={BRAND_COLORS.ink}
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
        </g>

        {/* Horizontal Transformers Scan Slit during Ignition & Reverse Fold */}
        <g className={styles.robotScanSeam}>
          <line
            x1="4"
            y1="24"
            x2="64"
            y2="24"
            stroke={BRAND_COLORS.orange}
            strokeWidth="4.2"
            strokeLinecap="round"
            opacity="0.7"
          />
          <line
            x1="8"
            y1="24"
            x2="60"
            y2="24"
            stroke={BRAND_COLORS.lime}
            strokeWidth="2.1"
            strokeLinecap="round"
          />
        </g>

        {/* Cyber Otter Visor: LED Eyes + Unfolding Muzzle Faceplate + `rp` Core Medallion */}
        <g className={`${styles.face} ${styles.robotVisor}`}>
          {/* Unfolding Otter Muzzle Plate */}
          <g className={styles.robotFaceplate}>
            <rect
              x="8"
              y="26"
              width="52"
              height="23.5"
              rx="11"
              fill={creamFill}
              stroke={BRAND_COLORS.ink}
              strokeWidth="2.2"
            />
            <ellipse
              cx="14.8"
              cy="37.5"
              rx="3.5"
              ry="2"
              fill={MASCOT_PALETTE.coralAccent}
            />
            <ellipse
              cx="53.2"
              cy="37.5"
              rx="3.5"
              ry="2"
              fill={MASCOT_PALETTE.coralAccent}
            />
            <path
              d="M34 32.5C37.2 32.5 39 34.2 38.5 36C38 37.6 35.8 39 34 39C32.2 39 30 37.6 29.5 36C29 34.2 30.8 32.5 34 32.5Z"
              fill={BRAND_COLORS.ink}
            />
            <g className={styles.mouthCalm}>
              <path
                d="M34 38.8V41M27.8 40.2Q31 43.4 34 41Q37 43.4 40.2 40.2"
                stroke={BRAND_COLORS.ink}
                strokeWidth="2.3"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </g>
            <path
              className={styles.mouthHappy}
              d="M27.5 39.5Q34 45.5 40.5 39.5"
              stroke={BRAND_COLORS.orange}
              strokeWidth="2.8"
              strokeLinecap="round"
            />
          </g>

          {/* Dark Top Visor Band */}
          <rect
            x="8.5"
            y="13.5"
            width="51"
            height="19.5"
            rx="9.5"
            fill={BRAND_COLORS.ink}
          />

          {/* Glowing Round LED Otter Eyes */}
          <g className={`${styles.eyesOpen} ${styles.robotEyesOrigin}`}>
            <circle cx="22.5" cy="23.5" r="4.4" fill={BRAND_COLORS.lime} />
            <circle cx="21" cy="21.8" r="1.4" fill={BRAND_COLORS.surface} />
            <circle cx="45.5" cy="23.5" r="4.4" fill={BRAND_COLORS.lime} />
            <circle cx="44" cy="21.8" r="1.4" fill={BRAND_COLORS.surface} />
          </g>
          <g
            className={styles.eyesHappy}
            stroke={BRAND_COLORS.lime}
            strokeWidth="3.2"
            strokeLinecap="round"
          >
            <path d="M17.5 25Q22.5 19.5 27.5 25" />
            <path d="M40.5 25Q45.5 19.5 50.5 25" />
          </g>

          {/* Compact Circular `rp` Core Medallion Badge */}
          <g className={styles.robotCoreChest}>
            <circle
              cx="34"
              cy="55.5"
              r="7.4"
              fill={BRAND_COLORS.ink}
              stroke={BRAND_COLORS.lilac}
              strokeWidth="1.2"
            />
            <g transform="translate(27.9 49.4) scale(0.012)" strokeLinejoin="round">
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

        {/* Mechanical Transformation Energy Sparks */}
        <g
          className={styles.robotTransformSparks}
          strokeWidth="2.4"
          strokeLinecap="round"
        >
          <path d="M-5 8L-11 2" stroke={BRAND_COLORS.orange} />
          <path d="M73 8L79 2" stroke={BRAND_COLORS.orange} />
          <path d="M-8 62L-14 67" stroke={BRAND_COLORS.lime} />
          <path d="M76 62L82 67" stroke={BRAND_COLORS.lime} />
        </g>
      </g>
    </svg>
  );
}

export const MascotRenderer = memo(function MascotRenderer({ id }: MascotRendererProps) {
  switch (id) {
    case "emerald-athlete":
      return <OrangeOtterRig />;
    case "orange-gamer":
      return <OrangeCreatorRig />;
    case "default-otter":
      return <DefaultOtterRig />;
    case "lime-thinker":
      return <ScholarOtterRig />;
    case "black-hacker":
      return <BlackHackerRig />;
    case "emerald-robot":
      return <EmeraldRobotRig />;
  }
});
