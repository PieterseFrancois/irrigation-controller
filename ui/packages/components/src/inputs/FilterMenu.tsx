// SPDX-License-Identifier: MIT
import { Check, ChevronDown } from 'lucide-preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { pressable } from '../logic/interactive';

export type FilterOption<T extends string> = {
  value: T;
  label: string;
  /** How many items this choice would show. A choice with none is greyed out. */
  count: number;
};

export type FilterMenuProps<T extends string> = {
  options: FilterOption<T>[];
  value: T;
  onChange: (value: T) => void;
  /** Names the menu for screen readers, for example "Show zones". */
  label: string;
  /** 40 px high, not 44, for a crowded phone screen. */
  slim?: boolean;
};

/**
 * A pill button that shows the current choice and how many items it shows, for example "All 17",
 * and opens a small menu of choices with their counts. The chosen one has a tick. Choosing closes
 * the menu. Escape or a tap outside closes it too, and the arrow keys move between choices.
 */
export function FilterMenu<T extends string>({
  options,
  value,
  onChange,
  label,
  slim = false,
}: FilterMenuProps<T>) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const wasOpen = useRef(false);

  const selected = options.find((o) => o.value === value) ?? options[0];

  // Focus goes into the menu when it opens and back to the button when it closes.
  useEffect(() => {
    if (open) {
      root.current?.querySelector<HTMLElement>('[aria-checked="true"]')?.focus();
    } else if (wasOpen.current) {
      trigger.current?.focus();
    }
    wasOpen.current = open;
  }, [open]);

  function choose(next: T): void {
    onChange(next);
    setOpen(false);
  }

  function onMenuKeyDown(e: KeyboardEvent): void {
    const step = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
    const edge = e.key === 'Home' ? 0 : e.key === 'End' ? -1 : undefined;
    if (step === 0 && edge === undefined) return;
    e.preventDefault();
    const items = [
      ...(root.current?.querySelectorAll<HTMLButtonElement>('[role="radio"]:not(:disabled)') ?? []),
    ];
    if (items.length === 0) return;
    const at = items.indexOf(document.activeElement as HTMLButtonElement);
    const next =
      edge !== undefined
        ? edge === 0
          ? 0
          : items.length - 1
        : (at + step + items.length) % items.length;
    items[next]?.focus();
  }

  return (
    <div
      ref={root}
      class="relative"
      onKeyDown={(e) => {
        if (e.key === 'Escape' && open) {
          e.stopPropagation();
          setOpen(false);
        }
      }}
    >
      <button
        ref={trigger}
        type="button"
        aria-haspopup="true"
        aria-expanded={open}
        aria-label={`${label}: ${selected?.label ?? ''}, ${selected?.count ?? 0}`}
        onClick={() => setOpen(!open)}
        class={`${pressable} inline-flex ${slim ? 'min-h-10' : 'min-h-touch'} items-center gap-2 rounded-pill bg-light-fill px-4 text-label text-on-light hover:bg-light-fill/90`}
      >
        <span>{selected?.label}</span>
        <span class="text-caption tabular opacity-80">{selected?.count}</span>
        <ChevronDown
          size={16}
          aria-hidden
          class={`transition-transform ${open ? 'rotate-180' : ''}`}
        />
      </button>

      {open ? (
        <>
          {/* A tap anywhere else closes the menu. */}
          <div aria-hidden onClick={() => setOpen(false)} class="fixed inset-0 z-30" />
          <div
            role="radiogroup"
            aria-label={label}
            onKeyDown={onMenuKeyDown}
            class="absolute top-full right-0 z-40 mt-2 w-56 rounded-md border border-edge bg-green-shadow p-1 shadow-dialog"
          >
            {options.map((option) => {
              const checked = option.value === value;
              return (
                <button
                  key={option.value}
                  type="button"
                  role="radio"
                  aria-checked={checked}
                  disabled={option.count === 0 && !checked}
                  onClick={() => choose(option.value)}
                  class={`${pressable} flex min-h-touch w-full items-center gap-3 rounded-md px-3 text-left text-label hover:bg-glass disabled:cursor-default disabled:text-text-muted disabled:hover:bg-transparent ${
                    checked ? 'bg-glass' : ''
                  }`}
                >
                  <span aria-hidden class="inline-flex size-5 shrink-0 items-center justify-center">
                    {checked ? <Check size={16} /> : null}
                  </span>
                  <span class="flex-1">{option.label}</span>
                  <span class="text-caption text-text-muted tabular">{option.count}</span>
                </button>
              );
            })}
          </div>
        </>
      ) : null}
    </div>
  );
}
