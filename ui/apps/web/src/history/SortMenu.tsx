// SPDX-License-Identifier: MIT
import { Check, ChevronDown } from 'lucide-preact';
import { useEffect, useRef, useState } from 'preact/hooks';

export type SortOption<T extends string> = { value: T; label: string };

/** Plain text with an arrow ("Sorted by number") that opens a short menu of orders. */
export function SortMenu<T extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: SortOption<T>[];
  value: T;
  onChange: (value: T) => void;
  label: string;
}) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const wasOpen = useRef(false);
  const selected = options.find((o) => o.value === value) ?? options[0];

  useEffect(() => {
    if (!open && wasOpen.current) trigger.current?.focus();
    wasOpen.current = open;
  }, [open]);

  return (
    <div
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
        aria-label={`${label}: ${selected?.label ?? ''}`}
        onClick={() => setOpen(!open)}
        class="inline-flex min-h-touch cursor-pointer items-center gap-1 px-1 text-label focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text"
      >
        {selected?.label}
        <ChevronDown
          size={16}
          aria-hidden
          class={`transition-transform ${open ? 'rotate-180' : ''}`}
        />
      </button>
      {open ? (
        <>
          <div aria-hidden onClick={() => setOpen(false)} class="fixed inset-0 z-30" />
          <div
            role="radiogroup"
            aria-label={label}
            class="absolute top-full right-0 z-40 mt-1 w-56 rounded-md border border-edge bg-green-shadow p-1 shadow-dialog"
          >
            {options.map((o) => (
              <button
                key={o.value}
                type="button"
                role="radio"
                aria-checked={o.value === value}
                onClick={() => {
                  onChange(o.value);
                  setOpen(false);
                }}
                class={`flex min-h-touch w-full cursor-pointer items-center gap-3 rounded-md px-3 text-left text-label hover:bg-glass focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-text ${
                  o.value === value ? 'bg-glass' : ''
                }`}
              >
                <span aria-hidden class="inline-flex size-5 shrink-0 items-center justify-center">
                  {o.value === value ? <Check size={16} /> : null}
                </span>
                {o.label}
              </button>
            ))}
          </div>
        </>
      ) : null}
    </div>
  );
}
