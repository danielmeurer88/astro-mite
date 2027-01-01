import type { LevelDefinition } from './LevelData';

/**
 * Introduction — tutorial level, listed above Level 1. A single Earth-like
 * planet with no moons and no other threats: the player starts on the
 * platform and learns the controls step by step (see `Tutorial`). The planet
 * is much bigger than the playfield, so its surface reaches into the red
 * danger-zone band. Treasures only appear after the reset lesson.
 */
export const introduction: LevelDefinition = {
  id: 0,
  name: 'Introduction',
  worldRadius: 120,
  platformBodyId: 'home',
  platformAngle: Math.PI / 2,
  bodies: [
    {
      id: 'home',
      kind: 'earth',
      radius: 170,
      mass: 900,
      gravity: 40000,
      color: 0x4f83cc,
      position: { x: 0, y: 0 },
    },
  ],
  treasures: [],
  tutorial: {
    // Just above the surface, inside the out-of-bounds boundary (192).
    treasurePositions: [
      { x: 90, y: 165 },
      { x: -90, y: 165 },
      { x: 0, y: 185 },
    ],
  },
};
