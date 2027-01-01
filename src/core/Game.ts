import type { Vector2 } from 'three';
import { GameState, isSimulationActive } from './GameState';
import { Explosion } from './Explosion';
import { Loop } from './Loop';
import { InputManager, type InputIntents } from './InputManager';
import { SceneManager } from './SceneManager';
import { SaveManager } from './SaveManager';
import { WinCountdown } from './WinCountdown';
import { integrate, isOutOfBounds } from './Physics';
import { GameConfig } from '../config/GameConfig';

import { Ship } from '../objects/Ship';
import { Level } from '../objects/Level';
import { Starfield } from '../objects/Starfield';
import { DangerZone } from '../objects/DangerZone';

import { RotateAction } from '../actions/RotateAction';
import { ThrustAction } from '../actions/ThrustAction';
import { GravityAction } from '../actions/GravityAction';
import { OrbitAction } from '../actions/OrbitAction';
import { CollisionAction } from '../actions/CollisionAction';
import { DamageAction } from '../actions/DamageAction';
import { SurfaceGroundAction } from '../actions/SurfaceGroundAction';
import { PlatformGroundAction } from '../actions/PlatformGroundAction';
import { CollectAction } from '../actions/CollectAction';
import { LandAction } from '../actions/LandAction';

import { buildLevel } from '../levels/LevelData';
import { getLevelDefinition, levelExists, LEVEL_COUNT } from '../levels/LevelRegistry';

import { UIManager, type HudStats, type LevelSelectEntry, type WinInfo, type LoseInfo } from '../ui/UIManager';
import { TouchControls } from '../ui/TouchControls';
import { LANDING_COLOR } from '../ui/OffscreenIndicator';

/**
 * The orchestrator: owns the loop, the current state, and the level lifecycle.
 * Wires SceneManager / InputManager / UIManager / SaveManager and decides all
 * state transitions (MENU → LEVEL_SELECT → PLAYING → WON/LOST).
 */
export class Game {
  private state: GameState = GameState.BOOT;

  private readonly sceneManager: SceneManager;
  private readonly input: InputManager;
  private readonly ui: UIManager;
  private readonly save: SaveManager;
  private readonly loop: Loop;

  private level: Level | null = null;
  private ship: Ship | null = null;
  private starfield: Starfield | null = null;
  private dangerZone: DangerZone | null = null;
  private currentLevelNumber = 0;
  private levelTime = 0;
  /** Active 3→0 celebration after a successful landing (null otherwise). */
  private winCountdown: WinCountdown | null = null;
  private countdownShown = -1;
  /** On-screen arrow pad, shown only on touch-capable devices. */
  private readonly touchControls: TouchControls;
  /** Explosion currently playing after a destruction (freezes the simulation). */
  private explosion: Explosion | null = null;
  /** Runs once the destruction explosion finishes (respawn / level lost). */
  private pendingAfterExplosion: (() => void) | null = null;

  // Actions (verbs) — instantiated once, reused every frame.
  private readonly rotateAction = new RotateAction();
  private readonly thrustAction = new ThrustAction();
  private readonly gravityAction = new GravityAction();
  private readonly orbitAction = new OrbitAction();
  private readonly collisionAction = new CollisionAction();
  private readonly damageAction = new DamageAction();
  private readonly surfaceGroundAction = new SurfaceGroundAction();
  private readonly platformGroundAction = new PlatformGroundAction();
  private readonly collectAction = new CollectAction();
  private readonly landAction = new LandAction();

  constructor(gameRoot: HTMLElement, uiRoot: HTMLElement, save: SaveManager) {
    this.save = save;
    this.sceneManager = new SceneManager(gameRoot);
    this.input = new InputManager();
    this.input.attach();

    this.ui = new UIManager(uiRoot, {
      onMenuStart: () => this.goToLevelSelect(),
      onMenuOptions: () => this.goToOptions(),
      onBackToMenu: () => this.goToMenu(),
      onSelectLevel: (level) => this.startLevel(level),
      onSoundChanged: (on) => this.save.setOption('sound', on),
      onDifficultyChanged: (difficulty) => this.save.setOption('difficulty', difficulty),
      onRetry: () => this.startLevel(this.currentLevelNumber),
      onNextLevel: () => this.startLevel(this.currentLevelNumber + 1),
      onMenu: () => this.goToMenu(),
      onResume: () => this.resume(),
      onResetRun: () => {
        this.resetRun();
        this.ui.showPlaying();
      },
    });

    this.loop = new Loop((dt) => this.update(dt));

    this.touchControls = new TouchControls(uiRoot, this.input);
  }

  /** Boot the game: start the loop and show the menu. */
  start(): void {
    this.loop.start();
    this.goToMenu();
  }

  getState(): GameState {
    return this.state;
  }

  dispose(): void {
    this.loop.stop();
    this.input.detach();
    this.cancelExplosion();
    this.touchControls.dispose();
    this.clearLevel();
    this.sceneManager.dispose();
    this.ui.dispose();
  }

  // ── State transitions ──────────────────────────────────────────────────────

  private goToMenu(): void {
    this.clearLevel();
    this.state = GameState.MENU;
    this.ui.showMenu();
  }

  private goToLevelSelect(): void {
    this.clearLevel();
    this.state = GameState.LEVEL_SELECT;
    this.ui.showLevelSelect(this.levelSelectEntries());
  }

  private goToOptions(): void {
    this.state = GameState.OPTIONS;
    this.ui.showOptions(this.save.getOptions());
  }

  private resume(): void {
    if (this.state === GameState.PAUSED) {
      // Return to the win countdown if it was paused mid-celebration.
      this.state = this.winCountdown ? GameState.COUNTDOWN : GameState.PLAYING;
      this.ui.showPlaying();
    }
  }

  /** Build and start a level by number. */
  startLevel(levelNumber: number): void {
    const definition = getLevelDefinition(levelNumber);
    if (!definition) {
      return;
    }

    this.cancelExplosion();
    this.clearLevel();
    this.currentLevelNumber = levelNumber;

    this.level = buildLevel(definition);
    this.ship = new Ship();
    this.ship.resetToPlatform(this.level.platform);
    this.starfield = new Starfield(this.level.worldRadius);
    this.dangerZone = new DangerZone(this.level.worldRadius);

    this.sceneManager.setLevelExtent(this.level.worldRadius);
    this.sceneManager.addObject(this.starfield.mesh);
    this.sceneManager.addObject(this.dangerZone.mesh);
    for (const body of this.level.bodies) {
      this.sceneManager.addObject(body.mesh);
    }
    for (const treasure of this.level.treasures) {
      this.sceneManager.addObject(treasure.mesh);
    }
    this.sceneManager.addObject(this.level.platform.mesh);
    this.sceneManager.addObject(this.ship.mesh);

    // Camera follows the ship; snap to the spawn point so there's no swoop.
    this.sceneManager.setFollowTarget(this.ship.position);
    this.sceneManager.snapCameraToTarget();

    this.levelTime = 0;
    this.winCountdown = null;
    this.input.clear();
    this.state = GameState.PLAYING;
    this.ui.showPlaying();
    this.ui.updateHud(this.hudStats());
    this.ui.setMessage(
      `Level ${levelNumber}: ${definition.name} — collect all ${this.level.totalTreasures} treasures, then land and stop on the platform!`,
    );
  }

  /**
   * Manual reset (R key): restart the current attempt. The ship returns to the
   * platform with zero speed, a full hull and full lives, every treasure is
   * restored, and the level timer restarts at zero. Lives are restored here
   * only — crash/out-of-bounds respawns via `resetToPlatform()` still spend a
   * life.
   */
  private resetRun(): void {
    const level = this.level;
    const ship = this.ship;
    if (!level || !ship) {
      return;
    }
    ship.resetToPlatform(level.platform);
    ship.lives = GameConfig.SHIP_MAX_LIVES;
    level.resetTreasures();
    this.levelTime = 0;
    // A manual reset cancels any running win countdown and resumes play.
    this.winCountdown = null;
    this.ui.hideCountdown();
    this.state = GameState.PLAYING;
    // Snap the camera to the spawn point so it does not swoop across the world.
    this.sceneManager.snapCameraToTarget();
    this.ui.setMessage('Reset — ship, treasures, timer, hull and lives restored.');
  }

  /**
   * A successful landing (all treasures + stopped on the platform) starts the
   * 3→0 celebration instead of winning outright. The simulation keeps
   * running — inputs, gravity and orbits are unaffected while the numbers
   * fall — then `levelWon()` fires when the countdown completes. The ship
   * must stay land-locked on the platform for the whole countdown: leaving
   * the platform aborts it and no win is granted.
   */
  private startWinCountdown(): void {
    this.state = GameState.COUNTDOWN;
    this.winCountdown = new WinCountdown();
    this.countdownShown = -1; // force the first number to be shown
    this.ui.setMessage('Landed! All treasures collected — stay on the platform!');
  }

  private updateWinCountdown(dt: number): void {
    const countdown = this.winCountdown;
    if (!countdown) {
      return;
    }
    // Land-locked check: taking off (or drifting off the bar) aborts the
    // countdown — the player must land again to win.
    if (!this.level || !this.ship || !this.level.platform.containsShip(this.ship)) {
      this.winCountdown = null;
      this.ui.hideCountdown();
      this.state = GameState.PLAYING;
      this.ui.setMessage('Countdown aborted — land again to win!');
      return;
    }
    countdown.advance(dt);
    if (countdown.finished) {
      this.winCountdown = null;
      this.ui.hideCountdown();
      this.levelWon();
      return;
    }
    if (countdown.current !== this.countdownShown) {
      this.countdownShown = countdown.current;
      this.ui.showCountdown(countdown.current);
    }
  }

  private levelWon(): void {
    const level = this.level;
    if (!level) {
      return;
    }
    const isNewBest = this.save.recordBestTime(level.id, this.levelTime);
    if (levelExists(level.id + 1)) {
      this.save.unlockLevel(level.id + 1);
    }
    const info: WinInfo = {
      level: level.id,
      name: level.name,
      time: this.levelTime,
      bestTime: this.save.getBestTime(level.id) ?? this.levelTime,
      isNewBest,
      hasNextLevel: levelExists(level.id + 1),
    };
    this.state = GameState.LEVEL_WON;
    this.ui.showWon(info);
  }

  private levelLost(reason: string): void {
    // A loss during the win countdown cancels the celebration.
    this.winCountdown = null;
    this.ui.hideCountdown();
    if (this.ship) {
      this.ship.destroyed = true;
      this.ship.mesh.visible = false;
    }
    const info: LoseInfo = {
      level: this.currentLevelNumber,
      name: this.level?.name ?? '',
      reason,
    };
    this.state = GameState.LEVEL_LOST;
    this.ui.showLost(info);
  }

  private levelSelectEntries(): LevelSelectEntry[] {
    const entries: LevelSelectEntry[] = [];
    for (let n = 1; n <= LEVEL_COUNT; n += 1) {
      const definition = getLevelDefinition(n);
      if (!definition) {
        continue;
      }
      entries.push({
        level: n,
        name: definition.name,
        unlocked: this.save.isUnlocked(n),
        bestTime: this.save.getBestTime(n),
      });
    }
    return entries;
  }

  // ── Main loop ──────────────────────────────────────────────────────────────

  private update(dt: number): void {
    if (!this.explosion) {
      this.updateLive(dt);
      return;
    }

    // Destruction sequence: the explosion plays before anything else — no
    // inputs, simulation or camera movement while the ship is being consumed.
    // Rendering continues so the player sees the effect.
    this.explosion.advance(dt);
    this.ui.hideIndicators();
    if (!this.explosion.isDone) {
      this.sceneManager.render();
      return;
    }

    // Animation finished: drop the effect and run a normal frame so the
    // respawn (or level-lost screen) appears right away.
    const finish = this.pendingAfterExplosion;
    this.sceneManager.removeObject(this.explosion.group);
    this.explosion.dispose();
    this.explosion = null;
    this.pendingAfterExplosion = null;
    finish?.();
    this.updateLive(dt);
  }

  /** The normal per-frame update (inputs, simulation, HUD, render). */
  private updateLive(dt: number): void {
    const intents = this.input.getIntents();

    // Camera zoom selection (keys 1–4) while a level is loaded.
    if (intents.zoomLevel !== null && this.level) {
      this.sceneManager.setZoomLevel(intents.zoomLevel);
      this.ui.setMessage(`Camera zoom ${this.sceneManager.getZoomLevel()}`);
    }

    if (intents.pausePressed) {
      if (this.state === GameState.PLAYING || this.state === GameState.COUNTDOWN) {
        this.state = GameState.PAUSED;
        this.ui.showPaused();
        return;
      }
      if (this.state === GameState.PAUSED) {
        this.resume();
        return;
      }
    }

    // Manual reset (R): put the run back to its start. Handled before the
    // simulation step so the reset ship does not move this frame.
    if (
      intents.resetPressed &&
      (this.state === GameState.PLAYING || this.state === GameState.COUNTDOWN) &&
      this.level &&
      this.ship
    ) {
      this.resetRun();
      this.ui.updateHud(this.hudStats());
      return;
    }

    if (isSimulationActive(this.state) && this.level && this.ship) {
      // The world keeps moving during the win countdown: inputs, gravity,
      // orbits and the level timer all advance as usual.
      this.stepSimulation(dt, intents);
      if (this.explosion) {
        // Destruction fired mid-step: stop here so the ship hides and the
        // explosion takes over instead of moving the world for one frame.
        return;
      }
      this.ship.update(dt);
      this.level.update(dt);
      this.starfield?.update(dt);
      this.levelTime += dt;
      this.ui.updateHud(this.hudStats());
      // Advance the celebration after the simulation step (it may have just
      // started this frame from a successful landing).
      if (this.state === GameState.COUNTDOWN) {
        this.updateWinCountdown(dt);
      }
    }

    // Danger-zone tint tracks the ship's distance to the out-of-bounds limit,
    // even while paused, so the warning always matches where the ship is.
    if (this.level && this.ship) {
      this.dangerZone?.update(this.ship.position);
    }

    // Keep rendering the world behind menus/overlays once a level exists.
    if (this.level) {
      // Ease the camera toward the ship every frame (no-op when it's settled).
      this.sceneManager.updateCamera(dt);

      // Off-screen objective arrows while the simulation is live (including
      // during the win countdown). Once all treasure is collected the objective
      // becomes the landing platform: a green arrow marks it whenever it is even
      // partially off-screen.
      if (isSimulationActive(this.state)) {
        const viewport = this.sceneManager.getViewportSize();
        if (this.level.allTreasuresCollected()) {
          const platform = this.level.platform;
          this.ui.updateIndicators(
            [
              {
                position: { x: platform.position.x, y: platform.position.y },
                collected: false,
                color: LANDING_COLOR,
                extentDir: { x: platform.tangent.x, y: platform.tangent.y },
                extentHalf: platform.barLength / 2,
              },
            ],
            this.sceneManager.camera,
            viewport.width,
            viewport.height,
          );
        } else {
          this.ui.updateIndicators(
            this.level.treasures,
            this.sceneManager.camera,
            viewport.width,
            viewport.height,
          );
        }
      } else {
        this.ui.hideIndicators();
      }

      this.sceneManager.render();
    } else {
      this.ui.hideIndicators();
    }

    this.touchControls.setActive(isSimulationActive(this.state));
  }

  /** One physics/gameplay step while PLAYING. */
  private stepSimulation(dt: number, intents: InputIntents): void {
    const level = this.level;
    const ship = this.ship;
    if (!level || !ship) {
      return;
    }

    // 1. Ship controls and world motion.
    this.rotateAction.apply(ship, dt, intents);
    this.orbitAction.apply(level.bodies, dt);

    // 2. Integrate motion (semi-implicit Euler).
    //    Thrust and gravity always apply — the landing platform is NOT a
    //    gravity-free zone. Instead the pad acts as solid ground: while the ship
    //    is on it, the ground supplies a normal force (cancelling the pull into
    //    the planet) and stops downward motion, so the ship rests naturally and
    //    lifts off once thrust exceeds the planet's grip.
    const thrust = this.thrustAction.apply(ship, dt, intents);
    const gravity = this.gravityAction.apply(ship, level.gravitySources(), dt);
    const accel = { x: thrust.x + gravity.x, y: thrust.y + gravity.y };
    // On the platform bar the ship stands still until the player throttles:
    // without thrust the bar holds it against all gravity; with thrust it
    // behaves as ordinary ground (inward pull cancelled, friction damps).
    this.platformGroundAction.applySupport(ship, level.platform, accel, intents.thrust !== 0);
    // Same hold-the-ship-up treatment for safe touchdowns on any body, so a
    // landed ship rests instead of sinking and bouncing every frame.
    this.surfaceGroundAction.applySupport(ship, level, accel);

    const { position, velocity } = integrate(ship.position, ship.velocity, accel, dt);
    ship.position.set(position.x, position.y);
    ship.velocity.set(velocity.x, velocity.y);
    this.platformGroundAction.applyContact(ship, level.platform);
    this.surfaceGroundAction.applyContact(ship, level);
    this.platformGroundAction.applyFriction(ship, level.platform, dt, intents.thrust !== 0);
    this.surfaceGroundAction.applyFriction(ship, level, dt);

    // 3. Collisions.
    const events = this.collisionAction.detect(ship, level);

    // Departure tracking: once the ship is off the pad, a future landing counts
    // as a win — but respawning on the pad (after losing a life) never does.
    if (!events.onPlatform) {
      ship.hasLeftPlatform = true;
    }

    for (const treasure of events.collectedTreasures) {
      this.collectAction.apply(treasure);
      if (level.allTreasuresCollected()) {
        this.ui.setMessage('All treasures collected! Land on the platform to win.');
      } else {
        this.ui.setMessage(`Treasure collected! ${level.collectedCount}/${level.totalTreasures}`);
      }
    }

    for (const hit of events.bodyHits) {
      const result = this.damageAction.apply(ship, hit);
      if (result.outOfLives) {
        ship.mesh.visible = false;
        this.startExplosion(ship.position, () =>
          this.levelLost('The ship was destroyed.'),
        );
        return;
      }
      if (result.destroyed) {
        ship.mesh.visible = false;
        this.startExplosion(ship.position, () => {
          ship.resetToPlatform(level.platform);
          level.resetTreasures();
          this.ui.setMessage('Ship destroyed! Respawning — all treasures reset.');
        });
        return;
      }
      if (result.landed) {
        this.ui.setMessage('Gentle touchdown — no damage.');
      } else if (result.damage > 0) {
        this.ui.setMessage(`Impact! Hull -${Math.round(result.damage)}`);
      }
    }

    // 4. Out of bounds — drifting too far costs a life. Running out of lives
    //    loses the level (it cannot be won from that point on).
    if (isOutOfBounds(ship.position, level.worldRadius)) {
      if (ship.loseLife()) {
        this.levelLost('The ship drifted out of the star system.');
        return;
      }
      ship.resetToPlatform(level.platform);
      level.resetTreasures();
      this.ui.setMessage('Out of bounds! Respawning — all treasures reset.');
    }

    // 5. Win condition: all treasures + back on the platform. Celebrate with
    //    the 3→0 countdown first; the win screen follows when it finishes.
    //    Only from PLAYING — a running countdown must not restart itself.
    if (this.state === GameState.PLAYING && this.landAction.check(ship, level)) {
      this.startWinCountdown();
    }
  }

  /**
   * Start the destruction sequence: freeze the simulation and play the
   * explosion before `onExplosionDone` runs (respawn or level lost).
   */
  private startExplosion(
    position: Vector2,
    onExplosionDone: () => void,
  ): void {
    this.touchControls.setActive(false);
    this.explosion = new Explosion(position);
    this.sceneManager.addObject(this.explosion.group);
    this.pendingAfterExplosion = onExplosionDone;
  }

  /** Stop any running explosion and release its meshes. */
  private cancelExplosion(): void {
    if (!this.explosion) {
      return;
    }
    this.sceneManager.removeObject(this.explosion.group);
    this.explosion.dispose();
    this.explosion = null;
    this.pendingAfterExplosion = null;
    this.touchControls.setActive(false);
  }

  private hudStats(): HudStats {
    const level = this.level;
    const ship = this.ship;
    if (!level || !ship) {
      return {
        levelName: '',
        lives: 0,
        maxLives: GameConfig.SHIP_MAX_LIVES,
        hull: 0,
        maxHull: GameConfig.SHIP_MAX_HULL,
        speed: 0,
        collected: 0,
        total: 0,
        time: 0,
      };
    }
    return {
      levelName: level.name,
      lives: ship.lives,
      maxLives: GameConfig.SHIP_MAX_LIVES,
      hull: Math.max(0, Math.round(ship.hull)),
      maxHull: GameConfig.SHIP_MAX_HULL,
      speed: ship.velocity.length(),
      collected: level.collectedCount,
      total: level.totalTreasures,
      time: this.levelTime,
    };
  }

  /** Tear down the current level and free its meshes. */
  private clearLevel(): void {
    if (!this.level) {
      return;
    }
    this.sceneManager.setFollowTarget(null);
    this.sceneManager.clearWorld();
    this.level.dispose();
    this.starfield?.dispose();
    this.dangerZone?.dispose();
    this.ship?.dispose();
    this.level = null;
    this.ship = null;
    this.starfield = null;
    this.dangerZone = null;
  }
}
