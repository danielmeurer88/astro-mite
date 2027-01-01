import { describe, it, expect } from 'vitest';
import { createBodyTexture } from '../objects/bodyTextures';

describe('Procedural body textures', () => {
  it('produces an opaque RGBA equirectangular image', () => {
    const texture = createBodyTexture('planet', 0x4f83cc, 1234);
    expect(texture.image.width).toBe(256);
    expect(texture.image.height).toBe(128);

    const data = texture.image.data as Uint8Array;
    expect(data.length).toBe(256 * 128 * 4);
    for (let i = 3; i < data.length; i += 4) {
      expect(data[i]).toBe(255); // fully opaque everywhere
    }
  });

  it('is deterministic for the same kind, color and seed', () => {
    const a = createBodyTexture('moon', 0xbfc9d9, 777);
    const b = createBodyTexture('moon', 0xbfc9d9, 777);
    expect(a.image.data).toEqual(b.image.data);
  });

  it('varies with the seed (different bodies get different surfaces)', () => {
    const a = createBodyTexture('planet', 0x4f83cc, 1);
    const b = createBodyTexture('planet', 0x4f83cc, 2);
    expect(a.image.data).not.toEqual(b.image.data);
  });

  it('has visible surface variation, not a flat color', () => {
    const texture = createBodyTexture('planet', 0x4f83cc, 99);
    const data = texture.image.data as Uint8Array;

    let min = 255;
    let max = 0;
    for (let i = 0; i < data.length; i += 4) {
      const red = data[i];
      if (red < min) {
        min = red;
      }
      if (red > max) {
        max = red;
      }
    }
    expect(max - min).toBeGreaterThan(20); // real terrain contrast
  });

  it('wraps seamlessly on the horizontal axis', () => {
    const texture = createBodyTexture('planet', 0x4f83cc, 55);
    const data = texture.image.data as Uint8Array;
    const width = texture.image.width;

    // Compare the first and last columns: adjacent (wrapped) pixels should be
    // much closer than random pixels are.
    let seamDiff = 0;
    let randomDiff = 0;
    for (let py = 0; py < texture.image.height; py += 1) {
      const seam = py * width * 4;
      const last = (py * width + width - 1) * 4;
      seamDiff += Math.abs(data[seam] - data[last]);
      randomDiff += Math.abs(data[seam] - data[(py * width + (width >> 1)) * 4]);
    }
    expect(seamDiff).toBeLessThan(randomDiff);
  });
});
