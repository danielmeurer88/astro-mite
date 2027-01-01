import type { LevelDefinition } from './LevelData';

/**
 * Level 1 — "Cradle Run": gentle intro. One planet, one slow moon, three
 * treasures spread nearby, forgiving gravity.
 */
export const level1: LevelDefinition = {
  id: 1,
  name: 'Cradle Run',
  worldRadius: 160,
  platformBodyId: 'home',
  platformAngle: Math.PI / 2,
  bodies: [
    {
      id: 'home',
      kind: 'planet',
      radius: 36,
      mass: 900,
      gravity: 20000,
      color: 0x4f83cc,
      position: { x: 0, y: 0 },
    },
    {
      id: 'moon1',
      kind: 'moon',
      radius: 9,
      mass: 120,
      gravity: 2600,
      color: 0xbfc9d9,
      orbit: { parentId: 'home', distance: 85, angle: 0.6, speed: 0.35 },
    },
  ],
  treasures: [
    { position: { x: 40, y: 25 } },
    { position: { x: -50, y: -55 } },
    { position: { x: 0, y: 120 } },
  ],
};
