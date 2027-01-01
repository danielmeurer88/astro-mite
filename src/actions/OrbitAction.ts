import type { CelestialBody } from '../objects/CelestialBody';

/**
 * OrbitAction — verb: advance every orbiting body along its circular orbit
 * around its parent. Bodies are processed in array order, so parents must come
 * before their children (the level factory guarantees this).
 */
export class OrbitAction {
  apply(bodies: readonly CelestialBody[], dt: number): void {
    for (const body of bodies) {
      const orbit = body.orbit;
      if (!orbit) {
        continue;
      }
      orbit.angle += orbit.speed * dt;
      const offset = {
        x: Math.cos(orbit.angle) * orbit.distance,
        y: Math.sin(orbit.angle) * orbit.distance,
      };
      body.position.set(orbit.parent.position.x + offset.x, orbit.parent.position.y + offset.y);
    }
  }
}
