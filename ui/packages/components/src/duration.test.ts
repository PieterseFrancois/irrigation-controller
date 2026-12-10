// SPDX-License-Identifier: MIT
import { describe, expect, it } from 'vitest';
import { bigFigure, stepDuration } from './duration';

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
