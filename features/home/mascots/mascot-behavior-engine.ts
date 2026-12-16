import {
  ACTIVE_SLOTS_BY_TIER,
  MASCOT_PERSONALITIES,
  MASCOT_SLOTS,
  TIER_SCALE,
  randomBetween,
} from "./mascot-config.ts";
import { samplePlatformTerrain } from "./mascot-environment.ts";
import {
  defaultActivityFor,
  isInterruptible,
  isRestingState,
  pickNextNaturalState,
  pickPersonalityActivity,
  tickAutonomousBlink,
  transitionToState,
} from "./mascot-state-machine.ts";
import type {
  ArtistDoodle,
  HeroShapeId,
  MascotActivityId,
  MascotActorState,
  MascotEnvironmentSnapshot,
  MascotInstanceId,
  MascotPlatform,
  MascotSlotConfig,
  ShapeHackState,
} from "./types.ts";

const HERO_PLATFORM_TO_SHAPE: Record<string, HeroShapeId> = {
  "hero-art-ring": "ring",
  "hero-art-capsule": "capsule",
  "hero-art-arch": "green-arc",
  "hero-art-spark": "spark",
  "hero-art-lime-arc": "lime-arc",
  "hero-art-dot": "edge-dot",
};

const HERO_SHAPE_TO_PLATFORM: Partial<Record<HeroShapeId, string>> = {
  ring: "hero-art-ring",
  capsule: "hero-art-capsule",
  "green-arc": "hero-art-arch",
  spark: "hero-art-spark",
  "lime-arc": "hero-art-lime-arc",
  "edge-dot": "hero-art-dot",
};

const ALL_HERO_SHAPES: readonly HeroShapeId[] = [
  "capsule",
  "green-arc",
  "spark",
  "lime-arc",
  "edge-dot",
  "edge-ring",
  "ring",
];

function createInitialHeroShapeStates(): Record<HeroShapeId, ShapeHackState> {
  return {
    ring: "idle",
    capsule: "idle",
    "green-arc": "idle",
    spark: "idle",
    "lime-arc": "idle",
    "edge-dot": "idle",
    "edge-ring": "idle",
  };
}

function clamp(value: number, min: number, max: number): number {
  if (max < min) return (min + max) * 0.5;
  return Math.min(max, Math.max(min, value));
}

function chooseInitialPlatform(
  slot: MascotSlotConfig,
  platforms: readonly MascotPlatform[],
  usedPlatformIds: Set<string>
): MascotPlatform | undefined {
  for (const kind of slot.preferredZones) {
    const candidates = platforms.filter(
      (p) => p.kind === kind && !usedPlatformIds.has(p.id)
    );
    if (candidates.length > 0) {
      if (slot.instanceId === "hero-stage") {
        return candidates.find((p) => p.id === "hero-art-ring") ?? candidates[0];
      }
      // Spawn The Owl on the rightmost toolkit card (`For Developers` on desktop)
      if (slot.instanceId === "toolkit-hacker") {
        return candidates[candidates.length - 1];
      }
      return candidates[0];
    }
  }
  // Fallback for preferred zones even if shared, before completely unrelated zones
  for (const kind of slot.preferredZones) {
    const shared = platforms.find((p) => p.kind === kind);
    if (shared) return shared;
  }
  return undefined;
}

const MOVING_ACTIVITY_BY_CHAR: Record<MascotActorState["characterId"], MascotActivityId> =
  {
    "emerald-athlete": "jobseeker-hustle",
    "orange-gamer": "creator-vlog",
    "default-otter": "otter-walk",
    "lime-thinker": "thinker-ponder",
    "black-hacker": "hacker-idle",
    "emerald-robot": "robot-hop",
  };

export class MascotBehaviorEngine {
  private actors = new Map<MascotInstanceId, MascotActorState>();
  private doodles: ArtistDoodle[] = [];
  private heroShapeStates: Record<HeroShapeId, ShapeHackState> =
    createInitialHeroShapeStates();
  private heroHackTarget: HeroShapeId | null = null;
  private heroRestoreSnapDone = false;
  private vacantPrincipleIconIndex: number | null = null;
  private uploadCueActive = false;
  private pointer: {
    x: number;
    y: number;
    active: boolean;
    idleMs: number;
  } = {
    x: 0,
    y: 0,
    active: false,
    idleMs: 0,
  };
  private prevCtaHovered = false;

  public getActors(): MascotActorState[] {
    return Array.from(this.actors.values());
  }

  public getDoodles(): readonly ArtistDoodle[] {
    return this.doodles;
  }

  public getHeroShapeStates(): Readonly<Record<HeroShapeId, ShapeHackState>> {
    return this.heroShapeStates;
  }

  private resetHeroShapes(): void {
    for (const shapeId of ALL_HERO_SHAPES) {
      this.heroShapeStates[shapeId] = "idle";
    }
    this.heroHackTarget = null;
    this.heroRestoreSnapDone = false;
  }

  public getVacantPrincipleIconIndex(): number | null {
    return this.vacantPrincipleIconIndex;
  }

  public isUploadCueActive(): boolean {
    return this.uploadCueActive;
  }

  public setPointer(x: number, y: number, active: boolean): void {
    const moved = Math.hypot(x - this.pointer.x, y - this.pointer.y) > 2;
    this.pointer.x = x;
    this.pointer.y = y;
    this.pointer.active = active;
    if (active && moved) {
      this.pointer.idleMs = 0;
    } else if (!active) {
      this.pointer.idleMs = 0;
    }
  }

  /**
   * Synchronizes active mascot slots and platform coordinates when layout or breakpoint changes.
   */
  public syncEnvironment(env: MascotEnvironmentSnapshot): void {
    if (env.platforms.length === 0) {
      this.actors.clear();
      return;
    }

    const desiredIds = ACTIVE_SLOTS_BY_TIER[env.tier];
    const desiredSet = new Set<MascotInstanceId>(desiredIds);

    for (const existingId of Array.from(this.actors.keys())) {
      if (!desiredSet.has(existingId)) {
        this.actors.delete(existingId);
      }
    }

    const usedPlatforms = new Set<string>();
    for (const actor of this.actors.values()) {
      const slot = MASCOT_SLOTS[actor.instanceId];
      const currentPlatform = env.platforms.find((p) => p.id === actor.platformId);
      if (currentPlatform) {
        usedPlatforms.add(currentPlatform.id);
        actor.surfaceTone = currentPlatform.surfaceTone;
        actor.x = clamp(actor.x, currentPlatform.xMin, currentPlatform.xMax);
        if (!actor.jump && !actor.climb && !actor.hang && actor.hopVy === 0) {
          actor.y = samplePlatformTerrain(currentPlatform, actor.x).topY;
        }
        actor.targetX = clamp(actor.targetX, currentPlatform.xMin, currentPlatform.xMax);
      } else {
        const replacement = chooseInitialPlatform(slot, env.platforms, usedPlatforms);
        if (replacement) {
          usedPlatforms.add(replacement.id);
          actor.platformId = replacement.id;
          actor.surfaceTone = replacement.surfaceTone;
          actor.x = clamp(
            (replacement.xMin + replacement.xMax) * 0.5,
            replacement.xMin,
            replacement.xMax
          );
          actor.y = samplePlatformTerrain(replacement, actor.x).topY;
          actor.targetX = actor.x;
          actor.hopVy = 0;
          actor.jump = null;
          actor.climb = null;
          actor.hang = null;
          transitionToState(actor, "idle", randomBetween(900, 2200));
        } else {
          this.actors.delete(actor.instanceId);
        }
      }
    }

    for (const instanceId of desiredIds) {
      if (this.actors.has(instanceId)) continue;
      const slot = MASCOT_SLOTS[instanceId];
      const platform = chooseInitialPlatform(slot, env.platforms, usedPlatforms);
      if (!platform) continue;
      usedPlatforms.add(platform.id);

      const spawnRatio =
        slot.role === "title-climber"
          ? 0.25
          : slot.role === "cursor-chaser"
            ? 0.35
            : slot.instanceId === "hero-stage"
              ? 0.5
              : slot.characterId === "default-otter" ||
                  slot.characterId === "lime-thinker"
                ? 0.54
                : 0.45;
      const spawnX = clamp(
        platform.xMin + (platform.xMax - platform.xMin) * spawnRatio,
        platform.xMin,
        platform.xMax
      );

      const openingActivity = defaultActivityFor(slot.characterId);
      if (instanceId === "hero-stage") {
        this.resetHeroShapes();
      }
      this.actors.set(instanceId, {
        instanceId,
        characterId: slot.characterId,
        role: slot.role,
        scaleMultiplier: slot.scaleMultiplier,
        platformId: platform.id,
        surfaceTone: platform.surfaceTone,
        x: spawnX,
        y: samplePlatformTerrain(platform, spawnX).topY,
        vx: 0,
        hopVy: 0,
        targetX: spawnX,
        direction:
          slot.characterId === "default-otter" || slot.characterId === "lime-thinker"
            ? -1
            : 1,
        animation: "idle",
        stateRemainingMs:
          slot.role === "title-climber"
            ? randomBetween(800, 1400)
            : instanceId === "hero-stage"
              ? 1650
              : randomBetween(1800, 3400),
        stateElapsedMs: 0,
        blinkTimerMs: randomBetween(1200, 3600),
        blinkActiveMs: 0,
        stridePhase: 0,
        scaleX: 1,
        scaleY: 1,
        tiltDeg: 0,
        lookX: 0,
        lookY: 0,
        peekMode: platform.peekMode ?? "top",
        jump: null,
        climb: null,
        hang: null,
        parkourStep: 0,
        socialCooldownMs: randomBetween(9000, 16000),
        reactionCooldownMs: 0,
        activity: openingActivity,
        lastActivity: "none",
        activityPhase: randomBetween(0, Math.PI * 2),
        activityElapsedMs: 0,
        activityDurationMs: randomBetween(2000, 3400),
        justExercised: false,
        hovered: false,
      });
    }
  }

  /**
   * Assigns an autonomous personality activity to an actor without repeating consecutively.
   */
  private setActorActivity(
    actor: MascotActorState,
    activity: MascotActivityId,
    durationMs: number,
    nextAnimation?: MascotActorState["animation"]
  ): void {
    if (actor.activity !== activity && actor.activity !== "none") {
      actor.lastActivity = actor.activity;
    }
    actor.activity = activity;
    actor.activityElapsedMs = 0;
    actor.activityDurationMs = durationMs;
    if (nextAnimation && nextAnimation !== actor.animation) {
      transitionToState(actor, nextAnimation, durationMs);
    } else if (nextAnimation) {
      actor.stateRemainingMs = durationMs;
      actor.stateElapsedMs = 0;
    }
  }

  private assignNextAutonomousActivity(
    actor: MascotActorState,
    _env: MascotEnvironmentSnapshot,
    nextAnimation: "idle" | "auto" = "auto"
  ): number {
    const picked = pickPersonalityActivity(actor);

    const resolvedAnim = nextAnimation === "idle" ? "idle" : picked.animation;
    this.setActorActivity(actor, picked.activity, picked.durationMs, resolvedAnim);

    if (actor.characterId === "emerald-athlete") {
      if (picked.activity === "jobseeker-coffee") {
        actor.justExercised = false;
      } else {
        actor.justExercised = true;
      }
    }

    return picked.durationMs;
  }

  private stepDoodles(dtMs: number): void {
    if (this.doodles.length === 0) return;
    const survivors: ArtistDoodle[] = [];

    for (const doodle of this.doodles) {
      doodle.ageMs += dtMs;
      if (doodle.erasing) {
        doodle.maxAgeMs = Math.min(doodle.maxAgeMs, doodle.ageMs + 500);
      }

      const fadeIn = clamp(doodle.ageMs / 420, 0, 1);
      doodle.drawProgress = clamp(doodle.ageMs / 1050, 0.08, 1);

      const remaining = doodle.maxAgeMs - doodle.ageMs;
      const fadeOut = remaining < 1200 ? clamp(remaining / 1200, 0, 1) : 1;
      doodle.opacity = fadeIn * fadeOut;

      if (doodle.ageMs < doodle.maxAgeMs && doodle.opacity > 0.01) {
        survivors.push(doodle);
      }
    }

    this.doodles = survivors;
  }

  /**
   * Temporarily acknowledges pointer hover before cleanly returning to autonomous activities.
   */
  public notifyMascotHover(
    instanceId: MascotInstanceId,
    hovered: boolean,
    env: MascotEnvironmentSnapshot
  ): void {
    const actor = this.actors.get(instanceId);
    if (!actor) return;
    actor.hovered = hovered;

    if (
      hovered &&
      actor.reactionCooldownMs <= 0 &&
      isInterruptible(actor.animation) &&
      actor.animation !== "sleeping"
    ) {
      actor.vx = 0;
      const dx = this.pointer.x - actor.x;
      if (Math.abs(dx) > 4) actor.direction = dx >= 0 ? 1 : -1;
      transitionToState(actor, "waving", 1150);
      actor.reactionCooldownMs = 5200;
    } else if (!hovered && actor.animation === "waving" && actor.stateRemainingMs > 350) {
      actor.stateRemainingMs = 350;
      if (env.tier !== "mobile" && actor.activity === "none") {
        actor.activity = defaultActivityFor(actor.characterId);
      }
    }
  }

  /**
   * Triggers a unique personality-specific reaction when a user clicks or taps a mascot.
   */
  public triggerClickReaction(
    instanceId: MascotInstanceId,
    env: MascotEnvironmentSnapshot
  ): void {
    const actor = this.actors.get(instanceId);
    if (!actor) return;

    // 1. Emerald — The Jobseeker: Purposeful Hero vault OR confident thumbs-up celebration
    if (actor.characterId === "emerald-athlete") {
      if (actor.role === "title-climber" && Math.random() < 0.65) {
        const routeOrder = [
          "hero-title-line-1",
          "hero-title-line-2",
          "hero-desc-ledge",
          "hero-cta-button",
          "hero-upload-button",
        ];
        const available = routeOrder
          .map((id) => env.platforms.find((p) => p.id === id))
          .filter((p): p is MascotPlatform => Boolean(p));

        if (available.length >= 2) {
          const currentIdx = available.findIndex((p) => p.id === actor.platformId);
          const nextIdx = currentIdx === -1 ? 0 : (currentIdx + 1) % available.length;
          const dest = available[nextIdx];
          const targetX = clamp(actor.x + randomBetween(-36, 36), dest.xMin, dest.xMax);
          const destY = samplePlatformTerrain(dest, targetX).topY;
          const dy = Math.abs(destY - actor.y);
          actor.direction = targetX >= actor.x ? 1 : -1;
          actor.hopVy = 0;
          actor.hang = null;
          actor.activity = "jobseeker-hustle";
          actor.justExercised = true;
          actor.jump = {
            startX: actor.x,
            startY: actor.y,
            targetX,
            targetY: destY,
            peakHeight: clamp(dy * 0.32 + 24, 26, 56),
            durationMs: clamp(410 + dy * 1.1, 430, 580),
            elapsedMs: 0,
            anticipationMs: 105,
            targetPlatformId: dest.id,
          };
          const stepByPlatform: Record<string, number> = {
            "hero-title-line-1": 0,
            "hero-title-line-2": 2,
            "hero-desc-ledge": 4,
            "hero-cta-button": 6,
            "hero-upload-button": 8,
          };
          actor.parkourStep = stepByPlatform[dest.id] ?? 0;
          transitionToState(actor, "jumping", 700);
          actor.reactionCooldownMs = 1100;
          return;
        }
      }

      actor.justExercised = true;
      this.setActorActivity(actor, "jobseeker-thumbs-up", 1550, "celebrating");
      actor.reactionCooldownMs = 1500;
      return;
    }

    // 2. Orange — The Content Creator: Upbeat vlog take celebration OR comic camera surprise
    if (actor.characterId === "orange-gamer") {
      if (actor.activity === "creator-celebrate" || Math.random() < 0.36) {
        this.setActorActivity(actor, "creator-surprise", 1300, "surprised");
      } else {
        this.setActorActivity(actor, "creator-celebrate", 1650, "celebrating");
      }
      actor.reactionCooldownMs = 1600;
      return;
    }

    // 3. Default Otter: Playful hop to another Toolkit spot OR confetti celebration
    if (actor.characterId === "default-otter") {
      const currentPlatform = env.platforms.find((p) => p.id === actor.platformId);
      if (
        currentPlatform &&
        currentPlatform.neighbors.length > 0 &&
        Math.random() < 0.55
      ) {
        const nid =
          currentPlatform.neighbors[
            Math.floor(Math.random() * currentPlatform.neighbors.length)
          ];
        const dest = env.platforms.find((p) => p.id === nid);
        if (dest) {
          const targetX = clamp(
            randomBetween(dest.xMin + 12, dest.xMax - 12),
            dest.xMin,
            dest.xMax
          );
          const targetY = samplePlatformTerrain(dest, targetX).topY;
          const jumpDist = Math.hypot(targetX - actor.x, targetY - actor.y);
          actor.direction = targetX >= actor.x ? 1 : -1;
          actor.jump = {
            startX: actor.x,
            startY: actor.y,
            targetX,
            targetY,
            peakHeight: clamp(
              32 + Math.abs(targetY - actor.y) * 0.22 + jumpDist * 0.1,
              32,
              96
            ),
            durationMs: clamp(420 + jumpDist * 0.72, 440, 920),
            elapsedMs: 0,
            anticipationMs: 110,
            targetPlatformId: dest.id,
          };
          transitionToState(actor, "jumping", 1200);
          actor.reactionCooldownMs = 1100;
          return;
        }
      }
      this.setActorActivity(actor, "otter-celebrate", 1550, "celebrating");
      actor.reactionCooldownMs = 1400;
      return;
    }

    // 4. Lime — Scholar Otter (Toolkit section): short natural hop to nearby ledge or Eureka celebration
    if (actor.characterId === "lime-thinker") {
      const currentPlatform = env.platforms.find((p) => p.id === actor.platformId);
      if (
        currentPlatform &&
        currentPlatform.neighbors.length > 0 &&
        Math.random() < 0.42
      ) {
        const nearbyDests = currentPlatform.neighbors
          .map((nid) => env.platforms.find((p) => p.id === nid))
          .filter((dest): dest is MascotPlatform => {
            if (!dest) return false;
            const nearX = clamp(actor.x, dest.xMin + 12, dest.xMax - 12);
            const nearY = samplePlatformTerrain(dest, nearX).topY;
            return Math.hypot(nearX - actor.x, nearY - actor.y) <= 210;
          });
        const dest =
          nearbyDests.length > 0
            ? nearbyDests[Math.floor(Math.random() * nearbyDests.length)]
            : undefined;
        if (dest) {
          const targetX = clamp(
            actor.x + randomBetween(-48, 48),
            dest.xMin + 12,
            dest.xMax - 12
          );
          const targetY = samplePlatformTerrain(dest, targetX).topY;
          const jumpDist = Math.hypot(targetX - actor.x, targetY - actor.y);
          actor.direction = targetX >= actor.x ? 1 : -1;
          actor.jump = {
            startX: actor.x,
            startY: actor.y,
            targetX,
            targetY,
            peakHeight: clamp(18 + jumpDist * 0.14, 18, 42),
            durationMs: clamp(380 + jumpDist * 1.15, 400, 620),
            elapsedMs: 0,
            anticipationMs: 120,
            targetPlatformId: dest.id,
          };
          transitionToState(actor, "jumping", 1200);
          actor.reactionCooldownMs = 1100;
          return;
        }
      }
      this.setActorActivity(actor, "thinker-eureka", 1750, "celebrating");
      actor.reactionCooldownMs = 1600;
      return;
    }

    // 5. Emerald — Disguised Icon Robot: wake up & hop to the next principle icon immediately
    if (actor.characterId === "emerald-robot") {
      const iconPlatforms = env.platforms.filter((p) => p.kind === "principles-zone");
      if (iconPlatforms.length >= 2) {
        this.launchIconRobotHop(actor, iconPlatforms);
      } else {
        this.setActorActivity(actor, "robot-wave", 1300, "waving");
      }
      actor.reactionCooldownMs = 1100;
      return;
    }

    // 6. Black — The Hacker in Hero Artwork: jump to & hack next available shape immediately
    if (actor.instanceId === "hero-stage") {
      const platformMap = new Map(env.platforms.map((p) => [p.id, p]));
      const currentShape = HERO_PLATFORM_TO_SHAPE[actor.platformId] ?? null;

      // Find any idle shape with a reachable platform (preferring shapes other than current perch)
      const idleMounted = ALL_HERO_SHAPES.filter((id) => {
        if (this.heroShapeStates[id] !== "idle") return false;
        const pid = HERO_SHAPE_TO_PLATFORM[id];
        return Boolean(pid && platformMap.has(pid));
      });
      const otherMounted = idleMounted.filter((id) => id !== currentShape);

      if (otherMounted.length > 0) {
        const nextShape = otherMounted[Math.floor(Math.random() * otherMounted.length)];
        const dest = platformMap.get(HERO_SHAPE_TO_PLATFORM[nextShape]!)!;
        this.heroHackTarget = nextShape;
        this.launchHeroStageJump(actor, dest, 1);
      } else if (currentShape && this.heroShapeStates[currentShape] === "idle") {
        this.heroShapeStates[currentShape] = "hacked";
        this.setActorActivity(actor, "hacker-celebrate", 1450, "celebrating");
        actor.parkourStep = 3;
      } else {
        const remoteIdle = ALL_HERO_SHAPES.find(
          (id) => this.heroShapeStates[id] === "idle" && Boolean(env.heroShapeCenters[id])
        );
        if (remoteIdle) {
          this.heroHackTarget = remoteIdle;
          this.heroShapeStates[remoteIdle] = "hacked";
          const center = env.heroShapeCenters[remoteIdle]!;
          actor.direction = center.x >= actor.x ? 1 : -1;
          this.setActorActivity(actor, "hacker-celebrate", 1450, "celebrating");
          actor.parkourStep = 3;
        } else {
          // Everything is already hacked! Perform Shadow's Thanos Gauntlet snap plot twist
          this.heroRestoreSnapDone = false;
          actor.direction = 1;
          actor.parkourStep = 9;
          this.setActorActivity(actor, "hacker-restore", 2500, "idle");
        }
      }
      actor.reactionCooldownMs = 1050;
      return;
    }

    this.setActorActivity(actor, "hacker-celebrate", 1750, "celebrating");
    actor.reactionCooldownMs = 1650;
  }

  /**
   * Triggers a card-hover acknowledgement when the user hovers a specific pillar card.
   */
  public notifyPillarHover(index: number): void {
    const targetPlatformId = `pillar-card-${index}`;
    for (const actor of this.actors.values()) {
      if (
        actor.platformId === targetPlatformId &&
        actor.reactionCooldownMs <= 0 &&
        isInterruptible(actor.animation) &&
        actor.animation !== "sleeping"
      ) {
        transitionToState(actor, "waving", 1500);
        actor.reactionCooldownMs = 5000;
      }
    }
  }

  /**
   * Advances simulation by `dtMs` (clamped to prevent large tab-switch steps).
   */
  public step(rawDtMs: number, env: MascotEnvironmentSnapshot): void {
    const dtMs = Math.min(48, Math.max(0, rawDtMs));
    if (dtMs === 0 || this.actors.size === 0) return;

    const dtSec = dtMs / 1000;
    if (this.pointer.active) {
      this.pointer.idleMs += dtMs;
    }
    this.stepDoodles(dtMs);

    const platformMap = new Map(env.platforms.map((p) => [p.id, p]));
    const tierScale = TIER_SCALE[env.tier];

    this.handleContextualUiSignals(env);
    this.prevCtaHovered = env.ctaHovered;

    const actorList = Array.from(this.actors.values());
    this.uploadCueActive = false;

    for (const actor of actorList) {
      const personality = MASCOT_PERSONALITIES[actor.characterId];
      const platform = platformMap.get(actor.platformId);
      if (!platform) continue;

      actor.surfaceTone = platform.surfaceTone;
      actor.stateElapsedMs += dtMs;
      actor.stateRemainingMs -= dtMs;
      actor.activityElapsedMs += dtMs;
      actor.socialCooldownMs = Math.max(0, actor.socialCooldownMs - dtMs);
      actor.reactionCooldownMs = Math.max(0, actor.reactionCooldownMs - dtMs);

      const phaseSpeed =
        actor.activity === "jobseeker-thumbs-up" ||
        actor.activity === "jobseeker-check-watch" ||
        actor.activity === "hacker-laptop" ||
        actor.activity === "hacker-hacking" ||
        actor.activity === "hacker-remote"
          ? 7.2
          : actor.activity === "creator-film-pan" || actor.activity === "creator-groove"
            ? 5.4
            : actor.activity === "otter-hop" ||
                actor.activity === "otter-wave" ||
                actor.activity === "otter-look"
              ? 5.2
              : 3.2;
      actor.activityPhase = (actor.activityPhase + dtSec * phaseSpeed) % (Math.PI * 20);

      tickAutonomousBlink(actor, dtMs);
      this.updateCursorGaze(
        actor,
        actor.role === "cursor-chaser" ? 920 : personality.curiosityRadius,
        tierScale * actor.scaleMultiplier,
        dtSec
      );

      // Active jump trajectory (anticipation crouch -> parabolic flight -> landing squash)
      if (actor.animation === "jumping" && actor.jump) {
        this.stepJump(actor, actor.jump, platformMap, dtMs);
        continue;
      }

      // Active hand-over-hand climb motion (Line 1 <-> Line 2 of Hero Title)
      if (actor.animation === "climbing" && actor.climb) {
        this.stepClimb(actor, actor.climb, platformMap, dtMs);
        continue;
      }

      // Active letter-edge hanging & pendulum swinging ("bergelantung")
      if (actor.animation === "hanging" && actor.hang) {
        this.stepHang(
          actor,
          actor.hang,
          platformMap,
          tierScale * actor.scaleMultiplier,
          dtMs
        );
        continue;
      }

      // Landing squash-and-settle rebound
      if (actor.animation === "landing") {
        const duration = actor.role === "title-climber" ? 200 : 260;
        const t = Math.min(1, actor.stateElapsedMs / duration);
        const rebound = Math.sin(t * Math.PI) * (1 - t * 0.65);
        actor.scaleX = 1 + 0.16 * rebound;
        actor.scaleY = 1 - 0.15 * rebound;
        actor.tiltDeg *= Math.exp(-dtSec * 14);
        if (actor.stateRemainingMs <= 0) {
          actor.scaleX = 1;
          actor.scaleY = 1;
          actor.tiltDeg = 0;
          if (actor.role === "title-climber") {
            if (actor.platformId === "hero-upload-button") {
              this.setActorActivity(actor, "jobseeker-point-upload", 2200, "idle");
              actor.parkourStep = 8;
            } else {
              this.assignNextAutonomousActivity(actor, env, "idle");
              actor.stateRemainingMs = randomBetween(480, 900);
            }
          } else if (actor.instanceId === "hero-stage") {
            this.onHeroStageLanded(actor);
          } else if (actor.role === "icon-robot") {
            this.onIconRobotLanded(actor);
          } else {
            this.assignNextAutonomousActivity(actor, env, "auto");
          }
        }
        continue;
      }

      // Dedicated Role 3: Disguised Emerald Robot hopping between `#principles` icons
      if (actor.role === "icon-robot") {
        this.stepIconRobot(actor, platform, env, dtSec);
        continue;
      }

      // Smoothly restore neutral scale & tilt
      const relax = 1 - Math.exp(-dtSec * 12);
      actor.scaleX += (1 - actor.scaleX) * relax;
      actor.scaleY += (1 - actor.scaleY) * relax;
      actor.tiltDeg += (0 - actor.tiltDeg) * relax;

      // Dedicated Role 1: Earnest `All Tools` Cursor-Chasing Mascot (returns to Gamer life when cursor leaves or rests)
      if (actor.role === "cursor-chaser") {
        const chased = this.stepCursorChaser(actor, platform, platformMap, env, dtSec);
        if (chased) continue;
      }

      // Dedicated Role 2: Agile Jobseeker Hero Vaulting & Striding
      if (actor.role === "title-climber") {
        this.stepTitleClimber(
          actor,
          platform,
          platformMap,
          env,
          tierScale * actor.scaleMultiplier,
          dtSec
        );
        continue;
      }

      // Dedicated Hero Artwork Hacker Choreography (Roam & Hack ALL Geometric Shapes!)
      if (actor.instanceId === "hero-stage") {
        this.stepHeroStage(actor, platform, platformMap, env, dtSec);
        continue;
      }

      // Ambient horizontal walking & running
      if (actor.animation === "walking" || actor.animation === "running") {
        this.stepHorizontalMove(actor, platform, platformMap, env, dtSec);
        continue;
      }

      // Apply playful vertical bounce/micro-tilt for stationary personality activities
      if (
        actor.animation === "idle" ||
        actor.animation === "sitting" ||
        actor.animation === "looking"
      ) {
        if (actor.activity === "none") {
          this.assignNextAutonomousActivity(actor, env, "idle");
        }
        if (actor.activity === "creator-groove") {
          actor.tiltDeg = Math.sin(actor.activityPhase) * 5.2;
        } else if (actor.activity === "creator-film-pan") {
          actor.tiltDeg = Math.sin(actor.activityPhase * 0.72) * 3.4;
          actor.lookX = Math.sin(actor.activityPhase * 0.72) * 0.65;
        } else if (actor.activity === "otter-look") {
          actor.tiltDeg = Math.sin(actor.activityPhase * 0.9) * 3.8;
          actor.lookX = Math.sin(actor.activityPhase * 0.9) * 0.65;
        } else if (actor.activity === "otter-hop") {
          actor.tiltDeg = Math.sin(actor.activityPhase * 1.6) * 3.2;
        } else if (actor.activity === "thinker-ponder") {
          actor.tiltDeg = 4.5;
          actor.lookY = -0.65;
        }
      }

      // Stationary state expiration -> pick next weighted state or personality activity
      actor.vx = 0;
      actor.y = samplePlatformTerrain(platform, actor.x).topY;

      if (actor.stateRemainingMs <= 0) {
        const next = pickNextNaturalState(actor, platform, env.tier);
        if (next.state === "walking" || next.state === "running") {
          this.setActorActivity(
            actor,
            MOVING_ACTIVITY_BY_CHAR[actor.characterId],
            next.durationMs
          );
          this.prepareWalkTarget(
            actor,
            platform,
            platformMap,
            env.tier,
            next.state,
            next.durationMs
          );
        } else if (next.state === "idle") {
          this.assignNextAutonomousActivity(actor, env, "auto");
        } else {
          if (next.state === "peeking") {
            actor.peekMode = platform.peekMode ?? "top";
          }
          transitionToState(actor, next.state, next.durationMs);
        }
      }
    }

    this.handleMultiMascotInteractions(actorList, platformMap);
  }

  private getPrincipleIconIndex(platformId: string): number {
    const idx = Number(platformId.replace("principles-icon-", ""));
    return Number.isFinite(idx) ? idx : 0;
  }

  private launchIconRobotHop(
    actor: MascotActorState,
    iconPlatforms: readonly MascotPlatform[]
  ): void {
    const currentIdx = this.getPrincipleIconIndex(actor.platformId);
    const candidates = iconPlatforms.filter(
      (p) => this.getPrincipleIconIndex(p.id) !== currentIdx
    );
    const dest =
      candidates.length > 0
        ? candidates[Math.floor(Math.random() * candidates.length)]
        : iconPlatforms[0];
    if (!dest) return;
    const nextIdx = this.getPrincipleIconIndex(dest.id);

    const dy = Math.abs(dest.y - actor.y);
    this.vacantPrincipleIconIndex = currentIdx;
    actor.parkourStep = 3;
    actor.activity = "robot-hop";
    actor.direction = nextIdx > currentIdx ? 1 : -1;
    actor.jump = {
      startX: actor.x,
      startY: actor.y,
      targetX: dest.xMin,
      targetY: dest.y,
      peakHeight: clamp(26 + dy * 0.14, 28, 56),
      durationMs: clamp(520 + dy * 1.15, 560, 880),
      elapsedMs: 0,
      anticipationMs: 130,
      targetPlatformId: dest.id,
    };
    transitionToState(actor, "jumping", 1100);
  }

  private onIconRobotLanded(actor: MascotActorState): void {
    const landedIdx = this.getPrincipleIconIndex(actor.platformId);
    this.vacantPrincipleIconIndex = landedIdx;
    actor.parkourStep = 4;
    this.setActorActivity(actor, "robot-wave", 920, "waving");
  }

  /**
   * Transformers-style Icon Otter Robot choreography inside `#principles`:
   * 0: Disguised flush inside current emerald `.principle-icon` badge (`robot-disguised`, ~2.2s).
   * 1: Transformers ignition & glowing horizontal scan-slit (`robot-peek`, ~0.95s).
   * 2: Staggered mechanical unfold — chest doors part, ears/faceplate/arms/boots/tail deploy (`robot-reveal`, ~1.25s).
   * 3: Rocket-thruster hop in a graceful arc to the next `.principle-icon` (`0 -> 1 -> 2 -> 0`).
   * 4: Waves cheerfully on arrival (`robot-wave`, ~0.92s).
   * 5: Reverse mechanical fold — limbs retract, doors lock shut back into `.principle-icon` (`robot-fold`, ~0.9s).
   */
  private stepIconRobot(
    actor: MascotActorState,
    platform: MascotPlatform,
    env: MascotEnvironmentSnapshot,
    dtSec: number
  ): void {
    const relax = 1 - Math.exp(-dtSec * 12);
    actor.scaleX += (1 - actor.scaleX) * relax;
    actor.scaleY += (1 - actor.scaleY) * relax;
    actor.tiltDeg += (0 - actor.tiltDeg) * relax;
    actor.vx = 0;
    actor.x = platform.xMin;
    actor.y = platform.y;

    const currentIdx = this.getPrincipleIconIndex(actor.platformId);

    if (actor.stateRemainingMs > 0) return;

    if (actor.parkourStep === 0) {
      this.vacantPrincipleIconIndex = null;
      actor.parkourStep = 1;
      this.setActorActivity(actor, "robot-peek", 950, "looking");
      return;
    }

    if (actor.parkourStep === 1) {
      this.vacantPrincipleIconIndex = currentIdx;
      actor.parkourStep = 2;
      actor.scaleX = 1.14;
      actor.scaleY = 0.86;
      this.setActorActivity(actor, "robot-reveal", 1250, "idle");
      return;
    }

    if (actor.parkourStep === 2) {
      const iconPlatforms = env.platforms.filter((p) => p.kind === "principles-zone");
      if (iconPlatforms.length >= 2) {
        this.launchIconRobotHop(actor, iconPlatforms);
        return;
      }
    }

    if (actor.parkourStep === 4) {
      this.vacantPrincipleIconIndex = currentIdx;
      actor.parkourStep = 5;
      actor.scaleX = 0.9;
      actor.scaleY = 1.1;
      this.setActorActivity(actor, "robot-fold", 900, "idle");
      return;
    }

    // Settle back into seamless icon disguise on current icon
    this.vacantPrincipleIconIndex = null;
    actor.parkourStep = 0;
    this.setActorActivity(actor, "robot-disguised", 2200, "idle");
  }

  private launchHeroStageJump(
    actor: MascotActorState,
    dest: MascotPlatform,
    nextStep: number
  ): void {
    const targetX = clamp((dest.xMin + dest.xMax) * 0.5, dest.xMin, dest.xMax);
    const dy = Math.abs(dest.y - actor.y);
    const dx = Math.abs(targetX - actor.x);
    actor.direction = targetX >= actor.x ? 1 : -1;
    actor.vx = 0;
    actor.hopVy = 0;
    actor.parkourStep = nextStep;
    actor.activity = "hacker-idle";
    actor.jump = {
      startX: actor.x,
      startY: actor.y,
      targetX,
      targetY: dest.y,
      peakHeight: clamp(30 + dy * 0.34 + dx * 0.14, 30, 68),
      durationMs: clamp(420 + dx * 0.85, 440, 600),
      elapsedMs: 0,
      anticipationMs: 110,
      targetPlatformId: dest.id,
    };
    transitionToState(actor, "jumping", 850);
  }

  private onHeroStageLanded(actor: MascotActorState): void {
    if (actor.parkourStep === 5) {
      this.heroRestoreSnapDone = false;
      actor.direction = 1;
      actor.parkourStep = 9;
      this.setActorActivity(actor, "hacker-restore", 2500, "idle");
      return;
    }

    const landedShape =
      this.heroHackTarget ?? HERO_PLATFORM_TO_SHAPE[actor.platformId] ?? null;
    if (landedShape && this.heroShapeStates[landedShape] === "idle") {
      this.heroHackTarget = landedShape;
      actor.direction = 1;
      actor.parkourStep = 2;
      this.setActorActivity(actor, "hacker-hacking", 1850, "idle");
      return;
    }

    actor.direction = 1;
    actor.parkourStep = 0;
    this.setActorActivity(actor, "hacker-laptop", 1200, "idle");
  }

  private pickNextHeroHackAction(
    actor: MascotActorState,
    platformMap: Map<string, MascotPlatform>,
    env: MascotEnvironmentSnapshot
  ):
    | { kind: "jump"; shape: HeroShapeId; platform: MascotPlatform }
    | { kind: "hack-here"; shape: HeroShapeId }
    | { kind: "remote"; shape: HeroShapeId }
    | { kind: "showcase" } {
    const currentShape = HERO_PLATFORM_TO_SHAPE[actor.platformId] ?? null;
    const mountedIdle: Array<{ shape: HeroShapeId; platform: MascotPlatform }> = [];
    const remoteIdle: HeroShapeId[] = [];
    let hackedCount = 0;

    for (const shape of ALL_HERO_SHAPES) {
      const state = this.heroShapeStates[shape];
      if (state === "hacked") {
        hackedCount++;
        continue;
      }
      if (state !== "idle") continue;

      const pid = HERO_SHAPE_TO_PLATFORM[shape];
      const plat = pid ? platformMap.get(pid) : undefined;
      if (plat) {
        mountedIdle.push({ shape, platform: plat });
      } else if (env.heroShapeCenters[shape]) {
        remoteIdle.push(shape);
      }
    }

    // Prefer jumping out to other shapes before hacking Shadow's own base ring
    const otherMounted = mountedIdle.filter((entry) => entry.shape !== currentShape);
    const nonRingMounted = otherMounted.filter((entry) => entry.shape !== "ring");

    if (
      remoteIdle.length > 0 &&
      (mountedIdle.length === 0 || (hackedCount >= 2 && Math.random() < 0.35))
    ) {
      const remoteTarget = remoteIdle[Math.floor(Math.random() * remoteIdle.length)];
      return { kind: "remote", shape: remoteTarget };
    }

    const pool =
      nonRingMounted.length > 0
        ? nonRingMounted
        : otherMounted.length > 0
          ? otherMounted
          : mountedIdle;

    if (pool.length > 0) {
      const picked = pool[Math.floor(Math.random() * pool.length)];
      if (picked.platform.id === actor.platformId) {
        return { kind: "hack-here", shape: picked.shape };
      }
      return { kind: "jump", shape: picked.shape, platform: picked.platform };
    }

    if (remoteIdle.length > 0) {
      return { kind: "remote", shape: remoteIdle[0] };
    }

    return { kind: "showcase" };
  }

  /**
   * Hero Artwork Multi-Shape Hacker Choreography:
   * - Starts coding on laptop inside `hero-art-ring` (`parkourStep = 0`).
   * - Hops across ALL reachable geometric shapes (`capsule`, `green-arc`, `spark`,
   *   `lime-arc`, `edge-dot`, `ring`) and remote-hacks unmounted edge shapes (`edge-ring`).
   * - Each shape enters `data-hacking="true"` with cyber code/spark bursts, then flips to
   *   `data-hacked="true"` (`parkourStep = 2 -> 3`).
   * - Once every shape on the artwork is hacked, celebrates & inspects the full cyber
   *   showcase (`parkourStep = 7 -> 8`), jumps back to `ring` (`parkourStep = 5`), resets,
   *   and begins a new randomized hacking circuit.
   */
  private stepHeroStage(
    actor: MascotActorState,
    platform: MascotPlatform,
    platformMap: Map<string, MascotPlatform>,
    env: MascotEnvironmentSnapshot,
    _dtSec: number
  ): void {
    const ring = platformMap.get("hero-art-ring");

    actor.vx = 0;
    actor.y = platform.y;

    const target = this.heroHackTarget;
    if (
      (actor.activity === "hacker-hacking" || actor.activity === "hacker-remote") &&
      target
    ) {
      // Mid-hack Matrix binary fill inside the target shape before color flips
      if (actor.activityElapsedMs >= 680 && this.heroShapeStates[target] === "idle") {
        this.heroShapeStates[target] = "hacking";
      }

      if (Math.random() < 0.045) {
        actor.tiltDeg = (Math.random() - 0.5) * 3.2;
      }
    }

    if (actor.activity === "hacker-restore") {
      if (actor.activityElapsedMs < 950) {
        actor.tiltDeg = Math.sin(actor.activityPhase * 1.2) * 3.5;
      } else if (!this.heroRestoreSnapDone) {
        // Thanos Gauntlet Snap: wash shapes in Matrix binary before snapping back to original colors
        this.heroRestoreSnapDone = true;
        for (const shapeId of ALL_HERO_SHAPES) {
          if (this.heroShapeStates[shapeId] !== "idle") {
            this.heroShapeStates[shapeId] = "hacking";
          }
        }
      } else if (actor.activityElapsedMs >= 1600) {
        const hasActive = ALL_HERO_SHAPES.some(
          (id) => this.heroShapeStates[id] !== "idle"
        );
        if (hasActive) {
          for (const shapeId of ALL_HERO_SHAPES) {
            this.heroShapeStates[shapeId] = "idle";
          }
          this.heroHackTarget = null;
        }
      }
    }

    if (actor.stateRemainingMs > 0) return;

    // Step 9: Restore gesture finished -> resume coding on laptop
    if (actor.parkourStep === 9) {
      this.resetHeroShapes();
      actor.direction = 1;
      actor.parkourStep = 0;
      this.setActorActivity(actor, "hacker-laptop", 1750, "idle");
      return;
    }

    // Step 2: Finish hacking current target shape -> flip color cleanly!
    if (actor.parkourStep === 2 && target) {
      this.heroShapeStates[target] = "hacked";
      this.heroHackTarget = null;

      const roll = Math.random();
      if (roll < 0.48) {
        this.setActorActivity(actor, "hacker-celebrate", 1050, "celebrating");
      } else if (roll < 0.78) {
        this.setActorActivity(actor, "hacker-cube", 1300, "idle");
      } else {
        this.setActorActivity(actor, "hacker-idle", 850, "looking");
      }
      actor.parkourStep = 3;
      return;
    }

    // Step 7: Showcase all hacked shapes with a holographic cube / coffee break
    if (actor.parkourStep === 7) {
      this.setActorActivity(
        actor,
        Math.random() < 0.55 ? "hacker-coffee" : "hacker-cube",
        2100,
        "idle"
      );
      actor.parkourStep = 8;
      return;
    }

    // Step 8: Return to ring & perform Thanos Gauntlet snap plot twist
    if (actor.parkourStep === 8) {
      if (ring && actor.platformId !== ring.id) {
        this.launchHeroStageJump(actor, ring, 5);
        return;
      }
      this.heroRestoreSnapDone = false;
      actor.direction = 1;
      actor.parkourStep = 9;
      this.setActorActivity(actor, "hacker-restore", 2500, "idle");
      return;
    }

    // Step 0 or Step 3: Pick next shape to hack (or enter full-breach showcase)
    const nextAction = this.pickNextHeroHackAction(actor, platformMap, env);
    if (nextAction.kind === "jump") {
      this.heroHackTarget = nextAction.shape;
      this.launchHeroStageJump(actor, nextAction.platform, 1);
      return;
    }

    if (nextAction.kind === "hack-here") {
      this.heroHackTarget = nextAction.shape;
      actor.parkourStep = 2;
      this.setActorActivity(actor, "hacker-hacking", 1850, "idle");
      return;
    }

    if (nextAction.kind === "remote") {
      this.heroHackTarget = nextAction.shape;
      const center = env.heroShapeCenters[nextAction.shape];
      if (center) {
        actor.direction = center.x >= actor.x ? 1 : -1;
      }
      actor.parkourStep = 2;
      this.setActorActivity(actor, "hacker-remote", 1750, "idle");
      return;
    }

    // All shapes are hacked! Celebrate completion before restore
    this.setActorActivity(actor, "hacker-celebrate", 1650, "celebrating");
    actor.parkourStep = 7;
  }

  /**
   * Jobseeker traversal loop across the Hero stack (walking & jumping between lines):
   * - Going DOWN: walks across Line 1 -> jumps down to Line 2 ->
   *   walks across Line 2 -> jumps down to Hero Desc -> jumps down to `Browse All Tools` CTA.
   * - Going UP: jumps up to Hero Desc -> jumps up onto Line 2 -> jumps up onto Line 1.
   */
  private stepTitleClimber(
    actor: MascotActorState,
    platform: MascotPlatform,
    platformMap: Map<string, MascotPlatform>,
    env: MascotEnvironmentSnapshot,
    _effectiveScale: number,
    dtSec: number
  ): void {
    const line1 = platformMap.get("hero-title-line-1");
    const line2 = platformMap.get("hero-title-line-2");
    const desc = platformMap.get("hero-desc-ledge");
    const cta = platformMap.get("hero-cta-button");
    const upload = platformMap.get("hero-upload-button");
    const personality = MASCOT_PERSONALITIES[actor.characterId];

    // Drive active horizontal walk along the current Hero ledge + per-letter terrain solver
    if (actor.animation === "walking" || actor.animation === "running") {
      if (actor.activity !== "jobseeker-hustle") {
        this.setActorActivity(actor, "jobseeker-hustle", actor.stateRemainingMs);
      }
      const speed =
        actor.animation === "running" ? personality.runSpeed : personality.walkSpeed;
      const remaining = actor.targetX - actor.x;
      const dist = Math.abs(remaining);
      const beforeSample = samplePlatformTerrain(platform, actor.x);

      if (dist <= 3 || actor.stateRemainingMs <= 0) {
        actor.vx = 0;
        actor.hopVy = 0;
        actor.y = beforeSample.topY;
        actor.justExercised = true;
        actor.parkourStep = (actor.parkourStep + 1) % 11;
        const drillDuration =
          actor.parkourStep === 1 ||
          actor.parkourStep === 3 ||
          actor.parkourStep === 7 ||
          actor.parkourStep === 8
            ? randomBetween(850, 1450)
            : randomBetween(280, 440);
        this.assignNextAutonomousActivity(actor, env, "idle");
        actor.stateRemainingMs = drillDuration;
        return;
      }

      actor.direction = remaining >= 0 ? 1 : -1;
      const arrivalFactor = clamp(dist / 22, 0.28, 1);
      const desiredVx = actor.direction * speed * arrivalFactor;
      actor.vx += (desiredVx - actor.vx) * (1 - Math.exp(-dtSec * 12));
      actor.x = clamp(actor.x + actor.vx * dtSec, platform.xMin, platform.xMax);

      const ground = samplePlatformTerrain(platform, actor.x);
      const grounded = actor.hopVy === 0 && Math.abs(actor.y - beforeSample.topY) <= 3;

      // Hop over word spaces ("Useful" -> "tools.") and scramble up tall ascenders ('f', 'l', 't')
      if (grounded) {
        if (ground.segment?.isGap && !beforeSample.segment?.isGap) {
          actor.hopVy = -145;
        } else if (ground.topY < actor.y - 5.5) {
          const rise = Math.max(8, actor.y - ground.topY) + 8;
          actor.hopVy = -Math.max(152, Math.sqrt(2 * 780 * rise));
          actor.scaleX = 0.94;
          actor.scaleY = 1.07;
        }
      }

      if (actor.hopVy !== 0 || actor.y < ground.topY - 1.5) {
        actor.hopVy += 780 * dtSec;
        actor.y += actor.hopVy * dtSec;
        if (actor.y >= ground.topY && actor.hopVy > 0) {
          if (actor.hopVy > 95) {
            actor.scaleX = 1.09;
            actor.scaleY = 0.91;
          }
          actor.y = ground.topY;
          actor.hopVy = 0;
        }
      } else {
        actor.y += (ground.topY - actor.y) * (1 - Math.exp(-dtSec * 24));
      }

      actor.stridePhase = (actor.stridePhase + Math.abs(actor.vx) * dtSec * 0.148) % 1;
      actor.tiltDeg = (actor.vx / Math.max(1, personality.runSpeed)) * 3.8;
      return;
    }

    const restedSample = samplePlatformTerrain(platform, actor.x);
    actor.vx = 0;

    // Active jobseeker prep & checking drills during Hero ledge pauses
    if (actor.activity === "jobseeker-prep-hops" && actor.stateRemainingMs > 180) {
      const grounded = actor.hopVy === 0 && Math.abs(actor.y - restedSample.topY) <= 2;
      if (grounded) {
        actor.hopVy = -132;
        actor.scaleX = 0.93;
        actor.scaleY = 1.08;
      }
      actor.hopVy += 740 * dtSec;
      actor.y += actor.hopVy * dtSec;
      if (actor.y >= restedSample.topY && actor.hopVy > 0) {
        actor.y = restedSample.topY;
        actor.hopVy = 0;
        actor.scaleX = 1.1;
        actor.scaleY = 0.9;
      }
    } else {
      actor.hopVy = 0;
      actor.y = restedSample.topY;
      if (actor.activity === "jobseeker-nod") {
        const dip = 0.5 - 0.5 * Math.cos(actor.activityPhase * 1.1);
        actor.scaleX = 1 + dip * 0.05;
        actor.scaleY = 1 - dip * 0.06;
      } else if (actor.activity === "jobseeker-review-cv") {
        actor.tiltDeg = 3 + Math.sin(actor.activityPhase * 0.7) * 3;
      } else if (actor.activity === "jobseeker-point-upload") {
        this.uploadCueActive = true;
        actor.tiltDeg = 4 + Math.sin(actor.activityPhase * 1.4) * 3.2;
        actor.lookY = 0.85;
      }
    }

    // Anticipatory gaze toward next vertical ledge
    if (actor.parkourStep >= 8) {
      actor.lookY += (-0.75 - actor.lookY) * (1 - Math.exp(-dtSec * 8));
    } else if (
      actor.parkourStep === 1 ||
      actor.parkourStep === 3 ||
      actor.parkourStep === 5 ||
      actor.parkourStep === 7
    ) {
      actor.lookY += (0.75 - actor.lookY) * (1 - Math.exp(-dtSec * 8));
    }

    if (actor.stateRemainingMs > 0) return;

    const launchJump = (dest: MascotPlatform, nextStep: number, preferredX?: number) => {
      const targetX = clamp(
        preferredX ?? actor.x + randomBetween(-34, 34),
        dest.xMin,
        dest.xMax
      );
      const destY = samplePlatformTerrain(dest, targetX).topY;
      const dy = Math.abs(destY - actor.y);
      const goingUp = destY < actor.y;
      actor.direction = targetX >= actor.x ? 1 : -1;
      actor.hopVy = 0;
      actor.hang = null;
      actor.jump = {
        startX: actor.x,
        startY: actor.y,
        targetX,
        targetY: destY,
        peakHeight: goingUp
          ? clamp(dy * 0.38 + 26, 30, 58)
          : clamp(dy * 0.18 + 20, 22, 42),
        durationMs: clamp(460 + dy * 1.15, 480, 660),
        elapsedMs: 0,
        anticipationMs: 120,
        targetPlatformId: dest.id,
      };
      actor.parkourStep = nextStep;
      transitionToState(actor, "jumping", 900);
    };

    const launchWalk = (ledge: MascotPlatform, preferEdge?: "cta") => {
      const span = ledge.xMax - ledge.xMin;
      const mid = (ledge.xMin + ledge.xMax) * 0.5;
      let destX: number;
      if (preferEdge === "cta" && cta) {
        destX = randomBetween(
          clamp(cta.xMin, ledge.xMin, ledge.xMax),
          clamp(cta.xMax, ledge.xMin, ledge.xMax)
        );
      } else {
        destX =
          actor.x < mid
            ? randomBetween(mid + span * 0.08, ledge.xMax)
            : randomBetween(ledge.xMin, mid - span * 0.08);
      }
      actor.targetX = clamp(destX, ledge.xMin, ledge.xMax);
      actor.direction = actor.targetX >= actor.x ? 1 : -1;
      transitionToState(actor, "walking", 2200);
    };

    // Re-sync parkourStep safely if platform changed externally (resize/reflow)
    if (line1 && platform.id === line1.id && actor.parkourStep > 1) {
      actor.parkourStep = 0;
    } else if (
      line2 &&
      platform.id === line2.id &&
      actor.parkourStep !== 2 &&
      actor.parkourStep !== 3 &&
      actor.parkourStep !== 10
    ) {
      actor.parkourStep = 2;
    } else if (
      desc &&
      platform.id === desc.id &&
      actor.parkourStep !== 4 &&
      actor.parkourStep !== 5 &&
      actor.parkourStep !== 9
    ) {
      actor.parkourStep = 4;
    } else if (
      cta &&
      platform.id === cta.id &&
      actor.parkourStep !== 6 &&
      actor.parkourStep !== 7
    ) {
      actor.parkourStep = 6;
    } else if (upload && platform.id === upload.id && actor.parkourStep !== 8) {
      actor.parkourStep = 8;
    }

    switch (actor.parkourStep) {
      case 0:
        if (line1) launchWalk(line1);
        return;

      case 1:
        // Going DOWN: jump from Line 1 onto Line 2
        if (line2) {
          launchJump(line2, 2);
          return;
        }
        break;

      case 2:
        if (line2) {
          launchWalk(line2);
          return;
        }
        break;

      case 3:
        // Going DOWN: jump from Line 2 onto Hero Description
        if (desc) {
          launchJump(desc, 4);
          return;
        }
        if (cta) {
          launchJump(cta, 6);
          return;
        }
        break;

      case 4:
        if (desc) {
          launchWalk(desc, "cta");
          return;
        }
        break;

      case 5:
        // Going DOWN: jump from Hero Description onto Browse All Tools button
        if (cta) {
          launchJump(cta, 6);
          return;
        }
        if (line2) {
          launchJump(line2, 9);
          return;
        }
        break;

      case 6:
        if (cta) {
          launchWalk(cta);
          return;
        }
        break;

      case 7:
        // Going DOWN/ACROSS: jump from Browse All Tools onto the Hero Upload icon button
        if (upload) {
          launchJump(upload, 8, (upload.xMin + upload.xMax) * 0.5);
          return;
        }
        if (desc) {
          launchJump(desc, 9);
          return;
        }
        if (line2) {
          launchJump(line2, 10);
          return;
        }
        if (line1) {
          launchJump(line1, 0);
          return;
        }
        break;

      case 8:
        // Going UP: jump from Upload icon back up to Hero Description
        if (desc) {
          launchJump(desc, 9);
          return;
        }
        if (cta) {
          launchJump(cta, 6);
          return;
        }
        if (line2) {
          launchJump(line2, 10);
          return;
        }
        if (line1) {
          launchJump(line1, 0);
          return;
        }
        break;

      case 9:
        // Going UP: jump cleanly onto Line 2 (no hanging)
        if (line2) {
          launchJump(line2, 10);
          return;
        }
        if (line1) {
          launchJump(line1, 0);
          return;
        }
        break;

      case 10:
      default:
        // Going UP: jump cleanly onto Line 1 (no hanging)
        if (line1) {
          launchJump(line1, 0);
          return;
        }
        break;
    }

    launchWalk(platform);
  }

  /**
   * Earnest cursor-chasing behavior inside `#tools` ("All Tools" section).
   * Returns `true` when actively pursuing or reacting to the cursor inside `#tools`.
   */
  private stepCursorChaser(
    actor: MascotActorState,
    platform: MascotPlatform,
    platformMap: Map<string, MascotPlatform>,
    env: MascotEnvironmentSnapshot,
    dtSec: number
  ): boolean {
    const bounds = env.toolsSectionBounds;
    if (!this.pointer.active || !bounds) return false;

    const pointerInTools =
      this.pointer.y >= bounds.top - 64 &&
      this.pointer.y <= bounds.bottom + 64 &&
      this.pointer.x >= -20 &&
      this.pointer.x <= env.width + 20;

    if (!pointerInTools) return false;

    // When cursor rests motionless in `#tools` for >5.2s, return Orange to autonomous gaming/music
    const desiredX = clamp(this.pointer.x, platform.xMin, platform.xMax);
    const dx = desiredX - actor.x;
    const absDx = Math.abs(dx);
    if (this.pointer.idleMs > 5200 && absDx <= 18) {
      return false;
    }

    // Switch between top & bottom `#tools` runways when the cursor moves across halves
    const topRunway = platformMap.get("tools-top-runway");
    const bottomRunway = platformMap.get("tools-bottom-runway");
    if (topRunway && bottomRunway && actor.reactionCooldownMs <= 0) {
      const splitY = (topRunway.y + bottomRunway.y) * 0.52;
      const wantBottom =
        actor.platformId === topRunway.id &&
        (this.pointer.y > splitY + 44 ||
          (this.pointer.x < topRunway.xMin - 40 && this.pointer.y > topRunway.y + 32));
      const wantTop =
        actor.platformId === bottomRunway.id &&
        this.pointer.y < splitY - 44 &&
        this.pointer.x >= topRunway.xMin - 24;

      if (wantBottom || wantTop) {
        const dest = wantBottom ? bottomRunway : topRunway;
        const jumpX = clamp(this.pointer.x, dest.xMin, dest.xMax);
        const verticalSpan = Math.abs(dest.y - actor.y);
        actor.direction = jumpX >= actor.x ? 1 : -1;
        actor.jump = {
          startX: actor.x,
          startY: actor.y,
          targetX: jumpX,
          targetY: dest.y,
          peakHeight: clamp(26 + verticalSpan * 0.14, 28, 62),
          durationMs: clamp(420 + verticalSpan * 0.55, 440, 650),
          elapsedMs: 0,
          anticipationMs: 115,
          targetPlatformId: dest.id,
        };
        transitionToState(actor, "jumping", 850);
        actor.reactionCooldownMs = 1500;
        return true;
      }
    }

    const rawPointerDx = this.pointer.x - actor.x;

    // Caught up horizontally with the cursor!
    if (absDx <= 14) {
      actor.vx *= Math.exp(-dtSec * 16);
      if (Math.abs(actor.vx) < 2) actor.vx = 0;
      actor.y = platform.y;
      if (Math.abs(rawPointerDx) > 6) {
        actor.direction = rawPointerDx >= 0 ? 1 : -1;
      }

      // If cursor is beyond our runway's left edge (over "All Tools" heading), lean & wave eagerly!
      const blockedAtEdge = Math.abs(rawPointerDx) > 42;
      if (blockedAtEdge) {
        actor.tiltDeg +=
          ((rawPointerDx >= 0 ? 4.5 : -4.5) - actor.tiltDeg) *
          (1 - Math.exp(-dtSec * 10));
        if (actor.animation !== "waving") {
          transitionToState(actor, "waving", 1500);
        }
      } else if (actor.animation === "walking" || actor.animation === "running") {
        transitionToState(actor, "looking", 1400);
      } else if (
        actor.animation === "looking" &&
        actor.stateElapsedMs > 1250 &&
        actor.reactionCooldownMs <= 0
      ) {
        transitionToState(actor, "waving", 1500);
        actor.reactionCooldownMs = 3400;
      }
      return true;
    }

    // Actively sprint or trot to catch up with the user's cursor!
    const isSprinting = absDx > 82;
    const targetMode = isSprinting ? "running" : "walking";
    if (actor.animation !== targetMode) {
      actor.animation = targetMode;
      actor.stateRemainingMs = 2000;
    }

    actor.direction = dx >= 0 ? 1 : -1;
    const maxChaseSpeed = isSprinting ? 148 : 86;
    const arrivalFactor = clamp(absDx / 34, 0.25, 1);
    const desiredVx = actor.direction * maxChaseSpeed * arrivalFactor;
    actor.vx += (desiredVx - actor.vx) * (1 - Math.exp(-dtSec * 11));

    actor.x = clamp(actor.x + actor.vx * dtSec, platform.xMin, platform.xMax);
    actor.y = samplePlatformTerrain(platform, actor.x).topY;
    actor.targetX = desiredX;

    const cycleRate = isSprinting ? 0.155 : 0.125;
    actor.stridePhase = (actor.stridePhase + Math.abs(actor.vx) * dtSec * cycleRate) % 1;
    actor.tiltDeg = (actor.vx / 148) * 5.8;
    return true;
  }

  private handleContextualUiSignals(env: MascotEnvironmentSnapshot): void {
    // CTA hover reaction: Hero Title Climber cheers subtly without blocking clicks
    if (env.ctaHovered && !this.prevCtaHovered) {
      for (const actor of this.actors.values()) {
        if (
          actor.role === "title-climber" &&
          isInterruptible(actor.animation) &&
          actor.reactionCooldownMs <= 0
        ) {
          transitionToState(actor, "celebrating", 1300);
          actor.reactionCooldownMs = 3000;
        }
      }
    }

    // File drag onto page: curious surprised perk-up
    if (env.fileDragging) {
      for (const actor of this.actors.values()) {
        if (
          actor.reactionCooldownMs <= 0 &&
          (actor.animation === "idle" ||
            actor.animation === "sitting" ||
            actor.animation === "sleeping")
        ) {
          transitionToState(actor, "surprised", 1100);
          actor.reactionCooldownMs = 3500;
        }
      }
    }
  }

  private updateCursorGaze(
    actor: MascotActorState,
    curiosityRadius: number,
    effectiveScale: number,
    dtSec: number
  ): void {
    const personality = MASCOT_PERSONALITIES[actor.characterId];
    const centerY = actor.y - personality.footY * effectiveScale * 0.58;
    const smooth = 1 - Math.exp(-dtSec * 10);

    if (!this.pointer.active || actor.animation === "sleeping") {
      actor.lookX += (0 - actor.lookX) * smooth;
      actor.lookY += (0 - actor.lookY) * smooth;
      return;
    }

    const dx = this.pointer.x - actor.x;
    const dy = this.pointer.y - centerY;
    const dist = Math.hypot(dx, dy);

    if (dist <= curiosityRadius) {
      const strength = 1 - dist / curiosityRadius;
      const nx = clamp(dx / 90, -1, 1) * (0.45 + 0.55 * strength);
      const ny = clamp(dy / 90, -1, 1) * (0.45 + 0.55 * strength);
      actor.lookX += (nx - actor.lookX) * smooth;
      actor.lookY += (ny - actor.lookY) * smooth;

      if (
        actor.role === "ambient" &&
        dist < 76 &&
        actor.animation === "idle" &&
        actor.stateElapsedMs > 700 &&
        actor.reactionCooldownMs <= 0
      ) {
        actor.direction = dx >= 0 ? 1 : -1;
        transitionToState(
          actor,
          Math.random() < 0.35 ? "waving" : "looking",
          randomBetween(1400, 2300)
        );
        actor.reactionCooldownMs = 4200;
      }
    } else {
      actor.lookX += (0 - actor.lookX) * smooth;
      actor.lookY += (0 - actor.lookY) * smooth;
    }
  }

  private prepareWalkTarget(
    actor: MascotActorState,
    platform: MascotPlatform,
    platformMap: Map<string, MascotPlatform>,
    tier: MascotEnvironmentSnapshot["tier"],
    mode: "walking" | "running",
    durationMs: number
  ): void {
    const personality = MASCOT_PERSONALITIES[actor.characterId];

    const isWideRoamer = actor.characterId === "default-otter";
    const isShortHopper = actor.characterId === "lime-thinker";

    if (
      (tier !== "mobile" || isWideRoamer || isShortHopper) &&
      platform.neighbors.length > 0 &&
      Math.random() < personality.jumpChance
    ) {
      const candidateNeighbors = isShortHopper
        ? platform.neighbors.filter((nid) => {
            const np = platformMap.get(nid);
            if (!np) return false;
            const nearX = clamp(actor.x, np.xMin + 12, np.xMax - 12);
            const nearY = samplePlatformTerrain(np, nearX).topY;
            return Math.hypot(nearX - actor.x, nearY - actor.y) <= 210;
          })
        : platform.neighbors;
      const neighborId =
        candidateNeighbors.length > 0
          ? candidateNeighbors[Math.floor(Math.random() * candidateNeighbors.length)]
          : undefined;
      const neighbor = neighborId ? platformMap.get(neighborId) : undefined;
      const occupied = Array.from(this.actors.values()).some(
        (other) =>
          other.instanceId !== actor.instanceId && other.platformId === neighborId
      );

      if (neighbor && !occupied) {
        const goingRight = neighbor.bounds.left >= platform.bounds.left;
        const targetX = isWideRoamer
          ? clamp(
              randomBetween(neighbor.xMin + 14, neighbor.xMax - 14),
              neighbor.xMin,
              neighbor.xMax
            )
          : isShortHopper
            ? clamp(
                actor.x + randomBetween(-52, 52),
                neighbor.xMin + 12,
                neighbor.xMax - 12
              )
            : goingRight
              ? clamp(neighbor.xMin + 16, neighbor.xMin, neighbor.xMax)
              : clamp(neighbor.xMax - 16, neighbor.xMin, neighbor.xMax);

        const targetY = samplePlatformTerrain(neighbor, targetX).topY;
        const launchX = isShortHopper
          ? clamp(targetX, platform.xMin, platform.xMax)
          : goingRight
            ? platform.xMax
            : platform.xMin;
        const edgeTolerance = isShortHopper ? 36 : 44;
        if (
          Math.abs(actor.x - launchX) <= edgeTolerance ||
          platform.kind === "hero-stage" ||
          isWideRoamer
        ) {
          const jumpDist = Math.hypot(targetX - actor.x, targetY - actor.y);
          const maxDist = isWideRoamer ? 1500 : 210;
          if (jumpDist <= maxDist) {
            actor.direction = targetX >= actor.x ? 1 : -1;
            actor.jump = {
              startX: actor.x,
              startY: actor.y,
              targetX,
              targetY,
              peakHeight: isShortHopper
                ? clamp(18 + jumpDist * 0.14, 18, 42)
                : clamp(
                    30 + Math.abs(targetY - actor.y) * 0.24 + jumpDist * 0.11,
                    30,
                    96
                  ),
              durationMs: isShortHopper
                ? clamp(360 + jumpDist * 1.1, 380, 620)
                : clamp(420 + jumpDist * 0.78, 450, 960),
              elapsedMs: 0,
              anticipationMs: 130,
              targetPlatformId: neighbor.id,
            };
            transitionToState(actor, "jumping", 1200);
            return;
          }
        } else {
          actor.targetX = launchX;
          actor.direction = launchX >= actor.x ? 1 : -1;
          transitionToState(actor, mode, durationMs);
          return;
        }
      }
    }

    const span = platform.xMax - platform.xMin;
    if (span < 20) {
      transitionToState(actor, "idle", randomBetween(2400, 4200));
      return;
    }

    const mid = (platform.xMin + platform.xMax) * 0.5;
    const preferRight = actor.x < mid ? Math.random() < 0.78 : Math.random() < 0.22;
    const targetX = preferRight
      ? randomBetween(Math.max(actor.x + 24, mid), platform.xMax)
      : randomBetween(platform.xMin, Math.min(actor.x - 24, mid));

    actor.targetX = clamp(targetX, platform.xMin, platform.xMax);
    actor.direction = actor.targetX >= actor.x ? 1 : -1;
    transitionToState(actor, mode, durationMs);
  }

  private stepHorizontalMove(
    actor: MascotActorState,
    platform: MascotPlatform,
    platformMap: Map<string, MascotPlatform>,
    env: MascotEnvironmentSnapshot,
    dtSec: number
  ): void {
    const personality = MASCOT_PERSONALITIES[actor.characterId];
    const maxSpeed =
      actor.animation === "running" ? personality.runSpeed : personality.walkSpeed;
    const remaining = actor.targetX - actor.x;
    const dist = Math.abs(remaining);

    if (dist <= 2.5 || actor.stateRemainingMs <= 0) {
      actor.vx = 0;
      const atEdge =
        Math.abs(actor.x - platform.xMax) <= 8 || Math.abs(actor.x - platform.xMin) <= 8;
      const isWideRoamer = actor.characterId === "default-otter";
      const isShortHopper = actor.characterId === "lime-thinker";
      if (
        atEdge &&
        (env.tier !== "mobile" || isWideRoamer || isShortHopper) &&
        platform.neighbors.length > 0 &&
        Math.random() < personality.jumpChance * 1.1
      ) {
        const dir = actor.direction;
        const directionalId = platform.neighbors.find((nid) => {
          const np = platformMap.get(nid);
          if (!np) return false;
          if (isShortHopper) {
            const nearX = clamp(actor.x, np.xMin + 12, np.xMax - 12);
            const nearY = samplePlatformTerrain(np, nearX).topY;
            return Math.hypot(nearX - actor.x, nearY - actor.y) <= 210;
          }
          return dir > 0 ? np.xMin > actor.x : np.xMax < actor.x;
        });
        const candidateId =
          directionalId ??
          (isWideRoamer
            ? platform.neighbors[Math.floor(Math.random() * platform.neighbors.length)]
            : undefined);
        const neighbor = candidateId ? platformMap.get(candidateId) : undefined;
        const occupied =
          neighbor &&
          Array.from(this.actors.values()).some(
            (o) => o.instanceId !== actor.instanceId && o.platformId === neighbor.id
          );
        if (neighbor && !occupied) {
          const targetX = isWideRoamer
            ? clamp(
                randomBetween(neighbor.xMin + 14, neighbor.xMax - 14),
                neighbor.xMin,
                neighbor.xMax
              )
            : isShortHopper
              ? clamp(
                  actor.x + randomBetween(-48, 48),
                  neighbor.xMin + 12,
                  neighbor.xMax - 12
                )
              : dir > 0
                ? clamp(neighbor.xMin + 16, neighbor.xMin, neighbor.xMax)
                : clamp(neighbor.xMax - 16, neighbor.xMin, neighbor.xMax);
          const targetY = samplePlatformTerrain(neighbor, targetX).topY;
          const jumpDist = Math.hypot(targetX - actor.x, targetY - actor.y);
          const maxDist = isWideRoamer ? 1500 : 210;
          if (jumpDist <= maxDist) {
            actor.direction = targetX >= actor.x ? 1 : -1;
            actor.jump = {
              startX: actor.x,
              startY: actor.y,
              targetX,
              targetY,
              peakHeight: isShortHopper
                ? clamp(18 + jumpDist * 0.14, 18, 42)
                : clamp(
                    30 + Math.abs(targetY - actor.y) * 0.24 + jumpDist * 0.12,
                    30,
                    92
                  ),
              durationMs: isShortHopper
                ? clamp(360 + jumpDist * 1.1, 380, 620)
                : clamp(430 + jumpDist * 0.85, 450, 920),
              elapsedMs: 0,
              anticipationMs: 130,
              targetPlatformId: neighbor.id,
            };
            transitionToState(actor, "jumping", 1050);
            return;
          }
        }
      }

      const next = pickNextNaturalState(actor, platform, env.tier);
      transitionToState(actor, next.state, next.durationMs);
      return;
    }

    actor.direction = remaining >= 0 ? 1 : -1;
    const arrivalFactor = clamp(dist / 28, 0.22, 1);
    const desiredVx = actor.direction * maxSpeed * arrivalFactor;
    const accel = 1 - Math.exp(-dtSec * 9.5);
    actor.vx += (desiredVx - actor.vx) * accel;

    actor.x = clamp(actor.x + actor.vx * dtSec, platform.xMin, platform.xMax);
    actor.y = samplePlatformTerrain(platform, actor.x).topY;

    const cycleRate = actor.animation === "running" ? 0.145 : 0.12;
    actor.stridePhase = (actor.stridePhase + Math.abs(actor.vx) * dtSec * cycleRate) % 1;
    actor.tiltDeg = (actor.vx / personality.runSpeed) * 4.2;
  }

  private stepHang(
    actor: MascotActorState,
    hang: NonNullable<MascotActorState["hang"]>,
    platformMap: Map<string, MascotPlatform>,
    effectiveScale: number,
    dtMs: number
  ): void {
    hang.elapsedMs += dtMs;
    hang.swingPhase += (dtMs / 1000) * 5.8;

    actor.x = hang.gripX + Math.sin(hang.swingPhase) * 2;
    actor.y = hang.gripY;
    actor.tiltDeg = Math.sin(hang.swingPhase) * 12;
    actor.lookY = -0.75;
    actor.scaleX = 0.97;
    actor.scaleY = 1.04;

    if (hang.elapsedMs < hang.durationMs) return;

    const dest = platformMap.get(hang.nextTargetPlatformId);
    if (!dest) {
      actor.hang = null;
      transitionToState(actor, "idle", 500);
      return;
    }

    const personality = MASCOT_PERSONALITIES[actor.characterId];
    const handToFootSpan = (personality.footY - personality.hangGripY) * effectiveScale;
    const targetX = clamp(hang.gripX + randomBetween(-10, 10), dest.xMin, dest.xMax);
    const destY = samplePlatformTerrain(dest, targetX).topY;
    actor.direction = targetX >= actor.x ? 1 : -1;
    actor.parkourStep = hang.nextParkourStep;

    // Pull body smoothly UP from the exact hanging foot Y onto the top of the letter
    actor.y = hang.gripY + handToFootSpan;
    actor.climb = {
      startX: actor.x,
      startY: hang.gripY + handToFootSpan,
      targetX,
      targetY: destY,
      durationMs: 420,
      elapsedMs: 0,
      targetPlatformId: dest.id,
    };
    actor.hang = null;
    actor.animation = "climbing";
    actor.stateRemainingMs = 650;
    actor.stateElapsedMs = 0;
  }

  private stepClimb(
    actor: MascotActorState,
    climb: NonNullable<MascotActorState["climb"]>,
    platformMap: Map<string, MascotPlatform>,
    dtMs: number
  ): void {
    climb.elapsedMs += dtMs;
    const rawT = Math.min(1, climb.elapsedMs / climb.durationMs);
    // Smooth sine ease-in-out vertical scramble with slight lively wiggle
    const smoothT = 0.5 - 0.5 * Math.cos(rawT * Math.PI);
    const scrambleWiggle = Math.sin(rawT * Math.PI * 5) * 1.6;

    actor.x = climb.startX + (climb.targetX - climb.startX) * smoothT + scrambleWiggle;
    actor.y = climb.startY + (climb.targetY - climb.startY) * smoothT;

    // Advance hand-over-hand climbing cycle
    actor.stridePhase = (actor.stridePhase + (dtMs / 1000) * 3.1) % 1;
    actor.tiltDeg = Math.sin(actor.stridePhase * Math.PI * 2) * 5;
    actor.lookY = climb.targetY >= climb.startY ? 0.85 : -0.85;
    actor.scaleX = 0.96;
    actor.scaleY = 1.05;

    if (rawT >= 1) {
      const dest = platformMap.get(climb.targetPlatformId);
      actor.platformId = climb.targetPlatformId;
      if (dest) {
        actor.surfaceTone = dest.surfaceTone;
      }
      actor.x = climb.targetX;
      actor.y = climb.targetY;
      actor.targetX = climb.targetX;
      actor.climb = null;
      transitionToState(actor, "landing", 190);
    }
  }

  private stepJump(
    actor: MascotActorState,
    jump: NonNullable<MascotActorState["jump"]>,
    platformMap: Map<string, MascotPlatform>,
    dtMs: number
  ): void {
    jump.elapsedMs += dtMs;

    if (jump.elapsedMs < jump.anticipationMs) {
      const p = jump.elapsedMs / jump.anticipationMs;
      const crouch = Math.sin(p * Math.PI * 0.5);
      actor.scaleX = 1 + 0.14 * crouch;
      actor.scaleY = 1 - 0.15 * crouch;
      actor.tiltDeg = actor.direction * 3 * crouch;
      return;
    }

    const flightElapsed = jump.elapsedMs - jump.anticipationMs;
    const t = Math.min(1, flightElapsed / jump.durationMs);
    const smoothT = t * (2 - t) * 0.35 + t * 0.65;
    const robotArcX =
      actor.role === "icon-robot" && Math.abs(jump.targetX - jump.startX) < 12
        ? -44 * Math.sin(t * Math.PI)
        : 0;
    actor.x = jump.startX + (jump.targetX - jump.startX) * smoothT + robotArcX;
    const baseY = jump.startY + (jump.targetY - jump.startY) * t;
    const arcOffset = 4 * jump.peakHeight * t * (1 - t);
    actor.y = baseY - arcOffset;

    const verticalVelocityFactor = 1 - 2 * t;
    const stretch = Math.abs(verticalVelocityFactor) * 0.09;
    actor.scaleX = 1 - stretch * 0.75;
    actor.scaleY = 1 + stretch;
    actor.tiltDeg = actor.direction * verticalVelocityFactor * -6;

    if (t >= 1) {
      const dest = platformMap.get(jump.targetPlatformId);
      actor.platformId = jump.targetPlatformId;
      if (dest) {
        actor.surfaceTone = dest.surfaceTone;
      }
      actor.x = jump.targetX;
      actor.y = jump.targetY;
      actor.targetX = jump.targetX;
      const queuedHang = actor.hang;
      actor.jump = null;
      if (queuedHang) {
        actor.x = queuedHang.gripX;
        actor.y = queuedHang.gripY;
        actor.animation = "hanging";
        actor.stateRemainingMs = queuedHang.durationMs + 150;
        actor.stateElapsedMs = 0;
        actor.vx = 0;
      } else {
        transitionToState(actor, "landing", actor.role === "title-climber" ? 200 : 260);
      }
    }
  }

  private handleMultiMascotInteractions(
    actors: MascotActorState[],
    platformMap: Map<string, MascotPlatform>
  ): void {
    for (let i = 0; i < actors.length; i++) {
      for (let j = i + 1; j < actors.length; j++) {
        const a = actors[i];
        const b = actors[j];

        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy);

        if (Math.abs(dy) < 42 && Math.abs(dx) < 68) {
          const pa = platformMap.get(a.platformId);
          const pb = platformMap.get(b.platformId);
          const sign = dx >= 0 ? 1 : -1;
          if (pa && (a.animation === "walking" || a.animation === "running")) {
            a.direction = -sign as 1 | -1;
            a.targetX = sign > 0 ? pa.xMin : pa.xMax;
          }
          if (pb && (b.animation === "walking" || b.animation === "running")) {
            b.direction = sign as 1 | -1;
            b.targetX = sign > 0 ? pb.xMax : pb.xMin;
          }
        }

        if (
          dist > 64 &&
          dist < 320 &&
          a.role !== "title-climber" &&
          b.role !== "title-climber" &&
          a.socialCooldownMs <= 0 &&
          b.socialCooldownMs <= 0 &&
          isRestingState(a.animation) &&
          isRestingState(b.animation) &&
          a.animation !== "sleeping" &&
          b.animation !== "sleeping"
        ) {
          // Asymmetrical social glance/wave so mascots feel aware without mirroring robotically
          a.direction = dx >= 0 ? 1 : -1;
          transitionToState(a, Math.random() < 0.55 ? "looking" : "waving", 1300);
          b.direction = dx >= 0 ? -1 : 1;
          transitionToState(b, "looking", 950);
          a.socialCooldownMs = randomBetween(18000, 29000);
          b.socialCooldownMs = randomBetween(21000, 34000);
        }
      }
    }
  }
}
