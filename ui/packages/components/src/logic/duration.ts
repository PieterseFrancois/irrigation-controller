// SPDX-License-Identifier: MIT

/**
 * The next value up or down. A value that is not on a step, for example 90 s with one minute
 * steps, snaps to the next step in that direction rather than skipping one.
 */
export function stepDuration(
  valueSec: number,
  direction: 1 | -1,
  stepSec: number,
  minSec: number,
  maxSec: number,
): number {
  const onStep = valueSec % stepSec === 0;
  const next =
    direction === 1
      ? (Math.floor(valueSec / stepSec) + 1) * stepSec
      : onStep
        ? valueSec - stepSec
        : Math.floor(valueSec / stepSec) * stepSec;
  return Math.min(maxSec, Math.max(minSec, next));
}

/** The big figure: whole minutes read "15", anything else reads "1:30". */
export function bigFigure(valueSec: number): string {
  const min = Math.floor(valueSec / 60);
  const sec = valueSec % 60;
  return sec === 0 ? String(min) : `${min}:${String(sec).padStart(2, '0')}`;
}

/**
 * How many quick choices to put on each row. All on one row when they fit, otherwise split as
 * evenly as possible over as few rows as will fit, so a row never ends with a lone chip.
 */
export function chipColumns(count: number, widthPx: number, minChipPx = 44, gapPx = 8): number {
  if (count <= 0) return 1;
  const fits = (columns: number): boolean => columns * minChipPx + (columns - 1) * gapPx <= widthPx;
  for (let rows = 1; rows <= count; rows++) {
    const columns = Math.ceil(count / rows);
    if (fits(columns)) return columns;
  }
  return 1;
}
