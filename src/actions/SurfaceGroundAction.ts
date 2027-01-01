import type { Ship } from '../objects/Ship';
import type { Level } from '../objects/Level';
import type { CelestialBody } from '../objects/CelestialBody';
import { GameConfig } from '../config/GameConfig';
import { dampTangentialVelocity, distance, isSafeTouchdown, normalize } from '../core/Physics';

/** How close to a surface counts as "touching" for ground support / friction. */
const CONTACT_EPSILON = 0.1;

/**
 * SurfaceGroundAction — verb: hold a ship resting on a celestial body during a
 * safe (bottom-first, low inward speed) touchdown, the same way the landing
 * pad holds the ship.
 *
 * Without this, a landed ship would sink under gravity, be pushed out again by
 * the collision response, and bounce on the surface every frame. Instead:
 * - `applySupport` (before integration) cancels the inward acceleration, so
 *   gravity cannot pull a resting ship into the body;
 * - `applyContact` (after integration) projects any penetration back onto the
 *   exact surface and cancels inward velocity, without teleporting the ship;
 * - `applyFriction` damps tangential sliding so the ship settles.
 *
 * All three only apply to safe touchdowns; nose-first or fast contacts fall
 * through to CollisionAction / DamageAction as usual. The home planet is
 * skipped while the ship is in the pad zone — the pad's own ground handling
 * in Game covers that.
 */
export class SurfaceGroundAction {
  /** Cancel the inward acceleration component for resting safe contacts. */
  applySupport(ship: Ship, level: Level, accel: { x: number; y: number }): void {
    for (const body of level.bodies) {
      if (this.isSkipped(ship, level, body)) {
        continue;
      }
      if (
        !this.isTouching(ship, body) ||
        !isSafeTouchdown(ship.position, body.position, ship.facing, ship.velocity)
      ) {
        continue;
      }
      const normal = this.normal(ship, body);
      const inwardAccel = accel.x * normal.x + accel.y * normal.y;
      if (inwardAccel < 0) {
        accel.x -= normal.x * inwardAccel;
        accel.y -= normal.y * inwardAccel;
      }
    }
  }

  /** Project penetration back onto the exact surface and cancel inward velocity. */
  applyContact(ship: Ship, level: Level): void {
    for (const body of level.bodies) {
      if (this.isSkipped(ship, level, body)) {
        continue;
      }
      if (distance(ship.position, body.position) >= body.radius + ship.radius) {
        continue;
      }
      if (!isSafeTouchdown(ship.position, body.position, ship.facing, ship.velocity)) {
        continue;
      }
      const normal = this.normal(ship, body);
      ship.position.set(
        body.position.x + normal.x * (body.radius + ship.radius),
        body.position.y + normal.y * (body.radius + ship.radius),
      );
      const inwardVel = ship.velocity.x * normal.x + ship.velocity.y * normal.y;
      if (inwardVel < 0) {
        ship.velocity.x -= normal.x * inwardVel;
        ship.velocity.y -= normal.y * inwardVel;
      }
    }
  }

  /** Damp tangential sliding while resting in a safe contact. */
  applyFriction(ship: Ship, level: Level, dt: number): void {
    const factor = Math.exp(-GameConfig.SURFACE_FRICTION * dt);
    for (const body of level.bodies) {
      if (this.isSkipped(ship, level, body)) {
        continue;
      }
      if (
        !this.isTouching(ship, body) ||
        !isSafeTouchdown(ship.position, body.position, ship.facing, ship.velocity)
      ) {
        continue;
      }
      dampTangentialVelocity(ship.velocity, this.normal(ship, body), factor);
    }
  }

  /** The home planet is handled by the pad's ground logic while on the pad. */
  private isSkipped(ship: Ship, level: Level, body: CelestialBody): boolean {
    return body === level.platform.planet && level.platform.containsShip(ship);
  }

  private isTouching(ship: Ship, body: CelestialBody): boolean {
    return distance(ship.position, body.position) <= body.radius + ship.radius + CONTACT_EPSILON;
  }

  private normal(ship: Ship, body: CelestialBody): { x: number; y: number } {
    const normal = normalize({
      x: ship.position.x - body.position.x,
      y: ship.position.y - body.position.y,
    });
    // Degenerate (centred on the body) — isSafeTouchdown already rejects it,
    // so this is only a defensive fallback.
    return normal.x === 0 && normal.y === 0 ? { x: 1, y: 0 } : normal;
  }
}
