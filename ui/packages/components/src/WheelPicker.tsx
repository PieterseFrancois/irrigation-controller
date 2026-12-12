// SPDX-License-Identifier: MIT
import { useEffect, useId, useRef, useState } from 'preact/hooks';
import { indexAfterKey, indexFromScroll, scrollForIndex } from './wheel';

/** Each row is this many px high. The wheel shows five rows. */
const ROW_PX = 48;
const ROWS_SHOWN = 5;

export type WheelOption<T extends number | string> = { value: T; label: string };

export type WheelPickerProps<T extends number | string> = {
  options: WheelOption<T>[];
  value: T;
  onChange: (value: T) => void;
  /** Names the wheel for screen readers, for example "Output number". */
  label: string;
};

/**
 * A list to scroll through with the chosen row held in the middle. It works by swiping or
 * scrolling, by tapping a row, and from the keyboard: the arrow keys, Page Up and Down, Home and
 * End. Screen readers get it as a list box with one option chosen.
 */
export function WheelPicker<T extends number | string>({
  options,
  value,
  onChange,
  label,
}: WheelPickerProps<T>) {
  const id = useId();
  const list = useRef<HTMLDivElement>(null);
  const chosen = Math.max(
    0,
    options.findIndex((o) => o.value === value),
  );
  /** The row in the middle while a swipe is still moving, so it can look chosen before it settles. */
  const [moving, setMoving] = useState<number | undefined>();
  const settle = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const programmatic = useRef(false);

  function goTo(index: number, smooth: boolean): void {
    const el = list.current;
    if (!el) return;
    programmatic.current = true;
    el.scrollTo({ top: scrollForIndex(index, ROW_PX), behavior: smooth ? 'smooth' : 'auto' });
    setTimeout(() => (programmatic.current = false), smooth ? 350 : 0);
  }

  // Start with the chosen row in the middle, and follow it when the value changes from outside.
  useEffect(() => {
    goTo(chosen, false);
  }, [chosen, options.length]);

  function onScroll(): void {
    const el = list.current;
    if (!el || programmatic.current) return;
    const index = indexFromScroll(el.scrollTop, ROW_PX, options.length);
    setMoving(index);
    clearTimeout(settle.current);
    // Once the swipe stops, the row in the middle is the choice.
    settle.current = setTimeout(() => {
      setMoving(undefined);
      const option = options[index];
      if (option && index !== chosen) onChange(option.value);
    }, 120);
  }

  function choose(index: number, smooth = true): void {
    const option = options[index];
    if (!option) return;
    goTo(index, smooth);
    if (index !== chosen) onChange(option.value);
  }

  function onKeyDown(e: KeyboardEvent): void {
    const next = indexAfterKey(e.key, chosen, options.length);
    if (next === undefined) return;
    e.preventDefault();
    choose(next);
  }

  const shown = moving ?? chosen;
  const pad = ((ROWS_SHOWN - 1) / 2) * ROW_PX;
  return (
    <div class="relative" style={{ height: `${ROWS_SHOWN * ROW_PX}px` }}>
      {/* The band the chosen row sits in. It lets every tap through. */}
      <div
        aria-hidden
        class="pointer-events-none absolute inset-x-0 rounded-md border border-edge bg-glass"
        style={{ top: `${pad}px`, height: `${ROW_PX}px` }}
      />
      <div
        ref={list}
        id={id}
        role="listbox"
        aria-label={label}
        aria-activedescendant={`${id}-${chosen}`}
        tabIndex={0}
        onScroll={onScroll}
        onKeyDown={onKeyDown}
        class="relative h-full snap-y snap-mandatory overflow-y-auto overscroll-contain rounded-md [scrollbar-width:none] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text [&::-webkit-scrollbar]:hidden"
        style={{ paddingTop: `${pad}px`, paddingBottom: `${pad}px` }}
      >
        {options.map((option, index) => {
          const selected = index === shown;
          return (
            <div
              key={option.value}
              id={`${id}-${index}`}
              role="option"
              aria-selected={index === chosen}
              onClick={() => choose(index)}
              class={`flex cursor-pointer snap-center items-center justify-center tabular transition-all ${
                selected ? 'text-hero' : 'text-subheading text-text-muted'
              }`}
              style={{ height: `${ROW_PX}px` }}
            >
              {option.label}
            </div>
          );
        })}
      </div>
    </div>
  );
}
