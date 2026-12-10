// SPDX-License-Identifier: MIT
import { describe, expect, it } from 'vitest';
import { shouldDismiss } from './sheetDrag';

describe('shouldDismiss', () => {
  it('closes after a slow drag past 30% of the height', () => {
    expect(shouldDismiss(301, 2000, 1000)).toBe(true);
    expect(shouldDismiss(299, 2000, 1000)).toBe(false);
  });

  it('closes after a quick flick even if short', () => {
    expect(shouldDismiss(60, 50, 1000)).toBe(true);
  });

  it('ignores a tiny quick movement, so a tap on the handle does not close it', () => {
    expect(shouldDismiss(10, 5, 1000)).toBe(false);
  });

  it('never closes when dragged up or not at all', () => {
    expect(shouldDismiss(-400, 100, 1000)).toBe(false);
    expect(shouldDismiss(0, 100, 1000)).toBe(false);
  });

  it('copes with a zero elapsed time', () => {
    expect(shouldDismiss(100, 0, 1000)).toBe(true);
  });
});
