// SPDX-License-Identifier: MIT
import type { ComponentChildren } from 'preact';
import { pressable } from './interactive';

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
};

/** Views of the same thing, such as Zones | Runs. Arrow keys move between segments. */
export function SegmentedSwitch<T extends string>({
  options,
  value,
  onChange,
  label,
  size = SwitchSize.Normal,
}: SegmentedSwitchProps<T>) {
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
      class="inline-flex rounded-pill border border-edge bg-inset p-1"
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
            class={`${pressable} ${size === SwitchSize.Slim ? 'min-h-9' : 'min-h-touch'} min-w-touch flex-1 rounded-pill px-4 text-label ${
              option.icon ? 'flex flex-col items-center justify-center gap-1 py-2' : ''
            } ${
              selected
                ? `${option.accent ? '' : 'bg-light-fill'} text-on-light`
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
