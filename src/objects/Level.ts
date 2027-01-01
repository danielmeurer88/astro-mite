import * as THREE from 'three';
import type { CelestialBody } from './CelestialBody';
import { Treasure } from './Treasure';
import type { LandingPlatform } from './LandingPlatform';
import type { GravitySource } from '../core/Physics';
import type { TutorialDefinition } from '../levels/LevelData';
import { disposeMesh } from './GameObject';

export interface LevelContents {
  bodies: CelestialBody[];
  treasures: Treasure[];
  platform: LandingPlatform;
  /** Tutorial data, or null for regular levels. */
  tutorial?: TutorialDefinition | null;
}

/**
 * Container for a playable level: celestial bodies, treasures and the landing
 * platform. Owns the win-relevant queries and disposes everything on unload.
 */
export class Level {
  readonly id: number;
  readonly name: string;
  readonly bodies: readonly CelestialBody[];
  readonly platform: LandingPlatform;
  /** Where the ship spawns (the platform position). */
  readonly spawnPoint: THREE.Vector2;
  /** Radius of the level's playfield — drives camera framing and out-of-bounds. */
  readonly worldRadius: number;
  /** Tutorial data (Introduction only), or null for regular levels. */
  readonly tutorial: TutorialDefinition | null;

  private readonly treasureList: Treasure[];
  private tutorialSpawned = false;

  constructor(id: number, name: string, contents: LevelContents, worldRadius: number) {
    this.id = id;
    this.name = name;
    this.bodies = contents.bodies;
    this.treasureList = contents.treasures;
    this.platform = contents.platform;
    this.spawnPoint = contents.platform.spawnPosition.clone();
    this.worldRadius = worldRadius;
    this.tutorial = contents.tutorial ?? null;
  }

  /** All treasures currently in the world (tutorial ones appear after reset). */
  get treasures(): readonly Treasure[] {
    return this.treasureList;
  }

  /**
   * Tutorial levels only: spawn the tutorial treasures (once). Returns the
   * newly spawned treasures so the caller can add their meshes to the scene.
   */
  spawnTutorialTreasures(): Treasure[] {
    if (!this.tutorial || this.tutorialSpawned) {
      return [];
    }
    this.tutorialSpawned = true;
    const spawned = this.tutorial.treasurePositions.map(
      (position) => new Treasure(2.2, new THREE.Vector2(position.x, position.y)),
    );
    this.treasureList.push(...spawned);
    return spawned;
  }

  /** Gravity sources for GravityAction (one entry per body). */
  gravitySources(): GravitySource[] {
    return this.bodies.map((body) => ({ position: body.position, gravity: body.gravity }));
  }

  get collectedCount(): number {
    let count = 0;
    for (const treasure of this.treasures) {
      if (treasure.collected) {
        count += 1;
      }
    }
    return count;
  }

  get totalTreasures(): number {
    return this.treasures.length;
  }

  allTreasuresCollected(): boolean {
    return this.totalTreasures > 0 && this.collectedCount === this.totalTreasures;
  }

  /** Put every treasure back into the world (after losing a life). */
  resetTreasures(): void {
    for (const treasure of this.treasures) {
      treasure.respawn();
    }
  }

  /** Update every entity (mesh sync + decoration). Physics runs in the actions layer. */
  update(dt: number): void {
    for (const body of this.bodies) {
      body.update(dt);
    }
    for (const treasure of this.treasures) {
      treasure.update(dt);
    }
    this.platform.update(dt);
  }

  dispose(): void {
    for (const body of this.bodies) {
      disposeMesh(body.mesh);
    }
    for (const treasure of this.treasures) {
      disposeMesh(treasure.mesh);
    }
    disposeMesh(this.platform.mesh);
  }
}
