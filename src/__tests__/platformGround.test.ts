import { describe, it, expect } from 'vitest';
import { buildLevel, type LevelDefinition } from '../levels/LevelData';
import { Ship } from '../objects/Ship';
import { PlatformGroundAction } from '../actions/PlatformGroundAction';
import { integrate } from '../core/Physics';
import { GameConfig } from '../config/GameConfig';

/** Planet radius 20 at the origin, platformAngle PI/2: outward is +Y, bar along X. */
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
  ],
  treasures: [{ position: { x: 30, y: 0 } }],
};

function landedShip() {
  const level = buildLevel(testLevel);
  const ship = new Ship();
  ship.resetToPlatform(level.platform);
  return { level, ship, ground: new PlatformGroundAction() };
}

/** One Game-style step: support → integrate → contact → friction. */
function step(
  ground: PlatformGroundAction,
  level: ReturnType<typeof buildLevel>,
  ship: Ship,
  accel: { x: number; y: number },
  dt: number,
  thrusting: boolean,
): void {
  ground.applySupport(ship, level.platform, accel, thrusting);
  const next = integrate(ship.position, ship.velocity, accel, dt);
  ship.position.set(next.position.x, next.position.y);
  ship.velocity.set(next.velocity.x, next.velocity.y);
  ground.applyContact(ship, level.platform);
  ground.applyFriction(ship, level.platform, dt, thrusting);
}

describe('PlatformGroundAction — landed ship stands still until throttled', () => {
  it('zeroes all acceleration when not thrusting (tangential gravity included)', () => {
    const { level, ship, ground } = landedShip();
    const accel = { x: 3, y: -10 }; // sideways pull plus inward gravity
    ground.applySupport(ship, level.platform, accel, false);
    expect(accel).toEqual({ x: 0, y: 0 });
  });

  it('keeps the ship exactly in place under sideways gravity when not thrusting', () => {
    const { level, ship, ground } = landedShip();
    const start = ship.position.clone();
    const dt = 1 / 60;
    for (let frame = 0; frame < 120; frame += 1) {
      // Sideways (tangential) + inward pull, as from planet/moon gravity.
      step(ground, level, ship, { x: 3, y: -10 }, dt, false);
    }
    expect(ship.position.distanceTo(start)).toBe(0);
    expect(ship.velocity.length()).toBe(0);
    expect(level.platform.containsShip(ship)).toBe(true);
  });

  it('zeroes tangential velocity (static friction) when not thrusting', () => {
    const { level, ship, ground } = landedShip();
    ship.velocity.set(10, 2); // sideways slide plus outward drift
    ground.applyFriction(ship, level.platform, 1 / 60, false);
    expect(ship.velocity.x).toBeCloseTo(0);
    expect(ship.velocity.y).toBeCloseTo(2); // radial motion untouched
  });

  it('cancels only the inward acceleration when thrusting', () => {
    const { level, ship, ground } = landedShip();
    const accel = { x: 3, y: -10 };
    ground.applySupport(ship, level.platform, accel, true);
    expect(accel.x).toBeCloseTo(3); // tangential thrust/gravity kept
    expect(accel.y).toBeCloseTo(0); // inward pull cancelled by the bar
  });

  it('slides along the bar (radially held) when thrusting sideways', () => {
    const { level, ship, ground } = landedShip();
    const start = ship.position.clone();
    const dt = 1 / 60;
    for (let frame = 0; frame < 60; frame += 1) {
      step(ground, level, ship, { x: 3, y: -10 }, dt, true);
    }
    expect(ship.position.x).toBeGreaterThan(start.x); // slid sideways
    expect(ship.position.y).toBeCloseTo(start.y); // but stayed on the bar
    expect(ship.velocity.x).toBeGreaterThan(0);
  });

  it('decays tangential velocity exponentially when thrusting', () => {
    const { level, ship, ground } = landedShip();
    ship.velocity.set(10, 0);
    ground.applyFriction(ship, level.platform, 0.1, true);
    expect(ship.velocity.x).toBeCloseTo(10 * Math.exp(-GameConfig.PAD_FRICTION * 0.1));
  });

  it('leaves a ship off the platform untouched', () => {
    const { level, ship, ground } = landedShip();
    ship.position.set(60, 60);
    ship.velocity.set(5, -5);
    const accel = { x: 1, y: -2 };
    ground.applySupport(ship, level.platform, accel, false);
    expect(accel).toEqual({ x: 1, y: -2 });
    ground.applyFriction(ship, level.platform, 1 / 60, false);
    expect(ship.velocity.x).toBeCloseTo(5);
  });
});
