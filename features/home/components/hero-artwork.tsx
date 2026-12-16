"use client";

import { useEffect, useId, useRef, type PointerEvent } from "react";
import { BRAND_COLORS } from "@/lib/brand-colors";
import styles from "../hero.module.css";

const MATRIX_ROWS = [
  "100110001011001",
  "110101100011011",
  "001010101011010",
  "101001100001011",
  "010110010101100",
  "101010011011101",
  "010110100110100",
  "001111011000110",
];

function MatrixShapeFill({ patternId }: { patternId: string }) {
  return (
    <div className={styles.matrixFill}>
      <svg className={styles.matrixSvg} aria-hidden="true" focusable="false">
        <rect width="100%" height="100%" fill={`url(#${patternId})`} />
      </svg>
    </div>
  );
}

export function HeroArtwork() {
  const frame = useRef<number | null>(null);
  const patternId = useId();

  function stopMotion() {
    if (frame.current !== null) cancelAnimationFrame(frame.current);
    frame.current = null;
  }

  useEffect(() => stopMotion, []);

  function updatePointer({
    currentTarget,
    clientX,
    clientY,
  }: PointerEvent<HTMLDivElement>) {
    if (frame.current === null) return;
    const offsets = Array.from(currentTarget.querySelectorAll("span"), (shape) => {
      const parent = shape.offsetParent?.getBoundingClientRect();
      if (!parent) return { shape, x: 0, y: 0 };

      // Measure the resting center so the animated position does not feed back into the offset.
      const dx = parent.left + shape.offsetLeft + shape.offsetWidth / 2 - clientX;
      const dy = parent.top + shape.offsetTop + shape.offsetHeight / 2 - clientY;
      const scale = 32 / Math.max(48, Math.hypot(dx, dy));
      return { shape, x: dx * scale, y: dy * scale };
    });
    for (const { shape, x, y } of offsets) {
      shape.style.setProperty("--art-pointer-x", `${x}px`);
      shape.style.setProperty("--art-pointer-y", `${y}px`);
    }
  }

  function startMotion(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType === "touch" || frame.current !== null) return;
    const motion = window.matchMedia(
      "(hover: hover) and (prefers-reduced-motion: no-preference)"
    );
    if (!motion.matches) return;

    const artwork = event.currentTarget;
    const start = performance.now();
    function animate(now: number) {
      if (!motion.matches) {
        resetArtwork(artwork);
        return;
      }
      const elapsed = now - start;
      const ramp = Math.min(elapsed / 300, 1);
      artwork.style.setProperty(
        "--art-drift-x",
        `${Math.sin(elapsed / 430) * 7 * ramp}px`
      );
      artwork.style.setProperty(
        "--art-drift-y",
        `${Math.cos(elapsed / 570) * 7 * ramp}px`
      );
      artwork.style.setProperty("--art-turn", `${Math.sin(elapsed / 540) * 4 * ramp}deg`);
      frame.current = requestAnimationFrame(animate);
    }

    frame.current = requestAnimationFrame(animate);
    updatePointer(event);
  }

  function resetArtwork(artwork: HTMLDivElement) {
    stopMotion();
    for (const shape of artwork.querySelectorAll("span")) {
      shape.style.removeProperty("--art-pointer-x");
      shape.style.removeProperty("--art-pointer-y");
    }
    for (const property of ["--art-drift-x", "--art-drift-y", "--art-turn"]) {
      artwork.style.removeProperty(property);
    }
  }

  return (
    <div
      className={styles.art}
      data-mascot-zone="hero-art"
      aria-hidden="true"
      onPointerEnter={startMotion}
      onPointerMove={updatePointer}
      onPointerLeave={(event) => resetArtwork(event.currentTarget)}
      onPointerCancel={(event) => resetArtwork(event.currentTarget)}
    >
      <svg className={styles.matrixDefs} width="0" height="0" aria-hidden="true">
        <defs>
          <pattern id={patternId} width="120" height="80" patternUnits="userSpaceOnUse">
            <rect width="120" height="80" fill={BRAND_COLORS.ink} />
            {MATRIX_ROWS.map((row, rowIndex) => {
              const y = 5 + rowIndex * 10;
              return Array.from(row).map((bit, colIndex) => {
                // Keep subtle organic Matrix sparsity while preserving tight, seamless coverage
                const dropRoll = (rowIndex * 7 + colIndex * 11) % 13;
                if (dropRoll === 0) return null;
                const x = 4 + colIndex * 8;
                const opacityRoll = (rowIndex * 5 + colIndex * 3) % 4;
                const opacity =
                  opacityRoll === 0 ? "0.52" : opacityRoll === 1 ? "0.78" : "0.96";
                return (
                  <text
                    key={`${rowIndex}-${colIndex}`}
                    x={x}
                    y={y}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fill={BRAND_COLORS.green}
                    fillOpacity={opacity}
                    fontFamily="var(--font-code), monospace"
                    fontSize="8.8"
                    fontWeight="500"
                  >
                    {bit}
                  </text>
                );
              });
            })}
          </pattern>
        </defs>
      </svg>
      <div className={styles.artGrid} data-mascot-zone="hero-art-grid">
        <span className={styles.artEdgeRing} data-mascot-shape="edge-ring">
          <MatrixShapeFill patternId={patternId} />
        </span>
        <span className={styles.artEdgeArc} data-mascot-shape="lime-arc">
          <MatrixShapeFill patternId={patternId} />
        </span>
        <span className={styles.artEdgeDot} data-mascot-shape="edge-dot">
          <MatrixShapeFill patternId={patternId} />
        </span>
        <div className={styles.artScene}>
          <span className={styles.artRing} data-mascot-shape="ring">
            <MatrixShapeFill patternId={patternId} />
          </span>
          <span className={styles.artCapsule} data-mascot-shape="capsule">
            <MatrixShapeFill patternId={patternId} />
          </span>
          <span className={styles.artArc} data-mascot-shape="green-arc">
            <MatrixShapeFill patternId={patternId} />
          </span>
          <span className={styles.artSpark} data-mascot-shape="spark">
            <MatrixShapeFill patternId={patternId} />
          </span>
        </div>
      </div>
    </div>
  );
}
