import * as THREE from 'three';
import { GameObject } from './GameObject';
import { createBodyTexture } from './bodyTextures';
import type { OrbitParams } from './types';

export type BodyKind = 'planet' | 'moon' | 'earth';

export interface CelestialBodyOptions {
  kind: BodyKind;
  radius: number;
  mass: number;
  /** Gravity strength used by GravityAction: pull = G * gravity / dist². */
  gravity: number;
  color: number;
  orbit?: OrbitParams;
}

/**
 * A planet or a moon. Provides gravity toward its center and, when orbiting,
 * is moved along its circular orbit by OrbitAction (position is recomputed from
 * the parent each frame).
 */
export class CelestialBody extends GameObject {
  readonly kind: BodyKind;
  readonly mass: number;
  readonly gravity: number;
  readonly orbit: OrbitParams | null;
  readonly color: number;

  constructor(options: CelestialBodyOptions) {
    const { mesh } = buildBodyMesh(options.radius, options.color, options.kind);
    super(mesh, options.radius);
    this.kind = options.kind;
    this.mass = options.mass;
    this.gravity = options.gravity;
    this.orbit = options.orbit ?? null;
    this.color = options.color;
  }

  override update(dt: number): void {
    // Orbit position is advanced by OrbitAction; here we only sync visuals.
    this.syncMesh();
    // Slow decorative self-rotation — visible thanks to the surface texture.
    this.mesh.rotation.z += dt * 0.05 * (this.kind === 'moon' ? 1.6 : 1);
  }
}

/** Deterministic per-body seed so every body gets a unique surface pattern. */
function deriveTextureSeed(color: number, radius: number, kind: BodyKind): number {
  const kindSeed = kind === 'moon' ? 1299709 : kind === 'earth' ? 2654435761 : 104729;
  return (color & 0xffffff) * 1973 + Math.round(radius * 100) * 911 + kindSeed;
}

function buildBodyMesh(radius: number, color: number, kind: BodyKind): { mesh: THREE.Group } {
  const group = new THREE.Group();

  const texture = createBodyTexture(kind, color, deriveTextureSeed(color, radius, kind));
  const surface = new THREE.Mesh(
    new THREE.SphereGeometry(radius, 48, 32),
    new THREE.MeshStandardMaterial({
      map: texture,
      // The same noise doubles as a height map for cheap surface relief.
      bumpMap: texture,
      bumpScale: 0.6,
      roughness: 0.95,
      metalness: 0,
      // Faint self-glow so the night side never goes fully black.
      emissive: color,
      emissiveIntensity: kind === 'moon' ? 0.12 : 0.08,
    }),
  );
  group.add(surface);

  // Soft additive glow shell so bodies read against the dark background.
  const glow = new THREE.Mesh(
    new THREE.SphereGeometry(radius * 1.16, 24, 16),
    new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: kind === 'moon' ? 0.18 : 0.12,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  group.add(glow);

  return { mesh: group };
}
