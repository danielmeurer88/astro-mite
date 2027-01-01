import * as THREE from 'three';
import { GameConfig } from '../config/GameConfig';

const SHARD_COLORS = [0xffd166, 0xffb347, 0xff8c42, 0xffe8a3, 0xffffff];
const SHARD_COUNT = 26;

/**
 * One-shot little explosion at a world position: a flash sphere, an expanding
 * shockwave ring and a fan of shards that fly outward, slow and fade.
 *
 * Pure animation — the Game freezes the simulation while this plays so the
 * destroyed ship stays on screen until the flash dies down, then respawns.
 */
export class Explosion {
  readonly group: THREE.Group;
  readonly lifetime: number;
  private readonly shards: THREE.Mesh[] = [];
  private readonly velocities: THREE.Vector2[] = [];
  private readonly spins: number[] = [];
  private readonly opacities: number[] = [];
  private readonly flash: THREE.Mesh;
  private readonly shockwave: THREE.Mesh;
  private age = 0;

  constructor(position: THREE.Vector2) {
    this.lifetime = GameConfig.EXPLOSION_LIFETIME;

    this.group = new THREE.Group();
    this.group.position.set(
      position.x,
      position.y,
      GameConfig.EXPLOSION_Z_OFFSET,
    );

    this.flash = new THREE.Mesh(
      new THREE.SphereGeometry(0.9, 16, 16),
      new THREE.MeshBasicMaterial({
        color: 0xfff3c4,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    this.group.add(this.flash);

    this.shockwave = new THREE.Mesh(
      new THREE.RingGeometry(0.7, 1, 40),
      new THREE.MeshBasicMaterial({
        color: 0xffd166,
        transparent: true,
        opacity: 0.6,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    this.group.add(this.shockwave);

    for (let i = 0; i < SHARD_COUNT; i++) {
      const size = 0.1 + Math.random() * 0.16;
      const geometry = new THREE.PlaneGeometry(size, size);
      const material = new THREE.MeshBasicMaterial({
        color: SHARD_COLORS[Math.floor(Math.random() * SHARD_COLORS.length)],
        transparent: true,
        opacity: 0.6,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const shard = new THREE.Mesh(geometry, material);
      const angle = Math.random() * Math.PI * 2;
      const speed = 4 + Math.random() * 9;
      shard.position.set(
        position.x + Math.cos(angle) * 0.35,
        position.y + Math.sin(angle) * 0.35,
        GameConfig.EXPLOSION_Z_OFFSET,
      );
      shard.rotation.z = Math.random() * Math.PI * 2;
      this.shards.push(shard);
      this.velocities.push(
        new THREE.Vector2(Math.cos(angle) * speed, Math.sin(angle) * speed),
      );
      this.spins.push((Math.random() - 0.5) * 16);
      this.opacities.push(0.45 + Math.random() * 0.55);
      this.group.add(shard);
    }
  }

  /** True once the full animation has played out. */
  get isDone(): boolean {
    return this.age >= this.lifetime;
  }

  /** Advance the animation by `dt` seconds. */
  advance(dt: number): void {
    this.age = Math.min(this.lifetime, this.age + dt);
    const t = this.age / this.lifetime;
    const fade = 1 - t;

    const flashScale = 0.7 + 2.8 * easeOutCubic(t);
    this.flash.scale.setScalar(flashScale);
    (this.flash.material as THREE.MeshBasicMaterial).opacity = 0.85 * fade;
    this.flash.visible = fade > 0.02;

    this.shockwave.scale.setScalar(0.8 + 2.4 * easeOutCubic(t));
    (this.shockwave.material as THREE.MeshBasicMaterial).opacity = 0.6 * fade;
    this.shockwave.visible = fade > 0.02;

    for (let i = 0; i < this.shards.length; i++) {
      const shard = this.shards[i];
      const velocity = this.velocities[i];
      shard.position.x += velocity.x * dt;
      shard.position.y += velocity.y * dt;
      velocity.multiplyScalar(Math.max(0, 1 - 2.5 * dt));
      shard.rotation.z += this.spins[i] * dt;
      (shard.material as THREE.MeshBasicMaterial).opacity =
        this.opacities[i] * fade;
      shard.visible = fade > 0.02;
    }
  }

  /** Release every geometry/material so the group can be dropped from the scene. */
  dispose(): void {
    for (const shard of this.shards) {
      shard.geometry.dispose();
      (shard.material as THREE.Material).dispose();
    }
    this.flash.geometry.dispose();
    (this.flash.material as THREE.Material).dispose();
    this.shockwave.geometry.dispose();
    (this.shockwave.material as THREE.Material).dispose();
  }
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}
