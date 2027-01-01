/**
 * Game state machine states. The Game orchestrator moves between these and the
 * UI layer renders whichever screen matches the current state.
 */
export enum GameState {
  BOOT = 'BOOT',
  MENU = 'MENU',
  LEVEL_SELECT = 'LEVEL_SELECT',
  OPTIONS = 'OPTIONS',
  PLAYING = 'PLAYING',
  PAUSED = 'PAUSED',
  /** Successful landing: 3→0 celebration before the win screen. */
  COUNTDOWN = 'COUNTDOWN',
  LEVEL_WON = 'LEVEL_WON',
  LEVEL_LOST = 'LEVEL_LOST',
}

/**
 * States in which the simulation loop should advance physics. The win
 * countdown (COUNTDOWN) is simulation-active too: the world keeps moving and
 * inputs keep working while the 3→0 numbers fall.
 */
export function isSimulationActive(state: GameState): boolean {
  return state === GameState.PLAYING || state === GameState.COUNTDOWN;
}
