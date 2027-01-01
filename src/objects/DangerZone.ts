import * as THREE from 'three';
import { disposeMesh } from './GameObject';
import { GameConfig } from '../config/GameConfig';
import { outOfBoundsProximity } from '../core/Physics';

/**
 * Visual warning for the out-of-bounds zone: the area beyond
 * `worldRadius * OUT_OF_BOUNDS_MARGIN` costs a life and resets the ship.
 *
 * A broad red annulus covering the warning band and everything beyond the
 * boundary, plus a thin ring marking the boundary itself. Both are always
 * faintly visible, and grow more opaque as the ship approaches the boundary
 * (see `outOfBoundsProximity`). Rendered behind the play plane, so bodies
 * and the ship stay clearly visible on top of it. Non-interactive.
 */
export class DangerZone {
  readonly mesh: THREE.Group;

  private readonly tintMaterial: THREE.MeshBasicMaterial;
  private readonly ringMaterial: THREE.MeshBasicMaterial;
  private readonly worldRadius: number;

  constructor(worldRadius: number) {
    const boundary = worldRadius * GameConfig.OUT_OF_BOUNDS_MARGIN;
    const warningStart = boundary * GameConfig.DANGER_WARNING_FRACTION;

    this.mesh = new THREE.Group();
    // Behind the play plane (bodies/ship sit at z >= 0).
    this.mesh.position.z = -1;

    this.tintMaterial = new THREE.MeshBasicMaterial({
      color: 0xff2233,
      transparent: true,
      opacity: GameConfig.DANGER_TINT_MIN_OPACITY,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const tint = new THREE.Mesh(
      new THREE.RingGeometry(warningStart, boundary * 1.5, 128),
      this.tintMaterial,
    );
    this.mesh.add(tint);

    this.ringMaterial = new THREE.MeshBasicMaterial({
      color: 0xff3344,
      transparent: true,
      opacity: GameConfig.DANGER_RING_MIN_OPACITY,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(Math.max(boundary - 0.75, 0), boundary + 0.75, 128),
      this.ringMaterial,
    );
    this.mesh.add(ring);

    this.worldRadius = worldRadius;
  }

  /** Recompute the tint/ring opacity from the ship's distance to the centre. */
  update(shipPosition: { x: number; y: number }): void {
    const proximity = outOfBoundsProximity(shipPosition, this.worldRadius);
    this.tintMaterial.opacity =
      GameConfig.DANGER_TINT_MIN_OPACITY +
      proximity * (GameConfig.DANGER_TINT_MAX_OPACITY - GameConfig.DANGER_TINT_MIN_OPACITY);
    this.ringMaterial.opacity =
      GameConfig.DANGER_RING_MIN_OPACITY +
      proximity * (GameConfig.DANGER_RING_MAX_OPACITY - GameConfig.DANGER_RING_MIN_OPACITY);
  }

  dispose(): void {
    disposeMesh(this.mesh);
  }
}
