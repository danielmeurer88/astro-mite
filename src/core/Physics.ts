/**
 * Pure physics helpers. No Three.js scene access, no side effects — every
 * function here is unit-testable in isolation (see src/__tests__/physics.test.ts).
 */
import { GameConfig } from '../config/GameConfig';

/** Minimal 2D vector used across the physics layer. */
export interface Vec2 {
  x: number;
  y: number;
}

export function vec2(x: number, y: number): Vec2 {
  return { x, y };
}

export function add(a: Vec2, b: Vec2): Vec2 {
  return { x: a.x + b.x, y: a.y + b.y };
}

export function sub(a: Vec2, b: Vec2): Vec2 {
  return { x: a.x - b.x, y: a.y - b.y };
}

export function scale(v: Vec2, s: number): Vec2 {
  return { x: v.x * s, y: v.y * s };
}

export function length(v: Vec2): number {
  return Math.hypot(v.x, v.y);
}

export function distance(a: Vec2, b: Vec2): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function normalize(v: Vec2): Vec2 {
  const len = length(v);
  if (len === 0) {
    return { x: 0, y: 0 };
  }
  return { x: v.x / len, y: v.y / len };
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** A gravity source: position plus the body's gravity strength. */
export interface GravitySource {
  position: Vec2;
  gravity: number;
}

/**
 * Sum of gravitational pulls from every source onto a point.
 * pull = G * gravity / max(dist², MIN_DIST_SQUARED), directed toward the source.
 */
export function gravityAcceleration(point: Vec2, sources: readonly GravitySource[]): Vec2 {
  const accel = vec2(0, 0);
  for (const source of sources) {
    const delta = sub(source.position, point);
    const distSq = Math.max(delta.x * delta.x + delta.y * delta.y, GameConfig.MIN_DIST_SQUARED);
    const pull = (GameConfig.G * source.gravity) / distSq;
    const dir = normalize(delta);
    accel.x += dir.x * pull;
    accel.y += dir.y * pull;
  }
  return accel;
}

/**
 * Semi-implicit Euler integration: velocity updates first, then position uses
 * the new velocity. Returns the updated (new) velocity and position.
 */
export function integrate(
  position: Vec2,
  velocity: Vec2,
  accel: Vec2,
  dt: number,
): { position: Vec2; velocity: Vec2 } {
  const newVelocity = add(velocity, scale(accel, dt));
  const newPosition = add(position, scale(newVelocity, dt));
  return { position: newPosition, velocity: newVelocity };
}

/** Simple sphere (circle) overlap test in 2D. */
export function sphereOverlap(aPos: Vec2, aRadius: number, bPos: Vec2, bRadius: number): boolean {
  return distance(aPos, bPos) < aRadius + bRadius;
}

/**
 * Damage curve: base damage plus a speed-scaled term, clamped to DAMAGE_MAX.
 * High impact speed ⇒ heavy damage or destruction.
 */
export function damageFromSpeed(impactSpeed: number): number {
  const speed = Math.max(0, impactSpeed);
  return clamp(
    GameConfig.DAMAGE_BASE + GameConfig.DAMAGE_SPEED_FACTOR * speed,
    0,
    GameConfig.DAMAGE_MAX,
  );
}

/** Direction vector for a facing angle (radians, measured from +X axis). */
export function facingVector(facing: number): Vec2 {
  return { x: Math.cos(facing), y: Math.sin(facing) };
}

/**
 * True when a ship touching a body counts as a safe, bottom-first touchdown:
 * the ship's rear (engine side, opposite the nose) faces the surface — i.e.
 * the nose points outward, within LANDING_FACING_TOLERANCE of the surface
 * normal — and the inward (radial) speed is at or below TOUCHDOWN_MAX_SPEED.
 * Tangential speed does not count. A zero-length normal (ship centred on the
 * body) is never safe.
 */
export function isSafeTouchdown(
  shipPosition: Vec2,
  bodyPosition: Vec2,
  facing: number,
  velocity: Vec2,
): boolean {
  const normal = normalize(sub(shipPosition, bodyPosition));
  if (normal.x === 0 && normal.y === 0) {
    return false;
  }
  const facingVec = facingVector(facing);
  const alignment = facingVec.x * normal.x + facingVec.y * normal.y;
  if (alignment < Math.cos(GameConfig.LANDING_FACING_TOLERANCE)) {
    return false;
  }
  const radialSpeed = velocity.x * normal.x + velocity.y * normal.y;
  return -radialSpeed <= GameConfig.TOUCHDOWN_MAX_SPEED;
}

/**
 * True when a point has drifted beyond the level's playfield (worldRadius plus
 * the out-of-bounds margin, measured from the level centre). Flying this far
 * out costs a life; running out of lives loses the level.
 */
export function isOutOfBounds(point: Vec2, worldRadius: number): boolean {
  return length(point) > worldRadius * GameConfig.OUT_OF_BOUNDS_MARGIN;
}

/**
 * How close a point is to losing a life by drifting out of bounds, as a
 * fraction in [0, 1]: 0 at and inside the danger-warning start
 * (DANGER_WARNING_FRACTION of the boundary), rising linearly to 1 at the
 * out-of-bounds boundary, and staying 1 beyond it. Drives the red tint's
 * opacity so the warning grows stronger as the ship approaches the limit.
 */
export function outOfBoundsProximity(point: Vec2, worldRadius: number): number {
  const boundary = worldRadius * GameConfig.OUT_OF_BOUNDS_MARGIN;
  const warningStart = boundary * GameConfig.DANGER_WARNING_FRACTION;
  const dist = length(point);
  if (dist <= warningStart) {
    return 0;
  }
  if (dist >= boundary) {
    return 1;
  }
  return (dist - warningStart) / (boundary - warningStart);
}

/**
 * Damps the tangential component of a velocity against a surface normal (the
 * landing-pad friction). `velocity` is mutated in place: the component along
 * `up` (radial — lift-off/sink) is untouched, the perpendicular (tangential —
 * sliding across the pad) is scaled by `factor` (0..1).
 */
export function dampTangentialVelocity(velocity: Vec2, up: Vec2, factor: number): void {
  const radial = velocity.x * up.x + velocity.y * up.y;
  const tangentX = velocity.x - up.x * radial;
  const tangentY = velocity.y - up.y * radial;
  velocity.x = up.x * radial + tangentX * factor;
  velocity.y = up.y * radial + tangentY * factor;
}
