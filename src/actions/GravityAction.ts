import type { Ship } from '../objects/Ship';
import { gravityAcceleration, type GravitySource, type Vec2 } from '../core/Physics';

/**
 * GravityAction — verb: accumulate the gravitational pull of every celestial
 * body onto the ship each frame. Every planet and moon pulls toward its center.
 */
export class GravityAction {
  apply(ship: Ship, sources: readonly GravitySource[], _dt: number): Vec2 {
    return gravityAcceleration(ship.position, sources);
  }
}
