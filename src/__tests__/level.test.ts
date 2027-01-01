import { describe, it, expect } from 'vitest';
import { buildLevel, type LevelDefinition } from '../levels/LevelData';
import { Ship } from '../objects/Ship';
import { LandAction } from '../actions/LandAction';
import { CollisionAction } from '../actions/CollisionAction';
import { CollectAction } from '../actions/CollectAction';
import { DamageAction } from '../actions/DamageAction';
import { SurfaceGroundAction } from '../actions/SurfaceGroundAction';
import { OrbitAction } from '../actions/OrbitAction';
import { integrate } from '../core/Physics';
import { GameConfig } from '../config/GameConfig';

/** Small deterministic level used across the tests. */
const testLevel: LevelDefinition = {
  id: 99,
  name: 'Test Level',
  worldRadius: 100,
  platformBodyId: 'home',
  platformAngle: Math.PI / 2,
  bodies: [
    {
      id: 'home',
      kind: 'planet',
      radius: 20,
      mass: 500,
      gravity: 10000,
      color: 0x4f83cc,
      position: { x: 0, y: 0 },
    },
    {
      id: 'moon1',
      kind: 'moon',
      radius: 6,
      mass: 100,
      gravity: 2000,
      color: 0xbfc9d9,
      orbit: { parentId: 'home', distance: 50, angle: 0, speed: 1 },
    },
  ],
  treasures: [
    { position: { x: 30, y: 0 } },
    { position: { x: -30, y: 0 } },
    { position: { x: 0, y: 40 } },
  ],
};

describe('Level — treasure tracking', () => {
  it('counts collected treasures', () => {
    const level = buildLevel(testLevel);
    expect(level.totalTreasures).toBe(3);
    expect(level.collectedCount).toBe(0);
    expect(level.allTreasuresCollected()).toBe(false);

    const collect = new CollectAction();
    collect.apply(level.treasures[0]);
    expect(level.collectedCount).toBe(1);
    expect(level.allTreasuresCollected()).toBe(false);

    collect.apply(level.treasures[1]);
    collect.apply(level.treasures[2]);
    expect(level.allTreasuresCollected()).toBe(true);
  });
});

describe('Level — win condition (LandAction)', () => {
  it('does not win on the platform without treasures', () => {
    const level = buildLevel(testLevel);
    const ship = new Ship();
    ship.resetToPlatform(level.platform);
    expect(new LandAction().check(ship, level)).toBe(false);
  });

  it('does not win with all treasures but off the platform', () => {
    const level = buildLevel(testLevel);
    const ship = new Ship();
    for (const treasure of level.treasures) {
      treasure.collect();
    }
    ship.position.set(500, 500);
    expect(new LandAction().check(ship, level)).toBe(false);
  });

  it('wins with all treasures, departed the pad, and stopped on it', () => {
    const level = buildLevel(testLevel);
    const ship = new Ship();
    for (const treasure of level.treasures) {
      treasure.collect();
    }
    ship.hasLeftPlatform = true; // flew off earlier (Game sets this while off-pad)
    ship.position.copy(level.platform.position);
    expect(new LandAction().check(ship, level)).toBe(true);
  });

  it('does not win while skidding over the platform above the speed limit', () => {
    const level = buildLevel(testLevel);
    const ship = new Ship();
    for (const treasure of level.treasures) {
      treasure.collect();
    }
    ship.hasLeftPlatform = true;
    ship.position.copy(level.platform.position);
    ship.velocity.set(GameConfig.LAND_SPEED_THRESHOLD + 5, 0); // still moving
    expect(new LandAction().check(ship, level)).toBe(false);
  });

  it('wins when stopped on the platform (speed at the threshold)', () => {
    const level = buildLevel(testLevel);
    const ship = new Ship();
    for (const treasure of level.treasures) {
      treasure.collect();
    }
    ship.hasLeftPlatform = true;
    ship.position.copy(level.platform.position);
    ship.velocity.set(GameConfig.LAND_SPEED_THRESHOLD, 0); // exactly at the limit
    expect(new LandAction().check(ship, level)).toBe(true);
  });

  it('does not win after respawning on the pad — departure is required', () => {
    const level = buildLevel(testLevel);
    const ship = new Ship();
    for (const treasure of level.treasures) {
      treasure.collect();
    }
    // Simulate a fatal crash with all treasures: life spent, respawn on the pad.
    ship.loseLife();
    ship.resetToPlatform(level.platform);
    expect(ship.hasLeftPlatform).toBe(false);
    expect(new LandAction().check(ship, level)).toBe(false);
  });
});

describe('Level — treasure reset (life loss)', () => {
  it('resetTreasures puts every collected treasure back', () => {
    const level = buildLevel(testLevel);
    for (const treasure of level.treasures) {
      treasure.collect();
    }
    expect(level.allTreasuresCollected()).toBe(true);
    expect(level.treasures[0].mesh.visible).toBe(false);

    level.resetTreasures();

    expect(level.collectedCount).toBe(0);
    expect(level.allTreasuresCollected()).toBe(false);
    for (const treasure of level.treasures) {
      expect(treasure.collected).toBe(false);
      expect(treasure.mesh.visible).toBe(true);
    }
  });
});

describe('Level — collision detection', () => {
  it('detects a treasure touch', () => {
    const level = buildLevel(testLevel);
    const ship = new Ship();
    ship.position.set(30, 0); // right on top of the first treasure
    const events = new CollisionAction().detect(ship, level);
    expect(events.collectedTreasures).toHaveLength(1);
    expect(events.onPlatform).toBe(false);
  });

  it('detects a body hit with the impact speed', () => {
    const level = buildLevel(testLevel);
    const ship = new Ship();
    const body = level.bodies[0];
    ship.position.set(body.radius + ship.radius - 0.5, 0); // overlapping
    ship.velocity.set(50, 0);
    const events = new CollisionAction().detect(ship, level);
    expect(events.bodyHits).toHaveLength(1);
    expect(events.bodyHits[0].body).toBe(body);
    expect(events.bodyHits[0].impactSpeed).toBeCloseTo(50);
  });

  it('treats landing on the bar as safe (home planet ignored)', () => {
    const level = buildLevel(testLevel);
    const ship = new Ship();
    // On the bar, dipping just enough to overlap the planet sphere.
    ship.position.set(0, level.platform.position.y - 2);
    const events = new CollisionAction().detect(ship, level);
    expect(events.onPlatform).toBe(true);
    expect(events.bodyHits).toHaveLength(0);
  });
});

describe('Level — damage response (DamageAction)', () => {
  it('scales damage with impact speed and bounces the ship out', () => {
    const level = buildLevel(testLevel);
    const ship = new Ship();
    const body = level.bodies[0];
    ship.position.set(body.radius + ship.radius - 1, 0);
    ship.velocity.set(200, 0);

    const result = new DamageAction().apply(ship, { body, impactSpeed: 200 });

    expect(result.damage).toBeGreaterThan(GameConfig.DAMAGE_BASE);
    expect(ship.hull).toBe(GameConfig.SHIP_MAX_HULL - result.damage);
    // Pushed out to at least the surface distance.
    expect(ship.position.distanceTo(body.position)).toBeGreaterThanOrEqual(
      body.radius + ship.radius,
    );
  });

  it('marks destruction and loses a life when the hull breaks', () => {
    const level = buildLevel(testLevel);
    const ship = new Ship();
    const body = level.bodies[0];
    ship.hull = 10;
    ship.lives = 1;

    const result = new DamageAction().apply(ship, { body, impactSpeed: 100 });

    expect(result.destroyed).toBe(true);
    expect(result.outOfLives).toBe(true);
    expect(ship.lives).toBe(0);
  });

  it('keeps lives when the hull breaks but lives remain', () => {
    const level = buildLevel(testLevel);
    const ship = new Ship();
    const body = level.bodies[0];
    ship.hull = 10;
    ship.lives = 3;

    const result = new DamageAction().apply(ship, { body, impactSpeed: 100 });

    expect(result.destroyed).toBe(true);
    expect(result.outOfLives).toBe(false);
    expect(ship.lives).toBe(2);
  });

  it('ignores damage while invulnerable but still bounces', () => {
    const level = buildLevel(testLevel);
    const ship = new Ship();
    const body = level.bodies[0];
    ship.invulnerableTimer = 1;
    ship.position.set(body.radius + ship.radius - 1, 0);

    const result = new DamageAction().apply(ship, { body, impactSpeed: 200 });

    expect(result.invulnerable).toBe(true);
    expect(result.damage).toBe(0);
    expect(ship.hull).toBe(GameConfig.SHIP_MAX_HULL);
    expect(ship.position.distanceTo(body.position)).toBeGreaterThanOrEqual(
      body.radius + ship.radius,
    );
  });
});

describe('Level — safe touchdown (bottom-first landing)', () => {
  it('causes no damage and rests the ship on the surface', () => {
    const level = buildLevel(testLevel);
    const ship = new Ship();
    const body = level.bodies[0];
    ship.position.set(body.radius + ship.radius - 1, 0); // overlapping, normal along +X
    ship.facing = 0; // nose outward (+X), rear/bottom toward the body
    ship.velocity.set(-2, 0); // gentle inward drift

    const result = new DamageAction().apply(ship, { body, impactSpeed: 2 });

    expect(result.landed).toBe(true);
    expect(result.damage).toBe(0);
    expect(ship.hull).toBe(GameConfig.SHIP_MAX_HULL);
    expect(ship.lives).toBe(GameConfig.SHIP_MAX_LIVES);
    // Resting exactly on the surface (no gap to fall back through), inward
    // velocity cancelled.
    expect(ship.position.distanceTo(body.position)).toBeCloseTo(body.radius + ship.radius);
    expect(ship.velocity.x).toBeCloseTo(0);
  });

  it('preserves tangential velocity when resting', () => {
    const level = buildLevel(testLevel);
    const ship = new Ship();
    const body = level.bodies[0];
    ship.position.set(body.radius + ship.radius - 1, 0);
    ship.facing = 0;
    ship.velocity.set(-2, 10); // gentle inward, fast sideways

    const result = new DamageAction().apply(ship, { body, impactSpeed: Math.hypot(-2, 10) });

    expect(result.landed).toBe(true);
    expect(ship.velocity.x).toBeCloseTo(0);
    expect(ship.velocity.y).toBeCloseTo(10);
  });

  it('damages when the ship hits nose-first at the same low speed', () => {
    const level = buildLevel(testLevel);
    const ship = new Ship();
    const body = level.bodies[0];
    ship.position.set(body.radius + ship.radius - 1, 0);
    ship.facing = Math.PI; // nose into the body
    ship.velocity.set(-2, 0);

    const result = new DamageAction().apply(ship, { body, impactSpeed: 2 });

    expect(result.landed).toBe(false);
    expect(result.damage).toBeGreaterThan(0);
    expect(ship.hull).toBe(GameConfig.SHIP_MAX_HULL - result.damage);
  });

  it('damages when bottom-first but moving inward too fast', () => {
    const level = buildLevel(testLevel);
    const ship = new Ship();
    const body = level.bodies[0];
    ship.position.set(body.radius + ship.radius - 1, 0);
    ship.facing = 0;
    ship.velocity.set(-GameConfig.TOUCHDOWN_MAX_SPEED - 1, 0);

    const result = new DamageAction().apply(ship, {
      body,
      impactSpeed: GameConfig.TOUCHDOWN_MAX_SPEED + 1,
    });

    expect(result.landed).toBe(false);
    expect(result.damage).toBeGreaterThan(0);
  });
});

describe('Level — surface rest (SurfaceGroundAction)', () => {
  const surface = () => {
    const level = buildLevel(testLevel);
    const ship = new Ship();
    const body = level.bodies[0];
    ship.position.set(body.radius + ship.radius, 0); // exactly on the surface
    ship.facing = 0; // nose outward (+X), rear/bottom toward the body
    return { level, ship, body };
  };

  it('cancels inward acceleration for a resting safe contact', () => {
    const { level, ship } = surface();
    const accel = { x: -10, y: 3 }; // inward pull plus tangential component

    new SurfaceGroundAction().applySupport(ship, level, accel);

    expect(accel.x).toBeCloseTo(0);
    expect(accel.y).toBeCloseTo(3); // tangential component untouched
  });

  it('does not support nose-first, non-touching, or too-fast contacts', () => {
    const { level, ship } = surface();

    ship.facing = Math.PI;
    const noseFirst = { x: -10, y: 0 };
    new SurfaceGroundAction().applySupport(ship, level, noseFirst);
    expect(noseFirst).toEqual({ x: -10, y: 0 });

    ship.facing = 0;
    ship.position.set(30, 0); // hovering above the surface
    const hovering = { x: -10, y: 0 };
    new SurfaceGroundAction().applySupport(ship, level, hovering);
    expect(hovering).toEqual({ x: -10, y: 0 });

    ship.position.set(21.6, 0);
    ship.velocity.set(-GameConfig.TOUCHDOWN_MAX_SPEED - 1, 0); // falling too fast
    const tooFast = { x: -10, y: 0 };
    new SurfaceGroundAction().applySupport(ship, level, tooFast);
    expect(tooFast).toEqual({ x: -10, y: 0 });
  });

  it('projects penetration back onto the exact surface and cancels inward velocity', () => {
    const { level, ship, body } = surface();
    ship.position.set(body.radius + ship.radius - 1, 0); // sunk into the body
    ship.velocity.set(-2, 10); // gentle inward, fast sideways

    new SurfaceGroundAction().applyContact(ship, level);

    expect(ship.position.distanceTo(body.position)).toBeCloseTo(body.radius + ship.radius);
    expect(ship.velocity.x).toBeCloseTo(0);
    expect(ship.velocity.y).toBeCloseTo(10);
  });

  it('does not contact-project nose-first or non-penetrating ships', () => {
    const { level, ship, body } = surface();

    ship.facing = Math.PI;
    ship.position.set(body.radius + ship.radius - 1, 0);
    ship.velocity.set(-2, 0);
    new SurfaceGroundAction().applyContact(ship, level);
    expect(ship.position.x).toBeCloseTo(body.radius + ship.radius - 1);
    expect(ship.velocity.x).toBeCloseTo(-2);

    ship.facing = 0;
    ship.position.set(body.radius + ship.radius + 1, 0); // above the surface
    new SurfaceGroundAction().applyContact(ship, level);
    expect(ship.position.x).toBeCloseTo(body.radius + ship.radius + 1);
  });

  it('damps tangential sliding while resting', () => {
    const { level, ship } = surface();
    ship.velocity.set(0, 10); // purely tangential

    new SurfaceGroundAction().applyFriction(ship, level, 0.1);

    expect(ship.velocity.y).toBeCloseTo(10 * Math.exp(-GameConfig.SURFACE_FRICTION * 0.1));
    expect(ship.velocity.x).toBeCloseTo(0);
  });

  it('a landed ship stays put under gravity instead of bouncing', () => {
    const { level, ship, body } = surface();
    const ground = new SurfaceGroundAction();
    const dt = 1 / 60;

    for (let frame = 0; frame < 60; frame += 1) {
      // Constant inward gravity (the radial pull at this fixed surface point).
      const accel = { x: -10, y: 0 };
      ground.applySupport(ship, level, accel);
      const next = integrate(ship.position, ship.velocity, accel, dt);
      ship.position.set(next.position.x, next.position.y);
      ship.velocity.set(next.velocity.x, next.velocity.y);
      ground.applyContact(ship, level);
      ground.applyFriction(ship, level, dt);
    }

    expect(ship.position.distanceTo(body.position)).toBeCloseTo(body.radius + ship.radius);
    expect(ship.velocity.x).toBeCloseTo(0);
    expect(ship.velocity.y).toBeCloseTo(0);
  });
});

describe('Level — orbits (OrbitAction)', () => {
  it('advances a moon along its circular orbit around the parent', () => {
    const level = buildLevel(testLevel);
    const moon = level.bodies[1];
    const orbit = moon.orbit;
    expect(orbit).not.toBeNull();

    new OrbitAction().apply(level.bodies, 0.5);

    expect(orbit!.angle).toBeCloseTo(0.5);
    expect(moon.position.x).toBeCloseTo(Math.cos(0.5) * orbit!.distance);
    expect(moon.position.y).toBeCloseTo(Math.sin(0.5) * orbit!.distance);
  });
});
