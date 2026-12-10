// SPDX-License-Identifier: MIT
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createHold } from './hold';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

function setup(durationMs = 3000) {
  const progress: number[] = [];
  const onComplete = vi.fn();
  const hold = createHold({
    durationMs,
    onProgress: (f) => progress.push(f),
    onComplete,
    now: () => Date.now(),
  });
  return { hold, progress, onComplete };
}

describe('hold', () => {
  it('completes once after the full time', () => {
    const { hold, onComplete } = setup();
    hold.start();
    vi.advanceTimersByTime(2999);
    expect(onComplete).not.toHaveBeenCalled();
    expect(hold.holding).toBe(true);
    vi.advanceTimersByTime(20);
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(hold.holding).toBe(false);
    vi.advanceTimersByTime(10_000);
    expect(onComplete).toHaveBeenCalledTimes(1);
  });

  it('cancels when let go early, and resets the progress', () => {
    const { hold, progress, onComplete } = setup();
    hold.start();
    vi.advanceTimersByTime(1500);
    expect(progress.at(-1)).toBeGreaterThan(0.4);
    hold.cancel();
    expect(progress.at(-1)).toBe(0);
    vi.advanceTimersByTime(10_000);
    expect(onComplete).not.toHaveBeenCalled();
    expect(hold.holding).toBe(false);
  });

  it('starts again from nothing after a cancel', () => {
    const { hold, onComplete } = setup();
    hold.start();
    vi.advanceTimersByTime(2500);
    hold.cancel();
    hold.start();
    vi.advanceTimersByTime(2500);
    expect(onComplete).not.toHaveBeenCalled();
    vi.advanceTimersByTime(600);
    expect(onComplete).toHaveBeenCalledTimes(1);
  });

  it('ignores a second start while holding, so key repeat cannot shorten the hold', () => {
    const { hold, onComplete } = setup();
    hold.start();
    vi.advanceTimersByTime(2000);
    hold.start();
    vi.advanceTimersByTime(1100);
    expect(onComplete).toHaveBeenCalledTimes(1);
  });

  it('reports rising progress between 0 and 1', () => {
    const { hold, progress } = setup();
    hold.start();
    vi.advanceTimersByTime(2000);
    const rising = progress.slice(1);
    expect(Math.max(...rising)).toBeLessThanOrEqual(1);
    expect(progress.at(-1)).toBeCloseTo(2 / 3, 1);
  });

  it('does nothing when cancelled while idle', () => {
    const { hold, progress } = setup();
    hold.cancel();
    expect(progress).toEqual([]);
  });
});
