// SPDX-License-Identifier: MIT
import { describe, expect, it } from 'vitest';
import {
  clampIndex,
  indexAfterKey,
  indexFromScroll,
  opacityForDistance,
  scrollForIndex,
} from './wheel';

describe('indexFromScroll', () => {
  it('rounds to the nearest row, and stays inside the list', () => {
    expect(indexFromScroll(0, 48, 10)).toBe(0);
    expect(indexFromScroll(70, 48, 10)).toBe(1);
    expect(indexFromScroll(73, 48, 10)).toBe(2);
    expect(indexFromScroll(-30, 48, 10)).toBe(0);
    expect(indexFromScroll(9999, 48, 10)).toBe(9);
  });

  it('round trips with scrollForIndex', () => {
    for (let i = 0; i < 10; i++) expect(indexFromScroll(scrollForIndex(i, 48), 48, 10)).toBe(i);
  });
});

describe('opacityForDistance', () => {
  it('is full in the middle and fades the further a row is, the same above and below', () => {
    expect(opacityForDistance(0)).toBe(1);
    expect(opacityForDistance(1)).toBeLessThan(1);
    expect(opacityForDistance(2)).toBeLessThan(opacityForDistance(1));
    expect(opacityForDistance(3)).toBeLessThan(opacityForDistance(2));
    expect(opacityForDistance(-2)).toBe(opacityForDistance(2));
  });

  it('never fades away completely, so a far row can still be seen and tapped', () => {
    expect(opacityForDistance(40)).toBeGreaterThan(0);
  });
});

describe('clampIndex', () => {
  it('copes with an empty list', () => {
    expect(clampIndex(3, 0)).toBe(0);
  });
});

describe('indexAfterKey', () => {
  it('moves by one, by a page, and to the ends, never leaving the list', () => {
    expect(indexAfterKey('ArrowDown', 2, 10)).toBe(3);
    expect(indexAfterKey('ArrowUp', 0, 10)).toBe(0);
    expect(indexAfterKey('PageDown', 7, 10)).toBe(9);
    expect(indexAfterKey('PageUp', 2, 10)).toBe(0);
    expect(indexAfterKey('Home', 5, 10)).toBe(0);
    expect(indexAfterKey('End', 5, 10)).toBe(9);
  });

  it('ignores other keys', () => {
    expect(indexAfterKey('a', 2, 10)).toBeUndefined();
  });
});
