import type { Ship } from '../objects/Ship';
import type { InputIntents } from '../core/InputManager';
import { GameConfig } from '../config/GameConfig';

/**
 * RotateAction — verb: turn the ship while A (left) / D (right) are held.
 */
export class RotateAction {
  apply(ship: Ship, dt: number, intents: InputIntents): void {
    let direction = 0;
    if (intents.rotateLeft) {
      direction += 1;
    }
    if (intents.rotateRight) {
      direction -= 1;
    }
    if (direction !== 0) {
      ship.facing += direction * GameConfig.SHIP_ROTATE_SPEED * dt;
    }
  }
}
