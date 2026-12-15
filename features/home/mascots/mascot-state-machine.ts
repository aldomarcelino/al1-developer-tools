import { MASCOT_PERSONALITIES, randomBetween } from "./mascot-config.ts";
import type {
  MascotActivityId,
  MascotActorState,
  MascotAnimationState,
  MascotId,
  MascotPlatform,
  ViewportTier,
} from "./types.ts";

interface ActivityCandidate {
  id: MascotActivityId;
  weight: number;
  minMs: number;
  maxMs: number;
}

const DEFAULT_CALM_ACTIVITY: Record<MascotId, MascotActivityId> = {
  "emerald-athlete": "athlete-stretch",
  "orange-gamer": "gamer-focus",
  "pink-artist": "artist-paint",
  "lime-thinker": "thinker-read",
  "black-hacker": "hacker-laptop",
  chef: "chef-prep",
};

const ACTIVITY_POOLS: Record<MascotId, readonly ActivityCandidate[]> = {
  "emerald-athlete": [
    { id: "athlete-jacks", weight: 25, minMs: 1650, maxMs: 2500 },
    { id: "athlete-run-in-place", weight: 22, minMs: 1550, maxMs: 2400 },
    { id: "athlete-stretch", weight: 20, minMs: 1850, maxMs: 2800 },
    { id: "athlete-practice-hops", weight: 16, minMs: 1450, maxMs: 2200 },
    { id: "athlete-squats", weight: 15, minMs: 1550, maxMs: 2250 },
    { id: "athlete-water-break", weight: 8, minMs: 2000, maxMs: 3000 },
  ],
  "orange-gamer": [
    { id: "gamer-focus", weight: 32, minMs: 2400, maxMs: 4100 },
    { id: "gamer-combo", weight: 25, minMs: 1900, maxMs: 3100 },
    { id: "gamer-groove", weight: 22, minMs: 2300, maxMs: 3600 },
    { id: "gamer-win", weight: 8, minMs: 1500, maxMs: 2000 },
    { id: "gamer-lose", weight: 7, minMs: 1500, maxMs: 2100 },
    { id: "gamer-surprise", weight: 6, minMs: 1150, maxMs: 1650 },
  ],
  "pink-artist": [
    { id: "artist-paint", weight: 24, minMs: 2200, maxMs: 3500 },
    { id: "artist-doodle-star", weight: 19, minMs: 2000, maxMs: 3000 },
    { id: "artist-doodle-circle", weight: 19, minMs: 2000, maxMs: 3000 },
    { id: "artist-doodle-wave", weight: 16, minMs: 2000, maxMs: 2900 },
    { id: "artist-admire", weight: 12, minMs: 2000, maxMs: 3200 },
    { id: "artist-erase", weight: 6, minMs: 1800, maxMs: 2600 },
    { id: "artist-celebrate", weight: 4, minMs: 1400, maxMs: 1900 },
  ],
  "lime-thinker": [
    { id: "thinker-read", weight: 27, minMs: 2900, maxMs: 4700 },
    { id: "thinker-turn-page", weight: 15, minMs: 1550, maxMs: 2300 },
    { id: "thinker-adjust-glasses", weight: 13, minMs: 1450, maxMs: 2150 },
    { id: "thinker-ponder", weight: 16, minMs: 2400, maxMs: 3800 },
    { id: "thinker-write", weight: 12, minMs: 2200, maxMs: 3400 },
    { id: "thinker-experiment", weight: 9, minMs: 2400, maxMs: 3600 },
    { id: "thinker-magnify", weight: 8, minMs: 2200, maxMs: 3300 },
  ],
  "black-hacker": [
    { id: "hacker-laptop", weight: 32, minMs: 2600, maxMs: 4400 },
    { id: "hacker-cube", weight: 22, minMs: 2100, maxMs: 3300 },
    { id: "hacker-coffee", weight: 20, minMs: 2000, maxMs: 3200 },
    { id: "hacker-idle", weight: 18, minMs: 1800, maxMs: 3000 },
    { id: "hacker-celebrate", weight: 8, minMs: 1400, maxMs: 1900 },
  ],
  chef: [
    { id: "chef-prep", weight: 26, minMs: 2200, maxMs: 3600 },
    { id: "chef-stir", weight: 30, minMs: 2200, maxMs: 3500 },
    { id: "chef-serve", weight: 26, minMs: 2200, maxMs: 3400 },
    { id: "chef-celebrate", weight: 18, minMs: 1450, maxMs: 1950 },
  ],
};

export function defaultActivityFor(characterId: MascotId): MascotActivityId {
  return DEFAULT_CALM_ACTIVITY[characterId];
}

export function pickPersonalityActivity(
  actor: MascotActorState,
  context: { activeDoodleCount?: number; allowDoodles?: boolean } = {}
): { activity: MascotActivityId; durationMs: number; animation: MascotAnimationState } {
  const prev = actor.activity;
  const doodleCount = context.activeDoodleCount ?? 0;
  const allowDoodles = context.allowDoodles ?? true;

  const wrap = (
    activity: MascotActivityId,
    minMs: number,
    maxMs: number,
    animation: MascotAnimationState = "idle"
  ) => ({
    activity,
    durationMs: randomBetween(minMs, maxMs),
    animation,
  });

  // Character-specific story follow-ups so autonomous habits feel connected
  if (actor.characterId === "emerald-athlete" && actor.justExercised) {
    if (prev !== "athlete-water-break" && Math.random() < 0.44) {
      return wrap("athlete-water-break", 2000, 2900, "idle");
    }
  }

  if (actor.characterId === "pink-artist") {
    const justDoodled =
      prev === "artist-doodle-star" ||
      prev === "artist-doodle-circle" ||
      prev === "artist-doodle-wave";
    if (justDoodled && Math.random() < 0.62) {
      return wrap("artist-admire", 2100, 3200, "looking");
    }
    if (prev === "artist-admire" && Math.random() < 0.56) {
      return wrap("artist-celebrate", 1450, 1900, "celebrating");
    }
    if (
      allowDoodles &&
      doodleCount >= 3 &&
      prev !== "artist-erase" &&
      Math.random() < 0.68
    ) {
      return wrap("artist-erase", 1900, 2700, "idle");
    }
  }

  if (actor.characterId === "lime-thinker") {
    if (
      (prev === "thinker-ponder" ||
        prev === "thinker-experiment" ||
        prev === "thinker-magnify") &&
      Math.random() < 0.46
    ) {
      return wrap("thinker-eureka", 1700, 2350, "idle");
    }
    if (prev === "thinker-eureka") {
      return wrap("thinker-celebrate", 1450, 1950, "celebrating");
    }
    if (prev === "thinker-read" && Math.random() < 0.48) {
      return wrap("thinker-turn-page", 1550, 2250, "idle");
    }
  }

  if (actor.characterId === "black-hacker") {
    if (
      prev === "hacker-laptop" &&
      actor.lastActivity !== "hacker-cube" &&
      Math.random() < 0.48
    ) {
      return wrap("hacker-cube", 2000, 3100, "idle");
    }
    if (prev === "hacker-cube" && Math.random() < 0.45) {
      return wrap("hacker-celebrate", 1450, 1900, "celebrating");
    }
  }

  if (actor.characterId === "chef") {
    if (
      prev === "chef-stir" &&
      actor.lastActivity !== "chef-serve" &&
      Math.random() < 0.56
    ) {
      return wrap("chef-serve", 2200, 3300, "idle");
    }
    if (prev === "chef-serve" && Math.random() < 0.45) {
      return wrap("chef-celebrate", 1450, 1950, "celebrating");
    }
  }

  const rawPool = ACTIVITY_POOLS[actor.characterId];
  const filtered = rawPool.filter((item) => {
    if (item.id === prev || item.id === actor.lastActivity) return false;
    if (item.id === "artist-erase" && doodleCount === 0) return false;
    if (
      !allowDoodles &&
      (item.id === "artist-doodle-star" ||
        item.id === "artist-doodle-circle" ||
        item.id === "artist-doodle-wave")
    ) {
      return false;
    }
    return true;
  });

  const candidates = filtered.length > 0 ? filtered : rawPool;
  let totalWeight = 0;
  for (const c of candidates) totalWeight += c.weight;
  let cursor = Math.random() * totalWeight;
  let chosen = candidates[candidates.length - 1];
  for (const c of candidates) {
    cursor -= c.weight;
    if (cursor <= 0) {
      chosen = c;
      break;
    }
  }

  let mappedAnimation: MascotAnimationState = "idle";
  if (
    chosen.id === "gamer-win" ||
    chosen.id === "artist-celebrate" ||
    chosen.id === "hacker-celebrate" ||
    chosen.id === "chef-celebrate"
  ) {
    mappedAnimation = "celebrating";
  } else if (chosen.id === "gamer-surprise") {
    mappedAnimation = "surprised";
  } else if (chosen.id === "artist-admire") {
    mappedAnimation = "looking";
  }

  return {
    activity: chosen.id,
    durationMs: randomBetween(chosen.minMs, chosen.maxMs),
    animation: mappedAnimation,
  };
}

const INTERRUPTIBLE_STATES = new Set<MascotAnimationState>([
  "idle",
  "blinking",
  "walking",
  "running",
  "sitting",
  "sleeping",
  "looking",
  "peeking",
]);

export function isInterruptible(state: MascotAnimationState): boolean {
  return INTERRUPTIBLE_STATES.has(state);
}

export function isRestingState(state: MascotAnimationState): boolean {
  return (
    state === "idle" ||
    state === "blinking" ||
    state === "sitting" ||
    state === "sleeping" ||
    state === "looking" ||
    state === "peeking"
  );
}

export function transitionToState(
  actor: MascotActorState,
  next: MascotAnimationState,
  durationMs: number
): void {
  actor.animation = next;
  actor.stateRemainingMs = durationMs;
  actor.stateElapsedMs = 0;
  if (next !== "jumping") {
    actor.jump = null;
  }
  if (next !== "climbing") {
    actor.climb = null;
  }
  if (next !== "hanging") {
    actor.hang = null;
  }
  if (
    next !== "walking" &&
    next !== "running" &&
    next !== "jumping" &&
    next !== "climbing" &&
    next !== "hanging"
  ) {
    actor.vx = 0;
  }
}

/**
 * Selects the next organic behavior state for ambient mascots when the current state's timer expires.
 */
export function pickNextNaturalState(
  actor: MascotActorState,
  platform: MascotPlatform | undefined,
  tier: ViewportTier
): { state: MascotAnimationState; durationMs: number } {
  const personality = MASCOT_PERSONALITIES[actor.characterId];
  const prev = actor.animation;

  if (
    prev === "landing" ||
    prev === "surprised" ||
    prev === "celebrating" ||
    prev === "waving" ||
    prev === "climbing" ||
    prev === "hanging"
  ) {
    return {
      state: "idle",
      durationMs: randomBetween(
        personality.idleDurationRange[0],
        personality.idleDurationRange[1]
      ),
    };
  }

  if (prev === "walking" || prev === "running") {
    if (platform?.canSit && Math.random() < personality.sitChance * 1.15) {
      return {
        state: "sitting",
        durationMs: randomBetween(4200, 7800),
      };
    }
    return {
      state: "idle",
      durationMs: randomBetween(
        personality.idleDurationRange[0],
        personality.idleDurationRange[1]
      ),
    };
  }

  if (prev === "sitting") {
    if (tier !== "mobile" && Math.random() < personality.sleepChance) {
      return {
        state: "sleeping",
        durationMs: randomBetween(4600, 7600),
      };
    }
    return {
      state: "idle",
      durationMs: randomBetween(
        personality.idleDurationRange[0],
        personality.idleDurationRange[1]
      ),
    };
  }

  if (prev === "sleeping") {
    return {
      state: "idle",
      durationMs: randomBetween(
        personality.idleDurationRange[0],
        personality.idleDurationRange[1]
      ),
    };
  }

  if (prev === "peeking") {
    if (Math.random() < 0.45) {
      return {
        state: "waving",
        durationMs: randomBetween(1400, 2000),
      };
    }
    return {
      state: "idle",
      durationMs: randomBetween(
        personality.idleDurationRange[0],
        personality.idleDurationRange[1]
      ),
    };
  }

  const canWalk =
    Boolean(platform) && platform!.xMax - platform!.xMin >= (tier === "mobile" ? 44 : 34);

  const roll = Math.random();
  const moveBudget =
    tier === "mobile" ? (1 - personality.restBias) * 0.45 : 1 - personality.restBias;

  if (canWalk && roll < moveBudget) {
    const isRun =
      tier === "desktop" && platform!.xMax - platform!.xMin > 130 && Math.random() < 0.22;
    return {
      state: isRun ? "running" : "walking",
      durationMs: randomBetween(
        personality.moveDurationRange[0],
        personality.moveDurationRange[1]
      ),
    };
  }

  const restRoll = Math.random();
  if (platform?.canPeek && restRoll < personality.peekChance) {
    return {
      state: "peeking",
      durationMs: randomBetween(2600, 4400),
    };
  }
  if (platform?.canSit && restRoll < personality.peekChance + personality.sitChance) {
    return {
      state: "sitting",
      durationMs: randomBetween(3800, 6800),
    };
  }
  if (
    restRoll <
    personality.peekChance + personality.sitChance + personality.waveChance * 0.55
  ) {
    return {
      state: "waving",
      durationMs: randomBetween(1400, 2000),
    };
  }
  if (
    tier !== "mobile" &&
    personality.sleepChance > 0 &&
    restRoll > 1 - personality.sleepChance &&
    prev === "idle"
  ) {
    return {
      state: "sleeping",
      durationMs: randomBetween(4500, 7400),
    };
  }

  return {
    state: "idle",
    durationMs: randomBetween(
      personality.idleDurationRange[0],
      personality.idleDurationRange[1]
    ),
  };
}

/**
 * Updates autonomous eye blinking countdowns during calm states without triggering full state churn.
 */
export function tickAutonomousBlink(actor: MascotActorState, dtMs: number): void {
  if (actor.blinkActiveMs > 0) {
    actor.blinkActiveMs = Math.max(0, actor.blinkActiveMs - dtMs);
    if (actor.blinkActiveMs === 0 && actor.animation === "blinking") {
      actor.animation = "idle";
    }
    return;
  }

  if (
    actor.animation !== "idle" &&
    actor.animation !== "sitting" &&
    actor.animation !== "looking" &&
    actor.animation !== "peeking"
  ) {
    return;
  }

  actor.blinkTimerMs -= dtMs;
  if (actor.blinkTimerMs <= 0) {
    actor.blinkActiveMs = 150;
    actor.blinkTimerMs =
      Math.random() < 0.2 ? randomBetween(240, 340) : randomBetween(2600, 5800);
    if (actor.animation === "idle") {
      actor.animation = "blinking";
    }
  }
}
