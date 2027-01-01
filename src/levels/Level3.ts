import type { LevelDefinition } from './LevelData';

/**
 * Level 3 — "Maelstrom": three planets and three faster moons, six treasures,
 * strong multi-body gravity tug-of-war.
 */
export const level3: LevelDefinition = {
  id: 3,
  name: 'Maelstrom',
  worldRadius: 230,
  platformBodyId: 'home',
  platformAngle: Math.PI / 2,
  bodies: [
    {
      id: 'home',
      kind: 'planet',
      radius: 27,
      mass: 750,
      gravity: 16000,
      color: 0xcc5a6e,
      position: { x: 0, y: 0 },
    },
    {
      id: 'planet2',
      kind: 'planet',
      radius: 17,
      mass: 300,
      gravity: 7000,
      color: 0x5aa7cc,
      orbit: { parentId: 'home', distance: 95, angle: 0.8, speed: 0.3 },
    },
    {
      id: 'planet3',
      kind: 'planet',
      radius: 14,
      mass: 260,
      gravity: 6000,
      color: 0xc7a55a,
      orbit: { parentId: 'home', distance: 155, angle: 3.6, speed: -0.2 },
    },
    {
      id: 'moon1',
      kind: 'moon',
      radius: 7,
      mass: 90,
      gravity: 2000,
      color: 0xd7e0ee,
      orbit: { parentId: 'home', distance: 55, angle: 2.5, speed: 0.55 },
    },
    {
      id: 'moon2',
      kind: 'moon',
      radius: 6,
      mass: 70,
      gravity: 1500,
      color: 0xa8b8d0,
      orbit: { parentId: 'planet2', distance: 34, angle: 0.5, speed: 0.7 },
    },
    {
      id: 'moon3',
      kind: 'moon',
      radius: 5,
      mass: 60,
      gravity: 1200,
      color: 0xc2cfe2,
      orbit: { parentId: 'planet3', distance: 30, angle: 2.0, speed: 0.8 },
    },
  ],
  treasures: [
    { position: { x: 30, y: 22 } },
    { position: { x: -42, y: -18 } },
    // Kept between moon1's orbit and planet2's orbit so the larger planet2
    // never sweeps over it.
    { position: { x: 48, y: -51 } },
    { position: { x: -80, y: 90 } },
    { position: { x: 0, y: -185 } },
    { position: { x: 170, y: -60 } },
  ],
};
