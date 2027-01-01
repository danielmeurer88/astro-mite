import { h } from './dom';
import type { InputManager, TouchButtonName } from '../core/InputManager';

/** Arrow buttons that mirror the keyboard controls for touch players. */
const TOUCH_BUTTONS: {
  name: TouchButtonName;
  glyph: string;
  label: string;
  row: number;
  column: number;
}[] = [
  // ▲ thrust sits above the reverse button; ◀ ▼ ▶ sit in the second row,
  // mirroring the keyboard arrows (↑ thrust, ← / → rotate, ↓ reverse).
  { name: 'thrust-forward', glyph: '▲', label: 'Thrust forward', row: 1, column: 2 },
  { name: 'rotate-left', glyph: '◀', label: 'Rotate left', row: 2, column: 1 },
  { name: 'thrust-reverse', glyph: '▼', label: 'Thrust reverse', row: 2, column: 2 },
  { name: 'rotate-right', glyph: '▶', label: 'Rotate right', row: 2, column: 3 },
];

/**
 * On-screen arrow pad for touch devices.
 *
 * Shows four 44×44 buttons in a D-pad grid at the bottom of the viewport —
 * ▲ thrust above ▼ reverse, with ◀ / ▶ rotate at the sides — sized for a
 * fingertip, padded with the safe-area insets so notches and home indicators
 * never cover them, and pressed through the InputManager so both input
 * methods drive identical gameplay actions.
 *
 * Touch capability is detected once on construction (maxTouchPoints /
 * ontouchstart); the pad is only shown while gameplay is live on such a device.
 */
export class TouchControls {
  private readonly pad: HTMLDivElement;
  private readonly input: InputManager;
  private canUseTouch = false;

  constructor(container: HTMLElement, input: InputManager) {
    this.input = input;

    this.pad = h('div', 'touch-controls');

    for (const spec of TOUCH_BUTTONS) {
      const button = h('button', 'touch-btn', spec.glyph);
      button.type = 'button';
      button.setAttribute('aria-label', spec.label);
      button.style.gridRow = String(spec.row);
      button.style.gridColumn = String(spec.column);

      const release = (): void => {
        this.input.setTouchButton(spec.name, false);
      };
      button.addEventListener('pointerdown', (event) => {
        event.preventDefault();
        if (button.setPointerCapture) {
          try {
            button.setPointerCapture(event.pointerId);
          } catch {
            // Pointer capture can fail if the pointer is already gone; the
            // pointerup/pointercancel listeners still clear the state.
          }
        }
        this.input.setTouchButton(spec.name, true);
      });
      button.addEventListener('pointerup', release);
      button.addEventListener('pointercancel', release);
      button.addEventListener('lostpointercapture', release);
      button.addEventListener('pointerleave', release);
      button.addEventListener('contextmenu', (event) => event.preventDefault());

      this.pad.appendChild(button);
    }

    container.appendChild(this.pad);

    this.detectTouch();
    if (this.canUseTouch) {
      // Swap the keyboard-only hint for the touch pad.
      const hint = container.querySelector<HTMLElement>('.hud-controls');
      if (hint) {
        hint.textContent = '◀ ▶ — rotate · ▲ — thrust · ▼ — reverse';
      }
    }
  }

  /** True when this device advertises touch input (SSR-safe). */
  private detectTouch(): void {
    if (typeof window === 'undefined' || typeof navigator === 'undefined') {
      return;
    }
    this.canUseTouch = navigator.maxTouchPoints > 0 || 'ontouchstart' in window;
  }

  /** Show the pad only while gameplay is live on a touch-capable device. */
  setActive(active: boolean): void {
    this.pad.classList.toggle('visible', this.canUseTouch && active);
  }

  dispose(): void {
    this.pad.remove();
  }
}
