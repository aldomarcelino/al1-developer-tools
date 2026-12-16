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
 * Distinct personalities, silhouettes, and movement profiles for the Ramupod mascots:
 * 1. `emerald-athlete` — Dedicated Jobseeker Otter ("Berang-berang") matched with Ramupod orange primary, white collared dress shirt, black tie, green lanyard with orange ID badge, briefcase & `CV ✓` card, hustling/parkouring across Hero text.
 * 2. `orange-gamer` — Expressive Otter Content Creator ("Ramu") in Ramupod orange hoodie, sleek black studio headphones, gear backpack & vlog camera, exploring & chasing cursor across All Tools.
 * 3. `default-otter` — Legacy Default Otter preset kept for type completeness.
 * 4. `lime-thinker` — Otter Mahasiswa (Slim Scholar Otter) in open dark varsity jacket with orange stripes, round glasses, lilac `rp` student ID lanyard, backpack with mini otter keychain, stacked books & coffee cup with pencil, roaming the `Pick a toolkit` section.
 */
export const MASCOT_PERSONALITIES: Record<MascotId, MascotPersonality> = {
  "emerald-athlete": {
    id: "emerald-athlete",
    name: "Otter",
    width: 54,
    height: 65,
    footY: 59.5,
    hangGripY: 6.3,
    walkSpeed: 46,
    runSpeed: 62,
    restBias: 0.56,
    curiosityRadius: 210,
    preferredZones: ["hero-title-1", "hero-title-2", "hero-desc", "cta-edge"],
    idleDurationRange: [1750, 2900],
    moveDurationRange: [1500, 2600],
    sitChance: 0.08,
    sleepChance: 0,
    peekChance: 0.08,
    waveChance: 0.16,
    jumpChance: 0.42,
  },
  "orange-gamer": {
    id: "orange-gamer",
    name: "Creator Otter",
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
  "default-otter": {
    id: "default-otter",
    name: "Otter",
    width: 54,
    height: 65,
    footY: 59.5,
    hangGripY: 6.3,
    walkSpeed: 58,
    runSpeed: 98,
    restBias: 0.44,
    curiosityRadius: 235,
    preferredZones: ["toolkit-card", "toolkit-header", "toolkit-floor"],
    idleDurationRange: [1500, 2700],
    moveDurationRange: [1600, 3000],
    sitChance: 0.16,
    sleepChance: 0.24,
    peekChance: 0.08,
    waveChance: 0.18,
    jumpChance: 0.78,
  },
  "lime-thinker": {
    id: "lime-thinker",
    name: "Scholar Otter",
    width: 48,
    height: 64,
    footY: 59.5,
    hangGripY: 8,
    walkSpeed: 44,
    runSpeed: 74,
    restBias: 0.56,
    curiosityRadius: 210,
    preferredZones: ["toolkit-card", "toolkit-header", "toolkit-floor"],
    idleDurationRange: [2100, 3400],
    moveDurationRange: [1500, 2600],
    sitChance: 0.24,
    sleepChance: 0.14,
    peekChance: 0.08,
    waveChance: 0.16,
    jumpChance: 0.36,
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
    preferredZones: ["hero-stage"],
    idleDurationRange: [2400, 4200],
    moveDurationRange: [1300, 2500],
    sitChance: 0.28,
    sleepChance: 0.02,
    peekChance: 0.14,
    waveChance: 0.15,
    jumpChance: 0.3,
  },
  "emerald-robot": {
    id: "emerald-robot",
    name: "Otter Bot",
    width: 34,
    height: 34,
    footY: 17,
    hangGripY: 5,
    walkSpeed: 64,
    runSpeed: 108,
    restBias: 0.65,
    curiosityRadius: 190,
    preferredZones: ["principles-zone"],
    idleDurationRange: [1800, 2800],
    moveDurationRange: [1000, 1800],
    sitChance: 0,
    sleepChance: 0,
    peekChance: 0,
    waveChance: 0,
    jumpChance: 0,
  },
};

/**
 * Logical mascot slots across the Ramupod landing page:
 * - `hero-climber` (Emerald — The Jobseeker): Walks & vaults across Hero Title/Desc/CTA.
 * - `hero-stage` (Black — The Hacker): Codes on laptop inside Hero ring, jumps to pink switcher & hacks it OFF (white).
 * - `toolkit-hacker` (Lime — Scholar Otter): Slim Otter Mahasiswa in varsity jacket, glasses, student ID, books, coffee cup & backpack roaming freely across the `Pick a toolkit` section (title, cards, and floor).
 * - `tools-chaser` (Orange — The Content Creator): Expressive creator in a lilac varsity jacket & studio headphones who vlogs, grooves, and sprints across `#tools` chasing the cursor.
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
    characterId: "black-hacker",
    role: "ambient",
    scaleMultiplier: 0.76,
    preferredZones: ["hero-stage"],
  },
  "pillar-explorer": {
    instanceId: "pillar-explorer",
    characterId: "lime-thinker",
    role: "ambient",
    scaleMultiplier: 0.875,
    preferredZones: ["toolkit-card", "toolkit-header", "toolkit-floor"],
  },
  "toolkit-hacker": {
    instanceId: "toolkit-hacker",
    characterId: "lime-thinker",
    role: "ambient",
    scaleMultiplier: 0.875,
    preferredZones: ["toolkit-card", "toolkit-header", "toolkit-floor"],
  },
  "tools-chaser": {
    instanceId: "tools-chaser",
    characterId: "orange-gamer",
    role: "cursor-chaser",
    scaleMultiplier: 0.94,
    preferredZones: ["tools-top", "tools-bottom"],
  },
  "principles-robot": {
    instanceId: "principles-robot",
    characterId: "emerald-robot",
    role: "icon-robot",
    scaleMultiplier: 1,
    preferredZones: ["principles-zone"],
  },
};

export const ACTIVE_SLOTS_BY_TIER: Record<ViewportTier, readonly MascotInstanceId[]> = {
  desktop: [
    "hero-climber",
    "hero-stage",
    "toolkit-hacker",
    "tools-chaser",
    "principles-robot",
  ],
  tablet: [
    "hero-climber",
    "hero-stage",
    "toolkit-hacker",
    "tools-chaser",
    "principles-robot",
  ],
  mobile: ["hero-climber", "toolkit-hacker", "tools-chaser", "principles-robot"],
};

export function randomBetween(min: number, max: number): number {
  return min + Math.random() * (max - min);
}
