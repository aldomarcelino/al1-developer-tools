import { BRAND_COLORS } from "../../../lib/brand-colors.ts";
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
  DoodleShapeKind,
  MascotActivityId,
  MascotActorState,
  MascotEnvironmentSnapshot,
  MascotInstanceId,
  MascotPlatform,
  MascotSlotConfig,
} from "./types.ts";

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
      // Spawn The Hacker on the rightmost toolkit card (`For Developers` on desktop)
      if (slot.characterId === "black-hacker") {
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
    "emerald-athlete": "athlete-jog",
    "orange-gamer": "gamer-focus",
    "pink-artist": "artist-paint",
    "lime-thinker": "thinker-ponder",
    "black-hacker": "hacker-idle",
    chef: "chef-prep",
  };

export class MascotBehaviorEngine {
  private actors = new Map<MascotInstanceId, MascotActorState>();
  private doodles: ArtistDoodle[] = [];
  private nextDoodleId = 1;
  private pointer: {
    x: number;
    y: number;
    active: boolean;
    idleMs: number;
    footerX: number;
    footerY: number;
    footerActive: boolean;
  } = {
    x: 0,
    y: 0,
    active: false,
    idleMs: 0,
    footerX: 0,
    footerY: 0,
    footerActive: false,
  };
  private prevCtaHovered = false;

  public getActors(): MascotActorState[] {
    return Array.from(this.actors.values());
  }

  public getDoodles(): readonly ArtistDoodle[] {
    return this.doodles;
  }

  public setPointer(
    x: number,
    y: number,
    active: boolean,
    footerX?: number,
    footerY?: number,
    footerActive?: boolean
  ): void {
    const moved = Math.hypot(x - this.pointer.x, y - this.pointer.y) > 2;
    this.pointer.x = x;
    this.pointer.y = y;
    this.pointer.active = active;
    this.pointer.footerX = footerX ?? this.pointer.footerX;
    this.pointer.footerY = footerY ?? this.pointer.footerY;
    this.pointer.footerActive = footerActive ?? false;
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
        actor.coordinateSpace = currentPlatform.coordinateSpace ?? "home";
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
          actor.coordinateSpace = replacement.coordinateSpace ?? "home";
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
            : slot.characterId === "pink-artist"
              ? 0.62
              : 0.45;
      const spawnX = clamp(
        platform.xMin + (platform.xMax - platform.xMin) * spawnRatio,
        platform.xMin,
        platform.xMax
      );

      const openingActivity = defaultActivityFor(slot.characterId);
      this.actors.set(instanceId, {
        instanceId,
        characterId: slot.characterId,
        role: slot.role,
        scaleMultiplier: slot.scaleMultiplier,
        platformId: platform.id,
        surfaceTone: platform.surfaceTone,
        coordinateSpace: platform.coordinateSpace ?? "home",
        x: spawnX,
        y: samplePlatformTerrain(platform, spawnX).topY,
        vx: 0,
        hopVy: 0,
        targetX: spawnX,
        direction: slot.characterId === "pink-artist" && slot.role === "ambient" ? -1 : 1,
        animation: "idle",
        stateRemainingMs:
          slot.role === "title-climber"
            ? randomBetween(800, 1400)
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
    env: MascotEnvironmentSnapshot,
    nextAnimation: "idle" | "auto" = "auto"
  ): number {
    const picked = pickPersonalityActivity(actor, {
      activeDoodleCount: this.doodles.length,
      allowDoodles: Boolean(env.doodleZoneBounds),
    });

    const resolvedAnim = nextAnimation === "idle" ? "idle" : picked.animation;
    this.setActorActivity(actor, picked.activity, picked.durationMs, resolvedAnim);

    if (actor.characterId === "emerald-athlete") {
      if (picked.activity === "athlete-water-break") {
        actor.justExercised = false;
      } else {
        actor.justExercised = true;
      }
    }

    if (actor.characterId === "pink-artist") {
      if (picked.activity === "artist-doodle-star") {
        this.spawnArtistDoodle(actor, env, "star");
      } else if (picked.activity === "artist-doodle-circle") {
        this.spawnArtistDoodle(actor, env, "circle");
      } else if (picked.activity === "artist-doodle-wave") {
        this.spawnArtistDoodle(actor, env, "wave");
      } else if (picked.activity === "artist-erase") {
        for (const d of this.doodles) {
          d.erasing = true;
        }
      }
    }

    return picked.durationMs;
  }

  private spawnArtistDoodle(
    actor: MascotActorState,
    env: MascotEnvironmentSnapshot,
    kind: DoodleShapeKind
  ): void {
    const zone = env.doodleZoneBounds;
    if (!zone) return;

    // Limit to 3 active doodles inside Hero art so space stays clean and uncluttered
    while (this.doodles.length >= 3) {
      this.doodles.shift();
    }

    const palette = [
      BRAND_COLORS.surface,
      BRAND_COLORS.lime,
      BRAND_COLORS.lilac,
      BRAND_COLORS.ink,
    ];
    const color = palette[(this.nextDoodleId - 1) % palette.length];
    const offsetX = actor.direction * randomBetween(26, 46);
    const offsetY = -randomBetween(26, 54);

    const x = clamp(actor.x + offsetX, zone.left + 22, zone.right - 22);
    const y = clamp(actor.y + offsetY, zone.top + 22, zone.bottom - 22);

    this.doodles.push({
      id: this.nextDoodleId++,
      kind,
      x,
      y,
      scale: randomBetween(0.85, 1.18),
      rotationDeg: randomBetween(-14, 14),
      color,
      drawProgress: 0,
      opacity: 0,
      ageMs: 0,
      maxAgeMs: randomBetween(9500, 13500),
      erasing: false,
    });
  }

  private stepDoodles(dtMs: number): void {
    if (this.doodles.length === 0) return;
    const survivors: ArtistDoodle[] = [];

    for (const doodle of this.doodles) {
      doodle.ageMs += dtMs;
      if (doodle.erasing) {
        doodle.maxAgeMs = Math.min(doodle.maxAgeMs, doodle.ageMs + 950);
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

    // 1. Emerald — The Athlete: Energetic Hero vault OR instant athletic jumping-jack celebration
    if (actor.characterId === "emerald-athlete") {
      if (actor.role === "title-climber" && Math.random() < 0.65) {
        const routeOrder = [
          "hero-title-line-1",
          "hero-title-line-2",
          "hero-desc-ledge",
          "hero-cta-button",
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
          actor.activity = "athlete-jog";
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
          };
          actor.parkourStep = stepByPlatform[dest.id] ?? 0;
          transitionToState(actor, "jumping", 700);
          actor.reactionCooldownMs = 1100;
          return;
        }
      }

      actor.justExercised = true;
      this.setActorActivity(actor, "athlete-jacks", 1550, "celebrating");
      actor.reactionCooldownMs = 1500;
      return;
    }

    // 2. Orange — The Gamer: Victory controller celebration OR comic boss-fight surprise
    if (actor.characterId === "orange-gamer") {
      if (actor.activity === "gamer-win" || Math.random() < 0.36) {
        this.setActorActivity(actor, "gamer-surprise", 1300, "surprised");
      } else {
        this.setActorActivity(actor, "gamer-win", 1650, "celebrating");
      }
      actor.reactionCooldownMs = 1600;
      return;
    }

    // 3. Pink — The Artist: Instant geometric doodle beside Pink + joyful creative flourish
    if (actor.characterId === "pink-artist") {
      const shapes: DoodleShapeKind[] = ["star", "circle", "burst"];
      const kind = shapes[Math.floor(Math.random() * shapes.length)];
      this.spawnArtistDoodle(actor, env, kind);
      this.setActorActivity(actor, "artist-celebrate", 1600, "celebrating");
      actor.reactionCooldownMs = 1500;
      return;
    }

    // 4. Lime — The Thinker: Eureka lightbulb breakthrough + celebratory nod
    if (actor.characterId === "lime-thinker") {
      this.setActorActivity(actor, "thinker-eureka", 1750, "celebrating");
      actor.reactionCooldownMs = 1700;
      return;
    }

    // 5. Black — The Hacker: Projects holographic Ramupod cube + celebratory jump
    if (actor.characterId === "black-hacker") {
      this.setActorActivity(actor, "hacker-cube", 1750, "celebrating");
      actor.reactionCooldownMs = 1650;
      return;
    }

    // 6. Chef: Serves proud gleaming `rp` dish or joyful spatula hop
    const chefActivity =
      actor.activity === "chef-serve" ? "chef-celebrate" : "chef-serve";
    this.setActorActivity(actor, chefActivity, 1750, "celebrating");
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
        actor.activity === "athlete-jacks" ||
        actor.activity === "athlete-run-in-place" ||
        actor.activity === "hacker-laptop"
          ? 7.8
          : actor.activity === "gamer-combo" ||
              actor.activity === "gamer-groove" ||
              actor.activity === "chef-stir"
            ? 5.8
            : actor.activity === "artist-paint" ||
                actor.activity.startsWith("artist-doodle") ||
                actor.activity === "artist-erase"
              ? 4.4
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
            this.assignNextAutonomousActivity(actor, env, "idle");
            actor.stateRemainingMs = randomBetween(480, 900);
          } else {
            this.assignNextAutonomousActivity(actor, env, "auto");
          }
        }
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

      // Dedicated Role 2: Agile Emerald Athlete Hero Parkour (mixes athletic workouts + uneven letter climbing)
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
        if (actor.activity === "gamer-groove") {
          actor.tiltDeg = Math.sin(actor.activityPhase) * 5.2;
        } else if (actor.activity === "chef-stir") {
          actor.tiltDeg = Math.sin(actor.activityPhase) * 4.2;
        } else if (actor.activity === "artist-admire") {
          actor.tiltDeg = actor.direction * -6;
          actor.lookX = actor.direction * 0.72;
          actor.lookY = -0.35;
        } else if (actor.activity === "thinker-ponder") {
          actor.tiltDeg = 4.5;
          actor.lookY = -0.65;
        }
      }

      // Stationary state expiration -> pick next weighted state or personality activity
      actor.vx = 0;
      actor.y = platform.y;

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

  /**
   * Agile parkour loop for Emerald — The Athlete across the Hero stack:
   * - Going DOWN: sprints/hops across uneven letters of Line 1 -> jumps down to Line 2 ->
   *   sprints/hops across Line 2 -> jumps down to Hero Desc -> jumps down to `Browse All Tools` CTA.
   * - Going UP (zero-cut upward hang & pull-up): jumps up to Hero Desc -> jumps up to catch
   *   bottom of Line 2 (`hanging`), swings & pulls up onto Line 2 -> jumps up to catch bottom
   *   of Line 1 (`hanging`), swings & pulls up onto Line 1!
   */
  private stepTitleClimber(
    actor: MascotActorState,
    platform: MascotPlatform,
    platformMap: Map<string, MascotPlatform>,
    env: MascotEnvironmentSnapshot,
    effectiveScale: number,
    dtSec: number
  ): void {
    const line1 = platformMap.get("hero-title-line-1");
    const line2 = platformMap.get("hero-title-line-2");
    const desc = platformMap.get("hero-desc-ledge");
    const cta = platformMap.get("hero-cta-button");
    const personality = MASCOT_PERSONALITIES[actor.characterId];
    const handToFootSpan = (personality.footY - personality.hangGripY) * effectiveScale;

    // Drive active horizontal sprint along the current Hero ledge + per-letter terrain solver
    if (actor.animation === "walking" || actor.animation === "running") {
      if (actor.activity !== "athlete-jog") {
        this.setActorActivity(actor, "athlete-jog", actor.stateRemainingMs);
      }
      const speed = actor.animation === "running" ? 122 : 84;
      const remaining = actor.targetX - actor.x;
      const dist = Math.abs(remaining);
      const beforeSample = samplePlatformTerrain(platform, actor.x);

      if (dist <= 3 || actor.stateRemainingMs <= 0) {
        actor.vx = 0;
        actor.hopVy = 0;
        actor.y = beforeSample.topY;
        actor.justExercised = true;
        actor.parkourStep = (actor.parkourStep + 1) % 10;
        const drillDuration =
          actor.parkourStep === 1 || actor.parkourStep === 3 || actor.parkourStep === 7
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
      actor.tiltDeg = (actor.vx / 116) * 5.2;
      return;
    }

    const restedSample = samplePlatformTerrain(platform, actor.x);
    actor.vx = 0;

    // Active athletic workout drills during Hero ledge pauses (never static!)
    if (actor.activity === "athlete-practice-hops" && actor.stateRemainingMs > 180) {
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
      if (actor.activity === "athlete-squats") {
        const dip = 0.5 - 0.5 * Math.cos(actor.activityPhase * 1.1);
        actor.scaleX = 1 + dip * 0.1;
        actor.scaleY = 1 - dip * 0.12;
      } else if (actor.activity === "athlete-stretch") {
        actor.tiltDeg = Math.sin(actor.activityPhase * 0.7) * 7.5;
      }
    }

    // Anticipatory gaze toward next vertical ledge
    if (actor.parkourStep >= 7) {
      actor.lookY += (-0.75 - actor.lookY) * (1 - Math.exp(-dtSec * 8));
    } else if (
      actor.parkourStep === 1 ||
      actor.parkourStep === 3 ||
      actor.parkourStep === 5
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
          ? clamp(dy * 0.34 + 24, 28, 56)
          : clamp(dy * 0.18 + 20, 22, 42),
        durationMs: clamp(410 + dy * 1.05, 420, 560),
        elapsedMs: 0,
        anticipationMs: 115,
        targetPlatformId: dest.id,
      };
      actor.parkourStep = nextStep;
      transitionToState(actor, "jumping", 850);
    };

    /**
     * Jumps UP from below so hands arrive cleanly at `gripY` (0px position delta into `hanging`),
     * swings briefly ("bergelantung"), and pulls up onto the top of `dest`.
     */
    const launchJumpToHang = (
      dest: MascotPlatform,
      nextParkourStep: number,
      hangDurationMs: number
    ) => {
      const hangCandidates = (dest.terrain ?? []).filter((s) => s.canHang);
      let grabX = clamp(actor.x + randomBetween(-16, 16), dest.xMin, dest.xMax);
      let gripY = samplePlatformTerrain(dest, grabX).bottomY - 2;

      if (hangCandidates.length > 0) {
        let best = hangCandidates[0];
        let bestDist = Infinity;
        for (const seg of hangCandidates) {
          const cx = clamp((seg.xMin + seg.xMax) * 0.5, dest.xMin, dest.xMax);
          const d = Math.abs(cx - actor.x);
          if (d < bestDist) {
            bestDist = d;
            best = seg;
          }
        }
        grabX = clamp((best.xMin + best.xMax) * 0.5, dest.xMin, dest.xMax);
        gripY = best.bottomY - 2;
      }

      const feetAtCatchY = gripY + handToFootSpan;
      const dy = Math.abs(feetAtCatchY - actor.y);
      actor.direction = grabX >= actor.x ? 1 : -1;
      actor.hopVy = 0;
      actor.parkourStep = nextParkourStep;
      transitionToState(actor, "jumping", 700);
      actor.jump = {
        startX: actor.x,
        startY: actor.y,
        targetX: grabX,
        targetY: feetAtCatchY,
        peakHeight: clamp(dy * 0.25 + 16, 18, 36),
        durationMs: clamp(340 + dy * 0.85, 360, 490),
        elapsedMs: 0,
        anticipationMs: 110,
        targetPlatformId: dest.id,
      };
      actor.hang = {
        gripX: grabX,
        gripY,
        durationMs: hangDurationMs,
        elapsedMs: 0,
        swingPhase: 0,
        nextAction: "pull-up",
        nextTargetPlatformId: dest.id,
        nextParkourStep,
      };
    };

    const launchRun = (ledge: MascotPlatform, preferEdge?: "cta") => {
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
      transitionToState(actor, "running", 1650);
    };

    // Re-sync parkourStep safely if platform changed externally (resize/reflow)
    if (line1 && platform.id === line1.id && actor.parkourStep > 1) {
      actor.parkourStep = 0;
    } else if (
      line2 &&
      platform.id === line2.id &&
      actor.parkourStep !== 2 &&
      actor.parkourStep !== 3 &&
      actor.parkourStep !== 9
    ) {
      actor.parkourStep = 2;
    } else if (
      desc &&
      platform.id === desc.id &&
      actor.parkourStep !== 4 &&
      actor.parkourStep !== 5 &&
      actor.parkourStep !== 8
    ) {
      actor.parkourStep = 4;
    } else if (
      cta &&
      platform.id === cta.id &&
      actor.parkourStep !== 6 &&
      actor.parkourStep !== 7
    ) {
      actor.parkourStep = 6;
    }

    switch (actor.parkourStep) {
      case 0:
        if (line1) launchRun(line1);
        return;

      case 1:
        // Going DOWN: smooth jump from Line 1 onto Line 2 (no abrupt hang cut!)
        if (line2) {
          launchJump(line2, 2);
          return;
        }
        break;

      case 2:
        if (line2) {
          launchRun(line2);
          return;
        }
        break;

      case 3:
        // Going DOWN: smooth jump from Line 2 onto Hero Description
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
          launchRun(desc, "cta");
          return;
        }
        break;

      case 5:
        // Going DOWN: smooth jump from Hero Description onto Browse All Tools button
        if (cta) {
          launchJump(cta, 6);
          return;
        }
        if (line2) {
          launchJumpToHang(line2, 9, 760);
          return;
        }
        break;

      case 6:
        if (cta) {
          launchRun(cta);
          return;
        }
        break;

      case 7:
        // Going UP: jump from Browse All Tools back onto Hero Description
        if (desc) {
          launchJump(desc, 8);
          return;
        }
        if (line2) {
          launchJumpToHang(line2, 9, 760);
          return;
        }
        if (line1) {
          launchJumpToHang(line1, 0, 760);
          return;
        }
        break;

      case 8:
        // Going UP: jump & catch bottom of Line 2 -> hang ("bergelantung") -> pull up onto Line 2!
        if (line2) {
          launchJumpToHang(line2, 9, 780);
          return;
        }
        if (line1) {
          launchJumpToHang(line1, 0, 780);
          return;
        }
        break;

      case 9:
      default:
        // Going UP: jump & catch bottom of Line 1 -> hang ("bergelantung") -> pull up onto Line 1!
        if (line1) {
          launchJumpToHang(line1, 0, 780);
          return;
        }
        break;
    }

    launchRun(platform);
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
    actor.y = platform.y;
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

    const isFooter = actor.coordinateSpace === "footer";
    const pointerActive = isFooter ? this.pointer.footerActive : this.pointer.active;
    if (!pointerActive || actor.animation === "sleeping") {
      actor.lookX += (0 - actor.lookX) * smooth;
      actor.lookY += (0 - actor.lookY) * smooth;
      return;
    }

    const px = isFooter ? this.pointer.footerX : this.pointer.x;
    const py = isFooter ? this.pointer.footerY : this.pointer.y;
    const dx = px - actor.x;
    const dy = py - centerY;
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

    if (
      tier !== "mobile" &&
      platform.neighbors.length > 0 &&
      Math.random() < personality.jumpChance
    ) {
      const neighborId =
        platform.neighbors[Math.floor(Math.random() * platform.neighbors.length)];
      const neighbor = platformMap.get(neighborId);
      const occupied = Array.from(this.actors.values()).some(
        (other) =>
          other.instanceId !== actor.instanceId && other.platformId === neighborId
      );

      if (neighbor && !occupied) {
        const goingRight = neighbor.bounds.left >= platform.bounds.left;
        const targetX = goingRight
          ? clamp(neighbor.xMin + 18, neighbor.xMin, neighbor.xMax)
          : clamp(neighbor.xMax - 18, neighbor.xMin, neighbor.xMax);

        const launchX = goingRight ? platform.xMax : platform.xMin;
        if (Math.abs(actor.x - launchX) <= 36 || platform.kind === "hero-stage") {
          const jumpDist = Math.hypot(targetX - actor.x, neighbor.y - actor.y);
          if (jumpDist <= 185) {
            actor.direction = targetX >= actor.x ? 1 : -1;
            actor.jump = {
              startX: actor.x,
              startY: actor.y,
              targetX,
              targetY: neighbor.y,
              peakHeight: clamp(
                24 + Math.abs(neighbor.y - actor.y) * 0.35 + jumpDist * 0.14,
                24,
                56
              ),
              durationMs: clamp(390 + jumpDist * 1.4, 410, 620),
              elapsedMs: 0,
              anticipationMs: 135,
              targetPlatformId: neighbor.id,
            };
            transitionToState(actor, "jumping", 900);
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
      if (
        atEdge &&
        env.tier !== "mobile" &&
        platform.neighbors.length > 0 &&
        Math.random() < personality.jumpChance * 1.1
      ) {
        const dir = actor.direction;
        const candidateId = platform.neighbors.find((nid) => {
          const np = platformMap.get(nid);
          if (!np) return false;
          return dir > 0 ? np.xMin > actor.x : np.xMax < actor.x;
        });
        const neighbor = candidateId ? platformMap.get(candidateId) : undefined;
        const occupied =
          neighbor &&
          Array.from(this.actors.values()).some(
            (o) => o.instanceId !== actor.instanceId && o.platformId === neighbor.id
          );
        if (neighbor && !occupied) {
          const targetX =
            dir > 0
              ? clamp(neighbor.xMin + 22, neighbor.xMin, neighbor.xMax)
              : clamp(neighbor.xMax - 22, neighbor.xMin, neighbor.xMax);
          const jumpDist = Math.hypot(targetX - actor.x, neighbor.y - actor.y);
          if (jumpDist <= 165) {
            actor.jump = {
              startX: actor.x,
              startY: actor.y,
              targetX,
              targetY: neighbor.y,
              peakHeight: clamp(24 + jumpDist * 0.16, 24, 48),
              durationMs: clamp(390 + jumpDist * 1.35, 410, 580),
              elapsedMs: 0,
              anticipationMs: 130,
              targetPlatformId: neighbor.id,
            };
            transitionToState(actor, "jumping", 850);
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
    actor.y = platform.y;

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
    actor.x = jump.startX + (jump.targetX - jump.startX) * smoothT;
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
        if (a.coordinateSpace !== b.coordinateSpace) continue;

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
