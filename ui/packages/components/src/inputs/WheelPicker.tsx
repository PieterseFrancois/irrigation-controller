// SPDX-License-Identifier: MIT
import { useEffect, useId, useRef, useState } from 'preact/hooks';
import {
  clampIndex,
  indexAfterKey,
  indexFromScroll,
  opacityForDistance,
  scrollForIndex,
} from '../logic/wheel';

/** Each row is this many px high. The wheel shows five rows. */
export const WHEEL_ROW_PX = 48;
export const WHEEL_ROWS_SHOWN = 5;
const ROW_PX = WHEEL_ROW_PX;
const ROWS_SHOWN = WHEEL_ROWS_SHOWN;
/** How far the wheel must be turned, in px of wheel travel, to move one row. */
const WHEEL_STEP_PX = 40;

export type WheelOption<T extends number | string> = { value: T; label: string };

export type WheelPickerProps<T extends number | string> = {
  options: WheelOption<T>[];
  value: T;
  onChange: (value: T) => void;
  /** Names the wheel for screen readers, for example "Output number". */
  label: string;
  /** Draw the band round the chosen row. Turn it off when several wheels share one band. */
  band?: boolean;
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
  band = true,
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
  /** The live choice and what to do with it, for the wheel listener, which is set up once. */
  const live = useRef<{ chosen: number; choose: (index: number) => void }>({
    chosen,
    choose: () => {},
  });
  const wheelCarry = useRef({ delta: 0, at: 0 });
  const finish = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  /**
   * Scroll so a row sits exactly in the middle. Only the last request counts, and when it has had
   * time to finish the position is set exactly, so the chosen number is never left off centre.
   */
  function goTo(index: number, smooth: boolean): void {
    const el = list.current;
    if (!el) return;
    const top = scrollForIndex(clampIndex(index, options.length), ROW_PX);
    programmatic.current = true;
    el.scrollTo({ top, behavior: smooth ? 'smooth' : 'auto' });
    clearTimeout(finish.current);
    finish.current = setTimeout(
      () => {
        el.scrollTop = top;
        programmatic.current = false;
      },
      smooth ? 380 : 0,
    );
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
      goTo(index, true); // settle exactly on the row, whatever the swipe stopped at
    }, 120);
  }

  function choose(index: number, smooth = true): void {
    const option = options[index];
    if (!option) return;
    // Known at once, so a quick second notch of the wheel starts from this row, not the old one.
    live.current.chosen = index;
    goTo(index, smooth);
    if (index !== chosen) onChange(option.value);
  }

  live.current = { chosen, choose };

  // A mouse wheel moves one row a notch, however far the browser would have scrolled, so it does
  // not race past the row wanted. A touch swipe keeps its own scrolling.
  useEffect(() => {
    const el = list.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const now = e.timeStamp;
      const carry = wheelCarry.current;
      // A pause starts afresh, and several small trackpad nudges add up to a row.
      carry.delta = now - carry.at > 250 ? e.deltaY : carry.delta + e.deltaY;
      carry.at = now;
      if (Math.abs(carry.delta) < WHEEL_STEP_PX) return;
      const step = carry.delta > 0 ? 1 : -1;
      carry.delta = 0;
      live.current.choose(live.current.chosen + step);
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, []);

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
      {band ? (
        <div
          aria-hidden
          class="pointer-events-none absolute inset-x-0 rounded-md border border-edge bg-glass"
          style={{ top: `${pad}px`, height: `${ROW_PX}px` }}
        />
      ) : null}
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
              class={`flex cursor-pointer snap-center snap-always items-center justify-center tabular transition-all ${
                selected ? 'text-title' : 'text-subheading text-text-muted'
              }`}
              style={{ height: `${ROW_PX}px`, opacity: opacityForDistance(index - shown) }}
            >
              {option.label}
            </div>
          );
        })}
      </div>
    </div>
  );
}
