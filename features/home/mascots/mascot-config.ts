import type {
  MascotId,
  MascotInstanceId,
  MascotPersonality,
  MascotSlotConfig,
  ViewportTier,
} from "./types.ts";

export const MASCOTS_PAUSED_STORAGE_KEY = "ramupod-mascots-paused";
export const MASCOTS_HIDDEN_STORAGE_KEY = "ramupod-mascots-hidden";

export const TIER_SCALE: Record<ViewportTier, number> = {
  desktop: 1,
  tablet: 0.88,
  mobile: 0.76,
};

/**
 * Distinct personalities, silhouettes, and movement profiles for the 4 Ramupod mascots:
 * 1. `emerald-athlete` — Energetic, adventurous, loves running, jumping & pull-up hanging.
 * 2. `orange-gamer` — Playful, tech-savvy, curious, explores & chases cursor across All Tools.
 * 3. `pink-artist` — Creative, expressive, spontaneous, inhabits the Hero Geometric Artwork.
 * 4. `lime-thinker` — Calm, analytical, thoughtful, reads & rests atop the Product Pillar Tool Cards.
 */
export const MASCOT_PERSONALITIES: Record<MascotId, MascotPersonality> = {
  "emerald-athlete": {
    id: "emerald-athlete",
    name: "Emerald",
    width: 54,
    height: 65,
    footY: 59.5,
    hangGripY: 6.3,
    walkSpeed: 84,
    runSpeed: 126,
    restBias: 0.42,
    curiosityRadius: 210,
    preferredZones: ["hero-title-1", "hero-title-2", "hero-desc", "cta-edge"],
    idleDurationRange: [1350, 2300],
    moveDurationRange: [1200, 2200],
    sitChance: 0.08,
    sleepChance: 0,
    peekChance: 0.08,
    waveChance: 0.16,
    jumpChance: 0.42,
  },
  "orange-gamer": {
    id: "orange-gamer",
    name: "Orange",
    width: 54,
    height: 74,
    footY: 69,
    hangGripY: 9,
    walkSpeed: 70,
    runSpeed: 148,
    restBias: 0.64,
    curiosityRadius: 260,
    preferredZones: ["tools-top", "tools-bottom"],
    idleDurationRange: [2200, 3900],
    moveDurationRange: [1300, 2500],
    sitChance: 0.22,
    sleepChance: 0.03,
    peekChance: 0.14,
    waveChance: 0.14,
    jumpChance: 0.28,
  },
  "pink-artist": {
    id: "pink-artist",
    name: "Pink",
    width: 60,
    height: 52,
    footY: 47.4,
    hangGripY: 7.5,
    walkSpeed: 54,
    runSpeed: 88,
    restBias: 0.66,
    curiosityRadius: 220,
    preferredZones: ["hero-stage"],
    idleDurationRange: [2200, 4100],
    moveDurationRange: [1300, 2400],
    sitChance: 0.2,
    sleepChance: 0.03,
    peekChance: 0.14,
    waveChance: 0.16,
    jumpChance: 0.34,
  },
  "lime-thinker": {
    id: "lime-thinker",
    name: "Lime",
    width: 60,
    height: 62,
    footY: 57.8,
    hangGripY: 8,
    walkSpeed: 40,
    runSpeed: 70,
    restBias: 0.78,
    curiosityRadius: 195,
    preferredZones: ["pillar-card"],
    idleDurationRange: [2800, 5000],
    moveDurationRange: [1400, 2600],
    sitChance: 0.26,
    sleepChance: 0.04,
    peekChance: 0.12,
    waveChance: 0.12,
    jumpChance: 0.22,
  },
  "black-hacker": {
    id: "black-hacker",
    name: "Shadow",
    width: 60,
    height: 67,
    footY: 62.2,
    hangGripY: 8.5,
    walkSpeed: 58,
    runSpeed: 102,
    restBias: 0.68,
    curiosityRadius: 230,
    preferredZones: ["toolkit-card"],
    idleDurationRange: [2400, 4200],
    moveDurationRange: [1300, 2500],
    sitChance: 0.28,
    sleepChance: 0.02,
    peekChance: 0.14,
    waveChance: 0.15,
    jumpChance: 0.3,
  },
  chef: {
    id: "chef",
    name: "Chef",
    width: 60,
    height: 70,
    footY: 64.5,
    hangGripY: 8.5,
    walkSpeed: 52,
    runSpeed: 88,
    restBias: 0.7,
    curiosityRadius: 215,
    preferredZones: ["footer-brand", "footer-links"],
    idleDurationRange: [2300, 4000],
    moveDurationRange: [1300, 2400],
    sitChance: 0.2,
    sleepChance: 0.02,
    peekChance: 0.1,
    waveChance: 0.2,
    jumpChance: 0.24,
  },
};

/**
 * Logical mascot slots across the Ramupod landing page:
 * - `hero-climber` (Emerald — The Athlete): Sprints across Hero Title/Desc/CTA, hangs/pull-ups on upward jumps.
 * - `hero-stage` (Pink — The Artist): Expressively inhabits the orange Hero Geometric Artwork stage & green arc.
 * - `pillar-explorer` (Lime — The Thinker): Calmly reads, blinks, sits, and hops across the Product Pillar Cards.
 * - `toolkit-hacker` (Black — The Hacker): Codes on laptop, sips coffee & projects rp cube atop `Pick a toolkit` cards.
 * - `tools-chaser` (Orange — The Gamer): Eagerly sprints across the dark `#tools` ("All Tools") runways chasing the cursor.
 * - `footer-chef` (Chef — The Chef): Preps, stirs bowls & serves celebratory `rp` dishes inside the Footer.
 */
export const MASCOT_SLOTS: Record<MascotInstanceId, MascotSlotConfig> = {
  "hero-climber": {
    instanceId: "hero-climber",
    characterId: "emerald-athlete",
    role: "title-climber",
    scaleMultiplier: 0.74,
    preferredZones: ["hero-title-1", "hero-title-2", "hero-desc", "cta-edge"],
  },
  "hero-stage": {
    instanceId: "hero-stage",
    characterId: "pink-artist",
    role: "ambient",
    scaleMultiplier: 1,
    preferredZones: ["hero-stage"],
  },
  "pillar-explorer": {
    instanceId: "pillar-explorer",
    characterId: "lime-thinker",
    role: "ambient",
    scaleMultiplier: 0.98,
    preferredZones: ["pillar-card"],
  },
  "toolkit-hacker": {
    instanceId: "toolkit-hacker",
    characterId: "black-hacker",
    role: "ambient",
    scaleMultiplier: 0.96,
    preferredZones: ["toolkit-card"],
  },
  "tools-chaser": {
    instanceId: "tools-chaser",
    characterId: "orange-gamer",
    role: "cursor-chaser",
    scaleMultiplier: 0.94,
    preferredZones: ["tools-top", "tools-bottom"],
  },
  "footer-chef": {
    instanceId: "footer-chef",
    characterId: "chef",
    role: "ambient",
    scaleMultiplier: 0.95,
    preferredZones: ["footer-brand", "footer-links"],
  },
};

export const ACTIVE_SLOTS_BY_TIER: Record<ViewportTier, readonly MascotInstanceId[]> = {
  desktop: [
    "hero-climber",
    "hero-stage",
    "pillar-explorer",
    "toolkit-hacker",
    "tools-chaser",
    "footer-chef",
  ],
  tablet: [
    "hero-climber",
    "pillar-explorer",
    "toolkit-hacker",
    "tools-chaser",
    "footer-chef",
  ],
  mobile: ["hero-climber", "toolkit-hacker", "tools-chaser", "footer-chef"],
};

export function randomBetween(min: number, max: number): number {
  return min + Math.random() * (max - min);
}
