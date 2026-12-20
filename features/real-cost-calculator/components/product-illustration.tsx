import React from "react";
import type { ProductCategoryId } from "../lib/types";
import styles from "../styles.module.css";

export interface ProductIllustrationProps {
  category: ProductCategoryId;
  size?: "sm" | "md" | "lg";
  className?: string;
}

function renderArtwork(category: ProductCategoryId) {
  switch (category) {
    case "smartphone":
      return (
        <>
          <circle
            cx="92"
            cy="22"
            r="14"
            fill="var(--palette-orange)"
            stroke="var(--ink)"
            strokeWidth="2"
          />
          <rect
            x="20"
            y="58"
            width="22"
            height="22"
            rx="6"
            fill="var(--palette-green)"
            stroke="var(--ink)"
            strokeWidth="2"
          />
          <rect x="38" y="10" width="44" height="76" rx="11" fill="var(--ink)" />
          <rect
            x="42"
            y="14"
            width="36"
            height="68"
            rx="8"
            fill="var(--palette-lilac)"
            stroke="var(--ink)"
            strokeWidth="1.5"
          />
          <rect x="52" y="18" width="16" height="4" rx="2" fill="var(--ink)" />
          <rect
            x="47"
            y="28"
            width="26"
            height="20"
            rx="4"
            fill="var(--palette-lime)"
            stroke="var(--ink)"
            strokeWidth="1.8"
          />
          <line
            x1="51"
            y1="35"
            x2="67"
            y2="35"
            stroke="var(--ink)"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <line
            x1="51"
            y1="41"
            x2="61"
            y2="41"
            stroke="var(--ink)"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <circle
            cx="53"
            cy="62"
            r="6"
            fill="var(--palette-orange)"
            stroke="var(--ink)"
            strokeWidth="1.8"
          />
          <rect
            x="63"
            y="56"
            width="10"
            height="12"
            rx="3"
            fill="var(--lime-hover)"
            stroke="var(--ink)"
            strokeWidth="1.8"
          />
          <line
            x1="24"
            y1="26"
            x2="42"
            y2="26"
            stroke="var(--ink)"
            strokeWidth="1.5"
            strokeDasharray="3 2"
          />
          <rect
            x="20"
            y="23"
            width="6"
            height="6"
            fill="var(--palette-lime)"
            stroke="var(--ink)"
            strokeWidth="1.5"
          />
        </>
      );

    case "laptop":
      return (
        <>
          <circle
            cx="96"
            cy="24"
            r="13"
            fill="var(--palette-lilac)"
            stroke="var(--ink)"
            strokeWidth="2"
          />
          <rect x="24" y="16" width="72" height="48" rx="7" fill="var(--ink)" />
          <rect
            x="28"
            y="20"
            width="64"
            height="40"
            rx="4"
            fill="var(--palette-green)"
            stroke="var(--ink)"
            strokeWidth="1.5"
          />
          <rect
            x="34"
            y="26"
            width="30"
            height="22"
            rx="3"
            fill="var(--palette-lime)"
            stroke="var(--ink)"
            strokeWidth="1.8"
          />
          <rect
            x="68"
            y="30"
            width="18"
            height="22"
            rx="3"
            fill="var(--palette-orange)"
            stroke="var(--ink)"
            strokeWidth="1.8"
          />
          <path
            d="M14 64 H106 L100 74 H20 Z"
            fill="var(--lime-hover)"
            stroke="var(--ink)"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <rect x="50" y="64" width="20" height="3" rx="1.5" fill="var(--ink)" />
          <circle
            cx="34"
            cy="26"
            r="3"
            fill="var(--lime-hover)"
            stroke="var(--ink)"
            strokeWidth="1.5"
          />
          <circle
            cx="64"
            cy="48"
            r="3"
            fill="var(--lime-hover)"
            stroke="var(--ink)"
            strokeWidth="1.5"
          />
        </>
      );

    case "motorcycle":
      return (
        <>
          <rect
            x="16"
            y="22"
            width="20"
            height="16"
            rx="4"
            fill="var(--palette-lilac)"
            stroke="var(--ink)"
            strokeWidth="2"
          />
          <circle cx="30" cy="68" r="14" fill="var(--ink)" />
          <circle
            cx="30"
            cy="68"
            r="6"
            fill="var(--palette-lime)"
            stroke="var(--ink)"
            strokeWidth="1.8"
          />
          <circle cx="88" cy="68" r="14" fill="var(--ink)" />
          <circle
            cx="88"
            cy="68"
            r="6"
            fill="var(--palette-lime)"
            stroke="var(--ink)"
            strokeWidth="1.8"
          />
          <path
            d="M28 66 L40 44 H64 L74 62 H86 L76 30 H66"
            fill="none"
            stroke="var(--ink)"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M32 54 Q46 38 66 44 L72 64 H34 Z"
            fill="var(--palette-orange)"
            stroke="var(--ink)"
            strokeWidth="2"
          />
          <rect x="36" y="36" width="24" height="8" rx="4" fill="var(--ink)" />
          <circle
            cx="83"
            cy="34"
            r="6"
            fill="var(--palette-lime)"
            stroke="var(--ink)"
            strokeWidth="2"
          />
          <line
            x1="92"
            y1="32"
            x2="104"
            y2="28"
            stroke="var(--palette-green)"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          <line
            x1="93"
            y1="37"
            x2="105"
            y2="37"
            stroke="var(--palette-green)"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
        </>
      );

    case "car":
      return (
        <>
          <circle
            cx="24"
            cy="24"
            r="10"
            fill="var(--palette-lime)"
            stroke="var(--ink)"
            strokeWidth="2"
          />
          <path
            d="M16 56 L28 34 H76 L92 52 H104 A6 6 0 0 1 110 58 V68 H12 V60 A4 4 0 0 1 16 56 Z"
            fill="var(--palette-green)"
            stroke="var(--ink)"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path
            d="M33 38 H53 V51 H24 Z"
            fill="var(--lime-hover)"
            stroke="var(--ink)"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <path
            d="M58 38 H73 L84 51 H58 Z"
            fill="var(--palette-lime)"
            stroke="var(--ink)"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <rect
            x="98"
            y="56"
            width="9"
            height="6"
            rx="2"
            fill="var(--palette-orange)"
            stroke="var(--ink)"
            strokeWidth="1.6"
          />
          <circle cx="34" cy="70" r="12" fill="var(--ink)" />
          <circle
            cx="34"
            cy="70"
            r="5"
            fill="var(--lime-hover)"
            stroke="var(--ink)"
            strokeWidth="1.5"
          />
          <circle cx="86" cy="70" r="12" fill="var(--ink)" />
          <circle
            cx="86"
            cy="70"
            r="5"
            fill="var(--lime-hover)"
            stroke="var(--ink)"
            strokeWidth="1.5"
          />
        </>
      );

    case "clothing":
      return (
        <>
          <path
            d="M56 18 A4 4 0 1 1 64 18 C64 21 60 22 60 25"
            fill="none"
            stroke="var(--ink)"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <path
            d="M44 26 L60 22 L76 26 L96 38 L86 52 L76 45 V78 H44 V45 L34 52 L24 38 Z"
            fill="var(--palette-lilac)"
            stroke="var(--ink)"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path
            d="M51 25 Q60 35 69 25"
            fill="var(--lime-hover)"
            stroke="var(--ink)"
            strokeWidth="2"
          />
          <rect
            x="63"
            y="48"
            width="10"
            height="12"
            rx="2"
            fill="var(--palette-lime)"
            stroke="var(--ink)"
            strokeWidth="1.8"
          />
          <rect
            x="20"
            y="64"
            width="22"
            height="12"
            rx="4"
            fill="var(--palette-orange)"
            stroke="var(--ink)"
            strokeWidth="1.8"
          />
        </>
      );

    case "appliances":
      return (
        <>
          <circle
            cx="96"
            cy="24"
            r="11"
            fill="var(--palette-lime)"
            stroke="var(--ink)"
            strokeWidth="2"
          />
          <rect
            x="30"
            y="12"
            width="60"
            height="72"
            rx="9"
            fill="var(--lime-hover)"
            stroke="var(--ink)"
            strokeWidth="2"
          />
          <rect
            x="30"
            y="12"
            width="60"
            height="18"
            rx="9"
            fill="var(--palette-orange)"
            stroke="var(--ink)"
            strokeWidth="2"
          />
          <circle
            cx="42"
            cy="21"
            r="3.5"
            fill="var(--lime-hover)"
            stroke="var(--ink)"
            strokeWidth="1.6"
          />
          <circle
            cx="52"
            cy="21"
            r="3.5"
            fill="var(--palette-lime)"
            stroke="var(--ink)"
            strokeWidth="1.6"
          />
          <rect x="68" y="18" width="14" height="6" rx="2" fill="var(--ink)" />
          <circle
            cx="60"
            cy="56"
            r="19"
            fill="var(--palette-green)"
            stroke="var(--ink)"
            strokeWidth="2.2"
          />
          <path
            d="M45 58 Q53 50 60 58 T75 58 A15 15 0 0 1 45 58 Z"
            fill="var(--palette-lilac)"
            stroke="var(--ink)"
            strokeWidth="1.6"
          />
        </>
      );

    case "printer":
      return (
        <>
          <rect
            x="38"
            y="12"
            width="44"
            height="22"
            rx="3"
            fill="var(--lime-hover)"
            stroke="var(--ink)"
            strokeWidth="2"
          />
          <rect x="22" y="30" width="76" height="34" rx="8" fill="var(--ink)" />
          <rect
            x="26"
            y="34"
            width="68"
            height="26"
            rx="5"
            fill="var(--palette-lilac)"
            stroke="var(--ink)"
            strokeWidth="1.5"
          />
          <circle
            cx="82"
            cy="43"
            r="4"
            fill="var(--palette-green)"
            stroke="var(--ink)"
            strokeWidth="1.6"
          />
          <rect
            x="36"
            y="54"
            width="48"
            height="28"
            rx="3"
            fill="var(--lime-hover)"
            stroke="var(--ink)"
            strokeWidth="2"
          />
          <rect
            x="42"
            y="61"
            width="11"
            height="10"
            rx="2"
            fill="var(--palette-lime)"
            stroke="var(--ink)"
            strokeWidth="1.5"
          />
          <rect
            x="55"
            y="61"
            width="11"
            height="10"
            rx="2"
            fill="var(--palette-orange)"
            stroke="var(--ink)"
            strokeWidth="1.5"
          />
          <rect
            x="68"
            y="61"
            width="10"
            height="10"
            rx="2"
            fill="var(--palette-green)"
            stroke="var(--ink)"
            strokeWidth="1.5"
          />
        </>
      );

    case "coffee-machine":
      return (
        <>
          <circle
            cx="94"
            cy="26"
            r="12"
            fill="var(--palette-lilac)"
            stroke="var(--ink)"
            strokeWidth="2"
          />
          <rect
            x="28"
            y="14"
            width="54"
            height="16"
            rx="5"
            fill="var(--palette-lime)"
            stroke="var(--ink)"
            strokeWidth="2"
          />
          <rect
            x="32"
            y="30"
            width="46"
            height="44"
            rx="5"
            fill="var(--palette-orange)"
            stroke="var(--ink)"
            strokeWidth="2"
          />
          <circle
            cx="55"
            cy="41"
            r="6"
            fill="var(--lime-hover)"
            stroke="var(--ink)"
            strokeWidth="1.8"
          />
          <line
            x1="55"
            y1="41"
            x2="58"
            y2="38"
            stroke="var(--ink)"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
          <rect x="47" y="50" width="16" height="6" rx="2" fill="var(--ink)" />
          <line
            x1="63"
            y1="53"
            x2="80"
            y2="53"
            stroke="var(--ink)"
            strokeWidth="3.5"
            strokeLinecap="round"
          />
          <path
            d="M46 60 H64 L62 72 H48 Z"
            fill="var(--lime-hover)"
            stroke="var(--ink)"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path
            d="M64 62 H68 A3 3 0 0 1 68 68 H63"
            fill="none"
            stroke="var(--ink)"
            strokeWidth="1.8"
          />
          <rect
            x="24"
            y="74"
            width="62"
            height="8"
            rx="4"
            fill="var(--palette-green)"
            stroke="var(--ink)"
            strokeWidth="2"
          />
        </>
      );

    case "subscription":
      return (
        <>
          <rect
            x="30"
            y="16"
            width="66"
            height="44"
            rx="8"
            fill="var(--palette-lilac)"
            stroke="var(--ink)"
            strokeWidth="2"
          />
          <rect
            x="22"
            y="28"
            width="68"
            height="46"
            rx="8"
            fill="var(--palette-lime)"
            stroke="var(--ink)"
            strokeWidth="2"
          />
          <rect x="22" y="37" width="68" height="9" fill="var(--ink)" />
          <rect
            x="30"
            y="53"
            width="24"
            height="10"
            rx="3"
            fill="var(--lime-hover)"
            stroke="var(--ink)"
            strokeWidth="1.6"
          />
          <circle
            cx="84"
            cy="66"
            r="14"
            fill="var(--palette-green)"
            stroke="var(--ink)"
            strokeWidth="2"
          />
          <path
            d="M79 66 L83 70 L90 62"
            fill="none"
            stroke="var(--ink)"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      );

    case "custom":
    default:
      return (
        <>
          <circle
            cx="88"
            cy="26"
            r="14"
            fill="var(--palette-orange)"
            stroke="var(--ink)"
            strokeWidth="2"
          />
          <rect
            x="22"
            y="52"
            width="24"
            height="24"
            rx="6"
            fill="var(--palette-lilac)"
            stroke="var(--ink)"
            strokeWidth="2"
          />
          <path
            d="M36 20 H68 L88 40 L58 70 L28 40 Z"
            fill="var(--palette-lime)"
            stroke="var(--ink)"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <circle
            cx="48"
            cy="34"
            r="4.5"
            fill="var(--lime-hover)"
            stroke="var(--ink)"
            strokeWidth="2"
          />
          <line
            x1="54"
            y1="44"
            x2="68"
            y2="58"
            stroke="var(--ink)"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <rect
            x="82"
            y="60"
            width="16"
            height="16"
            rx="4"
            fill="var(--palette-green)"
            stroke="var(--ink)"
            strokeWidth="2"
          />
        </>
      );
  }
}

export function ProductIllustration({
  category,
  size = "md",
  className = "",
}: ProductIllustrationProps) {
  return (
    <div
      className={[styles.illustrationBox, styles[`illustration_${size}`], className]
        .filter(Boolean)
        .join(" ")}
      aria-hidden="true"
    >
      <svg viewBox="0 0 120 96" className={styles.illustrationSvg}>
        {renderArtwork(category)}
      </svg>
    </div>
  );
}
