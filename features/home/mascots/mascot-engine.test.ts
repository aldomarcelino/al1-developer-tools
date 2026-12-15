import assert from "node:assert/strict";
import test from "node:test";
import { MascotBehaviorEngine } from "./mascot-behavior-engine.ts";
import { MASCOT_PERSONALITIES, TIER_SCALE } from "./mascot-config.ts";
import {
  isInterruptible,
  isRestingState,
  pickNextNaturalState,
  tickAutonomousBlink,
} from "./mascot-state-machine.ts";
import type { MascotEnvironmentSnapshot, MascotPlatform } from "./types.ts";

function makePlatform(
  overrides: Partial<MascotPlatform> & { id: string }
): MascotPlatform {
  return {
    id: overrides.id,
    kind: overrides.kind ?? "pillar-card",
    xMin: overrides.xMin ?? 40,
    xMax: overrides.xMax ?? 240,
    y: overrides.y ?? 500,
    terrain: overrides.terrain,
    surfaceTone: overrides.surfaceTone ?? "theme",
    coordinateSpace: overrides.coordinateSpace ?? "home",
    canSit: overrides.canSit ?? true,
    canPeek: overrides.canPeek ?? true,
    peekMode: overrides.peekMode,
    neighbors: overrides.neighbors ?? [],
    bounds: overrides.bounds ?? {
      left: 20,
      top: 500,
      right: 260,
      bottom: 680,
      width: 240,
      height: 180,
    },
  };
}

function makeEnv(tier: "desktop" | "tablet" | "mobile"): MascotEnvironmentSnapshot {
  const basePlatforms: MascotPlatform[] = [
    makePlatform({
      id: "hero-title-line-1",
      kind: "hero-title-1",
      xMin: 72,
      xMax: 420,
      y: 152,
      canSit: false,
      canPeek: false,
      neighbors: ["hero-title-line-2"],
      terrain: [
        { xMin: 72, xMax: 120, topY: 144, bottomY: 204, isGap: false, canHang: true },
        { xMin: 120, xMax: 185, topY: 158, bottomY: 204, isGap: false, canHang: true },
        { xMin: 185, xMax: 225, topY: 146, bottomY: 204, isGap: false, canHang: true },
        { xMin: 225, xMax: 255, topY: 162, bottomY: 204, isGap: true, canHang: false },
        { xMin: 255, xMax: 300, topY: 142, bottomY: 204, isGap: false, canHang: true },
        { xMin: 300, xMax: 375, topY: 159, bottomY: 204, isGap: false, canHang: true },
        { xMin: 375, xMax: 420, topY: 145, bottomY: 204, isGap: false, canHang: true },
      ],
    }),
    makePlatform({
      id: "hero-title-line-2",
      kind: "hero-title-2",
      xMin: 72,
      xMax: 390,
      y: 236,
      canSit: false,
      canPeek: false,
      neighbors: ["hero-title-line-1", "hero-desc-ledge"],
      terrain: [
        { xMin: 72, xMax: 130, topY: 228, bottomY: 288, isGap: false, canHang: true },
        { xMin: 130, xMax: 215, topY: 241, bottomY: 288, isGap: false, canHang: true },
        { xMin: 215, xMax: 255, topY: 229, bottomY: 288, isGap: false, canHang: true },
        { xMin: 255, xMax: 390, topY: 239, bottomY: 288, isGap: false, canHang: true },
      ],
    }),
    makePlatform({
      id: "hero-desc-ledge",
      kind: "hero-desc",
      xMin: 74,
      xMax: 494,
      y: 328,
      canSit: false,
      canPeek: false,
      neighbors: ["hero-title-line-2", "hero-cta-button"],
    }),
    makePlatform({
      id: "hero-cta-button",
      kind: "cta-edge",
      xMin: 138,
      xMax: 262,
      y: 408,
      canSit: false,
      canPeek: false,
      neighbors: ["hero-desc-ledge"],
    }),
    makePlatform({
      id: "toolkit-card-0",
      kind: "toolkit-card",
      xMin: 60,
      xMax: 270,
      y: 1120,
      neighbors: ["toolkit-card-1"],
      bounds: {
        left: 30,
        top: 1118,
        right: 300,
        bottom: 1420,
        width: 270,
        height: 302,
      },
    }),
    makePlatform({
      id: "toolkit-card-3",
      kind: "toolkit-card",
      xMin: 960,
      xMax: 1190,
      y: 1120,
      neighbors: ["toolkit-card-2"],
      bounds: {
        left: 930,
        top: 1118,
        right: 1220,
        bottom: 1420,
        width: 290,
        height: 302,
      },
    }),
    makePlatform({
      id: "tools-top-runway",
      kind: "tools-top",
      xMin: 380,
      xMax: 1180,
      y: 1620,
      surfaceTone: "dark",
      neighbors: ["tools-bottom-runway"],
    }),
    makePlatform({
      id: "tools-bottom-runway",
      kind: "tools-bottom",
      xMin: 80,
      xMax: 1180,
      y: 1920,
      surfaceTone: "dark",
      canSit: false,
      canPeek: false,
      neighbors: ["tools-top-runway"],
    }),
    makePlatform({
      id: "footer-brand-ledge",
      kind: "footer-brand",
      xMin: 64,
      xMax: 390,
      y: 40,
      surfaceTone: "orange",
      coordinateSpace: "footer",
      canSit: true,
      canPeek: false,
      neighbors: ["footer-links-ledge"],
    }),
    makePlatform({
      id: "footer-links-ledge",
      kind: "footer-links",
      xMin: 440,
      xMax: 610,
      y: 40,
      surfaceTone: "orange",
      coordinateSpace: "footer",
      canSit: true,
      canPeek: false,
      neighbors: ["footer-brand-ledge"],
    }),
  ];

  if (tier !== "mobile") {
    basePlatforms.push(
      makePlatform({
        id: "hero-art-floor",
        kind: "hero-stage",
        xMin: 720,
        xMax: 1120,
        y: 520,
        surfaceTone: "orange",
        canSit: false,
        canPeek: false,
      }),
      makePlatform({
        id: "pillar-card-0",
        kind: "pillar-card",
        xMin: 60,
        xMax: 280,
        y: 620,
        neighbors: ["pillar-card-1"],
        bounds: {
          left: 30,
          top: 618,
          right: 310,
          bottom: 920,
          width: 280,
          height: 302,
        },
      }),
      makePlatform({
        id: "pillar-card-1",
        kind: "pillar-card",
        xMin: 356,
        xMax: 576,
        y: 620,
        neighbors: ["pillar-card-0"],
        bounds: {
          left: 326,
          top: 618,
          right: 606,
          bottom: 920,
          width: 280,
          height: 302,
        },
      })
    );
  }

  return {
    width: tier === "desktop" ? 1280 : tier === "tablet" ? 820 : 390,
    height: 2400,
    tier,
    platforms: basePlatforms,
    protectedZones: [],
    toolsSectionBounds: {
      left: 0,
      top: 1500,
      right: 1280,
      bottom: 1960,
      width: 1280,
      height: 460,
    },
    doodleZoneBounds:
      tier !== "mobile"
        ? {
            left: 660,
            top: 80,
            right: 1220,
            bottom: 520,
            width: 560,
            height: 440,
          }
        : null,
    ctaHovered: false,
    searchActive: false,
    searchTyping: false,
    fileDragging: false,
  };
}

test("spawns responsive mascot slots across desktop, tablet, and mobile including Hacker and Chef", () => {
  const engine = new MascotBehaviorEngine();

  engine.syncEnvironment(makeEnv("desktop"));
  assert.deepEqual(
    engine.getActors().map((a) => [a.instanceId, a.characterId, a.coordinateSpace]),
    [
      ["hero-climber", "emerald-athlete", "home"],
      ["hero-stage", "pink-artist", "home"],
      ["pillar-explorer", "lime-thinker", "home"],
      ["toolkit-hacker", "black-hacker", "home"],
      ["tools-chaser", "orange-gamer", "home"],
      ["footer-chef", "chef", "footer"],
    ]
  );

  // Hacker prefers rightmost toolkit card (`For Developers` on desktop)
  const hacker = engine.getActors().find((a) => a.instanceId === "toolkit-hacker")!;
  assert.equal(hacker.platformId, "toolkit-card-3");

  engine.syncEnvironment(makeEnv("tablet"));
  assert.deepEqual(
    engine.getActors().map((a) => a.instanceId),
    ["hero-climber", "pillar-explorer", "toolkit-hacker", "tools-chaser", "footer-chef"]
  );

  engine.syncEnvironment(makeEnv("mobile"));
  assert.deepEqual(
    engine.getActors().map((a) => a.instanceId),
    ["hero-climber", "toolkit-hacker", "tools-chaser", "footer-chef"]
  );
});

test("hero-climber steps across uneven letter heights, hangs ONLY on upward jumps, pulls up cleanly, and parkours through CTA & back up", () => {
  const engine = new MascotBehaviorEngine();
  const env = makeEnv("desktop");
  engine.syncEnvironment(env);

  const climber = engine.getActors().find((a) => a.instanceId === "hero-climber")!;
  assert.equal(String(climber.platformId), "hero-title-line-1");
  const slotScale = TIER_SCALE[env.tier] * climber.scaleMultiplier;
  const visualTopY = (state: string, y: number) =>
    y -
    (state === "hanging"
      ? MASCOT_PERSONALITIES[climber.characterId].hangGripY
      : MASCOT_PERSONALITIES[climber.characterId].footY) *
      slotScale;

  const visitedOrder: string[] = [climber.platformId];
  const visitedStates = new Set<string>();
  const hangActions = new Set<string>();
  const hangPlatforms = new Set<string>();
  const line1RunningYs = new Set<number>();
  let sawJumpUpToLine1 = false;
  let maxHangTransitionPopPx = 0;

  for (let i = 0; i < 600; i++) {
    const prevPlatform = climber.platformId;
    const prevState = climber.animation;
    const prevTopY = visualTopY(prevState, climber.y);
    engine.step(40, env);
    visitedStates.add(climber.animation);

    if (
      (prevState === "jumping" && climber.animation === "hanging") ||
      (prevState === "hanging" && climber.animation === "climbing")
    ) {
      const nextTopY = visualTopY(climber.animation, climber.y);
      maxHangTransitionPopPx = Math.max(
        maxHangTransitionPopPx,
        Math.abs(nextTopY - prevTopY)
      );
    }

    if (climber.animation === "hanging" && climber.hang) {
      hangActions.add(climber.hang.nextAction);
      hangPlatforms.add(climber.platformId);
    }
    if (climber.platformId === "hero-title-line-1" && climber.animation === "running") {
      line1RunningYs.add(Math.round(climber.y));
    }
    if (visitedOrder[visitedOrder.length - 1] !== climber.platformId) {
      visitedOrder.push(climber.platformId);
    }
    if (
      prevPlatform === "hero-title-line-2" &&
      climber.animation === "jumping" &&
      climber.jump?.targetPlatformId === "hero-title-line-1"
    ) {
      sawJumpUpToLine1 = true;
    }
  }

  assert.ok(line1RunningYs.size >= 4, "follows uneven glyph Y variation");
  assert.ok(visitedStates.has("hanging"), "enters hanging state on upward climbs");
  assert.deepEqual(Array.from(hangActions), ["pull-up"]);
  assert.ok(
    hangPlatforms.has("hero-title-line-2") && hangPlatforms.has("hero-title-line-1")
  );
  assert.ok(visitedStates.has("climbing"), "enters climbing pull-up state");
  assert.ok(
    maxHangTransitionPopPx < 8,
    `expected smooth visual continuity at seams, got ${maxHangTransitionPopPx.toFixed(2)}px`
  );
  assert.ok(visitedOrder.includes("hero-cta-button"), "visits Browse All Tools button");
  assert.ok(sawJumpUpToLine1, "leaps back up from line 2 to line 1");
});

test("tools-chaser sprints to follow cursor inside All Tools and switches runways", () => {
  const engine = new MascotBehaviorEngine();
  const env = makeEnv("desktop");
  engine.syncEnvironment(env);

  const chaser = engine.getActors().find((a) => a.instanceId === "tools-chaser")!;
  assert.equal(chaser.platformId, "tools-top-runway");
  const startX = chaser.x;

  engine.setPointer(1080, 1610, true);
  for (let i = 0; i < 15; i++) engine.step(40, env);
  assert.equal(String(chaser.animation), "running");
  assert.ok(chaser.x > startX + 40);

  for (let i = 0; i < 120; i++) engine.step(40, env);
  assert.ok(Math.abs(chaser.x - 1080) <= 16);
  assert.ok(chaser.animation === "looking" || chaser.animation === "waving");

  chaser.reactionCooldownMs = 0;
  engine.setPointer(140, 1905, true);
  engine.step(40, env);
  assert.equal(chaser.animation, "jumping");
  assert.equal(chaser.jump?.targetPlatformId, "tools-bottom-runway");
});

test("autonomous blinking and rest transitions stay calm", () => {
  const engine = new MascotBehaviorEngine();
  const env = makeEnv("desktop");
  engine.syncEnvironment(env);
  const stage = engine.getActors().find((a) => a.instanceId === "hero-stage")!;

  stage.blinkTimerMs = 10;
  tickAutonomousBlink(stage, 16);
  assert.equal(stage.animation, "blinking");
  assert.ok(isRestingState(stage.animation));
  assert.ok(isInterruptible(stage.animation));

  tickAutonomousBlink(stage, 200);
  assert.equal(stage.animation, "idle");

  stage.animation = "celebrating";
  const heroArtPlatform = env.platforms.find((p) => p.id === "hero-art-floor")!;
  const next = pickNextNaturalState(stage, heroArtPlatform, "desktop");
  assert.equal(next.state, "idle");
});

test("all 6 mascots cycle autonomous personality activities without repeats and react uniquely on click", () => {
  const engine = new MascotBehaviorEngine();
  const env = makeEnv("desktop");
  engine.syncEnvironment(env);

  const actors = engine.getActors();
  assert.deepEqual(
    actors.map((a) => [a.characterId, a.activity]),
    [
      ["emerald-athlete", "athlete-stretch"],
      ["pink-artist", "artist-paint"],
      ["lime-thinker", "thinker-read"],
      ["black-hacker", "hacker-laptop"],
      ["orange-gamer", "gamer-focus"],
      ["chef", "chef-prep"],
    ]
  );

  const activitiesById = new Map<string, Set<string>>();
  for (const a of actors) activitiesById.set(a.characterId, new Set([a.activity]));

  let sawNoConsecutiveRepeat = true;
  let maxDoodlesObserved = 0;

  for (let i = 0; i < 650; i++) {
    const prevAct = new Map(actors.map((a) => [a.instanceId, a.activity]));
    engine.step(40, env);
    maxDoodlesObserved = Math.max(maxDoodlesObserved, engine.getDoodles().length);

    for (const a of actors) {
      activitiesById.get(a.characterId)!.add(a.activity);
      if (a.activity !== prevAct.get(a.instanceId) && a.lastActivity === a.activity) {
        sawNoConsecutiveRepeat = false;
      }
    }
  }

  assert.ok(sawNoConsecutiveRepeat, "never repeats exact same activity back-to-back");
  assert.ok(maxDoodlesObserved <= 3, "caps Hero artist doodles to <= 3 shapes");

  for (const [id, set] of activitiesById.entries()) {
    assert.ok(
      set.size >= 3,
      `expected ${id} to cycle >= 3 activities, got ${Array.from(set).join(",")}`
    );
  }

  // Unique click reactions for Hacker and Chef too
  const hacker = actors.find((a) => a.instanceId === "toolkit-hacker")!;
  engine.triggerClickReaction("toolkit-hacker", env);
  assert.equal(hacker.activity, "hacker-cube");
  assert.equal(hacker.animation, "celebrating");

  const chef = actors.find((a) => a.instanceId === "footer-chef")!;
  engine.triggerClickReaction("footer-chef", env);
  assert.ok(chef.activity === "chef-serve" || chef.activity === "chef-celebrate");
  assert.equal(chef.animation, "celebrating");
});
