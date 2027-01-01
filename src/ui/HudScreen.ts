import { h, formatSeconds } from './dom';

export interface HudStats {
  levelName: string;
  lives: number;
  maxLives: number;
  hull: number;
  maxHull: number;
  speed: number;
  collected: number;
  total: number;
  time: number;
}

const MESSAGE_SECONDS = 3;

/** In-game HUD: lives, hull, speed, treasure count, level/time, messages. */
export class HudScreen {
  readonly element: HTMLDivElement;

  private readonly livesEl: HTMLSpanElement;
  private readonly hullFill: HTMLDivElement;
  private readonly hullText: HTMLSpanElement;
  private readonly speedEl: HTMLSpanElement;
  private readonly treasuresEl: HTMLSpanElement;
  private readonly levelEl: HTMLSpanElement;
  private readonly timeEl: HTMLSpanElement;
  private readonly messageEl: HTMLDivElement;
  private readonly tutorialEl: HTMLDivElement;

  private messageTimer = 0;

  constructor() {
    this.element = h('div', 'hud');

    const top = h('div', 'hud-top');

    // Left panel: ship state.
    const left = h('div', 'hud-panel');
    const livesRow = h('div', 'hud-row');
    livesRow.appendChild(h('span', 'hud-label', 'Lives'));
    this.livesEl = h('span', 'hud-value lives');
    livesRow.appendChild(this.livesEl);
    left.appendChild(livesRow);

    const hullRow = h('div', 'hud-row');
    hullRow.appendChild(h('span', 'hud-label', 'Hull'));
    const bar = h('div', 'bar');
    this.hullFill = h('div', 'bar-fill');
    bar.appendChild(this.hullFill);
    hullRow.appendChild(bar);
    this.hullText = h('span', 'hud-value', '');
    hullRow.appendChild(this.hullText);
    left.appendChild(hullRow);

    const speedRow = h('div', 'hud-row');
    speedRow.appendChild(h('span', 'hud-label', 'Speed'));
    this.speedEl = h('span', 'hud-value', '0');
    speedRow.appendChild(this.speedEl);
    left.appendChild(speedRow);

    top.appendChild(left);

    // Right panel: objective state.
    const right = h('div', 'hud-panel hud-right');
    const treasureRow = h('div', 'hud-row');
    treasureRow.appendChild(h('span', 'hud-label', 'Treasures'));
    this.treasuresEl = h('span', 'hud-value treasures', '0/0');
    treasureRow.appendChild(this.treasuresEl);
    right.appendChild(treasureRow);

    const levelRow = h('div', 'hud-row');
    levelRow.appendChild(h('span', 'hud-label', 'Level'));
    this.levelEl = h('span', 'hud-value', '');
    levelRow.appendChild(this.levelEl);
    right.appendChild(levelRow);

    const timeRow = h('div', 'hud-row');
    timeRow.appendChild(h('span', 'hud-label', 'Time'));
    this.timeEl = h('span', 'hud-value', '0.0s');
    timeRow.appendChild(this.timeEl);
    right.appendChild(timeRow);

    top.appendChild(right);
    this.element.appendChild(top);

    // Persistent tutorial instruction (Introduction level only): stays on
    // screen until the current lesson is done, then shows the next one.
    this.tutorialEl = h('div', 'hud-tutorial hidden');
    this.element.appendChild(this.tutorialEl);

    this.messageEl = h('div', 'hud-message');
    this.element.appendChild(this.messageEl);

    this.element.appendChild(
      h(
        'div',
        'hud-controls',
        'W — thrust · S — reverse · A / D — rotate · 1–4 — zoom · Esc — pause',
      ),
    );
  }

  update(stats: HudStats): void {
    this.livesEl.textContent =
      '♥'.repeat(Math.max(0, stats.lives)) + '♡'.repeat(Math.max(0, stats.maxLives - stats.lives));

    const hullRatio = Math.max(0, stats.hull / stats.maxHull);
    this.hullFill.style.width = `${hullRatio * 100}%`;
    this.hullFill.dataset.state = hullRatio > 0.5 ? 'good' : hullRatio > 0.25 ? 'warn' : 'danger';
    this.hullText.textContent = String(stats.hull);

    this.speedEl.textContent = stats.speed.toFixed(0);
    this.treasuresEl.textContent = `${stats.collected}/${stats.total}`;
    this.treasuresEl.classList.toggle(
      'complete',
      stats.collected === stats.total && stats.total > 0,
    );
    this.levelEl.textContent = stats.levelName;
    this.timeEl.textContent = formatSeconds(stats.time);
  }

  /** Show (or update) the persistent tutorial instruction until hidden. */
  showTutorial(text: string): void {
    this.tutorialEl.textContent = text;
    this.tutorialEl.classList.remove('hidden');
  }

  hideTutorial(): void {
    this.tutorialEl.classList.add('hidden');
  }

  /** Show a transient message at the bottom of the HUD. */
  setMessage(text: string): void {
    this.messageEl.textContent = text;
    this.messageEl.classList.remove('faded');
    window.clearTimeout(this.messageTimer);
    this.messageTimer = window.setTimeout(() => {
      this.messageEl.classList.add('faded');
    }, MESSAGE_SECONDS * 1000);
  }

  dispose(): void {
    window.clearTimeout(this.messageTimer);
  }
}
