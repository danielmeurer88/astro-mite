import type { Ship } from '../objects/Ship';
import type { BodyHit } from './CollisionAction';
import { damageFromSpeed, isSafeTouchdown, normalize } from '../core/Physics';

export interface DamageResult {
  /** Hull damage applied (0 when the hit was ignored due to invulnerability or a safe landing). */
  damage: number;
  /** True when the hull reached 0 — the ship needs a life spent / respawn. */
  destroyed: boolean;
  /** True when the ship ran out of lives — level lost. */
  outOfLives: boolean;
  /** True when the ship was invulnerable and took no damage. */
  invulnerable: boolean;
  /** True when the contact was a safe bottom-first touchdown at low speed. */
  landed: boolean;
}

/**
 * DamageAction — verb: convert a collision's impact speed into hull damage and
 * apply it to the ship. Also resolves the physical response (push-out + bounce)
 * so the ship does not grind against the body every frame.
 *
 * A bottom-first (rear/engine side toward the surface) contact at low inward
 * speed is a safe touchdown instead: no damage, and the ship rests on the
 * surface rather than bouncing away.
 */
export class DamageAction {
  apply(ship: Ship, hit: BodyHit): DamageResult {
    if (isSafeTouchdown(ship.position, hit.body.position, ship.facing, ship.velocity)) {
      this.resolveRest(ship, hit.body);
      return { damage: 0, destroyed: false, outOfLives: false, invulnerable: false, landed: true };
    }

    const invulnerable = ship.invulnerableTimer > 0;
    const damage = invulnerable ? 0 : damageFromSpeed(hit.impactSpeed);

    this.resolveBounce(ship, hit.body);

    if (invulnerable) {
      return { damage: 0, destroyed: false, outOfLives: false, invulnerable: true, landed: false };
    }

    const destroyed = ship.applyDamage(damage);
    const outOfLives = destroyed && ship.loseLife();
    return { damage, destroyed, outOfLives, invulnerable: false, landed: false };
  }

  /** Push the ship out of the body and bounce its velocity away (damped). */
  private resolveBounce(
    ship: Ship,
    body: { position: { x: number; y: number }; radius: number },
  ): void {
    const normal = this.pushOutOfBody(ship, body);

    // Reflect velocity about the surface normal, then damp it.
    const v = ship.velocity;
    const dot = v.x * normal.x + v.y * normal.y;
    if (dot < 0) {
      v.x = (v.x - 2 * dot * normal.x) * 0.35;
      v.y = (v.y - 2 * dot * normal.y) * 0.35;
    }
  }

  /**
   * Safe touchdown: push the ship out of the body and cancel only the inward
   * velocity component, so it rests on the surface. Tangential motion is left
   * untouched.
   */
  private resolveRest(
    ship: Ship,
    body: { position: { x: number; y: number }; radius: number },
  ): void {
    // Rest exactly on the surface (no gap): SurfaceGroundAction's support
    // holds the ship there, so a gap would just be fallen back through.
    const normal = this.pushOutOfBody(ship, body, 0);
    const v = ship.velocity;
    const dot = v.x * normal.x + v.y * normal.y;
    if (dot < 0) {
      v.x -= dot * normal.x;
      v.y -= dot * normal.y;
    }
  }

  /** Push the ship out to the body's surface (+ `gap`); returns the outward normal. */
  private pushOutOfBody(
    ship: Ship,
    body: { position: { x: number; y: number }; radius: number },
    gap = 0.5,
  ): { x: number; y: number } {
    const delta = {
      x: ship.position.x - body.position.x,
      y: ship.position.y - body.position.y,
    };
    const normal = normalize(delta);
    // If perfectly centered, pick an arbitrary direction.
    const safeNormal = normal.x === 0 && normal.y === 0 ? { x: 1, y: 0 } : normal;

    const surfaceDistance = body.radius + ship.radius + gap;
    ship.position.set(
      body.position.x + safeNormal.x * surfaceDistance,
      body.position.y + safeNormal.y * surfaceDistance,
    );
    return safeNormal;
  }
}
