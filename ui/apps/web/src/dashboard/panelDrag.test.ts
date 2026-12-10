// SPDX-License-Identifier: MIT
import { describe, expect, it } from 'vitest';
import { clamp, isTap, settlesOpen } from './panelDrag';

describe('settlesOpen', () => {
  it('opens when dragged past halfway, and closes when not', () => {
    expect(settlesOpen(101, 200, 101, 1000)).toBe(true);
    expect(settlesOpen(99, 200, 99, 1000)).toBe(false);
  });

  it('follows a quick flick up even if the panel is nearly closed', () => {
    expect(settlesOpen(40, 200, 40, 40)).toBe(true);
  });

  it('follows a quick flick down even if the panel is nearly open', () => {
    expect(settlesOpen(160, 200, -40, 40)).toBe(false);
  });

  it('ignores a short quick twitch', () => {
    expect(settlesOpen(10, 200, 10, 5)).toBe(false);
  });

  it('copes with zero elapsed time and with no content to show', () => {
    expect(settlesOpen(100, 200, 100, 0)).toBe(true);
    expect(settlesOpen(0, 0, 0, 100)).toBe(false);
  });
});

describe('isTap', () => {
  it('treats a tiny movement as a tap', () => {
    expect(isTap(0)).toBe(true);
    expect(isTap(-5)).toBe(true);
    expect(isTap(6)).toBe(false);
  });
});

describe('clamp', () => {
  it('keeps a value between its limits', () => {
    expect(clamp(-5, 0, 10)).toBe(0);
    expect(clamp(5, 0, 10)).toBe(5);
    expect(clamp(15, 0, 10)).toBe(10);
  });
});
