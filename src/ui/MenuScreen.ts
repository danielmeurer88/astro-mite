import { h, button } from './dom';

export interface MenuCallbacks {
  onStart: () => void;
  onOptions: () => void;
}

/** Main menu: Start and Options. */
export class MenuScreen {
  readonly element: HTMLDivElement;

  constructor(callbacks: MenuCallbacks) {
    this.element = h('div', 'screen screen-menu');

    const panel = h('div', 'panel menu-panel');
    panel.appendChild(h('h1', 'title', 'ASTRO-MITE'));
    panel.appendChild(h('p', 'subtitle', 'A tiny starship. A greedy universe.'));

    const actions = h('div', 'menu-buttons');
    actions.appendChild(button('Start', 'btn primary', callbacks.onStart));
    actions.appendChild(button('Options', 'btn', callbacks.onOptions));
    panel.appendChild(actions);

    panel.appendChild(
      h('p', 'hint', 'W — thrust   ·   S — reverse   ·   A / D — rotate   ·   Esc — pause'),
    );

    this.element.appendChild(panel);
  }
}
