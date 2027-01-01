import { describe, it, expect } from 'vitest';
import { InputManager } from '../core/InputManager';

type Handler = (event: { key: string; preventDefault?: () => void }) => void;

/** Minimal event-target stub capturing the handlers InputManager registers. */
function makeInput(): {
  input: InputManager;
  keyDown: (key: string) => void;
  keyUp: (key: string) => void;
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
