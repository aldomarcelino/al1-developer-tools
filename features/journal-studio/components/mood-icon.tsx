"use client";

import { memo } from "react";
import { Compass, Feather, Lightbulb } from "lucide-react";
import { CSS_TOKENS } from "@/lib/brand-colors";
import {
  RAMU_MOOD_ACCENTS,
  RAMU_MOOD_BASE,
  RAMU_MOOD_EXPRESSIONS,
  RAMU_MOOD_FRAME,
} from "../lib/mood-artwork";
import type { BrandAccent, MoodId, TemplateIconId } from "../types";

interface MoodIconProps {
  mood: MoodId;
  size?: number;
  className?: string;
  showSymbol?: boolean;
}

export const MoodIcon = memo(function MoodIcon({
  mood,
  size = 40,
  className = "",
  showSymbol = true,
}: MoodIconProps) {
  const shapes = [
    ...RAMU_MOOD_BASE,
    ...RAMU_MOOD_EXPRESSIONS[mood],
    ...(showSymbol ? (RAMU_MOOD_ACCENTS[mood] ?? []) : []),
  ];
  return (
    <svg
      width={size}
      height={size}
      viewBox={`${RAMU_MOOD_FRAME.x} 0 ${RAMU_MOOD_FRAME.size} ${RAMU_MOOD_FRAME.size}`}
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      {shapes.map((shape) => (
        <path key={shape.d} {...shape} />
      ))}
    </svg>
  );
});

function accentFill(accent: BrandAccent): string {
  switch (accent) {
    case "orange":
      return CSS_TOKENS.orange;
    case "lime":
      return CSS_TOKENS.lime;
    case "green":
      return CSS_TOKENS.green;
    case "lilac":
      return CSS_TOKENS.lilac;
    case "ink":
      return CSS_TOKENS.gray700;
  }
}

export const TemplateArtwork = memo(function TemplateArtwork({
  icon,
  accent,
}: {
  icon: TemplateIconId;
  accent: BrandAccent;
}) {
  const fill = accentFill(accent);
  const stroke = accent === "ink" ? CSS_TOKENS.lime : CSS_TOKENS.ink;

  return (
    <svg width="56" height="44" viewBox="0 0 56 44" fill="none" aria-hidden="true">
      <rect
        x="1"
        y="1"
        width="54"
        height="42"
        rx="12"
        fill={fill}
        stroke={CSS_TOKENS.ink}
        strokeWidth="1.8"
      />
      {icon === "sun" && (
        <>
          <circle
            cx="28"
            cy="22"
            r="7.5"
            fill={CSS_TOKENS.white}
            stroke={stroke}
            strokeWidth="2"
          />
          <path
            d="M28 8V11M28 33V36M14 22H17M39 22H42M18 12L20.5 14.5M35.5 29.5L38 32M38 12L35.5 14.5M20.5 29.5L18 32"
            stroke={stroke}
            strokeWidth="2"
            strokeLinecap="round"
          />
        </>
      )}
      {icon === "heart" && (
        <path
          d="M28 32C28 32 16 24.5 16 17.5C16 14 18.8 11.5 22 11.5C24.5 11.5 26.8 13 28 15C29.2 13 31.5 11.5 34 11.5C37.2 11.5 40 14 40 17.5C40 24.5 28 32 28 32Z"
          fill={CSS_TOKENS.white}
          stroke={stroke}
          strokeWidth="2"
          strokeLinejoin="round"
        />
      )}
      {icon === "sunrise" && (
        <>
          <path
            d="M14 28H42M19 28C19 23 23 19 28 19C33 19 37 23 37 28"
            fill={CSS_TOKENS.lime}
            stroke={stroke}
            strokeWidth="2"
            strokeLinecap="round"
          />
          <path
            d="M28 11V15M18 15L20.5 17.5M38 15L35.5 17.5"
            stroke={stroke}
            strokeWidth="2"
            strokeLinecap="round"
          />
        </>
      )}
      {icon === "moon" && (
        <>
          <path
            d="M32 29.5C25.5 29.5 20.5 24.5 20.5 18C20.5 15.2 21.5 12.7 23.2 10.8C17.8 11.8 14 16.5 14 22C14 28.4 19.2 33.5 25.5 33.5C30.3 33.5 34.4 30.6 36.1 26.4C34.9 28.3 33.5 29.5 32 29.5Z"
            fill={CSS_TOKENS.white}
            stroke={stroke}
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <circle
            cx="38"
            cy="14"
            r="2.2"
            fill={CSS_TOKENS.lime}
            stroke={stroke}
            strokeWidth="1.5"
          />
        </>
      )}
      {icon === "wind" && (
        <path
          d="M12 18H34C36.8 18 38.5 16.2 38.5 14C38.5 11.8 36.8 10 34.5 10C32.5 10 31 11.4 30.8 13M12 24H40C42.5 24 44 25.5 44 27.5C44 29.5 42.5 31 40.5 31M16 30H29"
          stroke={stroke}
          strokeWidth="2.2"
          strokeLinecap="round"
        />
      )}
      {icon === "calendar" && (
        <>
          <rect
            x="16"
            y="12"
            width="24"
            height="20"
            rx="4"
            fill={CSS_TOKENS.white}
            stroke={stroke}
            strokeWidth="2"
          />
          <line x1="16" y1="18" x2="40" y2="18" stroke={stroke} strokeWidth="2" />
          <circle cx="22" cy="24" r="2" fill={CSS_TOKENS.orange} />
          <circle
            cx="28"
            cy="24"
            r="2"
            fill={CSS_TOKENS.lime}
            stroke={stroke}
            strokeWidth="1.2"
          />
          <circle cx="34" cy="24" r="2" fill={CSS_TOKENS.lilac} />
        </>
      )}
      {icon === "book" && (
        <>
          <path
            d="M14 13H25C26.7 13 28 14.3 28 16V32C28 30.8 26.8 30 25.2 30H14V13Z"
            fill={CSS_TOKENS.white}
            stroke={stroke}
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path
            d="M42 13H31C29.3 13 28 14.3 28 16V32C28 30.8 29.2 30 30.8 30H42V13Z"
            fill={CSS_TOKENS.white}
            stroke={stroke}
            strokeWidth="2"
            strokeLinejoin="round"
          />
        </>
      )}
      {icon === "briefcase" && (
        <>
          <rect
            x="15"
            y="16"
            width="26"
            height="16"
            rx="4"
            fill={CSS_TOKENS.white}
            stroke={CSS_TOKENS.ink}
            strokeWidth="2"
          />
          <path
            d="M23 16V13C23 11.9 23.9 11 25 11H31C32.1 11 33 11.9 33 13V16"
            stroke={CSS_TOKENS.lime}
            strokeWidth="2"
          />
          <line
            x1="15"
            y1="23"
            x2="41"
            y2="23"
            stroke={CSS_TOKENS.ink}
            strokeWidth="1.8"
          />
        </>
      )}
      {icon === "sprout" && (
        <>
          <path d="M28 33V19" stroke={stroke} strokeWidth="2.2" strokeLinecap="round" />
          <path
            d="M28 22C28 16 23 12 17 13C17 19 21 23 28 22Z"
            fill={CSS_TOKENS.lime}
            stroke={stroke}
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path
            d="M28 20C28 14 33 11 39 12C39 18 35 21 28 20Z"
            fill={CSS_TOKENS.white}
            stroke={stroke}
            strokeWidth="2"
            strokeLinejoin="round"
          />
        </>
      )}
      {icon === "lightbulb" && (
        <Lightbulb x={16} y={10} size={24} color={stroke} aria-hidden="true" />
      )}
      {icon === "compass" && (
        <Compass x={16} y={10} size={24} color={stroke} aria-hidden="true" />
      )}
      {icon === "feather" && (
        <Feather x={16} y={10} size={24} color={stroke} aria-hidden="true" />
      )}
    </svg>
  );
});
