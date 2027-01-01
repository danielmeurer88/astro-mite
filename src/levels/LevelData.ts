import * as THREE from 'three';
import { Level } from '../objects/Level';
import { CelestialBody } from '../objects/CelestialBody';
import { Treasure } from '../objects/Treasure';
import { LandingPlatform } from '../objects/LandingPlatform';

/** Data-only shape of a level. Levels are authored as plain data (Level1..3). */
export interface BodyDefinition {
  id: string;
  kind: 'planet' | 'moon' | 'earth';
  radius: number;
  mass: number;
  /** Gravity strength: pull = G * gravity / dist². */
  gravity: number;
  color: number;
  /** Static position (used when the body has no orbit). */
  position?: { x: number; y: number };
  /** Circular orbit around another body by id. Parents must be listed first. */
  orbit?: { parentId: string; distance: number; angle: number; speed: number };
}

export interface TreasureDefinition {
  position: { x: number; y: number };
}

/**
 * Tutorial levels (Introduction): no treasures exist at start. After the
 * player completes the first four lessons (thrust, reverse, rotate, reset),
 * these treasures spawn and the remaining lessons (collect, land) begin.
 */
export interface TutorialDefinition {
  treasurePositions: { x: number; y: number }[];
}

export interface LevelDefinition {
  id: number;
  name: string;
  /** Playfield radius — drives camera framing and the out-of-bounds limit. */
  worldRadius: number;
  bodies: BodyDefinition[];
  treasures: TreasureDefinition[];
  /** Body the landing platform sits on (the home planet). */
  platformBodyId: string;
  /** Angle on that body's surface where the pad is placed (radians). */
  platformAngle: number;
  /** Present only for tutorial levels: treasures spawn after the reset lesson. */
  tutorial?: TutorialDefinition;
}

/** Factory: turn a LevelDefinition into a live Level with meshes. */
export function buildLevel(definition: LevelDefinition): Level {
  const byId = new Map<string, CelestialBody>();
  const bodies: CelestialBody[] = [];

  for (const bodyDef of definition.bodies) {
    const orbit = bodyDef.orbit
      ? {
          parent: requireBody(byId, bodyDef.orbit.parentId),
          distance: bodyDef.orbit.distance,
          angle: bodyDef.orbit.angle,
          speed: bodyDef.orbit.speed,
        }
      : undefined;

    const body = new CelestialBody({
      kind: bodyDef.kind,
      radius: bodyDef.radius,
      mass: bodyDef.mass,
      gravity: bodyDef.gravity,
      color: bodyDef.color,
      orbit,
    });

    if (!orbit && bodyDef.position) {
      body.position.set(bodyDef.position.x, bodyDef.position.y);
    }

    bodies.push(body);
    byId.set(bodyDef.id, body);
  }

  // Seed orbiting bodies at their starting angle so frame one is correct.
  for (const body of bodies) {
    if (body.orbit) {
      body.position.set(
        body.orbit.parent.position.x + Math.cos(body.orbit.angle) * body.orbit.distance,
        body.orbit.parent.position.y + Math.sin(body.orbit.angle) * body.orbit.distance,
      );
    }
  }

  const platformBody = requireBody(byId, definition.platformBodyId);
  const platform = new LandingPlatform(platformBody, definition.platformAngle);

  const treasures = definition.treasures.map(
    (t) => new Treasure(2.2, new THREE.Vector2(t.position.x, t.position.y)),
  );

  return new Level(
    definition.id,
    definition.name,
    { bodies, treasures, platform, tutorial: definition.tutorial ?? null },
    definition.worldRadius,
  );
}

function requireBody(byId: Map<string, CelestialBody>, id: string): CelestialBody {
  const body = byId.get(id);
  if (!body) {
    throw new Error(`Unknown body id "${id}" in level definition`);
  }
  return body;
}
