import { describe, it, expect } from 'vitest';
import { buildLevel, type LevelDefinition } from '../levels/LevelData';
import { Ship } from '../objects/Ship';
import { DamageAction } from '../actions/DamageAction';
import { LandAction } from '../actions/LandAction';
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
  ],
  treasures: [{ position: { x: 30, y: 0 } }, { position: { x: -30, y: 0 } }],
};

describe('Ship — flying away (out-of-bounds escape)', () => {
  it('each escape costs exactly one life; the last life loses the level', () => {
    // Mirrors Game's out-of-bounds branch: loseLife() per escape. The call that
    // returns true means no lives remain → level lost (it cannot be won).
    const ship = new Ship();
    expect(ship.lives).toBe(GameConfig.SHIP_MAX_LIVES);

    expect(ship.loseLife()).toBe(false); // 3 → 2, keep playing
    expect(ship.loseLife()).toBe(false); // 2 → 1, keep playing
    expect(ship.loseLife()).toBe(true); // 1 → 0, out of lives → level lost
    expect(ship.lives).toBe(0);
  });
});

describe('Ship — destroying the hull (crash)', () => {
  it('a crash costs exactly one life while lives remain', () => {
    const level = buildLevel(testLevel);
    const ship = new Ship();
    ship.hull = 10;
    ship.lives = 3;

    const result = new DamageAction().apply(ship, { body: level.bodies[0], impactSpeed: 500 });

    expect(result.destroyed).toBe(true);
    expect(result.outOfLives).toBe(false); // lives remain → respawn, keep playing
    expect(ship.lives).toBe(2);
  });

  it('all destructions exhaust the lives; the last one loses the level', () => {
    const level = buildLevel(testLevel);
    const ship = new Ship();
    const damage = new DamageAction();
    const body = level.bodies[0];

    let outOfLives = false;
    for (let crash = 0; crash < GameConfig.SHIP_MAX_LIVES; crash += 1) {
      // Between crashes the Game respawns on the pad and grants invulnerability;
      // simulate it having expired before the next crash, and put the ship in
      // for a damaging nose-first hit (a bottom-first, stopped ship on the pad
      // would be a safe touchdown, not a crash).
      ship.hull = 10;
      ship.invulnerableTimer = 0;
      ship.position.set(body.radius + ship.radius - 1, 0);
      ship.facing = Math.PI; // nose into the body
      ship.velocity.set(-500, 0);

      const result = damage.apply(ship, { body, impactSpeed: 500 });

      expect(result.destroyed).toBe(true);
      outOfLives = result.outOfLives;
      expect(ship.lives).toBe(GameConfig.SHIP_MAX_LIVES - crash - 1);

      if (!outOfLives) {
        ship.resetToPlatform(level.platform); // Game's flow after a non-fatal hit.
      }
    }

    expect(outOfLives).toBe(true); // the final crash runs out of lives → level lost
    expect(ship.lives).toBe(0);
  });

  it('respawning after destruction restores the hull and grants invulnerability', () => {
    const level = buildLevel(testLevel);
    const ship = new Ship();
    ship.hull = 0;
    ship.destroyed = true;
    ship.lives = 2;

    ship.resetToPlatform(level.platform);

    expect(ship.hull).toBe(GameConfig.SHIP_MAX_HULL);
    expect(ship.destroyed).toBe(false);
    expect(ship.lives).toBe(2); // the life spent to get here is not refunded
    expect(ship.invulnerableTimer).toBeGreaterThan(0);
    expect(ship.mesh.visible).toBe(true);
  });
});

describe('Ship — losing a life does not block winning the level', () => {
  it('a destroyed hull with all treasures respawns without winning', () => {
    const level = buildLevel(testLevel);
    const ship = new Ship();
    for (const treasure of level.treasures) {
      treasure.collect();
    }

    // Fatal crash: hull gone, one life spent, respawn on the pad.
    ship.hull = 10;
    ship.lives = 2;
    const result = new DamageAction().apply(ship, { body: level.bodies[0], impactSpeed: 500 });
    expect(result.destroyed).toBe(true);
    expect(result.outOfLives).toBe(false);
    expect(ship.lives).toBe(1);

    ship.resetToPlatform(level.platform);

    // The respawn itself must NOT win — the ship has to depart and land again.
    expect(ship.hasLeftPlatform).toBe(false);
    expect(new LandAction().check(ship, level)).toBe(false);
  });

  it('after a life loss: treasures reset, then re-collect + land again wins', () => {
    const level = buildLevel(testLevel);
    const ship = new Ship();
    for (const treasure of level.treasures) {
      treasure.collect();
    }

    // Life lost (e.g. destroyed hull or flying away): ship respawns and every
    // treasure is back in the world.
    ship.loseLife();
    ship.resetToPlatform(level.platform);
    level.resetTreasures();
    expect(level.collectedCount).toBe(0);
    expect(new LandAction().check(ship, level)).toBe(false);

    // Re-collect everything, depart the pad, and land stopped → win.
    for (const treasure of level.treasures) {
      treasure.collect();
    }
    ship.position.set(500, 500);
    ship.hasLeftPlatform = true; // (Game sets this while the ship is off-pad)
    ship.position.copy(level.platform.position);
    ship.velocity.set(0, 0);

    expect(new LandAction().check(ship, level)).toBe(true);
  });

  it('respawning without all treasures does not win', () => {
    const level = buildLevel(testLevel);
    const ship = new Ship();

    ship.loseLife();
    ship.resetToPlatform(level.platform);

    expect(new LandAction().check(ship, level)).toBe(false);
  });
});

describe('Ship — manual reset (R)', () => {
  it('restores position, speed, hull, treasures and lives', () => {
    const level = buildLevel(testLevel);
    const ship = new Ship();
    ship.resetToPlatform(level.platform);

    // Fly off, take damage, collect a treasure and lose two lives.
    ship.position.set(10, 10);
    ship.velocity.set(25, -12);
    ship.invulnerableTimer = 0;
    expect(ship.applyDamage(40)).toBe(false);
    level.treasures[0].collect();
    ship.loseLife();
    ship.loseLife();
    expect(ship.hull).toBe(GameConfig.SHIP_MAX_HULL - 40);
    expect(level.collectedCount).toBe(1);
    expect(ship.lives).toBe(1);

    // What Game.resetRun() does on R: ship back on the platform, treasures
    // back, and lives restored to full (unlike a crash respawn).
    ship.resetToPlatform(level.platform);
    ship.lives = GameConfig.SHIP_MAX_LIVES;
    level.resetTreasures();

    expect(ship.position.distanceTo(level.platform.spawnPosition)).toBe(0);
    expect(level.platform.containsShip(ship)).toBe(true);
    expect(ship.velocity.length()).toBe(0);
    expect(ship.hull).toBe(GameConfig.SHIP_MAX_HULL);
    expect(level.collectedCount).toBe(0);
    expect(level.allTreasuresCollected()).toBe(false);
    expect(ship.lives).toBe(GameConfig.SHIP_MAX_LIVES);
    expect(ship.hasLeftPlatform).toBe(false);
  });
});
