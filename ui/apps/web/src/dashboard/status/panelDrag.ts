// SPDX-License-Identifier: MIT

/** A quick flick decides on its own: pixels per millisecond, and at least this far. */
const FLICK_SPEED = 0.6;
const FLICK_MIN_DISTANCE = 30;

/**
 * When a drag on the status panel's handle ends, should the panel settle open or closed?
 * `movedUpPx` is how far the finger moved up (negative for down). A flick goes the way it was
 * flicked. Otherwise the panel settles to whichever end it is nearer to.
 */
export function settlesOpen(
  heightPx: number,
  fullHeightPx: number,
  movedUpPx: number,
  elapsedMs: number,
): boolean {
  const distance = Math.abs(movedUpPx);
  const speed = distance / Math.max(elapsedMs, 1);
  if (speed > FLICK_SPEED && distance > FLICK_MIN_DISTANCE) return movedUpPx > 0;
  return heightPx > fullHeightPx / 2;
}

/** Whether a press on the handle moved so little that it was a tap. */
export function isTap(movedPx: number): boolean {
  return Math.abs(movedPx) < 6;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
