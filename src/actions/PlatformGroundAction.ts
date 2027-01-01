import type { Ship } from '../objects/Ship';
import type { LandingPlatform } from '../objects/LandingPlatform';
import { GameConfig } from '../config/GameConfig';
import { dampTangentialVelocity } from '../core/Physics';

/**
 * PlatformGroundAction — verb: hold a ship resting on the landing platform's
 * steel bar.
 *
 * The bar only cancels the *radial* (inward) part of gravity by itself, so a
 * landed ship would otherwise drift sideways under the tangential component of
 * gravity (planet gravity off the radial line, orbiting moons) and slide back
 * and forth. To keep a landed ship standing still until the player throttles:
 * - when not thrusting, `applySupport` zeroes the whole acceleration (static
 *   hold — gravity, tangential or radial, cannot move the ship) and
 *   `applyFriction` zeroes the tangential velocity outright (static friction);
 * - when thrusting, the bar behaves as before: only the inward acceleration /
 *   velocity is cancelled and tangential velocity decays exponentially, so the
 *   player can lift off or slide along the bar.
 */
export class PlatformGroundAction {
  /** Ground support (normal force) before integration. */
  applySupport(
    ship: Ship,
    platform: LandingPlatform,
    accel: { x: number; y: number },
    thrusting: boolean,
  ): void {
    if (!platform.containsShip(ship)) {
      return;
    }
    if (!thrusting) {
      // Static hold: nothing moves the ship until the player throttles.
      accel.x = 0;
      accel.y = 0;
      return;
    }
    const up = platform.outward;
    const upAccel = accel.x * up.x + accel.y * up.y;
    if (upAccel < 0) {
      // Being pushed into the bar — the bar pushes back equally.
      accel.x -= up.x * upAccel;
      accel.y -= up.y * upAccel;
    }
  }

  /** Cancel any velocity moving into the bar so the ship cannot sink. */
  applyContact(ship: Ship, platform: LandingPlatform): void {
    if (!platform.containsShip(ship)) {
      return;
    }
    const up = platform.outward;
    const upVel = ship.velocity.x * up.x + ship.velocity.y * up.y;
    if (upVel < 0) {
      ship.velocity.x -= up.x * upVel;
      ship.velocity.y -= up.y * upVel;
    }
  }

  /** Tangential (sliding) velocity handling after integration. */
  applyFriction(ship: Ship, platform: LandingPlatform, dt: number, thrusting: boolean): void {
    if (!platform.containsShip(ship)) {
      return;
    }
    // Not thrusting: static friction — the ship stands still. Thrusting:
    // exponential damping so a touchdown coasts to a stop instead of
    // sliding off the end of the bar.
    const factor = thrusting ? Math.exp(-GameConfig.PAD_FRICTION * dt) : 0;
    dampTangentialVelocity(ship.velocity, platform.outward, factor);
  }
}
