import { describe, it, expect } from 'vitest';
import { GameState, isSimulationActive } from '../core/GameState';

describe('isSimulationActive — world keeps moving during the win countdown', () => {
  it('is active while PLAYING', () => {
    expect(isSimulationActive(GameState.PLAYING)).toBe(true);
  });

  it('is active during the win COUNTDOWN', () => {
    expect(isSimulationActive(GameState.COUNTDOWN)).toBe(true);
  });

  it('is inactive when paused, won, lost or in menus', () => {
    expect(isSimulationActive(GameState.PAUSED)).toBe(false);
    expect(isSimulationActive(GameState.LEVEL_WON)).toBe(false);
    expect(isSimulationActive(GameState.LEVEL_LOST)).toBe(false);
    expect(isSimulationActive(GameState.MENU)).toBe(false);
    expect(isSimulationActive(GameState.BOOT)).toBe(false);
  });
});
