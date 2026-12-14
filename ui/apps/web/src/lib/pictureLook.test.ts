// SPDX-License-Identifier: MIT
import { describe, expect, it } from 'vitest';
import { LineWeight } from '@irrigation/api';
import { PictureLook, busyness, lookFor, resolveLook } from './pictureLook';

const SIZE = 16;
const picture = (pixel: (x: number, y: number) => number): Uint8ClampedArray => {
  const data = new Uint8ClampedArray(SIZE * SIZE * 4);
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const v = pixel(x, y);
      data.set([v, v, v, 255], (y * SIZE + x) * 4);
    }
  }
  return data;
};

describe('how busy a picture is', () => {
  it('is nothing for one flat colour', () => {
    expect(
      busyness(
        picture(() => 120),
        SIZE,
      ),
    ).toBe(0);
  });

  it('is high for a checkerboard of black and white', () => {
    expect(
      busyness(
        picture((x, y) => ((x + y) % 2 === 0 ? 0 : 255)),
        SIZE,
      ),
    ).toBeCloseTo(1, 6);
  });

  it('is small for a gentle slope, which is plain to the eye', () => {
    const score = busyness(
      picture((x) => x * 4),
      SIZE,
    );
    expect(score).toBeGreaterThan(0);
    expect(score).toBeLessThan(0.03);
  });

  it('is small for a plain picture with a few large shapes in it', () => {
    const score = busyness(
      picture((x, y) => (x > 5 && x < 11 && y > 5 && y < 11 ? 180 : 90)),
      SIZE,
    );
    expect(lookFor(score)).toBe(PictureLook.Light);
  });

  it('counts brightness, not colour', () => {
    const red = new Uint8ClampedArray(SIZE * SIZE * 4);
    for (let i = 0; i < SIZE * SIZE; i++) red.set([255, 0, 0, 255], i * 4);
    expect(busyness(red, SIZE)).toBe(0);
  });

  it('copes with a picture of one pixel', () => {
    expect(busyness(new Uint8ClampedArray([1, 2, 3, 255]), 1)).toBe(0);
  });
});

describe('the look for a score', () => {
  it('is light for a plain picture, strong for a busy one, and in the middle between', () => {
    expect(lookFor(0)).toBe(PictureLook.Light);
    expect(lookFor(0.034)).toBe(PictureLook.Light);
    expect(lookFor(0.035)).toBe(PictureLook.Medium);
    expect(lookFor(0.069)).toBe(PictureLook.Medium);
    expect(lookFor(0.07)).toBe(PictureLook.Strong);
    expect(lookFor(0.5)).toBe(PictureLook.Strong);
  });
});

describe('the look that is drawn', () => {
  it('follows the picture on Auto, or when nothing was chosen', () => {
    expect(resolveLook(LineWeight.Auto, PictureLook.Strong)).toBe(PictureLook.Strong);
    expect(resolveLook(undefined, PictureLook.Light)).toBe(PictureLook.Light);
  });

  it('is the one chosen, whatever the picture is like', () => {
    expect(resolveLook(LineWeight.Light, PictureLook.Strong)).toBe(PictureLook.Light);
    expect(resolveLook(LineWeight.Medium, PictureLook.Light)).toBe(PictureLook.Medium);
    expect(resolveLook(LineWeight.Strong, PictureLook.Light)).toBe(PictureLook.Strong);
  });
});
