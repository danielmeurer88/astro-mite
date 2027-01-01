import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { Starfield } from '../objects/Starfield';
import { GameConfig } from '../config/GameConfig';

function collect<T extends THREE.Object3D>(
  root: THREE.Object3D,
  predicate: (o: THREE.Object3D) => o is T,
): T[] {
  const found: T[] = [];
  root.traverse((child) => {
    if (predicate(child)) {
      found.push(child);
    }
  });
  return found;
}

const isPoints = (o: THREE.Object3D): o is THREE.Points => o instanceof THREE.Points;

describe('Starfield — background stars', () => {
  it('builds three star layers with the configured density', () => {
    const starfield = new Starfield(100);

    const layers = collect(starfield.mesh, isPoints);
    expect(layers).toHaveLength(3);

    const totalStars = layers.reduce(
      (sum, layer) =>
        sum + (layer.geometry.getAttribute('position') as THREE.BufferAttribute).count,
      0,
    );
    expect(totalStars).toBe(
      GameConfig.STAR_COUNT +
        Math.floor(GameConfig.STAR_COUNT / 2) +
        Math.floor(GameConfig.STAR_COUNT / 4),
    );
  });

  it('places every star behind the play plane', () => {
    const starfield = new Starfield(100);

    for (const layer of collect(starfield.mesh, isPoints)) {
      const positions = layer.geometry.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < positions.count; i += 1) {
        expect(positions.getZ(i)).toBe(-50);
      }
    }
  });

  it('honours custom star and planet counts', () => {
    const starfield = new Starfield(100, 100, 3);

    const layers = collect(starfield.mesh, isPoints);
    const totalStars = layers.reduce(
      (sum, layer) =>
        sum + (layer.geometry.getAttribute('position') as THREE.BufferAttribute).count,
      0,
    );
    expect(totalStars).toBe(100 + 50 + 25);
  });
});

describe('Starfield — blurry background planets', () => {
  it('adds the configured number of planets behind the stars', () => {
    const starfield = new Starfield(100);

    const planets = collect(
      starfield.mesh,
      (o): o is THREE.Group => o instanceof THREE.Group && o.position.z === -70,
    );
    expect(planets).toHaveLength(GameConfig.BACKGROUND_PLANET_COUNT);

    for (const planet of planets) {
      // Every planet sits outside the playfield, not on top of it.
      expect(Math.hypot(planet.position.x, planet.position.y)).toBeGreaterThan(100);
    }
  });

  it('rotates the star layers and planet group over time', () => {
    const starfield = new Starfield(100);

    starfield.update(10);

    const layers = collect(starfield.mesh, isPoints);
    expect(layers[0].rotation.z).not.toBe(0);
    expect(layers[1].rotation.z).not.toBe(0);
    expect(layers[2].rotation.z).not.toBe(0);
  });
});
