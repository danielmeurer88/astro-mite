import { h, button } from './dom';
import type { SaveOptions } from '../core/SaveManager';

export interface OptionsCallbacks {
  onBack: () => void;
  onSoundChanged: (on: boolean) => void;
  onDifficultyChanged: (difficulty: SaveOptions['difficulty']) => void;
}

const DIFFICULTIES: readonly SaveOptions['difficulty'][] = ['easy', 'normal', 'hard'];

/** Options screen. Changes persist immediately through the callbacks. */
export class OptionsScreen {
  readonly element: HTMLDivElement;

  private readonly soundButton: HTMLButtonElement;
  private readonly difficultyButtons: HTMLButtonElement[] = [];

  constructor(callbacks: OptionsCallbacks) {
    this.element = h('div', 'screen screen-options');

    const panel = h('div', 'panel');
    panel.appendChild(h('h2', 'panel-title', 'Options'));

    // Sound toggle.
    const soundRow = h('div', 'option-row');
    soundRow.appendChild(h('span', 'option-label', 'Sound'));
    this.soundButton = h('button', 'btn toggle');
    this.soundButton.type = 'button';
    this.soundButton.addEventListener('click', () => {
      const next = this.soundButton.dataset.on !== 'true';
      callbacks.onSoundChanged(next);
      this.reflectSound(next);
    });
    soundRow.appendChild(this.soundButton);
    panel.appendChild(soundRow);

    // Difficulty segmented control.
    const difficultyRow = h('div', 'option-row');
    difficultyRow.appendChild(h('span', 'option-label', 'Difficulty'));
    const segmented = h('div', 'segmented');
    for (const difficulty of DIFFICULTIES) {
      const segment = h('button', 'btn segment', difficulty);
      segment.type = 'button';
      segment.addEventListener('click', () => {
        callbacks.onDifficultyChanged(difficulty);
        this.reflectDifficulty(difficulty);
      });
      this.difficultyButtons.push(segment);
      segmented.appendChild(segment);
    }
    difficultyRow.appendChild(segmented);
    panel.appendChild(difficultyRow);

    panel.appendChild(
      h('p', 'hint', 'Difficulty tuning arrives with future content — it is saved either way.'),
    );
    panel.appendChild(button('Back', 'btn back', callbacks.onBack));
    this.element.appendChild(panel);
  }

  /** Reflect the saved options into the controls. */
  render(options: SaveOptions): void {
    this.reflectSound(options.sound);
    this.reflectDifficulty(options.difficulty);
  }

  private reflectSound(on: boolean): void {
    this.soundButton.textContent = on ? 'On' : 'Off';
    this.soundButton.dataset.on = String(on);
    this.soundButton.classList.toggle('on', on);
  }

  private reflectDifficulty(difficulty: SaveOptions['difficulty']): void {
    this.difficultyButtons.forEach((segment, index) => {
      segment.classList.toggle('active', DIFFICULTIES[index] === difficulty);
    });
  }
}
