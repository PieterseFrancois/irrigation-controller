// SPDX-License-Identifier: MIT
import { Check } from 'lucide-preact';
import { pressable } from '../logic/interactive';

export type ToggleProps = {
  checked: boolean;
  onChange: (checked: boolean) => void;
  /** Names the switch for screen readers, for example "Search and filters". */
  label: string;
  disabled?: boolean;
};

/**
 * An on and off switch. The word On or Off is always shown beside it, and the knob carries a tick
 * when on, so the state never relies on colour alone. The tap area is 44 px high.
 */
export function Toggle({ checked, onChange, label, disabled = false }: ToggleProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      class={`${disabled ? 'cursor-default opacity-50' : pressable} inline-flex min-h-touch shrink-0 items-center gap-3`}
    >
      <span aria-hidden class="text-caption text-text-muted">
        {checked ? 'On' : 'Off'}
      </span>
      <span
        aria-hidden
        class={`relative h-8 w-14 shrink-0 rounded-pill border border-edge transition-colors ${
          checked ? 'bg-light-fill' : 'bg-inset'
        }`}
      >
        <span
          class={`absolute top-[3px] inline-flex size-6 items-center justify-center rounded-full transition-all ${
            checked ? 'left-[calc(100%-27px)] bg-ink text-text' : 'left-[3px] bg-text-muted/60'
          }`}
        >
          {checked ? <Check size={14} /> : null}
        </span>
      </span>
    </button>
  );
}
