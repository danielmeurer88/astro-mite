import { describe, it, expect } from 'vitest';
import { WinCountdown } from '../core/WinCountdown';
import { GameConfig } from '../config/GameConfig';

describe('WinCountdown — 3, 2, 1, 0 then finished', () => {
  it('starts on 3 and is not finished', () => {
    const countdown = new WinCountdown();
    expect(countdown.current).toBe(3);
    expect(countdown.finished).toBe(false);
  });

  it('counts down one number per step', () => {
    const countdown = new WinCountdown();
    const step = GameConfig.WIN_COUNTDOWN_STEP_SECONDS;
    countdown.advance(step);
    expect(countdown.current).toBe(2);
    countdown.advance(step);
    expect(countdown.current).toBe(1);
    countdown.advance(step);
    expect(countdown.current).toBe(0);
    expect(countdown.finished).toBe(false); // 0 still needs its full step
  });

  it('finishes after the 0 has been shown for a full step', () => {
    const countdown = new WinCountdown();
    const step = GameConfig.WIN_COUNTDOWN_STEP_SECONDS;
    countdown.advance(4 * step);
    expect(countdown.finished).toBe(true);
    expect(countdown.current).toBe(0);
  });

  it('does not finish early on partial steps', () => {
    const countdown = new WinCountdown();
    const step = GameConfig.WIN_COUNTDOWN_STEP_SECONDS;
    countdown.advance(3.9 * step);
    expect(countdown.finished).toBe(false);
    countdown.advance(0.1 * step);
    expect(countdown.finished).toBe(true);
  });

  it('accumulates small frame deltas', () => {
    const countdown = new WinCountdown();
    for (let frame = 0; frame < 60; frame += 1) {
      countdown.advance(1 / 60); // one second total
    }
    expect(countdown.current).toBe(2);
  });
});
