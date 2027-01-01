import type { Ship } from '../objects/Ship';
import type { Level } from '../objects/Level';
import { GameConfig } from '../config/GameConfig';

/**
 * LandAction — verb: check the win condition. The level is won when every
 * treasure has been collected AND the ship is back on the landing platform AND
 * it has come to a full stop (speed at or below LAND_SPEED_THRESHOLD) AND it
 * departed the pad since spawning/respawning — so respawning on the pad after
 * losing a life (e.g. a destroyed hull) never wins the level; the player must
 * fly off and land again. The Game transitions to LEVEL_WON when this returns
 * true.
 */
export class LandAction {
  check(ship: Ship, level: Level): boolean {
    return (
      level.allTreasuresCollected() &&
      level.platform.containsShip(ship) &&
      ship.velocity.length() <= GameConfig.LAND_SPEED_THRESHOLD &&
      ship.hasLeftPlatform
    );
  }
}
