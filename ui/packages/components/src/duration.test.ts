// SPDX-License-Identifier: MIT
import { describe, expect, it } from 'vitest';
import { bigFigure, chipColumns, stepDuration } from './duration';

describe('stepDuration', () => {
  it('steps by one step', () => {
    expect(stepDuration(600, 1, 60, 60, 3600)).toBe(660);
    expect(stepDuration(600, -1, 60, 60, 3600)).toBe(540);
  });

  it('stops at the limits', () => {
    expect(stepDuration(3600, 1, 60, 60, 3600)).toBe(3600);
    expect(stepDuration(60, -1, 60, 60, 3600)).toBe(60);
  });

  it('snaps a value that is off a step to the next step in that direction', () => {
    expect(stepDuration(90, 1, 60, 60, 3600)).toBe(120);
    expect(stepDuration(90, -1, 60, 60, 3600)).toBe(60);
  });

  it('never goes below the minimum or above the maximum from an off-step value', () => {
    expect(stepDuration(30, -1, 60, 60, 3600)).toBe(60);
    expect(stepDuration(3590, 1, 60, 60, 3600)).toBe(3600);
  });
});

describe('bigFigure', () => {
  it.each([
    [900, '15'],
    [60, '1'],
    [90, '1:30'],
    [605, '10:05'],
  ])('%d seconds reads %s', (sec, text) => {
    expect(bigFigure(sec)).toBe(text);
  });
});

describe('chipColumns', () => {
  it('puts everything on one row when it fits', () => {
    expect(chipColumns(7, 400)).toBe(7); // 7 x 44 + 6 x 8 = 356
    expect(chipColumns(7, 356)).toBe(7);
  });

  it('splits seven over two rows, four and three, when one row is too tight', () => {
    expect(chipColumns(7, 355)).toBe(4);
    expect(chipColumns(7, 288)).toBe(4); // a 320 px panel less its padding
  });

  it('uses three rows only when two will not fit', () => {
    expect(chipColumns(7, 150)).toBe(3);
  });

  it('never goes below one column, and copes with no chips', () => {
    expect(chipColumns(7, 10)).toBe(1);
    expect(chipColumns(0, 300)).toBe(1);
  });

  it('splits an even count evenly', () => {
    expect(chipColumns(6, 200)).toBe(3);
  });
});
