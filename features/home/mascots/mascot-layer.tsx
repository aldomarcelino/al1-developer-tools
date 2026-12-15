"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Eye, EyeOff, Pause, Play } from "lucide-react";
import { getBooleanSetting, setBooleanSetting } from "@/lib/browser/settings";
import { useI18n } from "@/lib/i18n/context";
import { MASCOTS_HIDDEN_STORAGE_KEY, MASCOTS_PAUSED_STORAGE_KEY } from "./mascot-config";
import { MascotCharacter } from "./mascot-character";
import { FooterMascot } from "./footer-mascot";
import { useMascotMovement } from "./use-mascot-movement";
import styles from "./mascots.module.css";

export function MascotLayer() {
  const { locale } = useI18n();
  const [paused, setPaused] = useState(() =>
    getBooleanSetting(MASCOTS_PAUSED_STORAGE_KEY, false)
  );
  const [hidden, setHidden] = useState(() =>
    getBooleanSetting(MASCOTS_HIDDEN_STORAGE_KEY, false)
  );
  const [reducedMotion, setReducedMotion] = useState(() =>
    typeof window !== "undefined"
      ? window.matchMedia("(prefers-reduced-motion: reduce)").matches
      : false
  );
  const controlsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReducedMotion(media.matches);
    sync();
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, []);

  // Position the unobtrusive pause/hide control pill cleanly inside the top-right corner of the Hero Artwork panel
  const positionControls = useCallback(() => {
    const controlsEl = controlsRef.current;
    if (!controlsEl) return;
    const homeEl = document.querySelector<HTMLElement>(".home");
    const artEl = homeEl?.querySelector<HTMLElement>('[data-mascot-zone="hero-art"]');
    if (!homeEl || !artEl) return;

    const homeRect = homeEl.getBoundingClientRect();
    const artRect = artEl.getBoundingClientRect();
    const pillRect = controlsEl.getBoundingClientRect();

    const x = artRect.right - homeRect.left - pillRect.width - 12;
    const y = artRect.top - homeRect.top + 12;
    controlsEl.style.transform = `translate3d(${Math.max(12, x).toFixed(1)}px, ${Math.max(12, y).toFixed(1)}px, 0)`;
  }, []);

  useEffect(() => {
    positionControls();
    const homeEl = document.querySelector<HTMLElement>(".home");
    const observer =
      typeof ResizeObserver !== "undefined" && homeEl
        ? new ResizeObserver(() => requestAnimationFrame(positionControls))
        : null;
    if (observer && homeEl) observer.observe(homeEl);
    window.addEventListener("resize", positionControls, { passive: true });
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", positionControls);
    };
  }, [positionControls, hidden, paused, locale]);

  const {
    activeSlots,
    footerEl,
    shouldAnimate,
    doodleGroupRef,
    registerCharacterEl,
    handleMascotClick,
    handleMascotHover,
  } = useMascotMovement({
    paused,
    hidden,
    reducedMotion,
  });

  const homeSlots = activeSlots.filter((s) => s.coordinateSpace !== "footer");

  const togglePaused = () => {
    const next = !paused;
    setPaused(next);
    setBooleanSetting(MASCOTS_PAUSED_STORAGE_KEY, next);
  };

  const toggleHidden = () => {
    const next = !hidden;
    setHidden(next);
    setBooleanSetting(MASCOTS_HIDDEN_STORAGE_KEY, next);
  };

  const isId = locale === "id";
  const groupLabel = isId ? "Kontrol animasi maskot" : "Mascot animation controls";
  const pauseLabel = paused
    ? isId
      ? "Putar animasi maskot"
      : "Play mascot animations"
    : isId
      ? "Jeda animasi maskot"
      : "Pause mascot animations";
  const pauseShort = paused ? (isId ? "Putar" : "Play") : isId ? "Jeda" : "Pause";
  const hideLabel = hidden
    ? isId
      ? "Tampilkan maskot"
      : "Show mascots"
    : isId
      ? "Sembunyikan maskot"
      : "Hide mascots";
  const hideShort = hidden
    ? isId
      ? "Maskot"
      : "Show mascots"
    : isId
      ? "Sembunyikan"
      : "Hide";

  const effectivelyPaused = !shouldAnimate;

  return (
    <div
      className={styles.layer}
      data-paused={effectivelyPaused ? "true" : "false"}
      data-reduced={reducedMotion ? "true" : "false"}
    >
      {!hidden && (
        <svg
          className={styles.doodleCanvas}
          width="100%"
          height="100%"
          aria-hidden="true"
          focusable="false"
        >
          <g ref={doodleGroupRef}>
            <g className={styles.doodleSlot} style={{ opacity: 0 }}>
              <path
                fill="none"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </g>
            <g className={styles.doodleSlot} style={{ opacity: 0 }}>
              <path
                fill="none"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </g>
            <g className={styles.doodleSlot} style={{ opacity: 0 }}>
              <path
                fill="none"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </g>
          </g>
        </svg>
      )}
      {!hidden &&
        homeSlots.map(({ instanceId, characterId }) => (
          <MascotCharacter
            key={instanceId}
            instanceId={instanceId}
            characterId={characterId}
            registerRef={registerCharacterEl}
            onInteract={handleMascotClick}
            onHover={handleMascotHover}
          />
        ))}
      {!hidden &&
        footerEl &&
        createPortal(<FooterMascot paused={paused} />, footerEl)}

      {/* WCAG 2.2.2 Pause, Stop, Hide keyboard-accessible control */}
      <div
        ref={controlsRef}
        role="group"
        aria-label={groupLabel}
        data-mascot-zone="mascot-controls"
        className={styles.controlsAnchor}
      >
        {!hidden && !reducedMotion && (
          <button
            type="button"
            className={styles.controlBtn}
            onClick={togglePaused}
            aria-label={pauseLabel}
            title={pauseLabel}
          >
            {paused ? (
              <Play size={12} aria-hidden="true" />
            ) : (
              <Pause size={12} aria-hidden="true" />
            )}
            <span className={styles.controlLabel}>{pauseShort}</span>
          </button>
        )}
        <button
          type="button"
          className={styles.controlBtn}
          onClick={toggleHidden}
          aria-label={hideLabel}
          title={hideLabel}
        >
          {hidden ? (
            <Eye size={12} aria-hidden="true" />
          ) : (
            <EyeOff size={12} aria-hidden="true" />
          )}
          <span className={styles.controlLabel}>{hideShort}</span>
        </button>
      </div>
    </div>
  );
}
