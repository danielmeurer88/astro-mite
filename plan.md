# Astro-mite — Implementation Plan

Source spec: `game.md`. This document is the blueprint for building the game. It defines the
file layout, the purpose of every file, the class responsibilities, and the ordered steps to
realise the game.

---

## 1. Goals & Summary

**Astro-mite** is a 2D-plane space game rendered with Three.js. The player pilots a starship that
starts on a landing platform on a small planet. The ship is controlled with **S** (thrust forward)
and **A / D** (rotate left / right). Every planet and moon has its own gravity that pulls the ship
toward its center. The goal of a level is to **collect all treasures and land back on the platform**.
Touching anything that is not a treasure costs life and can destroy the ship; damage scales with
speed.

- Menu: **Start** and **Options**.
- **Start** → level select. Only level 1 is enabled at first; later levels unlock as you win them.
- Progress and options are persisted in **localStorage**.
- Content: 3 levels, each with a few planets and 1+ moons slowly orbiting the planet.
- Tech stack: **Node.js, HTML, TypeScript, Vite, Three.js**.
- Professional structure: code is split into **Objects** (world entities) and **Actions**
  (behaviors/verbs that operate on objects).

### Design decisions (to keep it playable and tractable)

- **Playfield is a 2D plane** (top-down "solar system" view). The ship moves/rotates in the X-Y
  plane; Three.js renders spheres/sprites positioned on that plane with a camera looking down -Z.
  This makes multi-body gravity, circular moon orbits, and collision math clean and fun, while still
  being a real Three.js 3D-rendered scene.
- **UI (menu, level select, options, HUD) is HTML/CSS overlay**, driven by TypeScript classes.
  Three.js owns only the game world. This keeps the 3D scene pure and the menus crisp.
- **Fixed-ish timestep** with `deltaTime` clamping so physics stays stable.

---

## 2. Tech Stack & Tooling

| Concern      | Choice                                   |
|--------------|------------------------------------------|
| Runtime/build| Node.js + Vite                            |
| Language     | TypeScript (strict)                       |
| Rendering    | Three.js                                  |
| UI           | HTML + CSS overlay (DOM)                  |
| Persistence  | `localStorage` via a SaveManager          |
| Lint/format  | ESLint + Prettier (professional hygiene)  |
| Testing      | Vitest (physics & save logic are pure)    |

---

## 3. Controls & Game Rules

- **S** — throttle forward (continuous thrust along ship's facing direction).
- **A** — rotate left. **D** — rotate right.
- Gravity from every celestial body pulls the ship toward that body's center.
- Treasure pickup: touching a treasure collects it (no damage).
- Collision with a planet/moon (or any non-treasure): lose life; **damage scales with speed**;
  ship can be destroyed when lives/HP run out.
- Win a level: collect **all** treasures **and** land back on the landing platform.
- Unlocking: winning level N unlocks level N+1 (persisted).

---

## 4. Architecture Overview

```
index.html + styles  ──►  main.ts (bootstrap)
                            │
                            ▼
                          Game (state machine + main loop)
                            │
        ┌───────────────────┼───────────────────────────┐
        ▼                   ▼                           ▼
   SceneManager        InputManager                 UI (DOM)
   (Three.js render)   (keyboard Actions)           Menu / LevelSelect / Options / HUD
        │
        ▼
   Level (container of Objects)
        │
   ┌────┴─────────────────────────────────────────┐
   ▼                                             ▼
 Objects (Ship, CelestialBody, Treasure,     Actions (Gravity, Orbit, Thrust, Rotate,
         LandingPlatform, Starfield)         Collision, Damage, Collect, Land)
        │
   SaveManager (localStorage)  +  GameConfig (tunables)
```

Two clean layers:
- **Objects** = nouns / entities that hold state and own a Three.js mesh.
- **Actions** = verbs / behaviors that mutate objects each frame or on events.

---

## 5. File Tree & Purpose

```
astro_mite/
├─ index.html                  # Entry HTML: canvas container + UI overlay root
├─ package.json                # deps (three, typescript, vite) & scripts (dev/build/test)
├─ tsconfig.json               # TS compiler options (strict, ESNext, bundler resolution)
├─ vite.config.ts              # Vite config (root, build outDir, dev server)
├─ .gitignore                  # ignore node_modules, dist, etc.
├─ .eslintrc.cjs / eslint.config.js   # lint rules (professional hygiene)
├─ .prettierrc                 # formatting config
├─ README.md                   # how to run/build, controls, project structure
├─ game.md                     # original spec (source of truth)
├─ plan.md                     # this plan
├─ public/
│  └─ (optional assets)        # star texture, fonts, audio (if added later)
└─ src/
   ├─ main.ts                  # Bootstrap: create Game, mount canvas + UI, start loop
   ├─ style.css                # Global styles + UI overlay styling (menus, HUD)
   │
   ├─ config/
   │  └─ GameConfig.ts         # Tunable constants: thrust, rotation speed, gravity
   │                           #   constant, damage curves, lives, planet/mass values
   │
   ├─ core/
   │  ├─ GameState.ts          # Enum/state-machine states: BOOT, MENU, LEVEL_SELECT,
   │  │                        #   OPTIONS, PLAYING, LEVEL_WON, LEVEL_LOST, PAUSED
   │  ├─ Game.ts               # Orchestrator: owns loop, current state, level lifecycle,
   │  │                        #   wires SceneManager/Input/UI/Save; decides transitions
   │  ├─ SceneManager.ts       # Three.js scene, ortho/persp camera, renderer, resize,
   │  │                        #   render(world) each frame; groups for bodies/ship/treasure
   │  ├─ InputManager.ts       # Keyboard state map (isDown) → produces Action intents
   │  ├─ Physics.ts            # Pure helpers: gravity accumulation, integrate, collisions,
   │  │                        #   closest-point/sphere overlap tests (unit-testable)
   │  ├─ SaveManager.ts        # Load/save localStorage: unlocked levels, best times, options
   │  └─ Loop.ts               # requestAnimationFrame loop with clamped deltaTime + FPS meter
   │
   ├─ objects/                 # ── OBJECTS layer (stateful entities) ──
   │  ├─ GameObject.ts         # Abstract base: position(Vector2/3), velocity, mesh, update()
   │  ├─ Ship.ts               # Player ship: facing, thrust, lives/HP, mesh, reset to platform
   │  ├─ CelestialBody.ts      # Planet OR moon: radius, mass, gravity strength, orbit params
   │  │                        #   (parent, distance, angularSpeed), mesh + glow
   │  ├─ Treasure.ts           # Collectible: position, radius, collected flag, spinning mesh
   │  ├─ LandingPlatform.ts    # Start/land zone: position, radius, isShipOnPlatform check
   │  ├─ Level.ts              # Container: bodies[], treasures[], platform, spawn, win check
   │  └─ Starfield.ts          # Decorative background points (parallax stars)
   │
   ├─ actions/                 # ── ACTIONS layer (verbs/behaviors) ──
   │  ├─ ThrustAction.ts       # Apply forward acceleration while S held
   │  ├─ RotateAction.ts       # Rotate ship left/right while A/D held
   │  ├─ GravityAction.ts      # Accumulate gravity from all bodies onto ship each frame
   │  ├─ OrbitAction.ts        # Advance orbiting moons/planets along their circular orbits
   │  ├─ CollisionAction.ts    # Detect ship↔body / ship↔treasure / ship↔platform overlaps
   │  ├─ DamageAction.ts       # Convert collision speed → damage; apply to lives/HP; destroy
   │  ├─ CollectAction.ts      # Mark touched treasure as collected; update HUD count
   │  └─ LandAction.ts         # When all treasures collected & on platform → trigger win
   │
   ├─ levels/
   │  ├─ LevelData.ts          # Shared data types (LevelDefinition) + factory to build Level
   │  ├─ Level1.ts             # Level 1 definition (planets, moons, treasures, platform)
   │  ├─ Level2.ts             # Level 2 definition
   │  ├─ Level3.ts             # Level 3 definition
   │  └─ LevelRegistry.ts      # Maps level number → definition; used by LevelSelect & Game
   │
   ├─ ui/                      # DOM overlay screens (HTML/CSS driven by TS)
   │  ├─ UIManager.ts          # Owns overlay root; show/hide screens; routing by GameState
   │  ├─ MenuScreen.ts         # Main menu: Start, Options
   │  ├─ LevelSelectScreen.ts  # Lists levels; disabled if locked; emits "start level N"
   │  ├─ OptionsScreen.ts      # Options (sound/difficulty placeholders); persists via Save
   │  └─ HudScreen.ts          # In-game HUD: lives, speed, treasures collected/total, messages
   │
   └─ __tests__/               # Vitest unit tests for pure logic
      ├─ physics.test.ts       # Gravity, collision, damage curves
      ├─ save.test.ts          # localStorage save/load round-trip (mocked)
      └─ level.test.ts         # Win-condition logic (all treasures + on platform)
```

---

## 6. Class Responsibilities

### Objects (entities)
- **GameObject** — base with `position`, `velocity`, `mesh`, `radius`, `update(dt)`.
- **Ship** — `facing` (radians), `thrusting`, `lives`, `maxLives`; `resetToPlatform(platform)`.
- **CelestialBody** — `kind` (planet|moon), `radius`, `mass`, `gravity`, and for moons
  `parent`, `orbitDistance`, `orbitAngle`, `orbitSpeed`; provides `position` each frame.
- **Treasure** — `position`, `collected`, spin animation; `radius` for pickup test.
- **LandingPlatform** — `position`, `radius`; `containsShip(ship)` for landing/win check.
- **Level** — holds `bodies[]`, `treasures[]`, `platform`, `spawnPoint`; `allTreasuresCollected()`.
- **Starfield** — decorative, non-interactive.

### Actions (behaviors)
- **ThrustAction** — `apply(ship, dt)` adds acceleration along facing when input is down.
- **RotateAction** — `apply(ship, dt)` changes facing from A/D input.
- **GravityAction** — `apply(ship, bodies, dt)` sums each body's pull toward its center.
- **OrbitAction** — `apply(bodies, dt)` advances each orbiting body around its parent.
- **CollisionAction** — returns collision events (body hit, treasure hit, platform hit).
- **DamageAction** — `apply(ship, impactSpeed)` → damage = f(speed); decrement lives; destroy at 0.
- **CollectAction** — `apply(treasure)` → set collected; notify HUD.
- **LandAction** — checks win condition; emits `LEVEL_WON` to Game.

### Core
- **Game** — state machine + wiring; owns the loop; transitions MENU→LEVEL_SELECT→PLAYING→
  WON/LOST; calls SaveManager on win.
- **SceneManager** — builds/updates Three.js scene & camera; `render(objects)`.
- **InputManager** — exposes `isDown(key)` and per-frame intents to actions.
- **Physics** — pure functions used by actions (gravity sum, integration, overlap, damage curve).
- **SaveManager** — `load()`, `save(state)`, `unlockLevel(n)`, `recordBestTime(level, t)`.
- **Loop** — RAF with clamped `dt`; drives `Game.update(dt)` then `SceneManager.render()`.

---

## 7. Data & Persistence

**localStorage key:** `astroMite`

```json
{
  "unlockedLevels": [1],
  "bestTimes": { "1": 42.3 },
  "options": { "sound": true, "difficulty": "normal" }
}
```

- On boot, `SaveManager.load()` seeds `unlockedLevels = [1]` if absent.
- On level win, `unlockLevel(n+1)` + `recordBestTime` and persist.
- Options screen reads/writes `options` and persists immediately.

---

## 8. Physics Model

- **Gravity (per body):** `dir = (body.pos - ship.pos).normalize()`,
  `pull = G * body.gravity / max(dist², minDist²)`; sum all pulls into `accel`.
- **Integration:** `ship.vel += accel*dt`, `ship.pos += ship.vel*dt` (semi-implicit Euler).
- **Thrust:** while S held, `accel += facingVector * thrustPower`.
- **Damage curve:** `damage = base + k * impactSpeed` (clamped). High speed ⇒ big damage/destroy.
- **Collision test:** sphere overlap `dist(ship, body) < ship.radius + body.radius`.
- **Stability:** clamp `dt` (e.g. ≤ 1/30 s) and use a small fixed sub-step if needed.

---

## 9. Level Design (3 levels)

Each level = a home planet with the platform + treasures, plus other planets and moons orbiting.
- **Level 1** — gentle: 1 planet + 1 slow moon; 3 treasures spread nearby; forgiving gravity.
- **Level 2** — 2 planets + 2 moons; 4–5 treasures; moderate orbit speeds; tighter gaps.
- **Level 3** — 3 planets + 3 moons (faster); 6 treasures; stronger multi-body gravity tug-of-war.

Definitions live in `src/levels/Level1..3.ts` as data; `LevelRegistry` maps `1|2|3 → definition`.

---

## 10. Implementation Steps (ordered)

**Phase 0 — Scaffold**
1. `npm init`; add `three`, `typescript`, `vite`, `vitest`, ESLint/Prettier.
2. Create `index.html`, `src/main.ts`, `src/style.css`, `tsconfig.json`, `vite.config.ts`.
3. Verify `npm run dev` shows an empty canvas.

**Phase 1 — Core plumbing**
4. Implement `Loop`, `GameState`, `Game` skeleton, `SceneManager` (scene/camera/renderer/resize).
5. Implement `InputManager` (key down map) and `GameConfig`.
6. Confirm a blank playfield renders and input is captured.

**Phase 2 — Objects layer**
7. `GameObject`, `Ship`, `CelestialBody`, `Treasure`, `LandingPlatform`, `Level`, `Starfield`.
8. `SceneManager` renders a level's objects (static first pass).

**Phase 3 — Actions layer (gameplay)**
9. `RotateAction`, `ThrustAction` → ship flies and turns.
10. `GravityAction` → ship is pulled toward bodies.
11. `OrbitAction` → moons/planets orbit their parents.
12. `CollectAction` + `CollisionAction` + `DamageAction` → pickups, hits, speed-based damage,
    ship destruction.
13. `LandAction` → win when all treasures collected and back on platform.

**Phase 4 — Levels & progression**
14. Author `Level1/2/3` data + `LevelRegistry`; wire `Game` to start a chosen level.
15. `SaveManager` + unlock logic; persist best times.

**Phase 5 — UI**
16. `UIManager`, `MenuScreen`, `LevelSelectScreen` (disabled locked levels), `OptionsScreen`,
    `HudScreen` (lives, speed, treasure count, win/lose messages).
17. Connect UI events → `Game` state transitions.

**Phase 6 — Polish & quality**
18. Tuning via `GameConfig`; camera follow/zoom; starfield; win/lose screens.
19. Unit tests (`physics`, `save`, `level`); ESLint/Prettier clean; `npm run build` passes.
20. `README.md` with run/build instructions and controls.

---

## 11. Acceptance Criteria

- Menu shows **Start** and **Options**; Start opens a level list where only unlocked levels are
  selectable.
- Ship starts on the platform; **S** thrusts, **A/D** rotate; gravity pulls toward bodies.
- Moons visibly orbit their planet slowly.
- Touching a treasure collects it; touching a body costs life with **speed-scaled damage** and can
  destroy the ship.
- Collecting all treasures **and** landing on the platform wins the level and unlocks the next.
- Progress/options persist across reloads via localStorage.
- 3 playable levels exist.
- Project builds with Vite, type-checks with TypeScript, passes tests, and is lint-clean.

---

## 12. Future / Nice-to-haves (not required)

- Fuel limit, checkpoints, sound + music, parallax nebula, screen shake on impact,
  mobile/touch controls, additional levels beyond 3, difficulty settings that tune `GameConfig`.