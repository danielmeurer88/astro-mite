import * as THREE from 'three';
import { GameObject } from './GameObject';
import { GameConfig } from '../config/GameConfig';
import type { LandingPlatform } from './LandingPlatform';

/**
 * The player's starship. Faces along `facing` (radians, from the +X axis),
 * has lives and hull, and can be reset onto the landing platform.
 */
export class Ship extends GameObject {
  facing: number;
  thrusting = false;
  lives: number;
  hull: number;
  /** Seconds of post-hit invulnerability remaining. */
  invulnerableTimer = 0;
  destroyed = false;
  /**
   * True once the ship has left the landing-pad zone since spawning or the
   * last respawn. The win check requires this, so respawning on the pad after
   * losing a life (e.g. a destroyed hull with all treasures collected) never
   * counts as landing — the player must depart and land again.
   */
  hasLeftPlatform = false;

  private readonly engineGlow: THREE.Mesh;
  private readonly halo: THREE.Mesh;
  private elapsed = 0;

  constructor() {
    const { mesh, engineGlow, halo } = buildShipMesh();
    super(mesh, GameConfig.SHIP_RADIUS);
    this.engineGlow = engineGlow;
    this.halo = halo;
    this.facing = Math.PI / 2;
    this.lives = GameConfig.SHIP_MAX_LIVES;
    this.hull = GameConfig.SHIP_MAX_HULL;
  }

  /** Place the ship on top of the platform bar, facing outward, with a fresh hull. */
  resetToPlatform(platform: LandingPlatform): void {
    this.position.copy(platform.spawnPosition);
    this.velocity.set(0, 0);
    this.facing = platform.spawnFacing;
    this.hull = GameConfig.SHIP_MAX_HULL;
    this.invulnerableTimer = GameConfig.SHIP_INVULNERABLE_SECONDS;
    this.destroyed = false;
    // A respawn is not a landing: the ship must leave the pad and come back.
    this.hasLeftPlatform = false;
    this.mesh.visible = true;
  }

  /** Apply damage to the hull. Returns true if the ship was destroyed (hull <= 0). */
  applyDamage(amount: number): boolean {
    if (this.invulnerableTimer > 0 || this.destroyed) {
      return false;
    }
    this.hull -= amount;
    if (this.hull <= 0) {
      this.hull = 0;
      this.destroyed = true;
      return true;
    }
    return false;
  }

  /** Lose one life after destruction. Returns true if no lives remain. */
  loseLife(): boolean {
    this.lives -= 1;
    return this.lives <= 0;
  }

  override update(dt: number): void {
    this.elapsed += dt;
    if (this.invulnerableTimer > 0) {
      this.invulnerableTimer = Math.max(0, this.invulnerableTimer - dt);
    }

    // The ship is small in a wide view — never hide it. Signal invulnerability
    // by pulsing the halo instead of blinking the whole ship.
    this.mesh.visible = !this.destroyed;
    const haloMaterial = this.halo.material as THREE.MeshBasicMaterial;
    haloMaterial.opacity =
      this.invulnerableTimer > 0 ? 0.25 + 0.2 * Math.sin(this.elapsed * 10) : 0.2;

    this.syncMesh();
    this.mesh.rotation.z = this.facing;

    // Engine glow: bright + pulsing while thrusting, dim otherwise.
    const glowMaterial = this.engineGlow.material as THREE.MeshBasicMaterial;
    if (this.thrusting) {
      const pulse = 0.75 + 0.25 * Math.sin(this.elapsed * 30);
      glowMaterial.opacity = pulse;
      this.engineGlow.scale.setScalar(1 + 0.2 * pulse);
    } else {
      glowMaterial.opacity = 0.15;
      this.engineGlow.scale.setScalar(0.7);
    }
  }
}

function buildShipMesh(): {
  mesh: THREE.Group;
  engineGlow: THREE.Mesh;
  halo: THREE.Mesh;
} {
  const group = new THREE.Group();

  // Body: a sharp triangular cone pointing along +X (facing 0).
  const bodyGeometry = new THREE.ConeGeometry(1.15, 3.4, 3);
  bodyGeometry.rotateZ(-Math.PI / 2);
  const bodyMaterial = new THREE.MeshStandardMaterial({
    color: 0xcfd8ff,
    metalness: 0.65,
    roughness: 0.35,
  });
  const body = new THREE.Mesh(bodyGeometry, bodyMaterial);
  group.add(body);

  // Fins: two small boxes at the rear.
  const finGeometry = new THREE.BoxGeometry(1.0, 0.34, 0.34);
  const finMaterial = new THREE.MeshStandardMaterial({
    color: 0x7f9cf5,
    metalness: 0.6,
    roughness: 0.4,
  });
  const finTop = new THREE.Mesh(finGeometry, finMaterial);
  finTop.position.set(-1.1, 0.85, 0);
  const finBottom = new THREE.Mesh(finGeometry, finMaterial);
  finBottom.position.set(-1.1, -0.85, 0);
  group.add(finTop, finBottom);

  // Cockpit: small cyan dot near the nose.
  const cockpit = new THREE.Mesh(
    new THREE.SphereGeometry(0.42, 12, 12),
    new THREE.MeshStandardMaterial({
      color: 0x67e8f9,
      emissive: 0x22d3ee,
      emissiveIntensity: 0.9,
      roughness: 0.2,
    }),
  );
  cockpit.position.set(0.4, 0, 0.6);
  group.add(cockpit);

  // Engine glow at the rear.
  const engineGlow = new THREE.Mesh(
    new THREE.SphereGeometry(0.55, 12, 12),
    new THREE.MeshBasicMaterial({
      color: 0xfb9a3c,
      transparent: true,
      opacity: 0.15,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  engineGlow.position.set(-1.7, 0, 0);
  group.add(engineGlow);

  // Visibility halo: a soft cyan glow so the ship is easy to spot in the wide
  // top-down view (the ship is small relative to the level extent).
  const halo = new THREE.Mesh(
    new THREE.SphereGeometry(2.7, 16, 16),
    new THREE.MeshBasicMaterial({
      color: 0x67e8f9,
      transparent: true,
      opacity: 0.2,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  halo.position.z = -0.6;
  group.add(halo);

  // Make the whole ship a little larger for readability.
  group.scale.setScalar(1.25);
  // Lift the ship slightly toward the camera so it always renders in front of
  // the landing pad and other z≈0 decorations (avoids z-fighting).
  group.position.z = 2;

  return { mesh: group, engineGlow, halo };
}
