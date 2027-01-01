/**
 * Keyboard input state. Tracks which keys are currently down and exposes the
 * per-frame intents the gameplay actions consume (thrust / rotate left / rotate right).
 */
export interface InputIntents {
  /** Throttle: +1 forward (W / ↑), −1 reverse (S / ↓), 0 idle (both held cancels). */
  thrust: -1 | 0 | 1;
  rotateLeft: boolean;
  rotateRight: boolean;
  /** Escape was pressed this frame (pause toggle). */
  pausePressed: boolean;
  /** R was pressed this frame (manual reset: position, speed, treasures, timer, hull). */
  resetPressed: boolean;
  /** Camera zoom level key (1–6) pressed this frame, if any. */
  zoomLevel: number | null;
}

const FORWARD_THRUST_KEYS = new Set(['w', 'arrowup']);
const REVERSE_THRUST_KEYS = new Set(['s', 'arrowdown']);
const LEFT_KEYS = new Set(['a', 'arrowleft']);
const RIGHT_KEYS = new Set(['d', 'arrowright']);
const PAUSE_KEYS = new Set(['escape', 'p']);
const RESET_KEYS = new Set(['r']);
const ZOOM_KEYS = new Set(['1', '2', '3', '4', '5', '6']);

export class InputManager {
  private readonly keys = new Set<string>();
  private pausePressedThisFrame = false;
  private resetPressedThisFrame = false;
  private zoomLevelThisFrame: number | null = null;
  private readonly onKeyDown = (event: KeyboardEvent): void => {
    const key = event.key.toLowerCase();
    if (PAUSE_KEYS.has(key) && !this.keys.has(key)) {
      this.pausePressedThisFrame = true;
    }
    if (RESET_KEYS.has(key) && !this.keys.has(key)) {
      this.resetPressedThisFrame = true;
    }
    if (ZOOM_KEYS.has(key) && !this.keys.has(key)) {
      this.zoomLevelThisFrame = Number(key);
    }
    this.keys.add(key);
    // Prevent the page from scrolling while playing.
    if (
      FORWARD_THRUST_KEYS.has(key) ||
      REVERSE_THRUST_KEYS.has(key) ||
      LEFT_KEYS.has(key) ||
      RIGHT_KEYS.has(key)
    ) {
      event.preventDefault();
    }
  };

  private readonly onKeyUp = (event: KeyboardEvent): void => {
    this.keys.delete(event.key.toLowerCase());
  };

  private readonly onBlur = (): void => {
    this.keys.clear();
  };

  attach(target: Window = window): void {
    target.addEventListener('keydown', this.onKeyDown);
    target.addEventListener('keyup', this.onKeyUp);
    target.addEventListener('blur', this.onBlur);
  }

  detach(target: Window = window): void {
    target.removeEventListener('keydown', this.onKeyDown);
    target.removeEventListener('keyup', this.onKeyUp);
    target.removeEventListener('blur', this.onBlur);
    this.clear();
  }

  isDown(key: string): boolean {
    return this.keys.has(key.toLowerCase());
  }

  /** Per-frame intents; also clears one-shot flags. Call once per frame. */
  getIntents(): InputIntents {
    const intents: InputIntents = {
      thrust: this.thrustDirection(),
      rotateLeft: this.someDown(LEFT_KEYS),
      rotateRight: this.someDown(RIGHT_KEYS),
      pausePressed: this.pausePressedThisFrame,
      resetPressed: this.resetPressedThisFrame,
      zoomLevel: this.zoomLevelThisFrame,
    };
    this.pausePressedThisFrame = false;
    this.resetPressedThisFrame = false;
    this.zoomLevelThisFrame = null;
    return intents;
  }

  clear(): void {
    this.keys.clear();
    this.pausePressedThisFrame = false;
    this.resetPressedThisFrame = false;
    this.zoomLevelThisFrame = null;
  }

  /** +1 forward, −1 reverse, 0 idle (forward and reverse together cancel). */
  private thrustDirection(): -1 | 0 | 1 {
    const forward = this.someDown(FORWARD_THRUST_KEYS);
    const reverse = this.someDown(REVERSE_THRUST_KEYS);
    if (forward && !reverse) {
      return 1;
    }
    if (reverse && !forward) {
      return -1;
    }
    return 0;
  }

  private someDown(keys: Set<string>): boolean {
    for (const key of keys) {
      if (this.keys.has(key)) {
        return true;
      }
    }
    return false;
  }
}
