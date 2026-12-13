// SPDX-License-Identifier: MIT
import { Check } from 'lucide-preact';
import { pressable } from './interactive';
import { SOURCE_ICONS, SourceIcon } from './SourceIcon';

/** For a choice the other source already has: the other source's name, by choice value. */
export type TakenBy = Record<string, string>;

/** What to say about greyed choices: "Greyed choices are used by Mains." */
function takenNote(taken: TakenBy): string | undefined {
  const names = [...new Set(Object.values(taken))];
  return names.length > 0 ? `Greyed choices are used by ${names.join(' and ')}.` : undefined;
}

function Note({ taken }: { taken: TakenBy }) {
  const text = takenNote(taken);
  return text ? <p class="mt-2 text-secondary text-text-muted">{text}</p> : null;
}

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
      <div role="radiogroup" aria-label={label} class="flex flex-wrap gap-3">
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
              class={`grid size-12 place-items-center rounded-md ${pressable} ${
                chosen
                  ? 'bg-light-fill text-on-light'
                  : by
                    ? 'cursor-not-allowed bg-glass text-text-muted opacity-40'
                    : 'bg-glass text-text'
              }`}
            >
              <SourceIcon name={name} size={22} />
            </button>
          );
        })}
      </div>
      <Note taken={taken} />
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
      <div role="radiogroup" aria-label={label} class="flex flex-wrap gap-3">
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
              class={`grid size-12 place-items-center rounded-full text-on-light ${pressable} ${
                chosen ? 'ring-2 ring-offset-2 ring-text ring-offset-green-deep' : ''
              } ${by ? 'cursor-not-allowed opacity-30' : ''}`}
            >
              {chosen ? <Check size={22} aria-hidden /> : null}
            </button>
          );
        })}
      </div>
      <Note taken={taken} />
    </div>
  );
}
