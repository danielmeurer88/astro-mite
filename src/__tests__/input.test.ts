import { describe, it, expect } from 'vitest';
import { InputManager } from '../core/InputManager';

type Handler = (event: { key: string; preventDefault?: () => void }) => void;

/** Minimal event-target stub capturing the handlers InputManager registers. */
function makeInput(): {
  input: InputManager;
  keyDown: (key: string) => void;
  keyUp: (key: string) => void;
  blur: () => void;
} {
  const handlers = new Map<string, Handler>();
  const target = {
    addEventListener: (type: string, handler: Handler) => handlers.set(type, handler),
    removeEventListener: (type: string) => handlers.delete(type),
  };
  const input = new InputManager();
  input.attach(target as unknown as Window);
  return {
    input,
    keyDown: (key: string) => handlers.get('keydown')?.({ key, preventDefault: () => {} }),
    keyUp: (key: string) => handlers.get('keyup')?.({ key }),
    blur: () => handlers.get('blur')?.({} as never),
  };
}

describe('InputManager — manual reset (R)', () => {
  it('reports resetPressed once for a single R press', () => {
    const { input, keyDown } = makeInput();
    expect(input.getIntents().resetPressed).toBe(false);

    keyDown('r');
    expect(input.getIntents().resetPressed).toBe(true);
    // One-shot: consumed by the first getIntents() call.
    expect(input.getIntents().resetPressed).toBe(false);
  });

  it('does not retrigger while R is held down (key auto-repeat)', () => {
    const { input, keyDown } = makeInput();
    keyDown('r');
    expect(input.getIntents().resetPressed).toBe(true);

    keyDown('r'); // repeat without keyup
    expect(input.getIntents().resetPressed).toBe(false);
  });

  it('triggers again after R is released and pressed again', () => {
    const { input, keyDown, keyUp } = makeInput();
    keyDown('r');
    expect(input.getIntents().resetPressed).toBe(true);
    keyUp('r');

    keyDown('r');
    expect(input.getIntents().resetPressed).toBe(true);
  });

  it('clear() discards a pending reset press', () => {
    const { input, keyDown } = makeInput();
    keyDown('r');
    input.clear();
    expect(input.getIntents().resetPressed).toBe(false);
  });
});

describe('InputManager — thrust (W forward, S reverse)', () => {
  it('maps W and ArrowUp to forward thrust (+1)', () => {
    const { input, keyDown, keyUp } = makeInput();
    keyDown('w');
    expect(input.getIntents().thrust).toBe(1);
    keyUp('w');
    keyDown('arrowup');
    expect(input.getIntents().thrust).toBe(1);
  });

  it('maps S and ArrowDown to negative thrust (−1)', () => {
    const { input, keyDown, keyUp } = makeInput();
    keyDown('s');
    expect(input.getIntents().thrust).toBe(-1);
    keyUp('s');
    keyDown('arrowdown');
    expect(input.getIntents().thrust).toBe(-1);
  });

  it('is idle (0) with no thrust key, and forward + reverse cancel', () => {
    const { input, keyDown } = makeInput();
    expect(input.getIntents().thrust).toBe(0);
    keyDown('w');
    keyDown('s');
    expect(input.getIntents().thrust).toBe(0);
  });
});

describe('InputManager — touch arrow buttons', () => {
  it('maps touch forward/reverse to +1/−1, overriding keyboard thrust while held', () => {
    const { input } = makeInput();
    input.setTouchButton('thrust-forward', true);
    expect(input.getIntents().thrust).toBe(1);
    input.setTouchButton('thrust-forward', false);
    expect(input.getIntents().thrust).toBe(0);

    input.setTouchButton('thrust-reverse', true);
    expect(input.getIntents().thrust).toBe(-1);
    input.setTouchButton('thrust-reverse', false);
  });

  it('cancels when both touch thrust directions are held', () => {
    const { input } = makeInput();
    input.setTouchButton('thrust-forward', true);
    input.setTouchButton('thrust-reverse', true);
    expect(input.getIntents().thrust).toBe(0);
    input.setTouchButton('thrust-forward', false);
    input.setTouchButton('thrust-reverse', false);
  });

  it('maps touch rotate buttons and combines with keyboard rotate', () => {
    const { input, keyDown } = makeInput();
    input.setTouchButton('rotate-left', true);
    expect(input.getIntents().rotateLeft).toBe(true);
    expect(input.getIntents().rotateRight).toBe(false);

    keyDown('d'); // keyboard right also held
    expect(input.getIntents().rotateRight).toBe(true);
    input.setTouchButton('rotate-left', false);
    expect(input.getIntents().rotateLeft).toBe(false);
    expect(input.getIntents().rotateRight).toBe(true);
    input.setTouchButton('rotate-right', false);
  });

  it('releases touch buttons on blur', () => {
    const { input, blur } = makeInput();
    input.setTouchButton('thrust-forward', true);
    blur();
    expect(input.getIntents().thrust).toBe(0);
  });

  it('clears touch state with clear()', () => {
    const { input } = makeInput();
    input.setTouchButton('thrust-forward', true);
    input.setTouchButton('rotate-right', true);
    input.clear();
    const intents = input.getIntents();
    expect(intents.thrust).toBe(0);
    expect(intents.rotateRight).toBe(false);
  });
});
