// SPDX-License-Identifier: MIT
import { Check } from 'lucide-preact';
import { pressable } from '../logic/interactive';

export type ChoiceOption<T extends number | string> = {
  value: T;
  label: string;
  /** A small line under the label, for example "Default". */
  note?: string;
};

export type ChoiceListProps<T extends number | string> = {
  options: ChoiceOption<T>[];
  value: T;
  onChange: (value: T) => void;
  /** Names the group for screen readers, for example "Next run reminder". */
  label: string;
};

/**
 * A short list of choices, one per row, with a circle on the right that holds a tick for the
 * chosen one. Use it for a handful of named options such as times. The arrow keys move the choice.
 */
export function ChoiceList<T extends number | string>({
  options,
  value,
  onChange,
  label,
}: ChoiceListProps<T>) {
  const selectedIndex = Math.max(
    0,
    options.findIndex((o) => o.value === value),
  );

  function onKeyDown(event: KeyboardEvent): void {
    const step =
      event.key === 'ArrowDown' || event.key === 'ArrowRight'
        ? 1
        : event.key === 'ArrowUp' || event.key === 'ArrowLeft'
          ? -1
          : 0;
    if (step === 0) return;
    event.preventDefault();
    const nextIndex = (selectedIndex + step + options.length) % options.length;
    const next = options[nextIndex];
    if (!next) return;
    onChange(next.value);
    const group = event.currentTarget as HTMLElement;
    queueMicrotask(() => group.querySelectorAll<HTMLElement>('[role="radio"]')[nextIndex]?.focus());
  }

  return (
    <div role="radiogroup" aria-label={label} onKeyDown={onKeyDown} class="divide-y divide-edge">
      {options.map((option, index) => {
        const chosen = index === selectedIndex;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={chosen}
            tabIndex={chosen ? 0 : -1}
            onClick={() => onChange(option.value)}
            class={`${pressable} flex min-h-14 w-full items-center gap-3 py-2 text-left`}
          >
            <span class="min-w-0 flex-1">
              <span class="block text-subheading">{option.label}</span>
              {option.note ? (
                <span class="block text-secondary text-text-muted">{option.note}</span>
              ) : null}
            </span>
            <span
              aria-hidden
              class={`grid size-7 shrink-0 place-items-center rounded-full border-2 ${
                chosen ? 'border-light-fill bg-light-fill text-on-light' : 'border-edge'
              }`}
            >
              {chosen ? <Check size={16} /> : null}
            </span>
          </button>
        );
      })}
    </div>
  );
}
