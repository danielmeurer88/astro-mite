import { h, button, formatSeconds } from './dom';
import { MenuScreen } from './MenuScreen';
import { LevelSelectScreen } from './LevelSelectScreen';
import { OptionsScreen } from './OptionsScreen';
import { HudScreen } from './HudScreen';
import { OffscreenIndicator, type IndicatorTarget } from './OffscreenIndicator';
import type { SaveOptions } from '../core/SaveManager';
import type { OrthographicCamera } from 'three';
import type { LevelSelectEntry } from './LevelSelectScreen';
import type { HudStats } from './HudScreen';

export type { LevelSelectEntry } from './LevelSelectScreen';
export type { HudStats } from './HudScreen';

/** Everything the UI can ask the Game to do. */
export interface UiCallbacks {
  onMenuStart: () => void;
  onMenuOptions: () => void;
  onBackToMenu: () => void;
  onSelectLevel: (level: number) => void;
  onSoundChanged: (on: boolean) => void;
  onDifficultyChanged: (difficulty: SaveOptions['difficulty']) => void;
  onRetry: () => void;
  onNextLevel: () => void;
  onMenu: () => void;
  onResume: () => void;
  onResetRun: () => void;
}

export interface WinInfo {
  level: number;
  name: string;
  time: number;
  bestTime: number;
  isNewBest: boolean;
  hasNextLevel: boolean;
}

export interface LoseInfo {
  level: number;
  name: string;
  reason: string;
}

interface OverlayButton {
  label: string;
  primary?: boolean;
  action: () => void;
}

/**
 * Owns the DOM overlay root: shows one screen at a time and drives the
 * generic overlay used for pause / level-won / level-lost.
 */
export class UIManager {
  private readonly callbacks: UiCallbacks;
  private readonly menu: MenuScreen;
  private readonly levelSelect: LevelSelectScreen;
  private readonly options: OptionsScreen;
  private readonly hud: HudScreen;
  private readonly offscreen: OffscreenIndicator;
  private readonly overlay: HTMLDivElement;
  private readonly overlayPanel: HTMLDivElement;
  private readonly countdown: HTMLDivElement;

  constructor(root: HTMLElement, callbacks: UiCallbacks) {
    this.callbacks = callbacks;
    this.menu = new MenuScreen({
      onStart: callbacks.onMenuStart,
      onOptions: callbacks.onMenuOptions,
    });
    this.levelSelect = new LevelSelectScreen({
      onSelect: callbacks.onSelectLevel,
      onBack: callbacks.onBackToMenu,
    });
    this.options = new OptionsScreen({
      onBack: callbacks.onBackToMenu,
      onSoundChanged: callbacks.onSoundChanged,
      onDifficultyChanged: callbacks.onDifficultyChanged,
    });
    this.hud = new HudScreen();
    this.offscreen = new OffscreenIndicator();

    this.overlay = h('div', 'overlay hidden');
    this.overlayPanel = h('div', 'panel overlay-panel');
    this.overlay.appendChild(this.overlayPanel);

    this.countdown = h('div', 'countdown hidden');

    root.appendChild(this.menu.element);
    root.appendChild(this.levelSelect.element);
    root.appendChild(this.options.element);
    root.appendChild(this.hud.element);
    root.appendChild(this.offscreen.element);
    root.appendChild(this.overlay);
    root.appendChild(this.countdown);
  }

  showMenu(): void {
    this.showScreen(this.menu.element);
    this.hideOverlay();
  }

  showLevelSelect(entries: readonly LevelSelectEntry[]): void {
    this.levelSelect.render(entries);
    this.showScreen(this.levelSelect.element);
    this.hideOverlay();
  }

  showOptions(options: SaveOptions): void {
    this.options.render(options);
    this.showScreen(this.options.element);
    this.hideOverlay();
  }

  showPlaying(): void {
    this.showScreen(this.hud.element);
    this.hideOverlay();
    this.hideCountdown();
  }

  /**
   * Show one countdown number, falling in from the top of the viewport while
   * fading in. Restarting the animation class replays the fall each number.
   */
  showCountdown(number: number): void {
    this.countdown.textContent = String(number);
    this.countdown.classList.remove('hidden');
    this.countdown.classList.remove('falling');
    void this.countdown.offsetWidth; // reflow so the animation restarts
    this.countdown.classList.add('falling');
  }

  hideCountdown(): void {
    this.countdown.classList.add('hidden');
    this.countdown.classList.remove('falling');
  }

  showPaused(): void {
    this.showScreen(this.hud.element);
    this.showOverlay(
      'PAUSED',
      ['The simulation is frozen.'],
      [
        { label: 'Resume', primary: true, action: this.callbacks.onResume },
        { label: 'Reset run', action: this.callbacks.onResetRun },
        { label: 'Main menu', action: this.callbacks.onMenu },
      ],
    );
  }

  showWon(info: WinInfo): void {
    this.hideTutorial();
    this.showScreen(this.hud.element);
    const lines = [
      `Time: ${formatSeconds(info.time)}`,
      `Best: ${formatSeconds(info.bestTime)}${info.isNewBest ? ' — new record!' : ''}`,
    ];
    const buttons: OverlayButton[] = [];
    if (info.hasNextLevel) {
      buttons.push({ label: 'Next level', primary: true, action: this.callbacks.onNextLevel });
    }
    buttons.push({ label: 'Replay', action: this.callbacks.onRetry });
    buttons.push({ label: 'Main menu', action: this.callbacks.onMenu });
    this.showOverlay(`Level ${info.level} complete — ${info.name}`, lines, buttons);
  }

  showLost(info: LoseInfo): void {
    this.hideTutorial();
    this.showScreen(this.hud.element);
    this.showOverlay(
      'Ship lost',
      [info.reason],
      [
        { label: 'Retry', primary: true, action: this.callbacks.onRetry },
        { label: 'Main menu', action: this.callbacks.onMenu },
      ],
    );
  }

  updateHud(stats: HudStats): void {
    this.hud.update(stats);
  }

  setMessage(text: string): void {
    this.hud.setMessage(text);
  }

  /** Show/update the persistent tutorial instruction (Introduction level). */
  showTutorial(text: string): void {
    this.hud.showTutorial(text);
  }

  hideTutorial(): void {
    this.hud.hideTutorial();
  }

  /** Show border arrows pointing at off-screen treasures. */
  updateIndicators(
    targets: readonly IndicatorTarget[],
    camera: OrthographicCamera,
    viewportWidth: number,
    viewportHeight: number,
  ): void {
    this.offscreen.update(targets, camera, viewportWidth, viewportHeight);
  }

  /** Hide all border arrows. */
  hideIndicators(): void {
    this.offscreen.hide();
  }

  dispose(): void {
    this.hud.dispose();
    this.offscreen.dispose();
    this.countdown.remove();
    this.overlay.remove();
    this.menu.element.remove();
    this.levelSelect.element.remove();
    this.options.element.remove();
    this.hud.element.remove();
  }

  private showScreen(target: HTMLElement): void {
    const screens = [
      this.menu.element,
      this.levelSelect.element,
      this.options.element,
      this.hud.element,
    ];
    for (const screen of screens) {
      screen.classList.toggle('hidden', screen !== target);
    }
  }

  private hideOverlay(): void {
    this.overlay.classList.add('hidden');
    this.overlayPanel.replaceChildren();
  }

  private showOverlay(
    title: string,
    lines: readonly string[],
    buttons: readonly OverlayButton[],
  ): void {
    this.overlayPanel.replaceChildren();
    this.overlayPanel.appendChild(h('h2', 'panel-title', title));
    for (const line of lines) {
      this.overlayPanel.appendChild(h('p', 'overlay-line', line));
    }
    const row = h('div', 'overlay-buttons');
    for (const spec of buttons) {
      row.appendChild(button(spec.label, spec.primary ? 'btn primary' : 'btn', spec.action));
    }
    this.overlayPanel.appendChild(row);
    this.overlay.classList.remove('hidden');
  }
}
