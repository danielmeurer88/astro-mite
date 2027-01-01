import type { InputIntents } from './InputManager';
import type { Level } from '../objects/Level';

/**
 * Tutorial state machine for the Introduction level. Walks the player through
 * the controls in order — thrust, negative thrust, rotation, reset, then
 * collect and land — keeping the current instruction on screen until the
 * step is done. The actual win still goes through the normal landing rules
 * (all treasures + stopped on the platform); this only tracks the lessons.
 */
export type TutorialStep =
  | 'thrustForward'
  | 'thrustReverse'
  | 'rotate'
  | 'reset'
  | 'collect'
  | 'land';

const PROMPTS: Record<TutorialStep, string> = {
  thrustForward: '1/6 — Thrust upwards: hold W (or ↑) to thrust forward.',
  thrustReverse: '2/6 — Negative thrust: hold S (or ↓) to thrust backwards.',
  rotate: '3/6 — Rotate: hold A to turn left and D to turn right (do both).',
  reset: '4/6 — Reset: press R to reset the ship. Treasures will appear!',
  collect: '5/6 — Collect all 3 treasures!',
  land:
    '6/6 — Land back on the platform bottom-first (nose outward) and at low speed to win!',
};

export class Tutorial {
  step: TutorialStep = 'thrustForward';

  private rotatedLeft = false;
  private rotatedRight = false;

  /** The instruction to display for the current step. */
  prompt(): string {
    return PROMPTS[this.step];
  }

  /**
   * Observe this frame's input; advance the control lessons (1–3) when the
   * player does what the prompt asks. Returns true when the step changed.
   */
  observeIntents(intents: InputIntents): boolean {
    switch (this.step) {
      case 'thrustForward':
        if (intents.thrust === 1) {
          this.step = 'thrustReverse';
          return true;
        }
        return false;
      case 'thrustReverse':
        if (intents.thrust === -1) {
          this.step = 'rotate';
          return true;
        }
        return false;
      case 'rotate':
        if (intents.rotateLeft) {
          this.rotatedLeft = true;
        }
        if (intents.rotateRight) {
          this.rotatedRight = true;
        }
        if (this.rotatedLeft && this.rotatedRight) {
          this.step = 'reset';
          return true;
        }
        return false;
      default:
        return false;
    }
  }

  /**
   * Called when the player presses R. If the reset lesson is current, it
   * completes (caller spawns the treasures) and the tutorial advances to
   * collecting. Returns true only for that completing reset.
   */
  completeReset(): boolean {
    if (this.step !== 'reset') {
      return false;
    }
    this.step = 'collect';
    return true;
  }

  /**
   * Advance from collecting to landing once every spawned treasure is
   * collected. Returns true when the step changed.
   */
  checkCollect(level: Level): boolean {
    if (this.step === 'collect' && level.allTreasuresCollected()) {
      this.step = 'land';
      return true;
    }
    return false;
  }
}
