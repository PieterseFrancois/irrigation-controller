// SPDX-License-Identifier: MIT
import { Search, X } from 'lucide-preact';
import { useRef } from 'preact/hooks';
import { pressable } from '../logic/interactive';

export type SearchFieldProps = {
  value: string;
  onChange: (value: string) => void;
  /** What it asks for, for example "Find a zone". */
  placeholder: string;
  /** Names the field for screen readers, for example "Search zones". */
  label: string;
  /** 40 px high, not 44, for a crowded phone screen. */
  slim?: boolean;
};

/** A rounded search box with a magnifier and a clear button that appears once something is typed. */
export function SearchField({
  value,
  onChange,
  placeholder,
  label,
  slim = false,
}: SearchFieldProps) {
  const height = slim ? 'min-h-10' : 'min-h-touch';
  const input = useRef<HTMLInputElement>(null);
  return (
    <div
      class={`relative flex ${height} items-center rounded-pill border border-edge bg-inset focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-text`}
    >
      <Search size={18} aria-hidden class="pointer-events-none absolute left-4 shrink-0" />
      <input
        ref={input}
        type="search"
        value={value}
        placeholder={placeholder}
        aria-label={label}
        onInput={(e) => onChange((e.currentTarget as HTMLInputElement).value)}
        onKeyDown={(e) => {
          if (e.key === 'Escape' && value !== '') {
            e.stopPropagation();
            onChange('');
          }
        }}
        autocomplete="off"
        enterkeyhint="search"
        // The browser's own clear button is hidden, because ours looks the same on every browser.
        class={`${height} w-full min-w-0 rounded-pill bg-transparent pr-11 pl-11 text-body text-text outline-none placeholder:text-text-muted [&::-webkit-search-cancel-button]:appearance-none`}
      />
      {value !== '' ? (
        <button
          type="button"
          aria-label="Clear search"
          onClick={() => {
            onChange('');
            input.current?.focus();
          }}
          class={`${pressable} absolute right-1 inline-flex size-9 items-center justify-center rounded-full hover:bg-glass`}
        >
          <X size={16} aria-hidden />
        </button>
      ) : null}
    </div>
  );
}
