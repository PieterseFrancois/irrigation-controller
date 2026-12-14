// SPDX-License-Identifier: MIT
import type { ComponentChildren } from 'preact';
import { pressable } from '../logic/interactive';

export enum SwitchSize {
  /** Segments 44 px high, the minimum touch size. */
  Normal = 'Normal',
  /** Segments 36 px high inside a 44 px pill, for a crowded card header. */
  Slim = 'Slim',
}

export type SegmentOption<T extends string> = {
  value: T;
  label: string;
  /** A small picture above the label, for example a water icon. */
  icon?: ComponentChildren;
  /** A colour or gradient for this segment while it is chosen, in place of the plain light fill. */
  accent?: string;
};

export type SegmentedSwitchProps<T extends string> = {
  /** Two to four options. For more, use a RangeButton and a sheet. */
  options: SegmentOption<T>[];
  value: T;
  onChange: (value: T) => void;
  /** Names the group for screen readers, for example "History view". */
  label: string;
  size?: SwitchSize;
  /** Stretch across the whole width of the space, with equal segments. */
  fill?: boolean;
};

/** Views of the same thing, such as Zones | Runs. Arrow keys move between segments. */
export function SegmentedSwitch<T extends string>({
  options,
  value,
  onChange,
  label,
  size = SwitchSize.Normal,
  fill = false,
}: SegmentedSwitchProps<T>) {
  // A switch with pictures over its words is 64 px high, and rounded all the way, so the chosen
  // segment sits inside the track with curves that match.
  const tall = options.some((o) => o.icon);
  const selectedIndex = Math.max(
    0,
    options.findIndex((o) => o.value === value),
  );

  function onKeyDown(event: KeyboardEvent): void {
    const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
    if (step === 0) return;
    event.preventDefault();
    const nextIndex = (selectedIndex + step + options.length) % options.length;
    const next = options[nextIndex];
    if (!next) return;
    onChange(next.value);
    // Keep focus on the segment that is now selected.
    const group = event.currentTarget as HTMLElement;
    queueMicrotask(() => group.querySelectorAll<HTMLElement>('[role="radio"]')[nextIndex]?.focus());
  }

  return (
    <div
      role="radiogroup"
      aria-label={label}
      onKeyDown={onKeyDown}
      class={`${fill ? 'flex w-full' : 'inline-flex'} ${
        tall ? 'h-16 rounded-full' : 'rounded-pill'
      } border border-edge bg-inset p-1`}
    >
      {options.map((option, index) => {
        const selected = index === selectedIndex;
        return (
          <button
            type="button"
            role="radio"
            aria-checked={selected}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(option.value)}
            style={selected && option.accent ? { background: option.accent } : undefined}
            class={`${pressable} ${size === SwitchSize.Slim ? 'min-h-9' : 'min-h-touch'} min-w-0 flex-1 ${
              tall ? 'rounded-full' : 'rounded-[calc(var(--radius-pill)-0.25rem)]'
            } text-label ${
              // With an icon the label sits under it: smaller, centred and never wrapped, so the
              // three segments stay equal and as thin as the design.
              option.icon
                ? 'flex flex-col items-center justify-center gap-1 px-2 py-1.5 text-caption whitespace-nowrap'
                : 'px-4'
            } ${
              selected
                ? option.accent
                  ? 'text-text'
                  : 'bg-light-fill text-on-light'
                : 'text-text hover:bg-glass'
            }`}
          >
            {option.icon}
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
