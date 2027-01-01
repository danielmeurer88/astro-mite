import { h, button, formatSeconds } from './dom';

export interface LevelSelectEntry {
  level: number;
  name: string;
  unlocked: boolean;
  bestTime?: number;
}

export interface LevelSelectCallbacks {
  onSelect: (level: number) => void;
  onBack: () => void;
}

/** Level list: locked levels are disabled; unlocked ones start the level. */
export class LevelSelectScreen {
  readonly element: HTMLDivElement;

  private readonly list: HTMLDivElement;
  private readonly callbacks: LevelSelectCallbacks;

  constructor(callbacks: LevelSelectCallbacks) {
    this.callbacks = callbacks;
    this.element = h('div', 'screen screen-level-select');

    const panel = h('div', 'panel');
    panel.appendChild(h('h2', 'panel-title', 'Select a level'));

    this.list = h('div', 'level-list');
    panel.appendChild(this.list);

    panel.appendChild(button('Back', 'btn back', callbacks.onBack));
    this.element.appendChild(panel);
  }

  /** Rebuild the level list from the current save state. */
  render(entries: readonly LevelSelectEntry[]): void {
    this.list.replaceChildren();

    for (const entry of entries) {
      const item = h('button', 'level-btn');
      item.type = 'button';

      item.appendChild(h('span', 'level-num', String(entry.level)));

      const body = h('span', 'level-body');
      body.appendChild(h('span', 'level-name', entry.name));

      const meta = h('span', 'level-meta');
      if (entry.unlocked) {
        meta.textContent =
          entry.bestTime !== undefined ? `Best: ${formatSeconds(entry.bestTime)}` : 'Not completed';
      } else {
        meta.textContent = 'Locked — win the previous level';
      }
      body.appendChild(meta);
      item.appendChild(body);

      if (entry.unlocked) {
        item.classList.add('unlocked');
        item.addEventListener('click', () => this.callbacks.onSelect(entry.level));
      } else {
        item.disabled = true;
        item.classList.add('locked');
      }

      this.list.appendChild(item);
    }
  }
}
