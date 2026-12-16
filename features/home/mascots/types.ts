export type MascotId =
  | "emerald-athlete"
  | "orange-gamer"
  | "default-otter"
  | "lime-thinker"
  | "black-hacker"
  | "emerald-robot";

export type MascotInstanceId =
  | "hero-climber"
  | "hero-stage"
  | "pillar-explorer"
  | "toolkit-hacker"
  | "tools-chaser"
  | "principles-robot";

export type MascotRole = "title-climber" | "ambient" | "cursor-chaser" | "icon-robot";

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
  // Emerald — The Jobseeker
  | "jobseeker-hustle"
  | "jobseeker-review-cv"
  | "jobseeker-check-watch"
  | "jobseeker-thumbs-up"
  | "jobseeker-prep-hops"
  | "jobseeker-nod"
  | "jobseeker-coffee"
  | "jobseeker-point-upload"
  // Orange — The Content Creator
  | "creator-vlog"
  | "creator-film-pan"
  | "creator-groove"
  | "creator-celebrate"
  | "creator-surprise"
  // Default Otter — Toolkit Explorer
  | "otter-idle"
  | "otter-walk"
  | "otter-hop"
  | "otter-wave"
  | "otter-look"
  | "otter-cheer"
  | "otter-celebrate"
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
  | "hacker-hacking"
  | "hacker-remote"
  | "hacker-coffee"
  | "hacker-cube"
  | "hacker-restore"
  | "hacker-celebrate"
  // Emerald — Disguised Icon Robot
  | "robot-disguised"
  | "robot-peek"
  | "robot-reveal"
  | "robot-hop"
  | "robot-wave"
  | "robot-fold";

export type DoodleShapeKind =
  "star" | "circle" | "wave" | "burst" | "bit-0" | "bit-1" | "bit-01" | "bit-10";

export type HeroShapeId =
  "ring" | "capsule" | "green-arc" | "spark" | "lime-arc" | "edge-dot" | "edge-ring";

export type ShapeHackState = "idle" | "hacking" | "hacked";

export interface ArtistDoodle {
  id: number;
  kind: DoodleShapeKind;
  x: number;
  y: number;
  vy?: number;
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
  | "roam-ledge"
  | "toolkit-card"
  | "toolkit-header"
  | "toolkit-floor"
  | "tools-top"
  | "tools-bottom"
  | "principles-zone";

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
  /** Visible center coordinates of each HeroArtwork shape for cyber spark targeting */
  heroShapeCenters: Partial<Record<HeroShapeId, { x: number; y: number }>>;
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
  /** Whether the user pointer is currently hovering this mascot */
  hovered: boolean;
}
