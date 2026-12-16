import type {
  HeroShapeId,
  MascotEnvironmentSnapshot,
  MascotPlatform,
  RectBounds,
  TerrainSegment,
  ViewportTier,
} from "./types.ts";

function toLocalRect(rect: DOMRect, originRect: DOMRect): RectBounds {
  const left = rect.left - originRect.left;
  const top = rect.top - originRect.top;
  return {
    left,
    top,
    right: left + rect.width,
    bottom: top + rect.height,
    width: rect.width,
    height: rect.height,
  };
}

/**
 * Measures the tight rendered glyph box of text inside an element (even if `display: block`)
 * using a DOM Range so platforms align with actual letterforms rather than full-width containers.
 */
function measureTightTextRect(
  el: Element | null,
  originRect: DOMRect,
  pickLine: "first" | "last" | "union" = "union"
): RectBounds | null {
  if (!el || typeof document === "undefined") return null;
  const range = document.createRange();
  range.selectNodeContents(el);
  const clientRects = Array.from(range.getClientRects()).filter(
    (r) => r.width > 1 && r.height > 1
  );
  if (clientRects.length === 0) {
    const fallback = el.getBoundingClientRect();
    return fallback.width > 0 && fallback.height > 0
      ? toLocalRect(fallback, originRect)
      : null;
  }
  if (pickLine === "first") {
    return toLocalRect(clientRects[0], originRect);
  }
  if (pickLine === "last") {
    return toLocalRect(clientRects[clientRects.length - 1], originRect);
  }
  const unionRect = range.getBoundingClientRect();
  return unionRect.width > 0 && unionRect.height > 0
    ? toLocalRect(unionRect, originRect)
    : toLocalRect(clientRects[0], originRect);
}

let sharedMeasureCtx: CanvasRenderingContext2D | null = null;

function getMeasureContext(): CanvasRenderingContext2D | null {
  if (typeof document === "undefined") return null;
  if (!sharedMeasureCtx) {
    const canvas = document.createElement("canvas");
    sharedMeasureCtx = canvas.getContext("2d");
  }
  return sharedMeasureCtx;
}

/**
 * Measures per-character horizontal bounds and actual glyph ascender/baseline heights
 * so mascots step onto tall capitals/ascenders (`U`, `f`, `l`, `t`, `L`), dip down onto
 * lowercase x-height letters (`s`, `e`, `u`, `o`, `r`), and hop over spaces!
 */
function measureLetterTerrain(
  el: Element | null,
  originRect: DOMRect,
  lineRect: RectBounds
): TerrainSegment[] {
  if (!el || typeof document === "undefined") return [];
  const textNode = Array.from(el.childNodes).find(
    (node): node is Text => node.nodeType === Node.TEXT_NODE
  );
  if (!textNode || !textNode.nodeValue) return [];

  const text = textNode.nodeValue;
  const computed = getComputedStyle(el);
  const fontSize = parseFloat(computed.fontSize) || 48;
  const strokeHalf = (parseFloat(computed.webkitTextStrokeWidth || "0") || 0) * 0.5;
  const ctx = getMeasureContext();

  let fontAscent = fontSize * 0.78;
  let fontDescent = fontSize * 0.22;
  if (ctx) {
    ctx.font = `${computed.fontStyle} ${computed.fontWeight} ${computed.fontSize} ${computed.fontFamily}`;
    const ref = ctx.measureText("Ág");
    if (ref.fontBoundingBoxAscent > 0) {
      fontAscent = ref.fontBoundingBoxAscent;
      fontDescent = ref.fontBoundingBoxDescent || fontSize * 0.22;
    }
  }

  const ascentRatio = fontAscent / Math.max(1, fontAscent + fontDescent);
  const range = document.createRange();
  const segments: TerrainSegment[] = [];

  for (let i = 0; i < text.length; i++) {
    range.setStart(textNode, i);
    range.setEnd(textNode, i + 1);
    const raw = range.getBoundingClientRect();
    if (raw.width <= 0.5 || raw.height <= 0.5) continue;

    const local = toLocalRect(raw, originRect);
    // Stay strictly on the target visual line if wrapped on ultra-narrow viewports
    if (Math.abs(local.top - lineRect.top) > fontSize * 0.65) continue;

    const ch = text[i];
    const isGap = /\s/.test(ch);
    const baselineY = local.top + local.height * ascentRatio;

    if (isGap) {
      segments.push({
        xMin: local.left,
        xMax: local.right,
        topY: baselineY - fontSize * 0.54,
        bottomY: baselineY,
        isGap: true,
        canHang: false,
      });
      continue;
    }

    const fallbackAscent = /[.,:;!?]/.test(ch)
      ? fontSize * 0.16
      : /[A-Z0-9bdfhklt]/.test(ch)
        ? fontSize * 0.72
        : fontSize * 0.54;

    const metrics = ctx?.measureText(ch);
    const glyphAscent =
      metrics && metrics.actualBoundingBoxAscent > 0
        ? metrics.actualBoundingBoxAscent
        : fallbackAscent;
    const glyphDescent = metrics?.actualBoundingBoxDescent ?? 0;

    // Tiny +2px seating allowance accounts for anti-aliased stroke outer edge
    const topY = baselineY - glyphAscent - strokeHalf + 2;
    const bottomY = baselineY + glyphDescent + strokeHalf;

    segments.push({
      xMin: local.left,
      xMax: local.right,
      topY,
      bottomY,
      isGap: false,
      canHang: !/[.,:;!?]/.test(ch),
    });
  }

  return segments;
}

/**
 * Samples the surface height `topY` and segment metadata at horizontal position `x`.
 */
export function samplePlatformTerrain(
  platform: MascotPlatform,
  x: number
): { topY: number; bottomY: number; segment: TerrainSegment | null } {
  const terrain = platform.terrain;
  if (!terrain || terrain.length === 0) {
    return {
      topY: platform.y,
      bottomY: platform.bounds.bottom,
      segment: null,
    };
  }

  for (const seg of terrain) {
    if (x >= seg.xMin && x <= seg.xMax) {
      return { topY: seg.topY, bottomY: seg.bottomY, segment: seg };
    }
  }

  // Clamp to closest segment if slightly near edges
  const nearest = x < terrain[0].xMin ? terrain[0] : terrain[terrain.length - 1];
  return { topY: nearest.topY, bottomY: nearest.bottomY, segment: nearest };
}

export function detectViewportTier(viewportWidth: number): ViewportTier {
  if (viewportWidth <= 640) return "mobile";
  if (viewportWidth <= 1050) return "tablet";
  return "desktop";
}

/**
 * Subtracts protected horizontal ranges (expanded by `padX`) that vertically intersect
 * `[y - mascotHeight, y + 6]` from `[xMin, xMax]`, returning the widest safe segment.
 */
function widestSafeSpan(
  xMin: number,
  xMax: number,
  y: number,
  mascotHeight: number,
  protectedZones: readonly RectBounds[],
  padX = 14
): [number, number] | null {
  if (xMax - xMin < 24) return null;

  let segments: Array<[number, number]> = [[xMin, xMax]];
  const bandTop = y - mascotHeight;
  const bandBottom = y + 8;

  for (const zone of protectedZones) {
    if (zone.bottom <= bandTop || zone.top >= bandBottom) continue;
    const cutLeft = zone.left - padX;
    const cutRight = zone.right + padX;
    const nextSegments: Array<[number, number]> = [];

    for (const [segStart, segEnd] of segments) {
      if (cutRight <= segStart || cutLeft >= segEnd) {
        nextSegments.push([segStart, segEnd]);
        continue;
      }
      if (cutLeft > segStart + 24) {
        nextSegments.push([segStart, cutLeft]);
      }
      if (cutRight < segEnd - 24) {
        nextSegments.push([cutRight, segEnd]);
      }
    }
    segments = nextSegments;
    if (segments.length === 0) return null;
  }

  let best: [number, number] | null = null;
  let bestWidth = 0;
  for (const seg of segments) {
    const w = seg[1] - seg[0];
    if (w >= 26 && w > bestWidth) {
      bestWidth = w;
      best = seg;
    }
  }
  return best;
}

/**
 * Measures real DOM surfaces and protected UI regions within `.home` to produce
 * responsive platforms for the Hero title climber, Hero/Pillar companions, and All Tools cursor chaser.
 */
export function measureMascotEnvironment(
  container: HTMLElement,
  flags: {
    ctaHovered: boolean;
    searchActive: boolean;
    searchTyping: boolean;
    fileDragging: boolean;
  }
): MascotEnvironmentSnapshot {
  const originRect = container.getBoundingClientRect();
  const viewportWidth =
    typeof window !== "undefined" ? window.innerWidth : originRect.width;
  const tier = detectViewportTier(viewportWidth);

  const protectedZones: RectBounds[] = [];
  const pushProtectedRect = (local: RectBounds | null, extraPad = 4) => {
    if (!local || local.width <= 0 || local.height <= 0) return;
    protectedZones.push({
      left: local.left - extraPad,
      top: local.top - extraPad,
      right: local.right + extraPad,
      bottom: local.bottom + extraPad,
      width: local.width + extraPad * 2,
      height: local.height + extraPad * 2,
    });
  };
  const registerProtected = (el: Element | null, extraPad = 4) => {
    if (!el) return;
    const r = el.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0) return;
    pushProtectedRect(toLocalRect(r, originRect), extraPad);
  };
  const registerTightProtected = (el: Element | null, extraPad = 4) => {
    pushProtectedRect(measureTightTextRect(el, originRect, "union"), extraPad);
  };

  const platforms: MascotPlatform[] = [];
  const mascotClearHeight = tier === "mobile" ? 54 : 74;

  const heroSection = container.querySelector<HTMLElement>(
    'section[aria-labelledby="home-title"]'
  );

  // 1. Hero Title Parkour Ledges (Desktop/Tablet only so stacked mobile hero copy stays unobstructed)
  if (heroSection) {
    if (tier !== "mobile") {
      const line1El = heroSection.querySelector('[data-mascot-zone="hero-title-line1"]');
      const line2El = heroSection.querySelector('[data-mascot-zone="hero-title-line2"]');
      const line1Rect = measureTightTextRect(line1El, originRect, "first");
      const line2Rect = measureTightTextRect(line2El, originRect, "last");

      if (line1Rect && line2Rect && line1Rect.width >= 48 && line2Rect.width >= 48) {
        const terrain1 = measureLetterTerrain(line1El, originRect, line1Rect);
        const terrain2 = measureLetterTerrain(line2El, originRect, line2Rect);
        const y1 =
          terrain1[0]?.topY ?? line1Rect.top + Math.min(16, line1Rect.height * 0.23);
        const y2 =
          terrain2[0]?.topY ?? line2Rect.top + Math.min(16, line2Rect.height * 0.24);
        const pad1 = Math.min(14, line1Rect.width * 0.12);
        const pad2 = Math.min(14, line2Rect.width * 0.12);

        platforms.push({
          id: "hero-title-line-1",
          kind: "hero-title-1",
          xMin: line1Rect.left + pad1,
          xMax: Math.max(line1Rect.left + pad1 + 24, line1Rect.right - 8),
          y: y1,
          terrain: terrain1,
          surfaceTone: "theme",
          canSit: false,
          canPeek: false,
          neighbors: ["hero-title-line-2"],
          bounds: line1Rect,
        });

        platforms.push({
          id: "hero-title-line-2",
          kind: "hero-title-2",
          xMin: line2Rect.left + pad2,
          xMax: Math.max(line2Rect.left + pad2 + 24, line2Rect.right - 4),
          y: y2,
          terrain: terrain2,
          surfaceTone: "theme",
          canSit: false,
          canPeek: false,
          neighbors: ["hero-title-line-1", "hero-desc-ledge"],
          bounds: line2Rect,
        });
      }

      // Hero description (`hero-summary`) first-line ledge for agile parkour
      const summaryEl = heroSection.querySelector('[data-mascot-zone="hero-summary"]');
      const summaryFirstLine = measureTightTextRect(summaryEl, originRect, "first");
      if (summaryFirstLine && summaryFirstLine.width >= 60) {
        platforms.push({
          id: "hero-desc-ledge",
          kind: "hero-desc",
          xMin: summaryFirstLine.left + 14,
          xMax: Math.max(summaryFirstLine.left + 44, summaryFirstLine.right - 14),
          y: summaryFirstLine.top + 3,
          surfaceTone: "theme",
          canSit: false,
          canPeek: false,
          neighbors: ["hero-title-line-2", "hero-cta-button"],
          bounds: summaryFirstLine,
        });
      }

      // `Browse All Tools` primary CTA button top pill edge
      const ctaEl = heroSection.querySelector('[data-mascot-zone="hero-cta"]');
      if (ctaEl) {
        const ctaRect = toLocalRect(ctaEl.getBoundingClientRect(), originRect);
        if (ctaRect.width >= 72) {
          const pillInset = Math.min(26, ctaRect.width * 0.16);
          platforms.push({
            id: "hero-cta-button",
            kind: "cta-edge",
            xMin: ctaRect.left + pillInset,
            xMax: Math.max(ctaRect.left + pillInset + 24, ctaRect.right - pillInset),
            y: ctaRect.top + 2,
            surfaceTone: "theme",
            canSit: false,
            canPeek: false,
            neighbors: ["hero-desc-ledge", "hero-upload-button"],
            bounds: ctaRect,
          });
        }
      }

      // Hero Upload icon button (`[data-drop-picker]`) top ledge for Jobseeker route
      const uploadEl = heroSection.querySelector<HTMLElement>("[data-drop-picker]");
      if (uploadEl) {
        const uploadRect = toLocalRect(uploadEl.getBoundingClientRect(), originRect);
        if (uploadRect.width >= 24 && uploadRect.height >= 24) {
          const cx = uploadRect.left + uploadRect.width * 0.5;
          platforms.push({
            id: "hero-upload-button",
            kind: "cta-edge",
            xMin: cx - 6,
            xMax: cx + 6,
            y: uploadRect.top + 2,
            surfaceTone: "theme",
            canSit: false,
            canPeek: false,
            neighbors: ["hero-cta-button", "hero-desc-ledge"],
            bounds: uploadRect,
          });
        }
      }
    }

    // Protect `#home-title` and controls against non-climber mascots
    registerProtected(heroSection.querySelector("#home-title"), 8);
    registerProtected(heroSection.querySelector('[data-mascot-zone="hero-summary"]'), 8);
    registerProtected(heroSection.querySelector('[data-mascot-zone="hero-cta"]'), 8);
    registerProtected(heroSection.querySelector(".tool-search-trigger"), 8);
    registerProtected(heroSection.querySelector('[data-mascot-zone="hero-note"]'), 6);
    registerProtected(heroSection.querySelector("[data-drop-picker]"), 12);
    registerProtected(heroSection.querySelector('[data-mascot-zone="drop-message"]'), 8);
  }

  registerProtected(container.querySelector('[data-mascot-zone="mascot-controls"]'), 10);

  // 2. Hero Geometric Artwork Stage (`.art`)
  const heroArt = container.querySelector<HTMLElement>('[data-mascot-zone="hero-art"]');
  let doodleZoneBounds: RectBounds | null = null;
  const heroShapeCenters: Partial<Record<HeroShapeId, { x: number; y: number }>> = {};
  if (heroArt) {
    const artGrid =
      heroArt.querySelector<HTMLElement>('[data-mascot-zone="hero-art-grid"]') ?? heroArt;
    const gridRect = toLocalRect(artGrid.getBoundingClientRect(), originRect);
    const controlsBounds = container
      .querySelector('[data-mascot-zone="mascot-controls"]')
      ?.getBoundingClientRect();
    const controlsTopPad =
      controlsBounds && controlsBounds.height > 0 ? controlsBounds.height + 24 : 52;
    const dLeft = gridRect.left + 26;
    const dTop = gridRect.top + controlsTopPad;
    const dRight = gridRect.right - 26;
    const dBottom = gridRect.bottom - 34;
    if (tier !== "mobile" && dRight - dLeft >= 120 && dBottom - dTop >= 120) {
      doodleZoneBounds = {
        left: dLeft,
        top: dTop,
        right: dRight,
        bottom: dBottom,
        width: dRight - dLeft,
        height: dBottom - dTop,
      };
    }
    const inset = tier === "mobile" ? 26 : 34;

    const floorSpan = widestSafeSpan(
      gridRect.left + inset,
      gridRect.right - inset,
      gridRect.bottom - 2,
      mascotClearHeight,
      protectedZones,
      10
    );

    if (floorSpan) {
      platforms.push({
        id: "hero-art-floor",
        kind: "hero-stage",
        xMin: floorSpan[0],
        xMax: floorSpan[1],
        y: gridRect.bottom - 2,
        surfaceTone: "orange",
        canSit: false,
        canPeek: false,
        neighbors: [],
        bounds: gridRect,
      });
    }

    if (tier !== "mobile") {
      const heroShapePlatforms: MascotPlatform[] = [];
      const registerHeroShapeCenter = (id: HeroShapeId, rect: RectBounds) => {
        const cx = Math.min(
          gridRect.right - 16,
          Math.max(gridRect.left + 16, rect.left + rect.width * 0.5)
        );
        const cy = Math.min(
          gridRect.bottom - 16,
          Math.max(gridRect.top + 16, rect.top + rect.height * 0.5)
        );
        heroShapeCenters[id] = { x: cx, y: cy };
      };

      const ringEl = heroArt.querySelector<HTMLElement>('[data-mascot-shape="ring"]');
      const capsuleEl = heroArt.querySelector<HTMLElement>(
        '[data-mascot-shape="capsule"]'
      );
      const greenArcEl = heroArt.querySelector<HTMLElement>(
        '[data-mascot-shape="green-arc"]'
      );
      const sparkEl = heroArt.querySelector<HTMLElement>('[data-mascot-shape="spark"]');
      const limeArcEl = heroArt.querySelector<HTMLElement>(
        '[data-mascot-shape="lime-arc"]'
      );
      const edgeDotEl = heroArt.querySelector<HTMLElement>(
        '[data-mascot-shape="edge-dot"]'
      );
      const edgeRingEl = heroArt.querySelector<HTMLElement>(
        '[data-mascot-shape="edge-ring"]'
      );

      if (ringEl) {
        const ringRect = toLocalRect(ringEl.getBoundingClientRect(), originRect);
        registerHeroShapeCenter("ring", ringRect);
        const ringY = ringRect.top + ringRect.height * 0.82;
        const ringCenterX = ringRect.left + ringRect.width * 0.46;
        if (ringRect.width > 40 && ringY - mascotClearHeight > gridRect.top + 4) {
          heroShapePlatforms.push({
            id: "hero-art-ring",
            kind: "hero-stage",
            xMin: Math.max(gridRect.left + 26, ringCenterX - 18),
            xMax: Math.min(gridRect.right - 26, ringCenterX + 18),
            y: ringY,
            surfaceTone: "orange",
            canSit: true,
            canPeek: false,
            neighbors: [],
            bounds: ringRect,
          });
        }
      }

      if (capsuleEl) {
        const capRect = toLocalRect(capsuleEl.getBoundingClientRect(), originRect);
        registerHeroShapeCenter("capsule", capRect);
        const capY = capRect.top + capRect.height * 0.3;
        const capCenterX = capRect.left + capRect.width * 0.48;
        if (capRect.width > 40 && capY - mascotClearHeight > gridRect.top + 4) {
          heroShapePlatforms.push({
            id: "hero-art-capsule",
            kind: "hero-stage",
            xMin: Math.max(gridRect.left + 32, capCenterX - 20),
            xMax: Math.min(gridRect.right - 32, capCenterX + 20),
            y: capY,
            surfaceTone: "orange",
            canSit: true,
            canPeek: false,
            neighbors: [],
            bounds: capRect,
          });
        }
      }

      if (greenArcEl) {
        const arcRect = toLocalRect(greenArcEl.getBoundingClientRect(), originRect);
        heroShapeCenters["green-arc"] = {
          x: Math.min(gridRect.right - 20, arcRect.left + arcRect.width * 0.58),
          y: Math.min(gridRect.bottom - 20, arcRect.top + arcRect.height * 0.52),
        };
        const ledgeY = Math.min(
          gridRect.bottom - 14,
          arcRect.top + Math.min(18, arcRect.height * 0.14)
        );
        const spanLeft = Math.max(gridRect.left + 28, arcRect.left + arcRect.width * 0.4);
        const spanRight = Math.min(gridRect.right - 26, arcRect.right - 14);
        const archSpan = widestSafeSpan(
          spanLeft,
          spanRight,
          ledgeY,
          mascotClearHeight,
          protectedZones,
          8
        );
        if (archSpan && ledgeY - mascotClearHeight > gridRect.top + 8) {
          heroShapePlatforms.push({
            id: "hero-art-arch",
            kind: "hero-stage",
            xMin: archSpan[0],
            xMax: archSpan[1],
            y: ledgeY,
            surfaceTone: "orange",
            canSit: true,
            canPeek: true,
            peekMode: "top",
            neighbors: [],
            bounds: arcRect,
          });
        }
      }

      if (sparkEl) {
        const sparkRect = toLocalRect(sparkEl.getBoundingClientRect(), originRect);
        registerHeroShapeCenter("spark", sparkRect);
        const sparkY = sparkRect.top + sparkRect.height * 0.36;
        const sparkCenterX = Math.min(
          gridRect.right - 28,
          Math.max(gridRect.left + 28, sparkRect.left + sparkRect.width * 0.5)
        );
        if (
          sparkRect.width >= 24 &&
          sparkY <= gridRect.bottom - 10 &&
          sparkY - mascotClearHeight > gridRect.top + 8
        ) {
          heroShapePlatforms.push({
            id: "hero-art-spark",
            kind: "hero-stage",
            xMin: Math.max(gridRect.left + 26, sparkCenterX - 10),
            xMax: Math.min(gridRect.right - 26, sparkCenterX + 10),
            y: sparkY,
            surfaceTone: "orange",
            canSit: false,
            canPeek: false,
            neighbors: [],
            bounds: sparkRect,
          });
        }
      }

      if (limeArcEl) {
        const limeRect = toLocalRect(limeArcEl.getBoundingClientRect(), originRect);
        heroShapeCenters["lime-arc"] = {
          x: Math.max(gridRect.left + 24, limeRect.right - limeRect.width * 0.34),
          y: Math.min(gridRect.bottom - 20, limeRect.top + limeRect.height * 0.42),
        };
        const limeY = Math.min(
          gridRect.bottom - 12,
          limeRect.top + Math.min(28, limeRect.height * 0.16)
        );
        const limeLeft = Math.max(
          gridRect.left + 28,
          limeRect.left + limeRect.width * 0.44
        );
        const limeRight = Math.min(gridRect.right - 28, limeRect.right - 22);
        const limeSpan = widestSafeSpan(
          limeLeft,
          limeRight,
          limeY,
          mascotClearHeight,
          protectedZones,
          8
        );
        if (
          limeSpan &&
          limeY <= gridRect.bottom - 10 &&
          limeY - mascotClearHeight > gridRect.top + 8
        ) {
          heroShapePlatforms.push({
            id: "hero-art-lime-arc",
            kind: "hero-stage",
            xMin: limeSpan[0],
            xMax: limeSpan[1],
            y: limeY,
            surfaceTone: "orange",
            canSit: true,
            canPeek: false,
            neighbors: [],
            bounds: limeRect,
          });
        }
      }

      if (edgeDotEl) {
        const dotRect = toLocalRect(edgeDotEl.getBoundingClientRect(), originRect);
        registerHeroShapeCenter("edge-dot", dotRect);
        const dotY = dotRect.top + 4;
        const dotCx = dotRect.left + dotRect.width * 0.5;
        if (
          dotRect.width >= 24 &&
          dotCx >= gridRect.left + 28 &&
          dotCx <= gridRect.right - 28 &&
          dotY <= gridRect.bottom - 10 &&
          dotY - mascotClearHeight > gridRect.top + 8
        ) {
          heroShapePlatforms.push({
            id: "hero-art-dot",
            kind: "hero-stage",
            xMin: dotCx - 8,
            xMax: dotCx + 8,
            y: dotY,
            surfaceTone: "orange",
            canSit: false,
            canPeek: false,
            neighbors: [],
            bounds: dotRect,
          });
        }
      }

      if (edgeRingEl) {
        const edgeRingRect = toLocalRect(edgeRingEl.getBoundingClientRect(), originRect);
        // Aim cyber sparks at the visible bottom-left quadrant inside the artwork grid
        heroShapeCenters["edge-ring"] = {
          x: Math.min(
            gridRect.right - 28,
            Math.max(gridRect.left + 28, edgeRingRect.left + edgeRingRect.width * 0.34)
          ),
          y: Math.max(
            gridRect.top + 28,
            Math.min(gridRect.bottom - 28, edgeRingRect.top + edgeRingRect.height * 0.66)
          ),
        };
      }

      for (let i = 0; i < heroShapePlatforms.length; i++) {
        for (let j = 0; j < heroShapePlatforms.length; j++) {
          if (i === j) continue;
          heroShapePlatforms[i].neighbors.push(heroShapePlatforms[j].id);
        }
        platforms.push(heroShapePlatforms[i]);
      }
    }
  }

  // 3. Product Pillar Tool Cards (`[data-mascot-zone="pillar-card"]`) — inside each card's artwork stage
  if (tier !== "mobile") {
    const pillarEls = Array.from(
      container.querySelectorAll<HTMLElement>('[data-mascot-zone="pillar-card"]')
    );
    const pillarPlatforms: MascotPlatform[] = [];

    pillarEls.forEach((cardEl, index) => {
      const cardRect = toLocalRect(cardEl.getBoundingClientRect(), originRect);
      const artEl = cardEl.firstElementChild as HTMLElement | null;
      const artRect = artEl
        ? toLocalRect(artEl.getBoundingClientRect(), originRect)
        : cardRect;

      // Place Student mascot cleanly inside the card on the artwork stage floor (above audience/h2/p text)
      const surfaceY = artRect.bottom - 4;
      const xMin = artRect.left + 28;
      const xMax = artRect.right - 28;
      if (xMax - xMin >= 40) {
        const platform: MascotPlatform = {
          id: `pillar-card-${index}`,
          kind: "pillar-card",
          xMin,
          xMax,
          y: surfaceY,
          surfaceTone: "theme",
          canSit: false,
          canPeek: false,
          neighbors: [],
          bounds: artRect,
        };
        platforms.push(platform);
        pillarPlatforms.push(platform);
      }
    });

    // Connect ONLY immediately adjacent horizontal ProductPillar cards on the same row
    // so the Student (a regular human) travels step-by-step card by card, never super-jumping.
    for (let i = 0; i < pillarPlatforms.length; i++) {
      const a = pillarPlatforms[i];
      let nearestRight: MascotPlatform | null = null;
      let nearestRightGap = Infinity;

      for (let j = 0; j < pillarPlatforms.length; j++) {
        if (i === j) continue;
        const b = pillarPlatforms[j];
        if (Math.abs(b.y - a.y) > 32) continue;
        const gap = b.bounds.left - a.bounds.right;
        if (gap >= -8 && gap < 120 && gap < nearestRightGap) {
          nearestRightGap = gap;
          nearestRight = b;
        }
      }

      if (nearestRight) {
        if (!a.neighbors.includes(nearestRight.id)) {
          a.neighbors.push(nearestRight.id);
        }
        if (!nearestRight.neighbors.includes(a.id)) {
          nearestRight.neighbors.push(a.id);
        }
      }
    }
  }

  // 4. "Pick a toolkit for what you're doing" (`#toolkits`) Full-Section Roaming for Default Otter
  const toolkitsSection = container.querySelector<HTMLElement>(
    '[data-mascot-zone="toolkits-section"]'
  );
  if (toolkitsSection) {
    const sectionRect = toLocalRect(toolkitsSection.getBoundingClientRect(), originRect);
    const titleEl = toolkitsSection.querySelector("#audiences-title");
    const subtitleEl = toolkitsSection.querySelector("p");
    registerTightProtected(titleEl, 8);
    registerTightProtected(subtitleEl, 8);

    const titleRect = measureTightTextRect(titleEl, originRect, "first");
    const subRect = measureTightTextRect(subtitleEl, originRect, "union");

    const toolkitEls = Array.from(
      toolkitsSection.querySelectorAll<HTMLElement>('[data-mascot-zone="toolkit-card"]')
    );
    const toolkitRects = toolkitEls.map((el) =>
      toLocalRect(el.getBoundingClientRect(), originRect)
    );
    const firstToolkitTop =
      toolkitRects.length > 0 ? Math.min(...toolkitRects.map((r) => r.top)) : 0;
    const gridLeft =
      toolkitRects.length > 0
        ? Math.min(...toolkitRects.map((r) => r.left))
        : sectionRect.left;
    const gridRight =
      toolkitRects.length > 0
        ? Math.max(...toolkitRects.map((r) => r.right))
        : sectionRect.right;
    const gridBottom =
      toolkitRects.length > 0
        ? Math.max(...toolkitRects.map((r) => r.bottom))
        : sectionRect.bottom;

    const toolkitPlatforms: MascotPlatform[] = [];

    // 4a. Title Letter Ledge ("Pick a toolkit for what you're doing")
    if (
      titleEl &&
      titleRect &&
      titleRect.width >= 48 &&
      titleRect.top - sectionRect.top >= 16
    ) {
      const titleTerrain = measureLetterTerrain(titleEl, originRect, titleRect);
      const titlePlatform: MascotPlatform = {
        id: "toolkit-title-ledge",
        kind: "toolkit-header",
        xMin: titleRect.left + 8,
        xMax: Math.max(titleRect.left + 32, titleRect.right - 8),
        y: titleTerrain[0]?.topY ?? titleRect.top + 2,
        terrain: titleTerrain,
        surfaceTone: "theme",
        canSit: false,
        canPeek: false,
        neighbors: [],
        bounds: titleRect,
      };
      platforms.push(titlePlatform);
      toolkitPlatforms.push(titlePlatform);
    }

    // 4b. Open Header Right-Side Ledge (beside title & subtitle, above cards)
    const headerRight = Math.max(titleRect?.right ?? 0, subRect?.right ?? 0);
    if (headerRight > 0 && gridRight - (headerRight + 26) >= 48 && firstToolkitTop > 0) {
      const sideY = Math.max(
        sectionRect.top + 36,
        Math.min(firstToolkitTop - 6, subRect?.bottom ?? firstToolkitTop - 12)
      );
      const sideSpan = widestSafeSpan(
        headerRight + 26,
        gridRight - 22,
        sideY,
        mascotClearHeight,
        protectedZones,
        12
      );
      if (sideSpan) {
        const sidePlatform: MascotPlatform = {
          id: "toolkit-header-side",
          kind: "toolkit-header",
          xMin: sideSpan[0],
          xMax: sideSpan[1],
          y: sideY,
          surfaceTone: "theme",
          canSit: false,
          canPeek: false,
          neighbors: [],
          bounds: {
            left: sideSpan[0],
            top: sideY - 36,
            right: sideSpan[1],
            bottom: sideY,
            width: sideSpan[1] - sideSpan[0],
            height: 36,
          },
        };
        platforms.push(sidePlatform);
        toolkitPlatforms.push(sidePlatform);
      }
    }

    // 4c. Top Edge of Toolkit Cards
    toolkitRects.forEach((cardRect, index) => {
      if (Math.abs(cardRect.top - firstToolkitTop) > 24) return;
      const surfaceY = cardRect.top + 2;
      const safeSpan = widestSafeSpan(
        cardRect.left + 18,
        cardRect.right - 18,
        surfaceY,
        mascotClearHeight,
        protectedZones,
        10
      );
      if (safeSpan) {
        const platform: MascotPlatform = {
          id: `toolkit-card-${index}`,
          kind: "toolkit-card",
          xMin: safeSpan[0],
          xMax: safeSpan[1],
          y: surfaceY,
          surfaceTone: "theme",
          canSit: true,
          canPeek: true,
          peekMode: "top",
          neighbors: [],
          bounds: cardRect,
        };
        platforms.push(platform);
        toolkitPlatforms.push(platform);
      }
    });

    // 4d. Full-Width Bottom Floor Below the Toolkit Cards
    const bottomPad = sectionRect.bottom - gridBottom;
    if (bottomPad >= 32 && gridRight - gridLeft >= 64) {
      const floorY = Math.min(
        sectionRect.bottom - 4,
        gridBottom + Math.max(36, bottomPad * 0.84)
      );
      const floorPlatform: MascotPlatform = {
        id: "toolkit-bottom-floor",
        kind: "toolkit-floor",
        xMin: gridLeft + 18,
        xMax: gridRight - 18,
        y: floorY,
        surfaceTone: "theme",
        canSit: false,
        canPeek: false,
        neighbors: [],
        bounds: {
          left: gridLeft,
          top: gridBottom,
          right: gridRight,
          bottom: sectionRect.bottom,
          width: gridRight - gridLeft,
          height: sectionRect.bottom - gridBottom,
        },
      };
      platforms.push(floorPlatform);
      toolkitPlatforms.push(floorPlatform);
    }

    // Connect all Toolkit section platforms so the Default Otter can roam anywhere in `#toolkits`
    for (let i = 0; i < toolkitPlatforms.length; i++) {
      for (let j = 0; j < toolkitPlatforms.length; j++) {
        if (i === j) continue;
        toolkitPlatforms[i].neighbors.push(toolkitPlatforms[j].id);
      }
    }
  }

  // 5. `All Tools` (`#tools`) Dark Directory Section Runways for Cursor-Chasing Mascot
  let toolsSectionBounds: RectBounds | null = null;
  const toolsSection = container.querySelector<HTMLElement>(
    '[data-mascot-zone="tools-section"]'
  );
  if (toolsSection) {
    const sectionRect = toLocalRect(toolsSection.getBoundingClientRect(), originRect);
    toolsSectionBounds = sectionRect;

    const headingEl = toolsSection.querySelector<HTMLElement>(
      '[data-mascot-zone="tools-heading"]'
    );
    const gridEl = toolsSection.querySelector<HTMLElement>(
      '[data-mascot-zone="tools-grid"]'
    );

    if (gridEl) {
      const gridRect = toLocalRect(gridEl.getBoundingClientRect(), originRect);
      const h2Tight = measureTightTextRect(
        headingEl?.querySelector("h2") ?? null,
        originRect
      );
      const pTight = measureTightTextRect(
        headingEl?.querySelector("p") ?? null,
        originRect
      );
      const headingRight = Math.max(
        gridRect.left,
        h2Tight?.right ?? 0,
        pTight?.right ?? 0
      );

      // Upper runway right on top of the category cards grid, clear of the "All Tools" title & subtitle
      const topXMin = Math.max(gridRect.left + 22, headingRight + 26);
      const topXMax = gridRect.right - 22;
      if (topXMax - topXMin >= 56) {
        platforms.push({
          id: "tools-top-runway",
          kind: "tools-top",
          xMin: topXMin,
          xMax: topXMax,
          y: gridRect.top + 2,
          surfaceTone: "dark",
          canSit: true,
          canPeek: true,
          peekMode: "top",
          neighbors: [],
          bounds: gridRect,
        });
      }

      // Full-width bottom floor inside `#tools`'s dark bottom padding (reachable across 100% of grid width!)
      const bottomPad = sectionRect.bottom - gridRect.bottom;
      if (bottomPad >= 34) {
        const floorY = Math.min(
          sectionRect.bottom - 6,
          gridRect.bottom + Math.max(36, bottomPad * 0.82)
        );
        const floorXMin = gridRect.left + 22;
        const floorXMax = gridRect.right - 22;
        if (floorXMax - floorXMin >= 48) {
          platforms.push({
            id: "tools-bottom-runway",
            kind: "tools-bottom",
            xMin: floorXMin,
            xMax: floorXMax,
            y: floorY,
            surfaceTone: "dark",
            canSit: false,
            canPeek: false,
            neighbors: [],
            bounds: sectionRect,
          });
        }
      }
    }
  }

  // 6. "Less in your way. More in your flow." (`#principles`) Icon Sockets for Disguised Emerald Robot
  const principlesSection = container.querySelector<HTMLElement>(
    '[data-mascot-zone="principles-section"]'
  );
  if (principlesSection) {
    const iconEls = Array.from(
      principlesSection.querySelectorAll<HTMLElement>("[data-mascot-icon]")
    );
    iconEls.forEach((iconEl, index) => {
      const iRect = toLocalRect(iconEl.getBoundingClientRect(), originRect);
      if (iRect.width > 12 && iRect.height > 12) {
        const cx = iRect.left + iRect.width * 0.5;
        const cy = iRect.top + iRect.height * 0.5;
        platforms.push({
          id: `principles-icon-${index}`,
          kind: "principles-zone",
          xMin: cx,
          xMax: cx,
          y: cy,
          surfaceTone: "theme",
          canSit: false,
          canPeek: false,
          neighbors: [],
          bounds: iRect,
        });
      }
    });
  }

  return {
    width: originRect.width,
    height: originRect.height,
    tier,
    platforms,
    protectedZones,
    toolsSectionBounds,
    doodleZoneBounds,
    heroShapeCenters,
    ctaHovered: flags.ctaHovered,
    searchActive: flags.searchActive,
    searchTyping: flags.searchTyping,
    fileDragging: flags.fileDragging,
  };
}
