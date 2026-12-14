// SPDX-License-Identifier: MIT
import { describe, expect, it } from 'vitest';
import { dropIndex, moveKey, movedTooFar, shiftFor } from './reorder';

describe('moveKey', () => {
  it('moves a key down and up', () => {
    expect(moveKey(['a', 'b', 'c'], 0, 2)).toEqual(['b', 'c', 'a']);
    expect(moveKey(['a', 'b', 'c'], 2, 0)).toEqual(['c', 'a', 'b']);
  });

  it('leaves the list alone for no move or a bad index', () => {
    const keys = ['a', 'b', 'c'];
    expect(moveKey(keys, 1, 1)).toBe(keys);
    expect(moveKey(keys, 5, 0)).toBe(keys);
  });

  it('keeps the target within the list', () => {
    expect(moveKey(['a', 'b', 'c'], 0, 99)).toEqual(['b', 'c', 'a']);
    expect(moveKey(['a', 'b', 'c'], 2, -4)).toEqual(['c', 'a', 'b']);
  });

  it('works with number keys', () => {
    expect(moveKey([10, 20, 30], 1, 0)).toEqual([20, 10, 30]);
  });
});

describe('dropIndex', () => {
  // Three rows of 50 px: centres 25, 75, 125. Dragging the first, the others are at 75 and 125.
  it('counts the rows the dragged row has passed', () => {
    expect(dropIndex(25, [75, 125])).toBe(0);
    expect(dropIndex(76, [75, 125])).toBe(1);
    expect(dropIndex(200, [75, 125])).toBe(2);
  });
});

describe('shiftFor', () => {
  it('slides the rows between the start and the drop out of the way', () => {
    // Dragging row 0 down to position 2: rows 1 and 2 move up.
    expect(shiftFor(1, 0, 2, 50)).toBe(-50);
    expect(shiftFor(2, 0, 2, 50)).toBe(-50);
    expect(shiftFor(3, 0, 2, 50)).toBe(0);
    // Dragging row 3 up to position 1: rows 1 and 2 move down.
    expect(shiftFor(1, 3, 1, 50)).toBe(50);
    expect(shiftFor(2, 3, 1, 50)).toBe(50);
    expect(shiftFor(0, 3, 1, 50)).toBe(0);
  });

  it('moves nothing when the row has not changed place', () => {
    expect(shiftFor(1, 2, 2, 50)).toBe(0);
  });
});

describe('movedTooFar', () => {
  it('allows a little finger wobble but not a scroll', () => {
    expect(movedTooFar(3, 3)).toBe(false);
    expect(movedTooFar(0, 12)).toBe(true);
  });
});
