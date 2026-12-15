export type MascotId =
  | "emerald-athlete"
  | "orange-gamer"
  | "pink-artist"
  | "lime-thinker"
  | "black-hacker"
  | "chef";

export type MascotInstanceId =
  | "hero-climber"
  | "hero-stage"
  | "pillar-explorer"
  | "toolkit-hacker"
  | "tools-chaser"
  | "footer-chef";

export type MascotRole = "title-climber" | "ambient" | "cursor-chaser";

export type MascotSurfaceTone = "theme" | "orange" | "dark";

export type MascotAnimationState =
  | "idle"
  | "blinking"
  | "walking"
  | "running"
  | "climbing"
  | "hanging"
  | "jumping"
  | "landing"
  | "sitting"
  | "sleeping"
  | "waving"
  | "looking"
  | "peeking"
  | "celebrating"
  | "surprised";

export type MascotActivityId =
  | "none"
  // Emerald — The Athlete
  | "athlete-jog"
  | "athlete-stretch"
  | "athlete-jacks"
  | "athlete-run-in-place"
  | "athlete-practice-hops"
  | "athlete-squats"
  | "athlete-water-break"
  // Orange — The Gamer
  | "gamer-focus"
  | "gamer-combo"
  | "gamer-win"
  | "gamer-lose"
  | "gamer-surprise"
  | "gamer-groove"
  // Pink — The Artist
  | "artist-paint"
  | "artist-doodle-star"
  | "artist-doodle-circle"
  | "artist-doodle-wave"
  | "artist-admire"
  | "artist-erase"
  | "artist-celebrate"
  // Lime — The Thinker
  | "thinker-read"
  | "thinker-turn-page"
  | "thinker-adjust-glasses"
  | "thinker-ponder"
  | "thinker-write"
  | "thinker-experiment"
  | "thinker-magnify"
  | "thinker-eureka"
  | "thinker-celebrate"
  // Black — The Hacker
  | "hacker-idle"
  | "hacker-laptop"
  | "hacker-coffee"
  | "hacker-cube"
  | "hacker-celebrate"
  // Chef — The Chef
  | "chef-prep"
  | "chef-stir"
  | "chef-serve"
  | "chef-celebrate";

export type DoodleShapeKind = "star" | "circle" | "wave" | "burst";

export interface ArtistDoodle {
  id: number;
  kind: DoodleShapeKind;
  x: number;
  y: number;
  scale: number;
  rotationDeg: number;
  color: string;
  drawProgress: number;
  opacity: number;
  ageMs: number;
  maxAgeMs: number;
  erasing: boolean;
}

export type MascotDirection = 1 | -1;

export type ViewportTier = "desktop" | "tablet" | "mobile";

export type PlatformKind =
  | "hero-title-1"
  | "hero-title-2"
  | "hero-desc"
  | "hero-stage"
  | "hero-intro"
  | "cta-edge"
  | "search-edge"
  | "pillar-card"
  | "toolkit-card"
  | "footer-brand"
  | "footer-links"
  | "tools-top"
  | "tools-bottom";

export interface RectBounds {
  left: number;
  top: number;
  right: number;
  bottom: number;
  width: number;
  height: number;
}

export interface TerrainSegment {
  xMin: number;
  xMax: number;
  topY: number;
  bottomY: number;
  isGap: boolean;
  canHang: boolean;
}

export interface MascotPlatform {
  id: string;
  kind: PlatformKind;
  /** Walkable horizontal bounds in `.home` container coordinates */
  xMin: number;
  xMax: number;
  /** Surface Y coordinate where the mascot's feet make contact */
  y: number;
  /** Optional per-letter terrain profile so mascots step up/down real glyph heights */
  terrain?: TerrainSegment[];
  /** Surface contrast hint for external limb rendering */
  surfaceTone: MascotSurfaceTone;
  /** Which DOM layer hosts this platform's coordinates (`home` container vs `footer` portal) */
  coordinateSpace?: "home" | "footer";
  /** Whether a mascot can sit with dangling legs on this surface */
  canSit: boolean;
  /** Whether a mascot can peek from behind this surface */
  canPeek: boolean;
  /** Optional peek mode: 'top' peeks above an edge, 'under' hangs/peeks below a pill */
  peekMode?: "top" | "under";
  /** Adjacent platform IDs reachable via a jump or climb transition */
  neighbors: string[];
  /** Raw element bounds in `.home` container coordinates */
  bounds: RectBounds;
}

export interface MascotEnvironmentSnapshot {
  width: number;
  height: number;
  tier: ViewportTier;
  platforms: MascotPlatform[];
  protectedZones: RectBounds[];
  /** Bounds of `#tools` (`All Tools` directory section) in `.home` coordinates */
  toolsSectionBounds: RectBounds | null;
  /** Safe empty canvas inside Hero artwork where Pink can draw temporary doodles */
  doodleZoneBounds: RectBounds | null;
  ctaHovered: boolean;
  searchActive: boolean;
  searchTyping: boolean;
  fileDragging: boolean;
}

export interface MascotPersonality {
  id: MascotId;
  name: string;
  /** Rendered logical width in desktop pixels before tier scaling */
  width: number;
  /** Rendered logical height in desktop pixels before tier scaling */
  height: number;
  /** Vertical foot contact offset from top of mascot box */
  footY: number;
  /** Vertical hand grip offset from top of mascot box when hanging */
  hangGripY: number;
  walkSpeed: number;
  runSpeed: number;
  /** Fraction of behavior selection favoring rest states (0..1) */
  restBias: number;
  curiosityRadius: number;
  preferredZones: PlatformKind[];
  idleDurationRange: [number, number];
  moveDurationRange: [number, number];
  sitChance: number;
  sleepChance: number;
  peekChance: number;
  waveChance: number;
  jumpChance: number;
}

export interface MascotSlotConfig {
  instanceId: MascotInstanceId;
  characterId: MascotId;
  role: MascotRole;
  scaleMultiplier: number;
  preferredZones: PlatformKind[];
}

export interface JumpArc {
  startX: number;
  startY: number;
  targetX: number;
  targetY: number;
  peakHeight: number;
  durationMs: number;
  elapsedMs: number;
  anticipationMs: number;
  targetPlatformId: string;
}

export interface ClimbMotion {
  startX: number;
  startY: number;
  targetX: number;
  targetY: number;
  durationMs: number;
  elapsedMs: number;
  targetPlatformId: string;
}

export interface HangMotion {
  gripX: number;
  gripY: number;
  durationMs: number;
  elapsedMs: number;
  swingPhase: number;
  nextAction: "climb-down" | "drop-jump" | "pull-up";
  nextTargetPlatformId: string;
  nextParkourStep: number;
}

export interface MascotActorState {
  instanceId: MascotInstanceId;
  characterId: MascotId;
  role: MascotRole;
  scaleMultiplier: number;
  platformId: string;
  surfaceTone: MascotSurfaceTone;
  x: number;
  y: number;
  vx: number;
  /** Vertical velocity for gravity drops & micro-hops across letter height steps */
  hopVy: number;
  targetX: number;
  direction: MascotDirection;
  animation: MascotAnimationState;
  /** Remaining ms in current state */
  stateRemainingMs: number;
  /** Total elapsed ms inside current state */
  stateElapsedMs: number;
  /** Countdown until next natural blink */
  blinkTimerMs: number;
  /** Remaining active blink duration (overlays on resting states) */
  blinkActiveMs: number;
  /** Continuous phase accumulator for smooth walk/run/climb limb cycles */
  stridePhase: number;
  /** Current squash/stretch multipliers */
  scaleX: number;
  scaleY: number;
  /** Subtle body tilt in degrees */
  tiltDeg: number;
  /** Normalized cursor gaze offset (-1..1) */
  lookX: number;
  lookY: number;
  /** Peek mode when animation === 'peeking' */
  peekMode: "top" | "under";
  /** Active jump trajectory if jumping */
  jump: JumpArc | null;
  /** Active vertical/diagonal climb motion if climbing */
  climb: ClimbMotion | null;
  /** Active letter-edge hanging/swinging state */
  hang: HangMotion | null;
  /** Parkour step counter for title-climber choreography */
  parkourStep: number;
  /** Cooldown before another social interaction with a sibling mascot */
  socialCooldownMs: number;
  /** Cooldown before reacting again to passive hover/UI cues */
  reactionCooldownMs: number;
  /** Current autonomous personality activity */
  activity: MascotActivityId;
  /** Previous activity so mascots avoid repeating the same routine consecutively */
  lastActivity: MascotActivityId;
  /** Continuous oscillation clock for active micro-animations (jacks, strokes, groove) */
  activityPhase: number;
  /** Elapsed time within the current activity (ms) */
  activityElapsedMs: number;
  /** Target duration for the current autonomous activity (ms) */
  activityDurationMs: number;
  /** Tracks whether Emerald recently completed intense exercise to prompt a water break */
  justExercised: boolean;
  /** Which DOM layer renders this actor */
  coordinateSpace: "home" | "footer";
  /** Whether the user pointer is currently hovering this mascot */
  hovered: boolean;
}
