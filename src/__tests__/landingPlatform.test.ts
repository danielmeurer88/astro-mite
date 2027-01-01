import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { buildLevel, type LevelDefinition } from '../levels/LevelData';
import { Ship } from '../objects/Ship';
import { GameConfig } from '../config/GameConfig';

/** Planet radius 20, platformAngle PI/2: bar along +X at (0, 20 + STANDOFF). */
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

describe('LandingPlatform — steel bar geometry', () => {
  it('stands off the planet surface by the configured standoff', () => {
    const level = buildLevel(testLevel);
    const platform = level.platform;
    expect(platform.position.distanceTo(platform.planet.position)).toBeCloseTo(
      20 + GameConfig.PLATFORM_BAR_STANDOFF,
    );
    expect(platform.barLength).toBe(GameConfig.PLATFORM_BAR_LENGTH);
    expect(platform.barThickness).toBe(GameConfig.PLATFORM_BAR_THICKNESS);
  });

  it('runs tangent to the surface (horizontal for platformAngle PI/2)', () => {
    const level = buildLevel(testLevel);
    const platform = level.platform;
    // Tangent is perpendicular to outward (+Y here), i.e. along X.
    expect(platform.tangent.x).toBeCloseTo(-1);
    expect(platform.tangent.y).toBeCloseTo(0);
    expect(platform.outward.x).toBeCloseTo(0);
    expect(platform.outward.y).toBeCloseTo(1);
    // Mesh group rotated so local +X (the bar) aligns with the tangent and
    // local +Y points outward (away from the planet): PI/2 - PI/2 = 0.
    expect((platform.mesh as THREE.Group).rotation.z).toBeCloseTo(0);
  });

  it('connects the bar to the planet: supports reach inward, deck/beacon outward', () => {
    const level = buildLevel(testLevel);
    const platform = level.platform;
    platform.mesh.updateMatrixWorld(true);
    const barRadial = platform.position.distanceTo(platform.planet.position);
    const childRadials: number[] = [];
    platform.mesh.traverse((node) => {
      if (node !== platform.mesh) {
        const world = new THREE.Vector3();
        node.getWorldPosition(world);
        childRadials.push(
          Math.hypot(world.x - platform.planet.position.x, world.y - platform.planet.position.y),
        );
      }
    });
    expect(childRadials.length).toBeGreaterThan(0);
    // Struts / central post anchor into the planet: some part is closer to the
    // planet centre than the bar itself.
    expect(Math.min(...childRadials)).toBeLessThan(barRadial);
    // Deck plate / beacon sit on the outward side of the bar.
    expect(Math.max(...childRadials)).toBeGreaterThan(barRadial);
  });

  it('spawns the ship on top of the bar, facing outward, at rest', () => {
    const level = buildLevel(testLevel);
    const ship = new Ship();
    ship.resetToPlatform(level.platform);
    // On top of the bar surface (not at the bar centre), inside the on-bar zone.
    expect(ship.position.distanceTo(level.platform.spawnPosition)).toBe(0);
    expect(ship.position.distanceTo(level.platform.position)).toBeGreaterThan(
      GameConfig.PLATFORM_BAR_THICKNESS / 2,
    );
    expect(level.spawnPoint.distanceTo(level.platform.spawnPosition)).toBe(0);
    expect(ship.facing).toBeCloseTo(Math.PI / 2);
    expect(ship.velocity.length()).toBe(0);
    expect(level.platform.containsShip(ship)).toBe(true);
  });

  it('uses steel (not green) materials', () => {
    const level = buildLevel(testLevel);
    const colors: number[] = [];
    level.platform.mesh.traverse((node) => {
      const material = (node as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
      if (material?.color) {
        colors.push(material.color.getHex());
      }
    });
    expect(colors.length).toBeGreaterThan(0);
    expect(colors).not.toContain(0x34d399);
    expect(colors).not.toContain(0x0f3d2e);
  });
});

describe('LandingPlatform — containsShip (bar capsule)', () => {
  const reach = () => GameConfig.SHIP_RADIUS + GameConfig.PLATFORM_BAR_THICKNESS / 2;

  it('accepts the centre and points along the bar', () => {
    const level = buildLevel(testLevel);
    const ship = new Ship();
    const { position } = level.platform;
    ship.position.set(position.x, position.y);
    expect(level.platform.containsShip(ship)).toBe(true);
    ship.position.set(position.x + 6.5, position.y);
    expect(level.platform.containsShip(ship)).toBe(true);
    ship.position.set(position.x - 6.5, position.y);
    expect(level.platform.containsShip(ship)).toBe(true);
  });

  it('accepts the round end caps and rejects points past them', () => {
    const level = buildLevel(testLevel);
    const ship = new Ship();
    const { position } = level.platform;
    const half = GameConfig.PLATFORM_BAR_LENGTH / 2;
    ship.position.set(position.x + half + reach() - 0.1, position.y);
    expect(level.platform.containsShip(ship)).toBe(true);
    ship.position.set(position.x + half + reach() + 0.1, position.y);
    expect(level.platform.containsShip(ship)).toBe(false);
  });

  it('accepts above and below the bar within the capsule, rejects beyond it', () => {
    const level = buildLevel(testLevel);
    const ship = new Ship();
    const { position } = level.platform;
    ship.position.set(position.x, position.y + reach() - 0.1);
    expect(level.platform.containsShip(ship)).toBe(true);
    ship.position.set(position.x, position.y + reach() + 0.1);
    expect(level.platform.containsShip(ship)).toBe(false);
    ship.position.set(position.x, position.y - reach() + 0.1);
    expect(level.platform.containsShip(ship)).toBe(true);
    ship.position.set(position.x, position.y - reach() - 0.1);
    expect(level.platform.containsShip(ship)).toBe(false);
  });

  it('rejects a corner point beyond both the end and the radial band', () => {
    const level = buildLevel(testLevel);
    const ship = new Ship();
    const { position } = level.platform;
    const half = GameConfig.PLATFORM_BAR_LENGTH / 2;
    ship.position.set(position.x + half + reach(), position.y + reach());
    expect(level.platform.containsShip(ship)).toBe(false);
  });
});
