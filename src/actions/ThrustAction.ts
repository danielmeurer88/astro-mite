import type { Ship } from '../objects/Ship';
import type { InputIntents } from '../core/InputManager';
import { facingVector, type Vec2 } from '../core/Physics';
import { GameConfig } from '../config/GameConfig';

/**
 * ThrustAction — verb: apply acceleration along the ship's facing while W is
 * held (forward) or against it while S is held (negative/reverse thrust).
 * Returns the acceleration so the caller can sum it with gravity and integrate.
 */
export class ThrustAction {
  apply(ship: Ship, _dt: number, intents: InputIntents): Vec2 {
    ship.thrusting = intents.thrust !== 0;
    if (intents.thrust === 0) {
      return { x: 0, y: 0 };
    }
    const dir = facingVector(ship.facing);
    const power = intents.thrust * GameConfig.SHIP_THRUST;
    return { x: dir.x * power, y: dir.y * power };
  }
}
