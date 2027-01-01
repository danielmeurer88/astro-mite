import * as THREE from 'three';
import { GameObject } from './GameObject';
import { GameConfig } from '../config/GameConfig';
import type { CelestialBody } from './CelestialBody';
import type { Ship } from './Ship';

/**
 * The start/landing zone: a horizontal steel bar standing off the surface of
 * its home planet, braced to the planet with steel struts and a central post.
 * The bar runs tangent to the surface (perpendicular to the outward normal).
 * Landing here (with all treasures collected) wins the level. The platform is
 * safe: collisions with the home planet are ignored while the ship is inside
 * the bar zone.
 */
export class LandingPlatform extends GameObject {
  /** The planet this platform sits on. */
  readonly planet: CelestialBody;
  /** Unit vector pointing away from the planet center (outward surface normal). */
  readonly outward: THREE.Vector2;
  /** Unit vector along the bar (tangent to the surface, perpendicular to `outward`). */
  readonly tangent: THREE.Vector2;
  /** Facing angle the ship spawns with (pointing outward). */
  readonly spawnFacing: number;
  /** Length of the steel bar. */
  readonly barLength: number;
  /** Thickness of the steel bar. */
  readonly barThickness: number;
  /**
   * Where the ship starts / respawns: resting on top of the bar, one ship
   * radius above the bar's top surface (sunk a touch into it so it sits
   * safely inside the on-bar capsule). `position` remains the bar centre.
   */
  readonly spawnPosition: THREE.Vector2;

  private readonly beacon: THREE.Mesh;
  private elapsed = 0;

  constructor(planet: CelestialBody, outwardAngle: number) {
    const outward = new THREE.Vector2(Math.cos(outwardAngle), Math.sin(outwardAngle));
    const tangent = new THREE.Vector2(-Math.sin(outwardAngle), Math.cos(outwardAngle));
    const position = new THREE.Vector2().addVectors(
      planet.position,
      outward.clone().multiplyScalar(planet.radius + GameConfig.PLATFORM_BAR_STANDOFF),
    );

    const { mesh, beacon } = buildPlatformMesh(
      GameConfig.PLATFORM_BAR_LENGTH,
      GameConfig.PLATFORM_BAR_THICKNESS,
      GameConfig.PLATFORM_BAR_STANDOFF,
      outwardAngle,
    );
    super(mesh, GameConfig.PLATFORM_BAR_LENGTH / 2, position);

    this.planet = planet;
    this.outward = outward;
    this.tangent = tangent;
    this.spawnFacing = outwardAngle;
    this.barLength = GameConfig.PLATFORM_BAR_LENGTH;
    this.barThickness = GameConfig.PLATFORM_BAR_THICKNESS;
    this.spawnPosition = new THREE.Vector2().addVectors(
      position,
      outward.clone().multiplyScalar(this.barThickness / 2 + GameConfig.SHIP_RADIUS - 0.25),
    );
    this.beacon = beacon;
  }

  /**
   * True when the ship is on the bar: its centre is within
   * `ship.radius + barThickness / 2` of the bar segment (a capsule around the
   * bar, with round ends). The bar's centre is the platform position.
   */
  containsShip(ship: Ship): boolean {
    const rel = new THREE.Vector2().subVectors(ship.position, this.position);
    const clamped = THREE.MathUtils.clamp(
      rel.dot(this.tangent),
      -this.barLength / 2,
      this.barLength / 2,
    );
    const closest = new THREE.Vector2().addVectors(
      this.position,
      this.tangent.clone().multiplyScalar(clamped),
    );
    return ship.position.distanceTo(closest) <= ship.radius + this.barThickness / 2;
  }

  override update(dt: number): void {
    this.elapsed += dt;
    this.syncMesh();
    // Pulse the beacon so the bar is easy to spot.
    const pulse = 0.7 + 0.3 * Math.sin(this.elapsed * 3.5);
    this.beacon.scale.setScalar(pulse);
    const beaconMaterial = this.beacon.material as THREE.MeshBasicMaterial;
    beaconMaterial.opacity = 0.5 + 0.4 * pulse;
  }
}

/**
 * Build the platform in local coordinates: +X along the bar (tangent to the
 * planet), +Y outward from the planet. The group is rotated by
 * `outwardAngle - PI/2` so local +X aligns with the surface tangent and local
 * +Y with the outward normal (negative local Y therefore points back toward
 * the planet). Strut roots dip below the surface point so they disappear into
 * the sphere and read as anchored.
 */
function buildPlatformMesh(
  barLength: number,
  barThickness: number,
  standoff: number,
  outwardAngle: number,
): { mesh: THREE.Group; beacon: THREE.Mesh } {
  const group = new THREE.Group();
  group.rotation.z = outwardAngle - Math.PI / 2;

  const steel = new THREE.MeshStandardMaterial({
    color: 0x9aa3ad,
    metalness: 0.85,
    roughness: 0.35,
  });
  const darkSteel = new THREE.MeshStandardMaterial({
    color: 0x5b6672,
    metalness: 0.9,
    roughness: 0.4,
  });
  const lightSteel = new THREE.MeshStandardMaterial({
    color: 0xc7ccd1,
    metalness: 0.8,
    roughness: 0.25,
  });

  const halfLength = barLength / 2;
  const halfThickness = barThickness / 2;

  // Main steel bar.
  const bar = new THREE.Mesh(new THREE.BoxGeometry(barLength, barThickness, 1.2), steel);
  group.add(bar);

  // Top deck plate.
  const deck = new THREE.Mesh(new THREE.BoxGeometry(barLength * 0.96, 0.22, 1.32), lightSteel);
  deck.position.y = halfThickness + 0.11;
  group.add(deck);

  // End caps.
  for (const sign of [-1, 1]) {
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.5, barThickness * 1.15, 1.35), darkSteel);
    cap.position.x = sign * (halfLength - 0.25);
    group.add(cap);
  }

  // Central mounting post, driven into the planet.
  const postLength = standoff + 1.0 - halfThickness;
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, postLength, 12), darkSteel);
  post.position.y = -(halfThickness + postLength / 2);
  group.add(post);

  // Diagonal steel struts from near each bar end down to anchor joints on the
  // planet surface (tangentially inward, radially below the surface point).
  for (const sign of [-1, 1]) {
    const top = new THREE.Vector2(sign * (halfLength - 1.2), -halfThickness);
    const anchor = new THREE.Vector2(sign * (halfLength - 3.2), -(standoff + 0.8));
    group.add(strut(top, anchor, 0.28, steel));
    const joint = new THREE.Mesh(new THREE.SphereGeometry(0.55, 12, 12), darkSteel);
    joint.position.set(anchor.x, anchor.y, 0);
    group.add(joint);
  }

  // Amber warning light on top of the bar.
  const beacon = new THREE.Mesh(
    new THREE.SphereGeometry(0.45, 12, 12),
    new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  beacon.position.y = halfThickness + 0.22 + 0.45;
  group.add(beacon);

  return { mesh: group, beacon };
}

/** A steel cylinder spanning `from` to `to` in the XY plane. */
function strut(
  from: THREE.Vector2,
  to: THREE.Vector2,
  radius: number,
  material: THREE.Material,
): THREE.Mesh {
  const delta = new THREE.Vector2().subVectors(to, from);
  const length = delta.length();
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, length, 12), material);
  mesh.position.set((from.x + to.x) / 2, (from.y + to.y) / 2, 0);
  // Cylinder axis is +Y; rotate it onto the strut direction.
  mesh.rotation.z = Math.atan2(delta.y, delta.x) - Math.PI / 2;
  return mesh;
}
