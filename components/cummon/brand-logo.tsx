import { brandMark } from "@/config/brand";

/** Renders the Ramupod emblem as a standalone mark, tile, or capsule. */
export function BrandLogo({
  size = 36,
  className = "",
  monochrome = false,
  tile = false,
  capsule = false,
}: {
  size?: number;
  className?: string;
  monochrome?: boolean;
  /** @deprecated Kept for backwards compatibility */
  filledDetails?: boolean;
  tile?: boolean;
  capsule?: boolean;
}) {
  const m = brandMark;
  const isTile = tile;
  const isCapsule = capsule;
  const width = isTile
    ? size
    : isCapsule
      ? Math.round(size * m.capsuleAspectRatio)
      : Math.round(size * m.aspectRatio);

  const viewBox = isTile ? m.viewBox : isCapsule ? m.capsuleViewBox : m.standaloneViewBox;

  return (
    <span
      className={`brand-mark-wrapper ${className}`}
      style={{ display: "inline-flex", width, height: size, flexShrink: 0 }}
    >
      <svg
        width={width}
        height={size}
        viewBox={viewBox}
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="brand-logo-svg"
      >
        {isTile && <rect width="1024" height="1024" rx={m.radius} fill={m.ink} />}
        {isCapsule && (
          <rect
            x="80"
            y="260"
            width="860"
            height="500"
            rx={m.capsuleRadius}
            fill={m.ink}
          />
        )}
        <path
          className="brand-logo-left"
          fillRule="evenodd"
          fill={
            monochrome
              ? "currentColor"
              : isTile || isCapsule
                ? m.white
                : `var(--brand-ink, ${m.ink})`
          }
          d={m.whitePath}
        />
        <path
          className="brand-logo-right"
          fillRule="evenodd"
          fill={
            monochrome
              ? "currentColor"
              : isTile || isCapsule
                ? m.orange
                : `var(--brand-accent, ${m.orangeOnLight})`
          }
          d={m.accentPath}
        />
      </svg>
    </span>
  );
}
