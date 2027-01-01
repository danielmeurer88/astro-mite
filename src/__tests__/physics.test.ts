import { describe, it, expect } from 'vitest';
import {
  vec2,
  add,
  sub,
  scale,
  length,
  normalize,
  distance,
  clamp,
  gravityAcceleration,
  integrate,
  sphereOverlap,
  damageFromSpeed,
  facingVector,
  isOutOfBounds,
  outOfBoundsProximity,
  isSafeTouchdown,
  dampTangentialVelocity,
} from '../core/Physics';
import { GameConfig } from '../config/GameConfig';

describe('Physics — vector helpers', () => {
  it('adds, subtracts and scales', () => {
    expect(add(vec2(1, 2), vec2(3, 4))).toEqual({ x: 4, y: 6 });
    expect(sub(vec2(5, 5), vec2(2, 1))).toEqual({ x: 3, y: 4 });
    expect(scale(vec2(2, -3), 2)).toEqual({ x: 4, y: -6 });
  });

  it('computes distance', () => {
    expect(distance(vec2(0, 0), vec2(3, 4))).toBeCloseTo(5);
    expect(length(vec2(-3, -4))).toBeCloseTo(5);
  });

  it('normalizes to unit length', () => {
    const n = normalize(vec2(3, 4));
    expect(length(n)).toBeCloseTo(1);
    expect(n.x).toBeCloseTo(0.6);
    expect(n.y).toBeCloseTo(0.8);
  });

  it('normalizing a zero vector yields zero', () => {
    expect(normalize(vec2(0, 0))).toEqual({ x: 0, y: 0 });
  });

  it('clamps values', () => {
    expect(clamp(5, 0, 3)).toBe(3);
    expect(clamp(-5, 0, 3)).toBe(0);
    expect(clamp(2, 0, 3)).toBe(2);
  });

  it('facing vectors follow the angle from +X', () => {
    expect(facingVector(0)).toEqual({ x: 1, y: 0 });
    const up = facingVector(Math.PI / 2);
    expect(up.x).toBeCloseTo(0);
    expect(up.y).toBeCloseTo(1);
  });
});

describe('Physics — gravity', () => {
  it('pulls toward a single body with inverse-square strength', () => {
    const accel = gravityAcceleration(vec2(0, 0), [{ position: vec2(10, 0), gravity: 1000 }]);
    expect(accel.x).toBeGreaterThan(0);
    expect(accel.y).toBeCloseTo(0);
    // G * 1000 / 10² = 10
    expect(accel.x).toBeCloseTo(10);
  });

  it('sums pulls from multiple bodies', () => {
    const accel = gravityAcceleration(vec2(0, 0), [
      { position: vec2(10, 0), gravity: 1000 }, // +10 along x
      { position: vec2(0, 10), gravity: 500 }, // +5 along y
    ]);
    expect(accel.x).toBeCloseTo(10);
    expect(accel.y).toBeCloseTo(5);
  });

  it('opposing equal pulls cancel at the midpoint', () => {
    const accel = gravityAcceleration(vec2(0, 0), [
      { position: vec2(-10, 0), gravity: 1000 },
      { position: vec2(10, 0), gravity: 1000 },
    ]);
    expect(accel.x).toBeCloseTo(0);
    expect(accel.y).toBeCloseTo(0);
  });

  it('clamps the pull near the center (no singularity)', () => {
    const accel = gravityAcceleration(vec2(0, 0), [{ position: vec2(0.0001, 0), gravity: 1000 }]);
    const maxPull = (GameConfig.G * 1000) / GameConfig.MIN_DIST_SQUARED;
    expect(accel.x).toBeLessThanOrEqual(maxPull + 1e-9);
  });
});

describe('Physics — integration', () => {
  it('uses semi-implicit Euler: velocity first, position from new velocity', () => {
    const { position, velocity } = integrate(vec2(0, 0), vec2(0, 0), vec2(10, 0), 0.1);
    expect(velocity.x).toBeCloseTo(1);
    expect(velocity.y).toBeCloseTo(0);
    // 0 + 1 * 0.1 = 0.1 (not 0.05 — velocity was updated before position)
    expect(position.x).toBeCloseTo(0.1);
  });

  it('keeps constant velocity when acceleration is zero', () => {
    const { position, velocity } = integrate(vec2(1, 2), vec2(3, 4), vec2(0, 0), 0.5);
    expect(velocity).toEqual({ x: 3, y: 4 });
    expect(position).toEqual({ x: 2.5, y: 4 });
  });
});

describe('Physics — collisions', () => {
  it('detects overlapping circles', () => {
    expect(sphereOverlap(vec2(0, 0), 2, vec2(3, 0), 2)).toBe(true);
  });

  it('rejects separated circles', () => {
    expect(sphereOverlap(vec2(0, 0), 2, vec2(10, 0), 2)).toBe(false);
  });

  it('treats exact touching as no overlap (strict <)', () => {
    expect(sphereOverlap(vec2(0, 0), 2, vec2(4, 0), 2)).toBe(false);
  });
});

describe('Physics — damage curve', () => {
  it('applies base damage at zero speed', () => {
    expect(damageFromSpeed(0)).toBe(GameConfig.DAMAGE_BASE);
  });

  it('scales damage with impact speed', () => {
    // Pick a speed that keeps the raw curve below the cap, so clamping does not
    // interfere — stays valid no matter how the damage constants are tuned.
    const speed =
      (GameConfig.DAMAGE_MAX - GameConfig.DAMAGE_BASE) / (2 * GameConfig.DAMAGE_SPEED_FACTOR);
    const damage = damageFromSpeed(speed);
    expect(damage).toBeCloseTo(GameConfig.DAMAGE_BASE + GameConfig.DAMAGE_SPEED_FACTOR * speed);
  });

  it('is faster than linear in the sense that high speed destroys', () => {
    expect(damageFromSpeed(10000)).toBe(GameConfig.DAMAGE_MAX);
  });

  it('clamps negative speeds to base damage', () => {
    expect(damageFromSpeed(-50)).toBe(GameConfig.DAMAGE_BASE);
  });
});

describe('Physics — safe touchdown (bottom-first, low speed)', () => {
  const body = vec2(0, 0);
  const shipAt = vec2(10, 0); // surface normal points along +X

  it('is safe when the nose points outward and inward speed is low', () => {
    expect(isSafeTouchdown(shipAt, body, 0, vec2(-2, 0))).toBe(true);
  });

  it('is safe on the opposite side when the nose points outward there', () => {
    expect(isSafeTouchdown(vec2(-10, 0), body, Math.PI, vec2(2, 0))).toBe(true);
  });

  it('is not safe nose-first into the surface', () => {
    expect(isSafeTouchdown(shipAt, body, Math.PI, vec2(-2, 0))).toBe(false);
  });

  it('is not safe side-on', () => {
    expect(isSafeTouchdown(shipAt, body, Math.PI / 2, vec2(-2, 0))).toBe(false);
  });

  it('is safe exactly at the facing tolerance, not beyond it', () => {
    expect(isSafeTouchdown(shipAt, body, Math.PI / 4, vec2(-2, 0))).toBe(true);
    expect(isSafeTouchdown(shipAt, body, Math.PI / 4 + 0.1, vec2(-2, 0))).toBe(false);
  });

  it('is safe at the touchdown speed limit, not above it', () => {
    expect(isSafeTouchdown(shipAt, body, 0, vec2(-GameConfig.TOUCHDOWN_MAX_SPEED, 0))).toBe(true);
    expect(isSafeTouchdown(shipAt, body, 0, vec2(-GameConfig.TOUCHDOWN_MAX_SPEED - 1, 0))).toBe(
      false,
    );
  });

  it('ignores tangential speed — only the inward component counts', () => {
    expect(isSafeTouchdown(shipAt, body, 0, vec2(-2, 100))).toBe(true);
  });

  it('is safe when moving away from the surface', () => {
    expect(isSafeTouchdown(shipAt, body, 0, vec2(10, 0))).toBe(true);
  });

  it('is not safe when centred on the body (no surface normal)', () => {
    expect(isSafeTouchdown(vec2(0, 0), body, 0, vec2(0, 0))).toBe(false);
  });
});

describe('Physics — out of bounds (flying away)', () => {
  const worldRadius = 100;
  const bounds = worldRadius * GameConfig.OUT_OF_BOUNDS_MARGIN;

  it('is in bounds inside the margin', () => {
    expect(isOutOfBounds(vec2(0, 0), worldRadius)).toBe(false);
    expect(isOutOfBounds(vec2(bounds - 1, 0), worldRadius)).toBe(false);
  });

  it('is out of bounds beyond the margin', () => {
    expect(isOutOfBounds(vec2(bounds + 1, 0), worldRadius)).toBe(true);
    expect(isOutOfBounds(vec2(0, -(bounds + 50)), worldRadius)).toBe(true);
  });
});

describe('Physics — danger proximity (out-of-bounds warning)', () => {
  const worldRadius = 100;
  const boundary = worldRadius * GameConfig.OUT_OF_BOUNDS_MARGIN; // 160
  const warningStart = boundary * GameConfig.DANGER_WARNING_FRACTION; // 128

  it('is 0 inside the warning start', () => {
    expect(outOfBoundsProximity(vec2(0, 0), worldRadius)).toBe(0);
    expect(outOfBoundsProximity(vec2(warningStart, 0), worldRadius)).toBe(0);
    expect(outOfBoundsProximity(vec2(warningStart - 1, 0), worldRadius)).toBe(0);
  });

  it('rises linearly toward the boundary', () => {
    expect(outOfBoundsProximity(vec2((warningStart + boundary) / 2, 0), worldRadius)).toBeCloseTo(
      0.5,
    );
    expect(outOfBoundsProximity(vec2(boundary - 1, 0), worldRadius)).toBeGreaterThan(
      outOfBoundsProximity(vec2(warningStart + 1, 0), worldRadius),
    );
  });

  it('is 1 at and beyond the boundary', () => {
    expect(outOfBoundsProximity(vec2(boundary, 0), worldRadius)).toBe(1);
    expect(outOfBoundsProximity(vec2(boundary + 50, 0), worldRadius)).toBe(1);
    expect(outOfBoundsProximity(vec2(0, -(boundary + 1)), worldRadius)).toBe(1);
  });
});

describe('Physics — landing pad friction (tangential damping)', () => {
  it('damps only the tangential component, leaving radial motion untouched', () => {
    // up = (0, 1): the radial component is along y, the tangential along x.
    const v = vec2(4, 3);
    dampTangentialVelocity(v, vec2(0, 1), 0.5);
    expect(v.x).toBeCloseTo(2); // tangential halved
    expect(v.y).toBeCloseTo(3); // radial untouched
  });

  it('a factor of 0 stops all tangential motion', () => {
    const v = vec2(4, 3);
    dampTangentialVelocity(v, vec2(0, 1), 0);
    expect(v.x).toBeCloseTo(0);
    expect(v.y).toBeCloseTo(3);
  });

  it('a factor of 1 leaves the velocity unchanged', () => {
    const v = vec2(4, 3);
    dampTangentialVelocity(v, vec2(0, 1), 1);
    expect(v.x).toBeCloseTo(4);
    expect(v.y).toBeCloseTo(3);
  });
});
