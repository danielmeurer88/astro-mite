import { GameConfig } from '../config/GameConfig';

/**
 * Pure countdown timer for the post-landing celebration: counts 3, 2, 1, 0,
 * one number per `stepSeconds`, before the level is declared won. The Game
 * freezes the simulation while this runs and shows `current` visually.
 */
export class WinCountdown {
  private elapsed = 0;
  readonly stepSeconds: number;

  constructor(stepSeconds: number = GameConfig.WIN_COUNTDOWN_STEP_SECONDS) {
    this.stepSeconds = stepSeconds;
  }

  /** The number currently on display: 3, 2, 1 or 0. */
  get current(): number {
    return Math.max(0, 3 - Math.floor(this.elapsed / this.stepSeconds));
  }

  /** True once the 0 has been shown for a full step. */
  get finished(): boolean {
    return this.elapsed >= 4 * this.stepSeconds;
  }

  advance(dt: number): void {
    this.elapsed += dt;
  }
}
