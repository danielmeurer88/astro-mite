import * as THREE from 'three';
import { disposeMesh } from './GameObject';
import { GameConfig } from '../config/GameConfig';
import { createBodyTexture } from './bodyTextures';

/** Muted palette for distant decorative planets. */
const BACKGROUND_PLANET_COLORS = [
  0x8a7fff, 0xc27b4a, 0x4aa3c2, 0x9c6b8e, 0x6bbf8a, 0xb8b08a, 0x7a8fa6, 0xd98a6b,
];

/**
 * Decorative background: dense point-cloud stars plus distant, blurry planets.
 * Non-interactive and placed behind the play plane (negative z). The star
 * layers rotate at slightly different speeds for a subtle sense of depth, and
 * the planets drift even more slowly.
 */
export class Starfield {
  readonly mesh: THREE.Group;

  private readonly layers: THREE.Points[];
  private readonly planetGroup: THREE.Group;
  private elapsed = 0;

  constructor(
    worldRadius: number,
    starCount: number = GameConfig.STAR_COUNT,
    planetCount: number = GameConfig.BACKGROUND_PLANET_COUNT,
  ) {
    this.mesh = new THREE.Group();
    this.layers = [
      this.buildLayer(worldRadius * 3.2, starCount, 0xffffff, 2.0, 0.85),
      this.buildLayer(worldRadius * 4.0, Math.floor(starCount / 2), 0x9db4ff, 1.4, 0.75),
      this.buildLayer(worldRadius * 5.0, Math.floor(starCount / 4), 0xffe9c4, 1.2, 0.6),
    ];
    for (const layer of this.layers) {
      this.mesh.add(layer);
    }

    this.planetGroup = new THREE.Group();
    for (let i = 0; i < planetCount; i += 1) {
      this.planetGroup.add(this.buildBackgroundPlanet(worldRadius));
    }
    this.mesh.add(this.planetGroup);
  }

  update(dt: number): void {
    this.elapsed += dt;
    // Very slow differential rotation.
    this.layers[0].rotation.z = this.elapsed * 0.004;
    this.layers[1].rotation.z = -this.elapsed * 0.0025;
    this.layers[2].rotation.z = this.elapsed * 0.0015;
    this.planetGroup.rotation.z = -this.elapsed * 0.0008;
  }

  dispose(): void {
    disposeMesh(this.mesh);
  }

  private buildLayer(
    spread: number,
    count: number,
    color: number,
    size: number,
    opacity: number,
  ): THREE.Points {
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i += 1) {
      // Uniform disc distribution (sqrt keeps density even across the area),
      // so stars fill the background wherever the camera happens to be.
      const angle = Math.random() * Math.PI * 2;
      const radius = spread * Math.sqrt(Math.random());
      positions[i * 3] = Math.cos(angle) * radius;
      positions[i * 3 + 1] = Math.sin(angle) * radius;
      positions[i * 3 + 2] = -50; // behind the play plane
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));

    const material = new THREE.PointsMaterial({
      color,
      size,
      sizeAttenuation: false,
      transparent: true,
      opacity,
      depthWrite: false,
    });
    return new THREE.Points(geometry, material);
  }

  /**
   * A distant planet rendered out of focus: low-segment sphere with a
   * low-detail surface texture, dimmed and semi-transparent, wrapped in a
   * soft additive halo. Placed well outside the playfield and behind the
   * star layers, so it reads as scenery rather than a playable body.
   */
  private buildBackgroundPlanet(worldRadius: number): THREE.Group {
    const color =
      BACKGROUND_PLANET_COLORS[Math.floor(Math.random() * BACKGROUND_PLANET_COLORS.length)];
    const radius = worldRadius * (0.06 + Math.random() * 0.12);

    const group = new THREE.Group();
    const angle = Math.random() * Math.PI * 2;
    // Keep clear of the playfield (plus this planet's own radius).
    const centreDistance = worldRadius * (1.35 + Math.random() * 3.0) + radius;
    group.position.set(
      Math.cos(angle) * centreDistance,
      Math.sin(angle) * centreDistance,
      -70, // behind the stars, far behind the play plane
    );

    const texture = createBodyTexture('planet', color, Math.floor(Math.random() * 100000));
    const body = new THREE.Mesh(
      new THREE.SphereGeometry(radius, 16, 12),
      new THREE.MeshBasicMaterial({
        map: texture,
        transparent: true,
        opacity: 0.55 + Math.random() * 0.2,
        depthWrite: false,
      }),
    );
    group.add(body);

    const halo = new THREE.Mesh(
      new THREE.SphereGeometry(radius * 1.28, 12, 8),
      new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.1 + Math.random() * 0.06,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    group.add(halo);

    // Occasionally give a planet a soft, tilted ring.
    if (Math.random() < 0.35) {
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(radius * 1.35, radius * 1.95, 32),
        new THREE.MeshBasicMaterial({
          color,
          transparent: true,
          opacity: 0.22,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      );
      ring.rotation.x = Math.PI / 2.4 + (Math.random() - 0.5) * 0.3;
      ring.rotation.z = Math.random() * Math.PI;
      group.add(ring);
    }

    return group;
  }
}
