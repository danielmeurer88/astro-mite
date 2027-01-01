# Astro-mite

A 2D-plane space game rendered with **Three.js**. You pilot a starship that starts on a landing
platform on a small planet. Every planet and moon pulls you toward its center with its own gravity.
Collect all the treasures in a level and land back on the platform to win — but touch anything that
is not a treasure and you lose hull/lives, with damage scaling with your speed.

## Tech stack

- **Node.js + Vite** (runtime/build)
- **TypeScript** (strict)
- **Three.js** (rendering — top-down orthographic view of the X-Y plane)
- **HTML/CSS overlay** for all UI (menus, level select, options, HUD)
- **localStorage** for progress and options
- **Vitest** for unit tests, **ESLint + Prettier** for hygiene

## Getting started

```bash
npm install
npm run dev        # start the dev server (http://localhost:5173)
```

Other scripts:

```bash
npm run build      # type-check + production build to dist/
npm run preview    # serve the production build
npm test           # run the Vitest unit tests
npm run lint       # ESLint
npm run format     # Prettier (write)
```

## Controls

| Key       | Action                                                                                                     |
| --------- | ---------------------------------------------------------------------------------------------------------- |
| **W**     | Throttle forward (thrust)                                                                                  |
| **S**     | Negative thrust (reverse, against the facing)                                                              |
| **A**     | Rotate left                                                                                                |
| **D**     | Rotate right                                                                                               |
| **Esc/P** | Pause / resume                                                                                             |
| **R**     | Manual reset: ship back on the platform (speed 0, full hull and lives), treasures and level timer restored |

Arrow keys also work for thrust and rotation.

## Game rules

- The ship starts **on the landing platform** of the home planet. Sitting on the pad (without
  thrusting) holds the ship in place; thrusting lifts off.
- **Gravity** from every planet and moon pulls the ship toward that body's center.
- **Treasures** are collected on touch (no damage).
- **Collisions** with planets/moons cost hull; damage scales with impact speed. When the hull
  breaks you lose a life and respawn on the platform; losing all lives ends the level.
- Drifting too far out of the star system costs a life.
- **Win**: collect _all_ treasures and land back on the platform. Winning unlocks the next level.
- Progress (unlocked levels, best times) and options persist in `localStorage` under the key
  `astroMite`.

## Levels

1. **Cradle Run** — 1 planet, 1 slow moon, 3 treasures. Gentle gravity.
2. **Twin Lights** — 2 planets, 2 moons, 4 treasures. Moderate orbit speeds.
3. **Maelstrom** — 3 planets, 3 faster moons, 6 treasures. Multi-body gravity tug-of-war.

Level data lives in `src/levels/` as plain data; add a new file + registry entry to add a level.

## Project structure

```
src/
├─ main.ts               # bootstrap: SaveManager + Game, mount, start loop
├─ style.css             # global + UI overlay styling
├─ config/GameConfig.ts  # all tunables (thrust, gravity, damage curves, lives)
├─ core/                 # Game (state machine), Loop, SceneManager (Three.js),
│                        # InputManager, Physics (pure helpers), SaveManager, GameState
├─ objects/              # OBJECTS layer: Ship, CelestialBody, Treasure,
│                        # LandingPlatform, Level, Starfield, GameObject base
├─ actions/              # ACTIONS layer (verbs): Thrust, Rotate, Gravity, Orbit,
│                        # Collision, Damage, Collect, Land
├─ levels/               # LevelDefinition types + factory, Level1-3 data, LevelRegistry
├─ ui/                   # DOM overlay: UIManager, Menu, LevelSelect, Options, HUD
└─ __tests__/            # Vitest: physics, save, level/win-condition tests
```

The code is split into **Objects** (nouns/entities that own state + meshes) and **Actions**
(verbs/behaviors that mutate objects each frame or on events), with the `Game` orchestrator wiring
the scene, input, UI, save data and the state machine together.
