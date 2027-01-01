/**
 * Central tunable constants for Astro-mite.
 *
 * Everything gameplay-related that might need balancing lives here so the rest
 * of the code stays free of magic numbers.
 */
export const GameConfig = {
  /** Gravity constant used with per-body `gravity` values. */
  G: 1.0,
  /** Gravity is clamped below this squared distance to avoid singularities. */
  MIN_DIST_SQUARED: 4.0,

  /** Maximum simulation step (seconds). Keeps physics stable on hitches. */
  DT_CLAMP: 1 / 30,

  /** Ship — flight. */
  SHIP_THRUST: 70,
  SHIP_ROTATE_SPEED: 3.2,
  SHIP_RADIUS: 1.6,
  SHIP_MAX_LIVES: 3,
  SHIP_MAX_HULL: 100,
  /** Seconds of invulnerability after respawn / heavy hit. */
  SHIP_INVULNERABLE_SECONDS: 1.5,

  /** Damage curve: damage = DAMAGE_BASE + DAMAGE_SPEED_FACTOR * impactSpeed, clamped. */
  DAMAGE_BASE: 60,
  DAMAGE_SPEED_FACTOR: 0.8,
  DAMAGE_MAX: 100,

  /**
   * Safe touchdown: a bottom-first (rear/engine side toward the surface) contact
   * is damage-free when the inward (radial) speed is at or below this value.
   * Tangential speed is ignored — sliding along a surface still counts as gentle.
   */
  TOUCHDOWN_MAX_SPEED: 5.0,
  /**
   * Safe touchdown: the ship's nose must point outward (away from the body)
   * within this angle of the surface normal for a contact to count as
   * bottom-first.
   */
  LANDING_FACING_TOLERANCE: Math.PI / 4,

  /** World bounds — leaving this radius from the level centre costs a life. */
  OUT_OF_BOUNDS_MARGIN: 1.6,

  /** Danger-zone warning: the red tint starts at this fraction of the out-of-bounds boundary (0.8 = 80% of the way out) and grows more opaque as the ship approaches the boundary. */
  DANGER_WARNING_FRACTION: 0.8,
  /** Danger-zone tint opacity at the warning start / at and beyond the boundary. */
  DANGER_TINT_MIN_OPACITY: 0.06,
  DANGER_TINT_MAX_OPACITY: 0.45,
  /** Danger-zone boundary ring opacity at the warning start / at and beyond the boundary. */
  DANGER_RING_MIN_OPACITY: 0.25,
  DANGER_RING_MAX_OPACITY: 0.8,

  /**
   * Landing platform: a horizontal steel bar standing off the planet surface.
   * The bar runs tangent to the surface (perpendicular to the outward normal),
   * its centre `PLATFORM_BAR_STANDOFF` units above the surface, and is braced
   * to the planet with steel struts. The ship counts as on the platform when
   * its centre is within `ship.radius + thickness / 2` of the bar segment.
   */
  PLATFORM_BAR_LENGTH: 14,
  PLATFORM_BAR_THICKNESS: 1.4,
  PLATFORM_BAR_STANDOFF: 3.5,

  /**
   * Winning requires a full stop on the pad: the ship's speed must be at or
   * below this threshold (world units/second) while inside the pad zone.
   */
  LAND_SPEED_THRESHOLD: 1.0,

  /**
   * Landing-pad friction: tangential velocity on the pad decays exponentially
   * at this rate (per second), so a touchdown coasts to a stop instead of
   * sliding off. Radial motion (lift-off / sink) is untouched.
   */
  PAD_FRICTION: 2.0,

  /**
   * Surface friction on a safe touchdown: tangential velocity decays
   * exponentially at this rate (per second) while resting on a body, so the
   * ship settles instead of sliding along the surface. Radial motion is
   * untouched.
   */
  SURFACE_FRICTION: 2.0,

  /**
   * Win celebration: after a successful landing, count 3, 2, 1, 0 — one
   * number per this many seconds — before the win screen appears.
   */
  WIN_COUNTDOWN_STEP_SECONDS: 1.0,

  /** Destruction effect: total animation length (seconds) before gameplay
   * resumes (respawn or level-lost screen) after the ship is destroyed. */
  EXPLOSION_LIFETIME: 0.9,

  /**
   * Z offset for gameplay effects (explosion shards) so they render in front
   * of the z≈0 decorations instead of z-fighting them.
   */
  EXPLOSION_Z_OFFSET: 2,

  /** Camera framing: how much of the level view radius is visible (half-height). */
  CAMERA_VIEW_SCALE: 1.08,

  /**
   * Camera zoom levels, selectable with keys 1–4 during play. The four
   * levels (1, 2, 3, 6) span the same 1–6 zoom range as before; the visible
   * half-height is divided by the level, so higher = closer/more zoomed in.
   * Level 2 is the default (same working area as the old fixed zoom 2).
   */
  CAMERA_ZOOM_MIN: 1,
  CAMERA_ZOOM_MAX: 6,
  CAMERA_ZOOM_DEFAULT: 2,

  /** Camera follow responsiveness (higher = snappier). Exponential smoothing. */
  CAMERA_FOLLOW_SPEED: 6,

  /** Background: primary star layer count (further layers derive fractions). */
  STAR_COUNT: 2400,
  /** Background: number of distant, blurry decorative planets. */
  BACKGROUND_PLANET_COUNT: 7,
} as const;

export type GameConfigType = typeof GameConfig;
