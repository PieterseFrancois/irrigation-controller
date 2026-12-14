// SPDX-License-Identifier: MIT
import type { SourceId } from '@irrigation/api';

export enum SourceChipSize {
  /** 24 px, beside normal text and on its own. */
  Normal = 'Normal',
  /** 18 px, in line with 13 px helper text such as "Recycled, 15 min". */
  Small = 'Small',
}

export type SourceChipProps = {
  /** The fixed slot: the first source is a circle and the second is a square. */
  sourceId: SourceId;
  /** The user's name for the source. Its first letter is shown, and the whole name is read out. */
  name: string;
  /** The user's colour for the source. */
  colour: string;
  size?: SourceChipSize;
};

/**
 * A small mark for a water source. The shape tells the two sources apart without colour,
 * and the letter and the accessible name carry the user's own name for it.
 */
export function SourceChip({
  sourceId,
  name,
  colour,
  size = SourceChipSize.Normal,
}: SourceChipProps) {
  return (
    <span
      role="img"
      aria-label={name}
      style={{ backgroundColor: colour }}
      class={`grid shrink-0 place-items-center leading-none text-on-light select-none ${
        size === SourceChipSize.Small ? 'size-4.5 text-micro' : 'size-6 text-caption'
      } ${sourceId === 1 ? 'rounded-full' : 'rounded-chip'}`}
    >
      {name.slice(0, 1).toUpperCase()}
    </span>
  );
}
