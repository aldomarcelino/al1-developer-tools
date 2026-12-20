import { useCallback, useEffect, useRef, useState } from "react";
import { MascotBehaviorEngine } from "./mascot-behavior-engine";
import { defaultActivityFor } from "./mascot-state-machine";
import { measureMascotEnvironment } from "./mascot-environment";
import { useMascotAnimation } from "./use-mascot-animation";
import type {
  ArtistDoodle,
  DoodleShapeKind,
  HeroShapeId,
  MascotEnvironmentSnapshot,
  MascotId,
  MascotInstanceId,
} from "./types";

const MATRIX_TEXT_BY_KIND: Partial<Record<DoodleShapeKind, string>> = {
  "bit-0": "0",
  "bit-1": "1",
  "bit-01": "01",
  "bit-10": "10",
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
    const textEl = group.firstElementChild as SVGTextElement | null;
    const doodle = visible ? doodles[i] : undefined;
    if (!doodle || !textEl) {
      group.style.opacity = "0";
      continue;
    }
    group.setAttribute(
      "transform",
      `translate(${doodle.x.toFixed(1)}, ${doodle.y.toFixed(1)}) scale(${doodle.scale.toFixed(2)})`
    );
    group.style.opacity = doodle.opacity.toFixed(3);
    const glyph = MATRIX_TEXT_BY_KIND[doodle.kind] ?? "1";
    if (textEl.textContent !== glyph) {
      textEl.textContent = glyph;
    }
    textEl.setAttribute("fill", doodle.color);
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
}

export function useMascotMovement({
  paused,
  hidden,
  reducedMotion,
}: UseMascotMovementOptions) {
  const [activeSlots, setActiveSlots] = useState<ActiveMascotSlotView[]>([]);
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
    const visible = !hidden && !paused && !reducedMotion;
    applyDoodlesToDom(doodleGroupRef.current, engine.getDoodles(), visible);

    const shapeEls =
      homeElRef.current?.querySelectorAll<HTMLElement>("[data-mascot-shape]");
    if (shapeEls && shapeEls.length > 0) {
      const shapeStates = engine.getHeroShapeStates();
      const inactive = !visible;
      shapeEls.forEach((shapeEl) => {
        const shapeId = shapeEl.dataset.mascotShape as HeroShapeId | undefined;
        const shapeState =
          inactive || !shapeId ? "idle" : (shapeStates[shapeId] ?? "idle");
        const nextHacking = shapeState === "hacking" ? "true" : "false";
        const nextHacked = shapeState === "hacked" ? "true" : "false";
        if (shapeEl.dataset.hacking !== nextHacking) {
          shapeEl.dataset.hacking = nextHacking;
        }
        if (shapeEl.dataset.hacked !== nextHacked) {
          shapeEl.dataset.hacked = nextHacked;
        }
      });
    }

    const iconEls =
      homeElRef.current?.querySelectorAll<HTMLElement>("[data-mascot-icon]");
    if (iconEls && iconEls.length > 0) {
      const vacantIdx =
        hidden || paused || reducedMotion ? null : engine.getVacantPrincipleIconIndex();
      iconEls.forEach((iconEl) => {
        const idx = Number(iconEl.dataset.mascotIcon);
        const isVacant = vacantIdx !== null && idx === vacantIdx ? "true" : "false";
        if (iconEl.dataset.robotVacant !== isVacant) {
          iconEl.dataset.robotVacant = isVacant;
        }
      });
    }

    const uploadBtn = homeElRef.current?.querySelector<HTMLElement>("[data-drop-picker]");
    if (uploadBtn) {
      const cueActive =
        !hidden && !paused && !reducedMotion && engine.isUploadCueActive()
          ? "true"
          : "false";
      if (uploadBtn.dataset.mascotCue !== cueActive) {
        uploadBtn.dataset.mascotCue = cueActive;
      }
    }
  }, [applyMascotFrameToDom, getEngine, hidden, paused, reducedMotion]);

  const recalculateEnvironment = useCallback(() => {
    const homeEl = homeElRef.current;
    if (!homeEl) return;
    const engine = getEngine();

    const snapshot = measureMascotEnvironment(homeEl, flagsRef.current);
    envRef.current = snapshot;
    engine.syncEnvironment(snapshot);

    const nextSlots = engine.getActors().map((a) => ({
      instanceId: a.instanceId,
      characterId: a.characterId,
    }));
    setActiveSlots((prev) => {
      if (
        prev.length === nextSlots.length &&
        prev.every(
          (slot, index) =>
            slot.instanceId === nextSlots[index].instanceId &&
            slot.characterId === nextSlots[index].characterId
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
    const themeObserver =
      typeof MutationObserver !== "undefined"
        ? new MutationObserver(scheduleMeasure)
        : null;
    themeObserver?.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme"],
    });
    window.addEventListener("resize", scheduleMeasure, { passive: true });

    // Viewport visibility observer on Hero, Product Pillars, Toolkits, and `#tools`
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
    const principlesSection = homeEl.querySelector<HTMLElement>(
      '[data-mascot-zone="principles-section"]'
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
      if (principlesSection) intersectionObserver.observe(principlesSection);
    }

    const handleVisibilityChange = () => {
      setIsPageVisible(document.visibilityState === "visible");
    };
    handleVisibilityChange();
    document.addEventListener("visibilitychange", handleVisibilityChange);

    // Pointer tracking inside `.home`
    const updatePointerFromClient = (clientX: number, clientY: number) => {
      const rect = homeEl.getBoundingClientRect();
      getEngine().setPointer(clientX - rect.left, clientY - rect.top, true);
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
    if (hidden) {
      syncAllFrames();
      return;
    }

    if (paused || reducedMotion) {
      const engine = getEngine();
      const env = envRef.current;
      if (env) {
        for (const actor of engine.getActors()) {
          actor.animation = "idle";
          actor.activity = defaultActivityFor(actor.characterId);
          if (actor.role === "icon-robot") {
            actor.parkourStep = 0;
            actor.jump = null;
          }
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
    shouldAnimate,
    doodleGroupRef,
    registerCharacterEl,
    handleMascotClick,
    handleMascotHover,
  };
}
