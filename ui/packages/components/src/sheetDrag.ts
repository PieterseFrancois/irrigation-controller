// SPDX-License-Identifier: MIT

/** The share of the sheet's height that, once dragged down, closes it when let go. */
const CLOSE_FRACTION = 0.3;
/** A quicker flick closes it too: pixels per millisecond, and at least this far. */
const FLICK_SPEED = 0.6;
const FLICK_MIN_DISTANCE = 30;

/**
 * Decides, when a drag on the sheet's handle ends, whether the sheet should close or spring back.
 * Dragging up never closes it.
 */
export function shouldDismiss(
  distancePx: number,
  elapsedMs: number,
  sheetHeightPx: number,
): boolean {
  if (distancePx <= 0) return false;
  if (distancePx > sheetHeightPx * CLOSE_FRACTION) return true;
  const speed = distancePx / Math.max(elapsedMs, 1);
  return speed > FLICK_SPEED && distancePx > FLICK_MIN_DISTANCE;
}
