// SPDX-License-Identifier: MIT
import type { SourceId } from '@irrigation/api';

export type SourceChipProps = {
  /** The fixed slot: the first source is a circle and the second is a square. */
  sourceId: SourceId;
  /** The user's name for the source. Its first letter is shown, and the whole name is read out. */
  name: string;
  /** The user's colour for the source. */
  colour: string;
};

/**
 * A small mark for a water source. The shape tells the two sources apart without colour,
 * and the letter and the accessible name carry the user's own name for it.
 */
export function SourceChip({ sourceId, name, colour }: SourceChipProps) {
  return (
    <span
      role="img"
      aria-label={name}
      style={{ backgroundColor: colour }}
      class={`grid size-6 shrink-0 place-items-center text-caption leading-none text-on-light select-none ${
        sourceId === 1 ? 'rounded-full' : 'rounded-chip'
      }`}
    >
      {name.slice(0, 1).toUpperCase()}
    </span>
  );
}
