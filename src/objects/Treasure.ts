import * as THREE from 'three';
import { GameObject } from './GameObject';

/**
 * A collectible treasure. Touching it collects it (no damage). Spins and pulses
 * as decoration; hides itself once collected.
 */
export class Treasure extends GameObject {
  collected = false;

  private elapsed = 0;

  constructor(radius = 2.2, position?: THREE.Vector2) {
    const mesh = buildTreasureMesh(radius);
    super(mesh, radius, position);
  }

  collect(): void {
    this.collected = true;
    this.mesh.visible = false;
  }

  /** Put the treasure back into the world (uncollected and visible again). */
  respawn(): void {
    this.collected = false;
    this.mesh.visible = true;
  }

  override update(dt: number): void {
    if (this.collected) {
      return;
    }
    this.elapsed += dt;
    this.syncMesh();
    // Spin around the view axis and gently pulse.
    this.mesh.rotation.z += dt * 1.8;
    const pulse = 1 + 0.09 * Math.sin(this.elapsed * 3.2);
    this.mesh.scale.setScalar(pulse);
  }
}

function buildTreasureMesh(radius: number): THREE.Group {
  const group = new THREE.Group();

  const gem = new THREE.Mesh(
    new THREE.OctahedronGeometry(radius),
    new THREE.MeshStandardMaterial({
      color: 0xffd166,
      emissive: 0xffb703,
      emissiveIntensity: 0.75,
      metalness: 0.85,
      roughness: 0.25,
    }),
  );
  group.add(gem);

  const halo = new THREE.Mesh(
    new THREE.OctahedronGeometry(radius * 1.5),
    new THREE.MeshBasicMaterial({
      color: 0xffd166,
      transparent: true,
      opacity: 0.18,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  group.add(halo);

  return group;
}
