import type { LevelDefinition } from './LevelData';
import { introduction } from './Introduction';
import { level1 } from './Level1';
import { level2 } from './Level2';
import { level3 } from './Level3';

/** Maps level number → definition. Used by LevelSelect and Game. */
export const LevelRegistry: Readonly<Record<number, LevelDefinition>> = {
  0: introduction,
  1: level1,
  2: level2,
  3: level3,
};

export const LEVEL_COUNT = Object.keys(LevelRegistry).length;

export function getLevelDefinition(level: number): LevelDefinition | undefined {
  return LevelRegistry[level];
}

export function levelExists(level: number): boolean {
  return LevelRegistry[level] !== undefined;
}
