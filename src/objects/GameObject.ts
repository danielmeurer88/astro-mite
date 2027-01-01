import * as THREE from 'three';

/**
 * Base class for every world entity. Holds physical state (position, velocity,
 * radius) and owns the Three.js mesh used for rendering.
 *
 * Physics mutates `position`/`velocity`; `update(dt)` syncs the mesh and runs
 * any decorative animation. Subclasses decide what their mesh looks like.
 */
export abstract class GameObject {
  readonly position: THREE.Vector2;
  readonly velocity: THREE.Vector2;
  radius: number;
  readonly mesh: THREE.Object3D;

  constructor(mesh: THREE.Object3D, radius: number, position?: THREE.Vector2) {
    this.mesh = mesh;
    this.radius = radius;
    this.position = position ? position.clone() : new THREE.Vector2(0, 0);
    this.velocity = new THREE.Vector2(0, 0);
    this.syncMesh();
  }

  /** Sync the mesh transform from the physical state. Override for extra animation. */
  update(_dt: number): void {
    this.syncMesh();
  }

  protected syncMesh(): void {
    this.mesh.position.set(this.position.x, this.position.y, this.mesh.position.z);
  }

  /** Distance from another object's position (useful for collisions). */
  distanceTo(other: { position: THREE.Vector2 }): number {
    return this.position.distanceTo(other.position);
  }

  dispose(): void {
    disposeMesh(this.mesh);
  }
}

/** Recursively dispose geometries, materials and their textures. */
export function disposeMesh(root: THREE.Object3D): void {
  root.traverse((node) => {
    const mesh = node as THREE.Mesh;
    if (mesh.geometry) {
      mesh.geometry.dispose();
    }
    const material = mesh.material as THREE.Material | THREE.Material[] | undefined;
    if (Array.isArray(material)) {
      for (const m of material) {
        disposeMaterialTextures(m);
        m.dispose();
      }
    } else if (material) {
      disposeMaterialTextures(material);
      material.dispose();
    }
  });
}

/** Dispose every texture referenced by a material's properties. */
function disposeMaterialTextures(material: THREE.Material): void {
  const properties = material as unknown as Record<string, unknown>;
  for (const value of Object.values(properties)) {
    if (value instanceof THREE.Texture) {
      value.dispose();
    }
  }
}
