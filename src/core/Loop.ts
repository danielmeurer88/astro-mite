import { GameConfig } from '../config/GameConfig';

/**
 * requestAnimationFrame loop with a clamped delta time so physics stays stable
 * after tab switches or frame hitches. Also exposes a simple FPS meter.
 */
export class Loop {
  private rafId = 0;
  private lastTime = 0;
  private running = false;

  private fpsAccumulator = 0;
  private fpsFrames = 0;
  private currentFps = 0;

  constructor(
    private readonly onTick: (dt: number) => void,
    private readonly onFps?: (fps: number) => void,
  ) {}

  start(): void {
    if (this.running) {
      return;
    }
    this.running = true;
    this.lastTime = performance.now();
    const tick = (now: number): void => {
      if (!this.running) {
        return;
      }
      const rawDt = (now - this.lastTime) / 1000;
      this.lastTime = now;
      const dt = Math.min(rawDt, GameConfig.DT_CLAMP);

      this.trackFps(rawDt);
      this.onTick(dt);

      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  stop(): void {
    this.running = false;
    cancelAnimationFrame(this.rafId);
  }

  get isRunning(): boolean {
    return this.running;
  }

  get fps(): number {
    return this.currentFps;
  }

  private trackFps(rawDt: number): void {
    this.fpsAccumulator += rawDt;
    this.fpsFrames += 1;
    if (this.fpsAccumulator >= 0.5) {
      this.currentFps = Math.round(this.fpsFrames / this.fpsAccumulator);
      this.fpsFrames = 0;
      this.fpsAccumulator = 0;
      this.onFps?.(this.currentFps);
    }
  }
}
