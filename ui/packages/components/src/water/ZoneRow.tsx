// SPDX-License-Identifier: MIT
import { ChevronRight } from 'lucide-preact';
import type { ComponentChildren } from 'preact';
import { pressable } from '../logic/interactive';

export type ZoneRowProps = {
  /** The fixed output number. It is never reused for another zone. */
  output: number;
  name: string;
  /** For example "20 min, Recycled". */
  caption: string;
  /** What goes on the right: a source chip, a result, a figure. */
  trailing?: ComponentChildren;
  /** Makes the whole row a button and adds a chevron. */
  onClick?: () => void;
};

/** A 64 px row: the output number in a 36 px tile, the zone name and caption, then a figure. */
export function ZoneRow({ output, name, caption, trailing, onClick }: ZoneRowProps) {
  const content = (
    <>
      <span class="inline-flex size-9 shrink-0 items-center justify-center rounded-md border border-edge bg-glass text-label tabular">
        {output}
      </span>
      <span class="min-w-0 flex-1 text-left">
        <span class="block truncate text-subheading">{name}</span>
        <span class="block truncate text-secondary text-text-muted">{caption}</span>
      </span>
      {trailing ? <span class="flex shrink-0 items-center gap-2">{trailing}</span> : null}
      {onClick ? <ChevronRight size={18} aria-hidden class="shrink-0 text-text-muted" /> : null}
    </>
  );
  const rowClass = 'flex h-16 w-full items-center gap-3 px-3';
  return onClick ? (
    <button
      type="button"
      onClick={onClick}
      class={`${pressable} ${rowClass} min-h-touch hover:bg-glass`}
    >
      {content}
    </button>
  ) : (
    <div class={rowClass}>{content}</div>
  );
}

/** A figure with a note under it, for amounts shared between zones: "2,100 L", "estimate". */
export function ZoneFigure({ value, note }: { value: string; note?: string }) {
  return (
    <span class="text-right">
      <span class="block text-label tabular">{value}</span>
      {note ? <span class="block text-secondary text-text-muted">{note}</span> : null}
    </span>
  );
}
