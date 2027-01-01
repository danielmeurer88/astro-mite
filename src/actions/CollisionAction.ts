import type { Ship } from '../objects/Ship';
import type { Level } from '../objects/Level';
import type { CelestialBody } from '../objects/CelestialBody';
import type { Treasure } from '../objects/Treasure';
import { sphereOverlap } from '../core/Physics';

/** A ship impact with a celestial body. */
export interface BodyHit {
  body: CelestialBody;
  /** Ship speed at the moment of impact — drives damage. */
  impactSpeed: number;
}

/** All collisions detected for one ship this frame. */
export interface CollisionEvents {
  bodyHits: BodyHit[];
  collectedTreasures: Treasure[];
  onPlatform: boolean;
}

/**
 * CollisionAction — verb: detect ship↔body, ship↔treasure and ship↔platform
 * overlaps for the current frame.
 *
 * The platform's home planet is ignored while the ship is inside the pad zone,
 * so landing on the pad never counts as crashing into the planet.
 */
export class CollisionAction {
  detect(ship: Ship, level: Level): CollisionEvents {
    const events: CollisionEvents = {
      bodyHits: [],
      collectedTreasures: [],
      onPlatform: level.platform.containsShip(ship),
    };

    for (const treasure of level.treasures) {
      if (treasure.collected) {
        continue;
      }
      if (sphereOverlap(ship.position, ship.radius, treasure.position, treasure.radius)) {
        events.collectedTreasures.push(treasure);
      }
    }

    const impactSpeed = ship.velocity.length();
    for (const body of level.bodies) {
      if (events.onPlatform && body === level.platform.planet) {
        continue; // landing is safe
      }
      if (sphereOverlap(ship.position, ship.radius, body.position, body.radius)) {
        events.bodyHits.push({ body, impactSpeed });
      }
    }

    return events;
  }
}
