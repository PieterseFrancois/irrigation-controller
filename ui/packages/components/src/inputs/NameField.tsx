// SPDX-License-Identifier: MIT
import { Check, Pencil, X } from 'lucide-preact';
import { useEffect, useId, useRef, useState } from 'preact/hooks';
import { pressable } from '../logic/interactive';

export type NameFieldProps = {
  /** The small word over the box, for example "Name". */
  label: string;
  /** The name as it is now, or an empty string when there is none yet. */
  value: string;
  /** Called with the new name once the person confirms it. Never called for a name still being typed. */
  onChange: (value: string) => void;
  /** Why a name is not allowed, in words, or undefined when it is fine. */
  validate: (text: string) => string | undefined;
  placeholder?: string;
  disabled?: boolean;
  /** Tells the owner whether a name is being typed, so it can hold back Save until it is confirmed. */
  onEditingChange?: (editing: boolean) => void;
};

/**
 * A name that is shown, and changed on purpose. With a name set, the box is read only and a pencil
 * opens it for editing, with a tick to confirm and a cross to cancel. With no name yet it is open
 * straight away, because there is nothing to protect, and only the tick shows until one is set.
 * Nothing is changed until the tick, so a half typed name never reaches the owner.
 */
export function NameField({
  label,
  value,
  onChange,
  validate,
  placeholder,
  disabled = false,
  onEditingChange,
}: NameFieldProps) {
  const id = useId();
  const noteId = `${id}-note`;
  const input = useRef<HTMLInputElement>(null);
  const [editing, setEditing] = useState(value === '');
  const [draft, setDraft] = useState(value);
  const [touched, setTouched] = useState(false);
  const wasEditing = useRef(editing);

  const error = validate(draft);
  const shownError = editing && touched ? error : undefined;
  const hasName = value !== '';

  // Tell the owner when editing starts or stops, and put the cursor in the box when it opens.
  useEffect(() => {
    if (wasEditing.current !== editing) {
      onEditingChange?.(editing);
      if (editing) input.current?.focus();
    }
    wasEditing.current = editing;
  }, [editing]);

  // Start by telling the owner a new, empty name is being typed.
  useEffect(() => {
    onEditingChange?.(editing);
  }, []);

  // A name changed from outside, for example by loading the saved one, is shown as it is.
  useEffect(() => {
    if (!editing) setDraft(value);
  }, [value, editing]);

  function confirm(): void {
    setTouched(true);
    if (validate(draft) !== undefined) return;
    onChange(draft.trim().replace(/ {2,}/g, ' '));
    setEditing(false);
    setTouched(false);
  }

  function cancel(): void {
    setDraft(value);
    setTouched(false);
    setEditing(false);
  }

  const iconButton = `${pressable} relative inline-flex size-9 shrink-0 items-center justify-center rounded-full before:absolute before:-inset-1 before:content-[''] hover:bg-glass disabled:cursor-default disabled:opacity-40 disabled:hover:bg-transparent`;

  return (
    <div>
      <div
        class={`flex min-h-15 items-center gap-2 rounded-md border bg-inset px-4 py-2 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-text ${
          shownError ? 'border-error' : 'border-edge'
        } ${disabled ? 'opacity-60' : ''}`}
      >
        <label for={id} class="min-w-0 flex-1">
          <span class="mb-0.5 block text-secondary text-text-muted">{label}</span>
          <input
            ref={input}
            id={id}
            type="text"
            value={editing ? draft : value}
            readOnly={!editing}
            disabled={disabled}
            placeholder={placeholder}
            autocomplete="off"
            aria-invalid={shownError ? 'true' : undefined}
            aria-describedby={shownError ? noteId : undefined}
            onInput={(e) => {
              setDraft((e.currentTarget as HTMLInputElement).value);
              setTouched(true);
            }}
            onKeyDown={(e) => {
              if (!editing) return;
              if (e.key === 'Enter') {
                e.preventDefault();
                confirm();
              } else if (e.key === 'Escape' && hasName) {
                e.preventDefault();
                e.stopPropagation();
                cancel();
              }
            }}
            class="block w-full min-w-0 bg-transparent py-0.5 text-subheading leading-6 text-text outline-none placeholder:font-normal placeholder:text-text-muted"
          />
        </label>

        {editing ? (
          <>
            <button
              type="button"
              aria-label={`Confirm ${label.toLowerCase()}`}
              disabled={disabled || draft.trim() === '' || error !== undefined}
              onClick={confirm}
              class={iconButton}
            >
              <Check size={18} aria-hidden />
            </button>
            {hasName ? (
              <button
                type="button"
                aria-label={`Cancel changing ${label.toLowerCase()}`}
                disabled={disabled}
                onClick={cancel}
                class={iconButton}
              >
                <X size={18} aria-hidden />
              </button>
            ) : null}
          </>
        ) : (
          <button
            type="button"
            aria-label={`Change ${label.toLowerCase()}`}
            disabled={disabled}
            onClick={() => {
              setDraft(value);
              setEditing(true);
            }}
            class={iconButton}
          >
            <Pencil size={16} aria-hidden />
          </button>
        )}
      </div>
      {shownError ? (
        <p id={noteId} role="alert" class="mt-2 px-1 text-secondary text-error">
          {shownError}
        </p>
      ) : null}
    </div>
  );
}
