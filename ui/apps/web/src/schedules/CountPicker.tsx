// SPDX-License-Identifier: MIT
import { ChevronLeft, ChevronRight } from 'lucide-preact';
import { useEffect, useRef } from 'preact/hooks';
import { SegmentedSwitch } from '@irrigation/components';

/** Up to this many choices fit as a switch. More are a row to swipe through. */
const SWITCH_MAX = 5;

/**
 * Choose a number from 1 up to `max`. A few are a switch. Many are a row of numbers to swipe, with
 * the chosen one drawn large, its neighbours fading away, and a hint to swipe. The arrow keys
 * move the choice in both.
 */
export function CountPicker({
  value,
  max,
  onChange,
  label,
}: {
  value: number;
  max: number;
  onChange: (n: number) => void;
  /** Names the choice for screen readers, for example "Zones at once". */
  label: string;
}) {
  const row = useRef<HTMLDivElement>(null);

  // Keep the chosen number in the middle of the row.
  useEffect(() => {
    row.current?.querySelector<HTMLElement>('[aria-checked="true"]')?.scrollIntoView?.({
      inline: 'center',
      block: 'nearest',
    });
  }, [value]);

  if (max <= SWITCH_MAX) {
    return (
      <SegmentedSwitch
        options={Array.from({ length: max }, (_, i) => ({
          value: String(i + 1),
          label: String(i + 1),
        }))}
        value={String(value)}
        onChange={(v) => onChange(Number(v))}
        label={label}
        fill
      />
    );
  }

  function onKeyDown(e: KeyboardEvent): void {
    const step =
      e.key === 'ArrowRight' || e.key === 'ArrowUp'
        ? 1
        : e.key === 'ArrowLeft' || e.key === 'ArrowDown'
          ? -1
          : 0;
    if (step === 0) return;
    e.preventDefault();
    onChange(Math.min(max, Math.max(1, value + step)));
  }

  const fade = 'linear-gradient(to right, transparent, #000 18%, #000 82%, transparent)';
  return (
    <div>
      <div
        ref={row}
        role="radiogroup"
        aria-label={label}
        onKeyDown={onKeyDown}
        style={{ maskImage: fade, WebkitMaskImage: fade }}
        class="flex snap-x snap-mandatory items-center gap-1 overflow-x-auto rounded-pill bg-inset px-[40%] py-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {Array.from({ length: max }, (_, i) => i + 1).map((n) => {
          const chosen = n === value;
          return (
            <button
              key={n}
              type="button"
              role="radio"
              aria-checked={chosen}
              tabIndex={chosen ? 0 : -1}
              onClick={() => onChange(n)}
              class={`flex shrink-0 snap-center cursor-pointer items-center justify-center rounded-full text-label tabular focus-visible:outline-2 focus-visible:outline-text ${
                chosen ? 'size-12 bg-light-fill text-on-light' : 'size-11 text-text-muted'
              }`}
            >
              {n}
            </button>
          );
        })}
      </div>
      <p
        aria-hidden
        class="mt-2 flex items-center justify-center gap-2 text-secondary text-text-muted"
      >
        <ChevronLeft size={14} />
        Swipe to change
        <ChevronRight size={14} />
      </p>
    </div>
  );
}
