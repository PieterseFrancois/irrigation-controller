// SPDX-License-Identifier: MIT
import { Check, Lock } from 'lucide-preact';
import { pressable } from '../logic/interactive';
import { SOURCE_ICONS, SourceIcon } from './SourceIcon';

/** For a choice the other source already has: the other source's name, by choice value. */
export type TakenBy = Record<string, string>;

/** Choose one of the water icons. An icon the other source has is greyed out and cannot be chosen. */
export function IconPicker({
  value,
  onChange,
  taken = {},
  label = 'Icon',
}: {
  value: string;
  onChange: (icon: string) => void;
  taken?: TakenBy;
  label?: string;
}) {
  return (
    <div>
      <div
        role="radiogroup"
        aria-label={label}
        class="grid grid-cols-[repeat(6,minmax(0,3rem))] gap-1 min-[360px]:gap-2 md:gap-3 max-[309px]:grid-cols-[repeat(3,3rem)] max-[309px]:justify-between max-[309px]:gap-2 max-[309px]:px-3"
      >
        {Object.keys(SOURCE_ICONS).map((name) => {
          const by = taken[name];
          const chosen = name === value;
          return (
            <button
              key={name}
              type="button"
              role="radio"
              aria-checked={chosen}
              aria-label={by ? `${name}, used by ${by}` : name}
              aria-disabled={by ? true : undefined}
              onClick={() => {
                if (!by) onChange(name);
              }}
              class={`grid aspect-square w-full place-items-center rounded-md ${pressable} ${
                chosen
                  ? 'bg-light-fill text-on-light'
                  : by
                    ? 'cursor-not-allowed! border-2 border-dashed border-text-muted bg-glass text-text-muted opacity-50'
                    : 'bg-glass text-text'
              }`}
            >
              <SourceIcon name={name} size={22} />
            </button>
          );
        })}
      </div>
    </div>
  );
}

export type ColourChoice = { name: string; value: string };

/** Choose one of the colours. A colour the other source has is greyed out and cannot be chosen. */
export function ColourPicker({
  colours,
  value,
  onChange,
  taken = {},
  label = 'Colour',
}: {
  colours: ColourChoice[];
  value: string;
  onChange: (colour: string) => void;
  taken?: TakenBy;
  label?: string;
}) {
  return (
    <div>
      <div
        role="radiogroup"
        aria-label={label}
        class="grid grid-cols-[repeat(6,minmax(0,3rem))] gap-1 min-[360px]:gap-2 md:gap-3 max-[309px]:grid-cols-[repeat(3,3rem)] max-[309px]:justify-between max-[309px]:gap-2 max-[309px]:px-3"
      >
        {colours.map((c) => {
          const by = taken[c.value];
          const chosen = c.value.toLowerCase() === value.toLowerCase();
          return (
            <button
              key={c.value}
              type="button"
              role="radio"
              aria-checked={chosen}
              aria-label={by ? `${c.name}, used by ${by}` : c.name}
              aria-disabled={by ? true : undefined}
              onClick={() => {
                if (!by) onChange(c.value);
              }}
              style={{ backgroundColor: c.value }}
              class={`grid aspect-square w-full place-items-center rounded-full text-on-light ${pressable} ${
                chosen ? 'ring-2 ring-offset-2 ring-text ring-offset-green-deep' : ''
              } ${by ? 'cursor-not-allowed! border-2 border-dashed border-text opacity-60' : ''}`}
            >
              {chosen ? (
                <Check size={22} aria-hidden />
              ) : by ? (
                <Lock size={18} aria-hidden />
              ) : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}
