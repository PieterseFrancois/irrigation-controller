// SPDX-License-Identifier: MIT
import { describe, expect, it } from 'vitest';
import { clampIndex, indexAfterKey, indexFromScroll, scrollForIndex } from './wheel';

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
