// SPDX-License-Identifier: MIT
import { Pencil } from 'lucide-preact';
import { useId } from 'preact/hooks';

export type TextFieldProps = {
  /** The small word over the box, for example "Name". */
  label: string;
  value: string;
  onChange: (value: string) => void;
  /** Why the text is not allowed. Shown under the box, and the box is marked as wrong. */
  error?: string;
  /** Help that is always shown under the box while there is no error. */
  hint?: string;
  placeholder?: string;
  disabled?: boolean;
  autoFocus?: boolean;
};

/**
 * A single line of text in a box with its label over it. It never cuts the text short: if it is
 * not allowed, the `error` says why and the person decides what to change.
 */
export function TextField({
  label,
  value,
  onChange,
  error,
  hint,
  placeholder,
  disabled = false,
  autoFocus = false,
}: TextFieldProps) {
  const id = useId();
  const noteId = `${id}-note`;
  const note = error ?? hint;
  return (
    <div>
      <label
        for={id}
        class={`flex min-h-15 cursor-text items-center gap-3 rounded-md border bg-inset px-4 py-2 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-text ${
          error ? 'border-error' : 'border-edge'
        } ${disabled ? 'opacity-60' : ''}`}
      >
        <span class="min-w-0 flex-1">
          <span class="mb-0.5 block text-secondary text-text-muted">{label}</span>
          <input
            id={id}
            type="text"
            value={value}
            placeholder={placeholder}
            disabled={disabled}
            autofocus={autoFocus}
            autocomplete="off"
            aria-invalid={error ? 'true' : undefined}
            aria-describedby={note ? noteId : undefined}
            onInput={(e) => onChange((e.currentTarget as HTMLInputElement).value)}
            class="block w-full min-w-0 bg-transparent py-0.5 text-subheading leading-6 text-text outline-none placeholder:font-normal placeholder:text-text-muted"
          />
        </span>
        <Pencil size={16} aria-hidden class="shrink-0 text-text-muted" />
      </label>
      {note ? (
        <p
          id={noteId}
          role={error ? 'alert' : undefined}
          class={`mt-2 px-1 text-secondary ${error ? 'text-error' : 'text-text-muted'}`}
        >
          {note}
        </p>
      ) : null}
    </div>
  );
}
