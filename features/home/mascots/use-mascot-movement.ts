import { useCallback, useEffect, useRef, useState } from "react";
import { MascotBehaviorEngine } from "./mascot-behavior-engine";
import { defaultActivityFor } from "./mascot-state-machine";
import { measureMascotEnvironment } from "./mascot-environment";
import { useMascotAnimation } from "./use-mascot-animation";
import type {
  ArtistDoodle,
  DoodleShapeKind,
  MascotEnvironmentSnapshot,
  MascotId,
  MascotInstanceId,
} from "./types";

const DOODLE_PATHS: Record<DoodleShapeKind, string> = {
  star: "M0 -11 L2.8 -3.2 L11 0 L2.8 3.2 L0 11 L-2.8 3.2 L-11 0 L-2.8 -3.2 Z",
  circle:
    "M-9 0 A9 9 0 1 0 9 0 A9 9 0 1 0 -9 0 M-4.2 0 A4.2 4.2 0 1 0 4.2 0 A4.2 4.2 0 1 0 -4.2 0",
  wave: "M-12 3 Q-6 -7 0 0 T12 -2 M-7 7 L-5 5 M6 -8 L8 -6",
  burst:
    "M0 -10 V-5 M0 5 V10 M-10 0 H-5 M5 0 H10 M-7 -7 L-3.5 -3.5 M3.5 3.5 L7 7 M7 -7 L3.5 -3.5 M-3.5 3.5 L-7 7",
};

function applyDoodlesToDom(
  container: SVGGElement | null,
  doodles: readonly ArtistDoodle[],
  visible: boolean
): void {
  if (!container) return;
  const slots = container.children;
  for (let i = 0; i < slots.length; i++) {
    const group = slots[i] as SVGGElement;
    const path = group.firstElementChild as SVGPathElement | null;
    const doodle = visible ? doodles[i] : undefined;
    if (!doodle || !path) {
      group.style.opacity = "0";
      continue;
    }
    group.setAttribute(
      "transform",
      `translate(${doodle.x.toFixed(1)}, ${doodle.y.toFixed(1)}) rotate(${doodle.rotationDeg.toFixed(1)}) scale(${doodle.scale.toFixed(2)})`
    );
    group.style.opacity = doodle.opacity.toFixed(3);
    if (path.getAttribute("data-kind") !== doodle.kind) {
      path.setAttribute("data-kind", doodle.kind);
      path.setAttribute("d", DOODLE_PATHS[doodle.kind]);
    }
    path.setAttribute("stroke", doodle.color);
    const dashTotal = 90;
    const dashOffset = dashTotal * (1 - doodle.drawProgress);
    path.style.strokeDasharray = `${dashTotal}`;
    path.style.strokeDashoffset = `${dashOffset.toFixed(1)}`;
  }
}

interface UseMascotMovementOptions {
  paused: boolean;
  hidden: boolean;
  reducedMotion: boolean;
}

export interface ActiveMascotSlotView {
  instanceId: MascotInstanceId;
  characterId: MascotId;
  coordinateSpace: "home" | "footer";
}

export function useMascotMovement({
  paused,
  hidden,
  reducedMotion,
}: UseMascotMovementOptions) {
  const [activeSlots, setActiveSlots] = useState<ActiveMascotSlotView[]>([]);
  const [footerEl, setFooterEl] = useState<HTMLElement | null>(null);
  const [isVisibleOnScreen, setIsVisibleOnScreen] = useState(true);
  const [isPageVisible, setIsPageVisible] = useState(true);

  const engineRef = useRef<MascotBehaviorEngine | null>(null);
  const envRef = useRef<MascotEnvironmentSnapshot | null>(null);
  const elementRefs = useRef<Map<MascotInstanceId, HTMLDivElement>>(new Map());
  const doodleGroupRef = useRef<SVGGElement | null>(null);
  const homeElRef = useRef<HTMLElement | null>(null);

  const flagsRef = useRef({
    ctaHovered: false,
    searchActive: false,
    searchTyping: false,
    fileDragging: false,
  });

  const { applyMascotFrameToDom } = useMascotAnimation();

  const getEngine = useCallback(() => {
    if (engineRef.current === null) {
      engineRef.current = new MascotBehaviorEngine();
    }
    return engineRef.current;
  }, []);

  const syncAllFrames = useCallback(() => {
    const engine = getEngine();
    const env = envRef.current;
    if (!env) return;
    for (const actor of engine.getActors()) {
      const el = elementRefs.current.get(actor.instanceId);
      if (el) {
        applyMascotFrameToDom(el, actor, env.tier);
      }
    }
    applyDoodlesToDom(
      doodleGroupRef.current,
      engine.getDoodles(),
      !hidden && !paused && !reducedMotion
    );
  }, [applyMascotFrameToDom, getEngine, hidden, paused, reducedMotion]);

  const recalculateEnvironment = useCallback(() => {
    const homeEl = homeElRef.current;
    if (!homeEl) return;
    const engine = getEngine();

    const measured = measureMascotEnvironment(homeEl, flagsRef.current);
    const snapshot = {
      ...measured,
      // The footer Chef uses a fixed pose in the portal outside the movement engine.
      platforms: measured.platforms.filter((platform) => platform.coordinateSpace !== "footer"),
    };
    envRef.current = snapshot;
    engine.syncEnvironment(snapshot);

    const nextSlots = engine.getActors().map((a) => ({
      instanceId: a.instanceId,
      characterId: a.characterId,
      coordinateSpace: a.coordinateSpace,
    }));
    setActiveSlots((prev) => {
      if (
        prev.length === nextSlots.length &&
        prev.every(
          (slot, index) =>
            slot.instanceId === nextSlots[index].instanceId &&
            slot.characterId === nextSlots[index].characterId &&
            slot.coordinateSpace === nextSlots[index].coordinateSpace
        )
      ) {
        return prev;
      }
      return nextSlots;
    });

    requestAnimationFrame(syncAllFrames);
  }, [getEngine, syncAllFrames]);

  const registerCharacterEl = useCallback(
    (instanceId: MascotInstanceId, node: HTMLDivElement | null) => {
      if (node) {
        elementRefs.current.set(instanceId, node);
        const engine = getEngine();
        const env = envRef.current;
        const actor = engine.getActors().find((a) => a.instanceId === instanceId);
        if (actor && env) {
          applyMascotFrameToDom(node, actor, env.tier);
        }
      } else {
        elementRefs.current.delete(instanceId);
      }
    },
    [applyMascotFrameToDom, getEngine]
  );

  const handleMascotClick = useCallback(
    (instanceId: MascotInstanceId) => {
      if (paused || hidden || reducedMotion) return;
      const env = envRef.current;
      if (!env) return;
      const engine = getEngine();
      engine.triggerClickReaction(instanceId, env);
      syncAllFrames();
    },
    [paused, hidden, reducedMotion, getEngine, syncAllFrames]
  );

  const handleMascotHover = useCallback(
    (instanceId: MascotInstanceId, hovered: boolean) => {
      if (paused || hidden || reducedMotion) return;
      const env = envRef.current;
      if (!env) return;
      getEngine().notifyMascotHover(instanceId, hovered, env);
      syncAllFrames();
    },
    [paused, hidden, reducedMotion, getEngine, syncAllFrames]
  );

  // Discover `.home` container, observe layout/resizes, and wire passive UI listeners
  useEffect(() => {
    if (hidden) return;
    const homeEl = document.querySelector<HTMLElement>(".home");
    if (!homeEl) return;
    homeElRef.current = homeEl;
    const footerTarget =
      document.querySelector<HTMLElement>(".site-footer--directory") ?? null;
    setFooterEl(footerTarget);

    recalculateEnvironment();
    document.fonts?.ready.then(() => recalculateEnvironment());

    let resizeRaf: number | null = null;
    const scheduleMeasure = () => {
      if (resizeRaf !== null) return;
      resizeRaf = requestAnimationFrame(() => {
        resizeRaf = null;
        recalculateEnvironment();
      });
    };

    const resizeObserver =
      typeof ResizeObserver !== "undefined" ? new ResizeObserver(scheduleMeasure) : null;
    resizeObserver?.observe(homeEl);
    if (footerTarget) resizeObserver?.observe(footerTarget);
    const themeObserver =
      typeof MutationObserver !== "undefined"
        ? new MutationObserver(scheduleMeasure)
        : null;
    themeObserver?.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme"],
    });
    window.addEventListener("resize", scheduleMeasure, { passive: true });

    // Viewport visibility observer on Hero, Product Pillars, Toolkits, `#tools`, AND Footer
    const heroSection = homeEl.querySelector<HTMLElement>(
      'section[aria-labelledby="home-title"]'
    );
    const pillarsFirstCard = homeEl.querySelector<HTMLElement>(
      '[data-mascot-zone="pillar-card"]'
    );
    const pillarParent = pillarsFirstCard?.parentElement;
    const toolkitsSection = homeEl.querySelector<HTMLElement>(
      '[data-mascot-zone="toolkits-section"]'
    );
    const toolsSection = homeEl.querySelector<HTMLElement>(
      '[data-mascot-zone="tools-section"]'
    );

    const visibleTargets = new Set<Element>();
    const intersectionObserver =
      typeof IntersectionObserver !== "undefined"
        ? new IntersectionObserver(
            (entries) => {
              for (const entry of entries) {
                if (entry.isIntersecting) {
                  visibleTargets.add(entry.target);
                } else {
                  visibleTargets.delete(entry.target);
                }
              }
              setIsVisibleOnScreen(visibleTargets.size > 0);
            },
            { rootMargin: "140px" }
          )
        : null;

    if (intersectionObserver) {
      if (heroSection) intersectionObserver.observe(heroSection);
      if (pillarParent) intersectionObserver.observe(pillarParent);
      if (toolkitsSection) intersectionObserver.observe(toolkitsSection);
      if (toolsSection) intersectionObserver.observe(toolsSection);
      if (footerTarget) intersectionObserver.observe(footerTarget);
    }

    const handleVisibilityChange = () => {
      setIsPageVisible(document.visibilityState === "visible");
    };
    handleVisibilityChange();
    document.addEventListener("visibilitychange", handleVisibilityChange);

    // Pointer tracking (supports Hero/Toolkit/All Tools AND Footer Chef coordinates)
    const updatePointerFromClient = (clientX: number, clientY: number) => {
      const rect = homeEl.getBoundingClientRect();
      const fRect = footerTarget?.getBoundingClientRect();
      const footerActive = Boolean(
        fRect &&
        clientY >= fRect.top - 90 &&
        clientY <= fRect.bottom + 40 &&
        clientX >= fRect.left - 40 &&
        clientX <= fRect.right + 40
      );
      getEngine().setPointer(
        clientX - rect.left,
        clientY - rect.top,
        true,
        fRect ? clientX - fRect.left : 0,
        fRect ? clientY - fRect.top : 0,
        footerActive
      );
    };

    const onPointerMove = (event: PointerEvent) => {
      if (event.pointerType === "touch") return;
      updatePointerFromClient(event.clientX, event.clientY);
    };
    const onPointerDown = (event: PointerEvent) => {
      updatePointerFromClient(event.clientX, event.clientY);
    };
    const onPointerLeave = () => {
      getEngine().setPointer(0, 0, false);
    };
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerdown", onPointerDown, { passive: true });
    document.addEventListener("mouseleave", onPointerLeave);

    // Contextual UI interaction hooks (CTA hover, Pillar card hover, File drag)
    const ctaEl = homeEl.querySelector<HTMLElement>('[data-mascot-zone="hero-cta"]');
    const pillarCards = Array.from(
      homeEl.querySelectorAll<HTMLElement>('[data-mascot-zone="pillar-card"]')
    );

    const onCtaEnter = () => {
      flagsRef.current.ctaHovered = true;
      if (envRef.current) envRef.current.ctaHovered = true;
    };
    const onCtaLeave = () => {
      flagsRef.current.ctaHovered = false;
      if (envRef.current) envRef.current.ctaHovered = false;
    };

    let dragResetTimer: number | null = null;
    const onDragOver = (event: DragEvent) => {
      if (!event.dataTransfer?.types.includes("Files")) return;
      flagsRef.current.fileDragging = true;
      if (envRef.current) envRef.current.fileDragging = true;
      if (dragResetTimer !== null) window.clearTimeout(dragResetTimer);
      dragResetTimer = window.setTimeout(() => {
        flagsRef.current.fileDragging = false;
        if (envRef.current) envRef.current.fileDragging = false;
      }, 260);
    };

    ctaEl?.addEventListener("pointerenter", onCtaEnter);
    ctaEl?.addEventListener("pointerleave", onCtaLeave);
    window.addEventListener("dragover", onDragOver, { passive: true });

    const pillarCleanups = pillarCards.map((card, index) => {
      const handler = () => getEngine().notifyPillarHover(index);
      card.addEventListener("pointerenter", handler);
      return () => card.removeEventListener("pointerenter", handler);
    });

    return () => {
      if (resizeRaf !== null) cancelAnimationFrame(resizeRaf);
      if (dragResetTimer !== null) window.clearTimeout(dragResetTimer);
      resizeObserver?.disconnect();
      themeObserver?.disconnect();
      intersectionObserver?.disconnect();
      window.removeEventListener("resize", scheduleMeasure);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("mouseleave", onPointerLeave);
      ctaEl?.removeEventListener("pointerenter", onCtaEnter);
      ctaEl?.removeEventListener("pointerleave", onCtaLeave);
      window.removeEventListener("dragover", onDragOver);
      pillarCleanups.forEach((cleanup) => cleanup());
    };
  }, [hidden, getEngine, recalculateEnvironment]);

  const shouldAnimate =
    !hidden && !paused && !reducedMotion && isPageVisible && isVisibleOnScreen;

  useEffect(() => {
    if (hidden) return;

    if (paused || reducedMotion) {
      const engine = getEngine();
      const env = envRef.current;
      if (env) {
        for (const actor of engine.getActors()) {
          actor.animation = "idle";
          actor.activity = defaultActivityFor(actor.characterId);
          actor.blinkActiveMs = 0;
          actor.vx = 0;
          actor.scaleX = 1;
          actor.scaleY = 1;
          actor.tiltDeg = 0;
          actor.lookX = 0;
          actor.lookY = 0;
        }
        syncAllFrames();
      }
      return;
    }

    if (!shouldAnimate) return;

    let rafId: number | null = null;
    let lastTime = performance.now();

    const loop = (now: number) => {
      const dt = now - lastTime;
      lastTime = now;

      if (envRef.current) {
        getEngine().step(dt, envRef.current);
        syncAllFrames();
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
    };
  }, [hidden, paused, reducedMotion, shouldAnimate, getEngine, syncAllFrames]);

  return {
    activeSlots,
    footerEl,
    shouldAnimate,
    doodleGroupRef,
    registerCharacterEl,
    handleMascotClick,
    handleMascotHover,
  };
}
