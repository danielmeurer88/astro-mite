import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { DangerZone } from '../objects/DangerZone';
import { GameConfig } from '../config/GameConfig';

function materials(zone: DangerZone): THREE.MeshBasicMaterial[] {
  const found: THREE.MeshBasicMaterial[] = [];
  zone.mesh.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      found.push(child.material as THREE.MeshBasicMaterial);
    }
  });
  return found;
}

describe('DangerZone — out-of-bounds warning tint', () => {
  it('builds a tint annulus and a boundary ring behind the play plane', () => {
    const zone = new DangerZone(100);

    expect(zone.mesh.children).toHaveLength(2);
    expect(zone.mesh.position.z).toBeLessThan(0);

    const mats = materials(zone);
    expect(mats).toHaveLength(2);
    for (const mat of mats) {
      expect(mat.transparent).toBe(true);
      expect(mat.color.getHex()).toBeGreaterThan(0xff0000); // red family
    }
  });

  it('starts at minimum opacity when the ship is well inside bounds', () => {
    const zone = new DangerZone(100);

    zone.update(new THREE.Vector2(0, 0));

    const [tint, ring] = materials(zone);
    expect(tint.opacity).toBeCloseTo(GameConfig.DANGER_TINT_MIN_OPACITY);
    expect(ring.opacity).toBeCloseTo(GameConfig.DANGER_RING_MIN_OPACITY);
  });

  it('grows more opaque as the ship approaches the boundary', () => {
    const zone = new DangerZone(100);
    const boundary = 100 * GameConfig.OUT_OF_BOUNDS_MARGIN;
    const warningStart = boundary * GameConfig.DANGER_WARNING_FRACTION;

    zone.update(new THREE.Vector2((warningStart + boundary) / 2, 0));
    const midTint = materials(zone)[0].opacity;

    zone.update(new THREE.Vector2(boundary - 1, 0));
    const nearTint = materials(zone)[0].opacity;

    expect(midTint).toBeGreaterThan(GameConfig.DANGER_TINT_MIN_OPACITY);
    expect(nearTint).toBeGreaterThan(midTint);
  });

  it('reaches maximum opacity at and beyond the boundary', () => {
    const zone = new DangerZone(100);
    const boundary = 100 * GameConfig.OUT_OF_BOUNDS_MARGIN;

    zone.update(new THREE.Vector2(boundary, 0));
    const [tint, ring] = materials(zone);
    expect(tint.opacity).toBeCloseTo(GameConfig.DANGER_TINT_MAX_OPACITY);
    expect(ring.opacity).toBeCloseTo(GameConfig.DANGER_RING_MAX_OPACITY);

    zone.update(new THREE.Vector2(boundary + 100, 0));
    expect(materials(zone)[0].opacity).toBeCloseTo(GameConfig.DANGER_TINT_MAX_OPACITY);
  });
});
