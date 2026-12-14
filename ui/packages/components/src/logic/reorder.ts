// SPDX-License-Identifier: MIT

export type Key = string | number;

/** The keys with the one at `from` moved to `to`. */
export function moveKey(keys: Key[], from: number, to: number): Key[] {
  if (from === to || from < 0 || from >= keys.length) return keys;
  const next = [...keys];
  const [moved] = next.splice(from, 1);
  next.splice(Math.min(Math.max(to, 0), next.length), 0, moved as Key);
  return next;
}

/**
 * Where the dragged row would land: the number of other rows whose centre is above the dragged
 * row's centre. `otherCentres` are the centres of every other row, top to bottom, where they
 * started.
 */
export function dropIndex(draggedCentre: number, otherCentres: number[]): number {
  return otherCentres.filter((centre) => centre < draggedCentre).length;
}

/**
 * How far a row that is not being dragged has to shift to make room, so the list opens a gap where
 * the dragged row will land. Rows between the start and the drop slide by one dragged row's height.
 */
export function shiftFor(
  index: number,
  fromIndex: number,
  toIndex: number,
  draggedHeight: number,
): number {
  if (fromIndex < toIndex && index > fromIndex && index <= toIndex) return -draggedHeight;
  if (fromIndex > toIndex && index < fromIndex && index >= toIndex) return draggedHeight;
  return 0;
}

/** Whether a press moved far enough before the hold finished that it was a scroll, not a hold. */
export function movedTooFar(dx: number, dy: number, tolerancePx = 8): boolean {
  return Math.hypot(dx, dy) > tolerancePx;
}
