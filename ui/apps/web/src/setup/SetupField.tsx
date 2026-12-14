// SPDX-License-Identifier: MIT
import { useId } from 'preact/hooks';
import type { ComponentChildren } from 'preact';

/**
 * A text field for the setup: the label above, the box dark, and an optional button at its right
 * edge (for example Show on a password). A problem outlines the box and is said in words as well.
 */
export function SetupField({
  label,
  value,
  onChange,
  type = 'text',
  hint,
  problem,
  invalid = false,
  placeholder,
  trailing,
  autoFocus = false,
  autoComplete = 'off',
  name,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: 'text' | 'password';
  hint?: string;
  problem?: string;
  /** Outline the box as wrong without saying anything under it, because it is said elsewhere. */
  invalid?: boolean;
  placeholder?: string;
  trailing?: ComponentChildren;
  autoFocus?: boolean;
  autoComplete?: string;
  name?: string;
}) {
  const id = useId();
  const note = `${id}-note`;
  return (
    <div>
      <label for={id} class="mb-2 block text-label text-text-muted">
        {label}
      </label>
      <div
        class={`flex min-h-14 items-center gap-2 rounded-md border bg-inset px-4 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-text ${
          problem || invalid ? 'border-error' : 'border-edge'
        }`}
      >
        <input
          id={id}
          name={name}
          type={type as 'text'}
          value={value}
          placeholder={placeholder}
          autofocus={autoFocus}
          autocomplete={autoComplete}
          autocapitalize="none"
          spellcheck={false}
          aria-invalid={problem || invalid ? true : undefined}
          aria-describedby={hint || problem ? note : undefined}
          onInput={(e) => onChange((e.currentTarget as HTMLInputElement).value)}
          class="min-w-0 flex-1 bg-transparent py-3 text-subheading text-text outline-none placeholder:text-text-muted"
        />
        {trailing}
      </div>
      {problem ? (
        <p id={note} class="mt-2 text-secondary text-error">
          {problem}
        </p>
      ) : hint ? (
        <p id={note} class="mt-2 text-secondary text-text-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
