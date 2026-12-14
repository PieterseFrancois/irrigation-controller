// SPDX-License-Identifier: MIT
import { Check } from 'lucide-preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { SearchField } from '@irrigation/components';
import { searchTimeZones, timeZoneLabel } from './timeZones';

/**
 * A search box over the list of time zones, one choice at a time. The list runs west to east, so it
 * opens with the zone in use in view. The Controller page's sheet and the setup both use it.
 */
export function TimeZonePicker({
  value,
  onChange,
  nowSec,
  note,
  listClass = 'max-h-[40vh]',
}: {
  /** The name of the zone chosen, for example "Africa/Johannesburg". */
  value: string | undefined;
  onChange: (name: string) => void;
  nowSec: number;
  /** A small line under the chosen zone, for example where it came from. */
  note?: { zone: string; text: string };
  /** The list's own size classes. */
  listClass?: string;
}) {
  const [query, setQuery] = useState('');
  const list = useRef<HTMLDivElement>(null);

  useEffect(() => {
    list.current?.querySelector<HTMLElement>('[aria-checked="true"]')?.scrollIntoView?.({
      block: 'center',
    });
  }, []);
  const shown = searchTimeZones(query, nowSec);

  return (
    <>
      <SearchField
        value={query}
        onChange={setQuery}
        placeholder="Find a city or UTC offset"
        label="Search time zones"
      />
      <div
        ref={list}
        role="radiogroup"
        aria-label="Time zone"
        class={`mt-2 overflow-y-auto [scrollbar-color:rgb(255_255_255/0.28)_transparent] [scrollbar-width:thin] ${listClass}`}
      >
        {shown.length === 0 ? (
          <p class="py-6 text-center text-body text-text-muted">No city matches that.</p>
        ) : (
          shown.map((zone) => {
            const chosen = zone.name === value;
            return (
              <button
                key={zone.name}
                type="button"
                role="radio"
                aria-checked={chosen}
                onClick={() => onChange(zone.name)}
                class="flex min-h-touch w-full cursor-pointer items-center gap-3 border-b border-edge px-2 py-2 text-left hover:bg-glass focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text"
              >
                <span class="min-w-0 flex-1">
                  <span class="block text-subheading">{timeZoneLabel(zone, nowSec)}</span>
                  {chosen && note?.zone === zone.name ? (
                    <span class="block text-secondary text-text-muted">{note.text}</span>
                  ) : null}
                </span>
                {chosen ? <Check size={18} aria-hidden class="shrink-0" /> : null}
              </button>
            );
          })
        )}
      </div>
    </>
  );
}
