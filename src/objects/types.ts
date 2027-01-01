/** Shared object-layer types. */
import type { CelestialBody } from './CelestialBody';

/** Circular orbit parameters for a body around a parent body. */
export interface OrbitParams {
  parent: CelestialBody;
  /** Orbit radius (distance from the parent's center). */
  distance: number;
  /** Current angle along the orbit (radians). */
  angle: number;
  /** Angular speed (radians/second, signed — negative = clockwise). */
  speed: number;
}
