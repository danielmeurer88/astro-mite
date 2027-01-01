import * as THREE from 'three';
import type { BodyKind } from './CelestialBody';

/**
 * Procedural surface textures for planets and moons.
 *
 * Generates an equirectangular RGBA image (power-of-two, so mipmaps work) from
 * seeded value-noise fBm — no external assets, no DOM (pure JS, testable in
 * Node). The horizontal axis wraps seamlessly; the texture doubles as a bump
 * map for cheap surface relief under the scene's directional lights.
 */

const TEX_WIDTH = 256;
const TEX_HEIGHT = 128;

/** Integer hash → [0, 1). Deterministic for (ix, iy, seed). */
function hash2(ix: number, iy: number, seed: number): number {
  let h = Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(seed, 69069);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/**
 * Smoothstep-interpolated value noise. The x axis wraps every `wrapX` lattice
 * cells so equirectangular textures have no seam.
 */
function valueNoise(x: number, y: number, wrapX: number, seed: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);

  const x0 = ((ix % wrapX) + wrapX) % wrapX;
  const x1 = (((ix + 1) % wrapX) + wrapX) % wrapX;

  const n00 = hash2(x0, iy, seed);
  const n10 = hash2(x1, iy, seed);
  const n01 = hash2(x0, iy + 1, seed);
  const n11 = hash2(x1, iy + 1, seed);

  const top = n00 + (n10 - n00) * sx;
  const bottom = n01 + (n11 - n01) * sx;
  return top + (bottom - top) * sy;
}

/** Fractal brownian motion of `octaves` value-noise layers, normalized to [0, 1]. */
function fbm(u: number, v: number, baseFreq: number, octaves: number, seed: number): number {
  let sum = 0;
  let amplitude = 1;
  let total = 0;
  let freq = baseFreq;
  for (let octave = 0; octave < octaves; octave += 1) {
    // v is scaled by half: the image is 2:1, keeping noise cells roughly square.
    sum += amplitude * valueNoise(u * freq, v * freq * 0.5, freq, seed + octave * 101);
    total += amplitude;
    amplitude *= 0.5;
    freq *= 2;
  }
  return sum / total;
}

function clamp255(value: number): number {
  if (value < 0) {
    return 0;
  }
  if (value > 255) {
    return 255;
  }
  return Math.round(value);
}

/**
 * Build the surface texture for a body. `seed` selects the noise pattern — pass
 * a different seed per body so no two share a surface.
 */
export function createBodyTexture(kind: BodyKind, color: number, seed: number): THREE.DataTexture {
  const data = new Uint8Array(TEX_WIDTH * TEX_HEIGHT * 4);

  let baseR = (color >> 16) & 255;
  let baseG = (color >> 8) & 255;
  let baseB = color & 255;

  if (kind === 'moon') {
    // Desaturate moons toward grey rock.
    const grey = 0.3 * baseR + 0.59 * baseG + 0.11 * baseB;
    baseR = Math.round(baseR + (grey - baseR) * 0.6);
    baseG = Math.round(baseG + (grey - baseG) * 0.6);
    baseB = Math.round(baseB + (grey - baseB) * 0.6);
  }

  for (let py = 0; py < TEX_HEIGHT; py += 1) {
    const v = py / (TEX_HEIGHT - 1);
    for (let px = 0; px < TEX_WIDTH; px += 1) {
      const u = px / TEX_WIDTH;

      const terrain = fbm(u, v, 4, 4, seed); // large-scale continents
      const grain = fbm(u, v, 16, 2, seed + 101); // fine surface grain
      const basin = fbm(u, v, 3, 2, seed + 37); // dark maria / lowlands

      let shade = 0.62 + 0.62 * terrain;
      shade *= 0.9 + 0.2 * grain;
      if (basin > 0.6) {
        shade *= 0.72; // dark basins read as seas / impact lowlands
      }

      if (kind === 'moon') {
        // Crater-ish spots: dark floors ringed by brighter rims.
        const spot = valueNoise(u * 36, v * 18, 36, seed + 71);
        if (spot > 0.76) {
          shade *= 0.5;
        } else if (spot > 0.7) {
          shade *= 1.18;
        }
      }

      const index = (py * TEX_WIDTH + px) * 4;
      if (kind === 'earth') {
        // Earth-like: blue seas below the terrain line, green/brown land
        // above it, white polar caps toward the poles.
        const sea = 0.45;
        let r: number;
        let g: number;
        let b: number;
        if (terrain < sea) {
          const depth = terrain / sea; // 0 deep ocean → 1 shoreline
          r = 18 + 70 * depth;
          g = 70 + 90 * depth;
          b = 170 + 60 * depth;
        } else {
          const height = (terrain - sea) / (1 - sea);
          r = 52 + 95 * height;
          g = 120 - 45 * height;
          b = 48 + 20 * height;
        }
        const polar = Math.min(v / 0.08, (1 - v) / 0.08, 1); // 1 at the poles
        const ice = THREE.MathUtils.clamp(polar, 0, 1);
        r += (242 - r) * ice;
        g += (246 - g) * ice;
        b += (250 - b) * ice;
        const variation = 0.92 + 0.16 * grain;
        data[index] = clamp255(r * variation);
        data[index + 1] = clamp255(g * variation);
        data[index + 2] = clamp255(b * variation);
        data[index + 3] = 255;
        continue;
      }
      // Subtle per-channel drift so surfaces are not perfectly monochrome.
      data[index] = clamp255(baseR * shade * (0.92 + 0.16 * grain));
      data[index + 1] = clamp255(baseG * shade * (1.04 - 0.08 * grain));
      data[index + 2] = clamp255(baseB * shade * (0.94 + 0.12 * (1 - grain)));
      data[index + 3] = 255;
    }
  }

  const texture = new THREE.DataTexture(data, TEX_WIDTH, TEX_HEIGHT);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}
