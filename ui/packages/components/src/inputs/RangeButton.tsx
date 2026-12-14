// SPDX-License-Identifier: MIT
import { Calendar, Check, ChevronDown, X } from 'lucide-preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { pressable } from '../logic/interactive';

export type RangeOption<T extends string> = { value: T; label: string; description: string };

export type RangeGroup<T extends string> = {
  /** For example "Recent days". Shown in upper case. */
  title: string;
  /** One line under the title, for example "Runs are kept for 30 days". */
  hint: string;
  options: RangeOption<T>[];
};

export type RangeButtonProps<T extends string> = {
  groups: RangeGroup<T>[];
  value: T;
  onChange: (value: T) => void;
  /** The heading of the phone sheet, for example "Show water for". Also names the menu. */
  title: string;
};

/**
 * A full width button that shows the current range and opens a choice of ranges.
 * On a phone the choices are a sheet from the bottom of the screen. From tablet width up they
 * are a menu under the button. Choosing a range closes it. Escape or tapping outside closes it too.
 */
export function RangeButton<T extends string>({
  groups,
  value,
  onChange,
  title,
}: RangeButtonProps<T>) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const wasOpen = useRef(false);

  const selected = groups.flatMap((g) => g.options).find((o) => o.value === value);

  // Move focus into the list when it opens, and back to the button when it closes.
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
        onClick={() => setOpen(!open)}
        aria-haspopup="dialog"
        aria-expanded={open}
        class={`${pressable} flex min-h-touch w-full items-center gap-2 rounded-md border border-edge bg-inset px-4 text-label hover:bg-inset/70`}
      >
        <Calendar size={18} aria-hidden />
        <span class="flex-1 text-left">{selected?.label ?? ''}</span>
        <ChevronDown
          size={18}
          aria-hidden
          class={`transition-transform ${open ? 'rotate-180' : ''}`}
        />
      </button>

      {open ? (
        <>
          {/* Tapping outside closes. Dimmed behind the phone sheet, invisible on a tablet. */}
          <div
            aria-hidden
            onClick={() => setOpen(false)}
            class="fixed inset-0 z-30 bg-green-shadow/70 md:bg-transparent"
          />
          <div
            role="dialog"
            aria-label={title}
            class="fixed inset-x-0 bottom-0 z-40 max-h-[85dvh] overflow-y-auto rounded-t-sheet border border-edge bg-green-shadow px-4 pt-3 pb-[calc(1rem+env(safe-area-inset-bottom))] shadow-dialog md:absolute md:inset-x-auto md:top-full md:bottom-auto md:mt-2 md:w-full md:rounded-md md:px-3 md:py-3"
          >
            <div class="mb-3 flex items-center justify-between md:hidden">
              <h2 class="text-heading">{title}</h2>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close"
                class={`${pressable} inline-flex size-11 items-center justify-center rounded-full border border-edge hover:bg-glass`}
              >
                <X size={18} aria-hidden />
              </button>
            </div>

            {groups.map((group) => (
              <div role="radiogroup" aria-label={group.title} class="mb-1 last:mb-0">
                <p class="text-overline text-text-muted uppercase">{group.title}</p>
                <p class="mb-1 text-secondary text-text-muted">{group.hint}</p>
                {group.options.map((option) => {
                  const checked = option.value === value;
                  return (
                    <button
                      type="button"
                      role="radio"
                      aria-checked={checked}
                      onClick={() => choose(option.value)}
                      class={`${pressable} flex min-h-touch w-full items-center gap-3 rounded-md border-t border-edge px-2 py-2 text-left first:border-t-0 hover:bg-glass`}
                    >
                      <span class="flex-1">
                        <span class="block text-subheading">{option.label}</span>
                        <span class="block text-secondary text-text-muted">
                          {option.description}
                        </span>
                      </span>
                      <span
                        aria-hidden
                        class={`inline-flex size-7 shrink-0 items-center justify-center rounded-full border border-edge ${
                          checked ? 'bg-light-fill text-on-light' : ''
                        }`}
                      >
                        {checked ? <Check size={16} /> : null}
                      </span>
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        </>
      ) : null}
    </div>
  );
}
