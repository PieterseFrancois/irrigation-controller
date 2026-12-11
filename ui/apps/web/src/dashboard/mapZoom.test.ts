// SPDX-License-Identifier: MIT
import { describe, expect, it } from 'vitest';
import {
  FIT,
  KEY_ZOOM,
  MAX_SCALE,
  clampView,
  isFit,
  keyAction,
  panBy,
  reveal,
  zoomAbout,
  type Frame,
} from './mapZoom';

// A 600 by 400 box with a square picture: it fits at 400 by 400, with 100 px empty each side.
const frame: Frame = { spaceWidth: 600, spaceHeight: 400, fitWidth: 400, fitHeight: 400 };

describe('clampView', () => {
  it('centres the picture while it fits, with margins either side', () => {
    expect(clampView(FIT, frame)).toEqual({ scale: 1, x: 100, y: 0 });
  });

  it('keeps the zoom within its limits', () => {
    expect(clampView({ scale: 9, x: 0, y: 0 }, frame).scale).toBe(MAX_SCALE);
    expect(clampView({ scale: 0.2, x: 0, y: 0 }, frame).scale).toBe(1);
  });

  it('fills the box once the picture is bigger than it, with no gap showing', () => {
    // At 2x the picture is 800 by 800: wider and taller than the box.
    const view = clampView({ scale: 2, x: 500, y: 500 }, frame);
    expect(view.x).toBe(0);
    expect(view.y).toBe(0);
    const far = clampView({ scale: 2, x: -5000, y: -5000 }, frame);
    expect(far.x).toBe(600 - 800);
    expect(far.y).toBe(400 - 800);
  });

  it('keeps a margin only on the axis where the picture is still smaller', () => {
    // At 1.25x the picture is 500 by 500: narrower than 600, taller than 400.
    const view = clampView({ scale: 1.25, x: 0, y: 0 }, frame);
    expect(view.x).toBe(50);
    expect(view.y).toBe(0);
  });
});

describe('zoomAbout', () => {
  it('keeps the spot under the pointer where it was', () => {
    const before = clampView({ scale: 2, x: -100, y: -100 }, frame);
    // The point of the picture under (300, 200) in the box:
    const u = (300 - before.x) / (frame.fitWidth * before.scale);
    const after = zoomAbout(before, frame, 1.5, 300, 200);
    const uAfter = (300 - after.x) / (frame.fitWidth * after.scale);
    expect(uAfter).toBeCloseTo(u);
  });

  it('stops at the largest zoom, and at fit', () => {
    let view = FIT;
    for (let i = 0; i < 20; i++) view = zoomAbout(view, frame, 2, 300, 200);
    expect(view.scale).toBe(MAX_SCALE);
    for (let i = 0; i < 20; i++) view = zoomAbout(view, frame, 0.5, 300, 200);
    expect(isFit(view)).toBe(true);
    expect(view).toEqual({ scale: 1, x: 100, y: 0 });
  });
});

describe('panBy', () => {
  it('does nothing while the picture fits', () => {
    expect(panBy(FIT, frame, 80, 80)).toEqual({ scale: 1, x: 100, y: 0 });
  });

  it('moves a zoomed picture, but never past its edges', () => {
    const zoomed = clampView({ scale: 2, x: 0, y: 0 }, frame);
    expect(panBy(zoomed, frame, -50, -30)).toMatchObject({ x: -50, y: -30 });
    expect(panBy(zoomed, frame, 999, 999)).toMatchObject({ x: 0, y: 0 });
  });
});

describe('reveal', () => {
  it('brings a spot that is out of sight into the box', () => {
    const zoomed = clampView({ scale: 2, x: 0, y: 0 }, frame);
    // A spot at x = 700 is past the right edge of the 600 wide box.
    const moved = reveal(zoomed, frame, 700, 200);
    expect(700 + moved.x - zoomed.x).toBeLessThanOrEqual(600 - 24);
  });

  it('leaves the view alone when the spot is already in sight', () => {
    const zoomed = clampView({ scale: 2, x: -100, y: -100 }, frame);
    expect(reveal(zoomed, frame, 300, 200)).toEqual(zoomed);
  });
});

describe('keyAction', () => {
  it('zooms with plus and minus, with or without shift', () => {
    expect(keyAction('+')).toEqual({ type: 'zoom', factor: KEY_ZOOM });
    expect(keyAction('=')).toEqual({ type: 'zoom', factor: KEY_ZOOM });
    expect(keyAction('-')).toEqual({ type: 'zoom', factor: 1 / KEY_ZOOM });
    expect(keyAction('_')).toEqual({ type: 'zoom', factor: 1 / KEY_ZOOM });
  });

  it('fits with 0, and pans with the arrows', () => {
    expect(keyAction('0')).toEqual({ type: 'fit' });
    expect(keyAction('ArrowLeft')).toEqual({ type: 'pan', x: -1, y: 0 });
    expect(keyAction('ArrowDown')).toEqual({ type: 'pan', x: 0, y: 1 });
  });

  it('ignores other keys, and leaves Ctrl, Alt and Command to the browser', () => {
    expect(keyAction('a')).toBeUndefined();
    expect(keyAction('Enter')).toBeUndefined();
    expect(keyAction('+', { ctrl: true })).toBeUndefined();
    expect(keyAction('-', { meta: true })).toBeUndefined();
    expect(keyAction('0', { alt: true })).toBeUndefined();
  });
});
