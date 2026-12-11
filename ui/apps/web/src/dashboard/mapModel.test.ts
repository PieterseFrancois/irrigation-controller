// SPDX-License-Identifier: MIT
import { describe, expect, it } from 'vitest';
import { AllowedWater, type MapPoint, type Zone } from '@irrigation/api';
import {
  LabelDetail,
  ZoneLine,
  boundsOf,
  fitInside,
  hitBox,
  labelDetail,
  labelPoint,
  polygonPath,
  zoneLine,
} from './mapModel';

const zone = (allowedWater: AllowedWater): Zone => ({
  id: 1,
  output: 3,
  name: 'Front lawn',
  allowedWater,
  rev: 1,
});

const square: MapPoint[] = [
  { x: 0.2, y: 0.2 },
  { x: 0.6, y: 0.2 },
  { x: 0.6, y: 0.6 },
  { x: 0.2, y: 0.6 },
];

describe('zoneLine', () => {
  it.each([
    [AllowedWater.Either, true, ZoneLine.Solid],
    [AllowedWater.FirstSourceOnly, true, ZoneLine.Dashed],
    [AllowedWater.SecondSourceOnly, true, ZoneLine.Dashed],
    [AllowedWater.FirstSourceOnly, false, ZoneLine.Solid],
  ])('%s with dual source %s is %s', (water, dual, line) => {
    expect(zoneLine(zone(water), dual)).toBe(line);
  });
});

describe('boundsOf and labelPoint', () => {
  it('boxes the points', () => {
    const box = boundsOf(square);
    expect(box.x).toBeCloseTo(0.2);
    expect(box.y).toBeCloseTo(0.2);
    expect(box.width).toBeCloseTo(0.4);
    expect(box.height).toBeCloseTo(0.4);
  });

  it('puts the label in the middle of a square', () => {
    const p = labelPoint(square);
    expect(p.x).toBeCloseTo(0.4);
    expect(p.y).toBeCloseTo(0.4);
  });

  it('keeps an L shape label inside the shape, not in the empty corner', () => {
    const l: MapPoint[] = [
      { x: 0, y: 0 },
      { x: 0.2, y: 0 },
      { x: 0.2, y: 0.8 },
      { x: 1, y: 0.8 },
      { x: 1, y: 1 },
      { x: 0, y: 1 },
    ];
    const p = labelPoint(l);
    // The middle of the box is (0.5, 0.5), which is outside the L. The area centre is not.
    const inside = (p.x >= 0 && p.x <= 0.2 && p.y <= 0.8) || p.y >= 0.8;
    expect(inside).toBe(true);
    expect(p).not.toEqual({ x: 0.5, y: 0.5 });
  });

  it('falls back to the box middle for a flat shape', () => {
    const line: MapPoint[] = [
      { x: 0.1, y: 0.5 },
      { x: 0.5, y: 0.5 },
      { x: 0.9, y: 0.5 },
    ];
    expect(labelPoint(line)).toEqual({ x: 0.5, y: 0.5 });
  });
});

describe('labelDetail', () => {
  it('shows everything in a big shape, the number in a small one, nothing in a tiny one', () => {
    const at = (w: number, h: number) => ({ x: 0, y: 0, width: w, height: h });
    expect(labelDetail(at(0.3, 0.3), 400, 300)).toBe(LabelDetail.Full);
    expect(labelDetail(at(0.1, 0.1), 400, 300)).toBe(LabelDetail.Number);
    expect(labelDetail(at(0.03, 0.03), 400, 300)).toBe(LabelDetail.None);
  });
});

describe('hitBox', () => {
  it('leaves a big shape alone', () => {
    const box = { x: 0.1, y: 0.1, width: 0.5, height: 0.5 };
    const hit = hitBox(box, { x: 0.35, y: 0.35 }, 400, 300);
    expect(hit.x).toBeCloseTo(0.1);
    expect(hit.y).toBeCloseTo(0.1);
    expect(hit.width).toBeCloseTo(0.5);
    expect(hit.height).toBeCloseTo(0.5);
  });

  it('grows a small shape to 44 px each way around its label', () => {
    const box = { x: 0.4, y: 0.4, width: 0.02, height: 0.02 };
    const hit = hitBox(box, { x: 0.41, y: 0.41 }, 400, 300);
    expect(hit.width * 400).toBeCloseTo(44);
    expect(hit.height * 300).toBeCloseTo(44);
  });

  it('keeps the grown area inside the map', () => {
    const box = { x: 0, y: 0, width: 0.01, height: 0.01 };
    const hit = hitBox(box, { x: 0.005, y: 0.005 }, 400, 300);
    expect(hit.x).toBe(0);
    expect(hit.y).toBe(0);
  });
});

describe('polygonPath', () => {
  it('scales the points to the map and closes the path', () => {
    expect(polygonPath(square, 400, 300)).toBe('M80 60 L240 60 L240 180 L80 180 Z');
  });
});

describe('fitInside', () => {
  it('fills the width when the space is tall', () => {
    expect(fitInside(400, 900, 4 / 3)).toEqual({ width: 400, height: 300 });
  });

  it('fills the height when the space is wide', () => {
    const fit = fitInside(900, 300, 4 / 3);
    expect(fit.width).toBeCloseTo(400);
    expect(fit.height).toBeCloseTo(300);
  });

  it('is empty when there is no space', () => {
    expect(fitInside(0, 300, 1)).toEqual({ width: 0, height: 0 });
  });
});
