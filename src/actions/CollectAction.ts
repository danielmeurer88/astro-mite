import type { Treasure } from '../objects/Treasure';

/**
 * CollectAction — verb: mark a touched treasure as collected. The caller
 * (Game) updates the HUD count and messaging.
 */
export class CollectAction {
  apply(treasure: Treasure): void {
    treasure.collect();
  }
}
