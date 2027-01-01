import type { LevelDefinition } from './LevelData';

/**
 * Level 2 — "Twin Lights": two planets and two moons, four treasures, moderate
 * orbit speeds, tighter gaps between orbits.
 */
export const level2: LevelDefinition = {
  id: 2,
  name: 'Twin Lights',
  worldRadius: 190,
  platformBodyId: 'home',
  platformAngle: Math.PI / 2,
  bodies: [
    {
      id: 'home',
      kind: 'planet',
      radius: 30,
      mass: 800,
      gravity: 18000,
      color: 0xd98e4a,
      position: { x: 0, y: 0 },
    },
    {
      id: 'planet2',
      kind: 'planet',
      radius: 20,
      mass: 400,
      gravity: 9000,
      color: 0x7bd88f,
      orbit: { parentId: 'home', distance: 115, angle: 2.2, speed: 0.22 },
    },
    {
      id: 'moonA',
      kind: 'moon',
      radius: 8,
      mass: 100,
      gravity: 2200,
      color: 0xc9d4e3,
      orbit: { parentId: 'home', distance: 62, angle: 4.0, speed: 0.5 },
    },
    {
      id: 'moonB',
      kind: 'moon',
      radius: 7,
      mass: 80,
      gravity: 1800,
      color: 0xb8a7f0,
      orbit: { parentId: 'planet2', distance: 40, angle: 1.0, speed: 0.65 },
    },
  ],
  treasures: [
    { position: { x: 35, y: -20 } },
    { position: { x: -38, y: 30 } },
    // Kept between moonA's orbit and planet2's orbit so the larger planet2
    // never sweeps over it.
    { position: { x: 75, y: -40 } },
    { position: { x: 10, y: -150 } },
  ],
};
