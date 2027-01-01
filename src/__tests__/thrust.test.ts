import { describe, it, expect } from 'vitest';
import { Ship } from '../objects/Ship';
import { ThrustAction } from '../actions/ThrustAction';
import type { InputIntents } from '../core/InputManager';
import { GameConfig } from '../config/GameConfig';

function intents(thrust: -1 | 0 | 1): InputIntents {
  return {
    thrust,
    rotateLeft: false,
    rotateRight: false,
    pausePressed: false,
    resetPressed: false,
    zoomLevel: null,
  };
}

describe('ThrustAction — W forward, S negative', () => {
  it('thrusts along the facing at full power on forward', () => {
    const ship = new Ship();
    ship.facing = 0; // facing +X
    const accel = new ThrustAction().apply(ship, 1 / 60, intents(1));
    expect(accel).toEqual({ x: GameConfig.SHIP_THRUST, y: 0 });
    expect(ship.thrusting).toBe(true);
  });

  it('thrusts against the facing on negative (S)', () => {
    const ship = new Ship();
    ship.facing = 0; // facing +X, reverse pushes −X
    const accel = new ThrustAction().apply(ship, 1 / 60, intents(-1));
    expect(accel.x).toBeCloseTo(-GameConfig.SHIP_THRUST);
    expect(accel.y).toBeCloseTo(0);
    expect(ship.thrusting).toBe(true);
  });

  it('applies no acceleration when idle', () => {
    const ship = new Ship();
    const accel = new ThrustAction().apply(ship, 1 / 60, intents(0));
    expect(accel).toEqual({ x: 0, y: 0 });
    expect(ship.thrusting).toBe(false);
  });
});
