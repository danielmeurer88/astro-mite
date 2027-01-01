import './style.css';
import { Game } from './core/Game';
import { SaveManager } from './core/SaveManager';

/**
 * Bootstrap: create the SaveManager and the Game, mount them into the DOM,
 * and start the loop.
 */
function bootstrap(): void {
  const gameRoot = document.getElementById('game-root');
  const uiRoot = document.getElementById('ui-root');
  if (!gameRoot || !uiRoot) {
    throw new Error('index.html must contain #game-root and #ui-root');
  }

  const save = new SaveManager();
  const game = new Game(gameRoot, uiRoot, save);
  game.start();
}

bootstrap();
