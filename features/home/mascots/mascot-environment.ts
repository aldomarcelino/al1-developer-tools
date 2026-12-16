import type {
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
      const ringEl = heroArt.querySelector<HTMLElement>('[data-mascot-shape="ring"]');
      const capsuleEl = heroArt.querySelector<HTMLElement>(
        '[data-mascot-shape="capsule"]'
      );

      if (ringEl) {
        const ringRect = toLocalRect(ringEl.getBoundingClientRect(), originRect);
        const ringY = ringRect.top + ringRect.height * 0.82;
        const ringCenterX = ringRect.left + ringRect.width * 0.46;
        if (ringRect.width > 40 && ringY - mascotClearHeight > gridRect.top + 4) {
          platforms.push({
            id: "hero-art-ring",
            kind: "hero-stage",
            xMin: Math.max(gridRect.left + 26, ringCenterX - 18),
            xMax: Math.min(gridRect.right - 26, ringCenterX + 18),
            y: ringY,
            surfaceTone: "orange",
            canSit: true,
            canPeek: false,
            neighbors: capsuleEl ? ["hero-art-capsule"] : [],
            bounds: ringRect,
          });
        }
      }

      if (capsuleEl) {
        const capRect = toLocalRect(capsuleEl.getBoundingClientRect(), originRect);
        const capY = capRect.top + capRect.height * 0.3;
        const capCenterX = capRect.left + capRect.width * 0.48;
        if (capRect.width > 40 && capY - mascotClearHeight > gridRect.top + 4) {
          platforms.push({
            id: "hero-art-capsule",
            kind: "hero-stage",
            xMin: Math.max(gridRect.left + 32, capCenterX - 20),
            xMax: Math.min(gridRect.right - 32, capCenterX + 20),
            y: capY,
            surfaceTone: "orange",
            canSit: true,
            canPeek: false,
            neighbors: ringEl ? ["hero-art-ring"] : [],
            bounds: capRect,
          });
        }
      }

      const greenArc = heroArt.querySelector<HTMLElement>(
        '[data-mascot-shape="green-arc"]'
      );
      if (greenArc) {
        const arcRect = toLocalRect(greenArc.getBoundingClientRect(), originRect);
        const ledgeY = arcRect.top + Math.min(18, arcRect.height * 0.16);
        const spanLeft = Math.max(gridRect.left + 28, arcRect.left + 18);
        const spanRight = Math.min(gridRect.right - 24, arcRect.right - 14);
        const archSpan = widestSafeSpan(
          spanLeft,
          spanRight,
          ledgeY,
          mascotClearHeight,
          protectedZones,
          8
        );
        if (archSpan && ledgeY - mascotClearHeight > gridRect.top + 8) {
          platforms.push({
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

  // 4. "Pick a toolkit for what you're doing" (`#toolkits`) Cards for The Owl
  const toolkitsSection = container.querySelector<HTMLElement>(
    '[data-mascot-zone="toolkits-section"]'
  );
  if (toolkitsSection) {
    registerTightProtected(toolkitsSection.querySelector("#audiences-title"), 8);
    registerTightProtected(toolkitsSection.querySelector("p"), 8);

    const toolkitEls = Array.from(
      toolkitsSection.querySelectorAll<HTMLElement>('[data-mascot-zone="toolkit-card"]')
    );
    const toolkitRects = toolkitEls.map((el) =>
      toLocalRect(el.getBoundingClientRect(), originRect)
    );
    const firstToolkitTop =
      toolkitRects.length > 0 ? Math.min(...toolkitRects.map((r) => r.top)) : 0;
    const toolkitPlatforms: MascotPlatform[] = [];

    toolkitRects.forEach((cardRect, index) => {
      if (Math.abs(cardRect.top - firstToolkitTop) > 24) return;
      const surfaceY = cardRect.top + 2;
      const safeSpan = widestSafeSpan(
        cardRect.left + 32,
        cardRect.right - 32,
        surfaceY,
        mascotClearHeight,
        protectedZones,
        12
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

    // Connect all Toolkit cards within the section so the Owl can roam far across all 4 cards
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
    ctaHovered: flags.ctaHovered,
    searchActive: flags.searchActive,
    searchTyping: flags.searchTyping,
    fileDragging: flags.fileDragging,
  };
}
