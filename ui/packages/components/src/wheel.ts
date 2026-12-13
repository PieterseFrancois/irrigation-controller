// SPDX-License-Identifier: MIT

/** Keep an index inside the list. */
export function clampIndex(index: number, count: number): number {
  return Math.min(Math.max(index, 0), Math.max(count - 1, 0));
}

/** Which row sits in the middle of a wheel that has scrolled `scrollTop` px, rows `rowHeight` high. */
export function indexFromScroll(scrollTop: number, rowHeight: number, count: number): number {
  return clampIndex(Math.round(scrollTop / rowHeight), count);
}

/** How far to scroll so row `index` sits in the middle. */
export function scrollForIndex(index: number, rowHeight: number): number {
  return index * rowHeight;
}

/** What a key does to the chosen row, or undefined for a key the wheel does not use. */
export function indexAfterKey(
  key: string,
  index: number,
  count: number,
  pageSize = 5,
): number | undefined {
  switch (key) {
    case 'ArrowDown':
      return clampIndex(index + 1, count);
    case 'ArrowUp':
      return clampIndex(index - 1, count);
    case 'PageDown':
      return clampIndex(index + pageSize, count);
    case 'PageUp':
      return clampIndex(index - pageSize, count);
    case 'Home':
      return 0;
    case 'End':
      return clampIndex(count - 1, count);
    default:
      return undefined;
  }
}

/**
 * How solid a row looks, by how many rows it is from the middle: full in the middle, then fading
 * the further it is, so the numbers melt away towards the top and bottom of the wheel.
 */
export function opacityForDistance(rowsFromMiddle: number): number {
  const steps = [1, 0.6, 0.32, 0.14];
  return steps[Math.min(Math.abs(rowsFromMiddle), steps.length - 1)] ?? 0.14;
}
