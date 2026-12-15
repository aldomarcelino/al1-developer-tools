"use client";

import { useEffect, useRef, type PointerEvent } from "react";
import styles from "../hero.module.css";

export function HeroArtwork() {
  const frame = useRef<number | null>(null);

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
      <div className={styles.artGrid} data-mascot-zone="hero-art-grid">
        <span className={styles.artEdgeRing} />
        <span className={styles.artEdgeArc} data-mascot-shape="lime-arc" />
        <span className={styles.artEdgeDot} />
        <div className={styles.artScene}>
          <span className={styles.artRing} data-mascot-shape="ring" />
          <span className={styles.artCapsule} data-mascot-shape="capsule" />
          <span className={styles.artArc} data-mascot-shape="green-arc" />
          <span className={styles.artSpark} />
        </div>
      </div>
    </div>
  );
}
