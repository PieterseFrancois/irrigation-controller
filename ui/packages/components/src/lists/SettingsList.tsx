// SPDX-License-Identifier: MIT
import { ChevronRight } from 'lucide-preact';
import type { ComponentChildren } from 'preact';
import { useId } from 'preact/hooks';
import type { IconComponent } from '../buttons/Button';
import { pressable } from '../logic/interactive';

/** A group of settings: a small label over a card of rows. */
export function SettingsSection({
  label,
  children,
}: {
  /** For example "Watering". Shown in capitals. */
  label: string;
  children: ComponentChildren;
}) {
  const id = useId();
  return (
    <section aria-labelledby={id} class="mb-6">
      <h2 id={id} class="mb-2 px-1 text-overline text-text-muted uppercase">
        {label}
      </h2>
      <div class="divide-y divide-edge rounded-lg border border-edge bg-glass px-4">{children}</div>
    </section>
  );
}

export type SettingsRowProps = {
  icon?: IconComponent;
  /** A colour for the icon, for example a water source's own colour. Default is the text colour. */
  iconColour?: string;
  title: string;
  /** A small line over the title, for example "First source". */
  eyebrow?: string;
  /** One line under the title. */
  subtitle?: string;
  /** What is set now, shown on the right: "14", "15 min". */
  value?: ComponentChildren;
  /** Makes the row a link to another page. */
  href?: string;
  /** Makes the row a button, for example one that opens a sheet. */
  onClick?: () => void;
  /** Another control on the right instead of a chevron, such as a switch. The row is then not a link. */
  control?: ComponentChildren;
  disabled?: boolean;
};

/**
 * One line of a settings card. A row is either a link or a button (with a chevron), or it holds a
 * control such as a switch. A row with a control is never tappable as a whole, so it cannot be
 * changed by accident. A row with only a value, such as a version number, has no chevron.
 */
export function SettingsRow({
  icon: Icon,
  iconColour,
  title,
  eyebrow,
  subtitle,
  value,
  href,
  onClick,
  control,
  disabled = false,
}: SettingsRowProps) {
  // A row with nowhere to go and nothing to change only shows a value, so it has no chevron.
  const shownOnly = href === undefined && !onClick && !control;
  const body = (
    <>
      {Icon ? (
        <span
          aria-hidden
          style={iconColour ? { color: iconColour } : undefined}
          class="inline-flex size-10 shrink-0 items-center justify-center rounded-md bg-glass"
        >
          <Icon size={20} />
        </span>
      ) : null}
      <span class="min-w-0 flex-1 text-left">
        {eyebrow ? <span class="block text-caption text-text-muted">{eyebrow}</span> : null}
        <span class="block text-subheading">{title}</span>
        {subtitle ? <span class="block text-secondary text-text-muted">{subtitle}</span> : null}
      </span>
      {value !== undefined ? <span class="shrink-0 text-label tabular">{value}</span> : null}
      {control || shownOnly ? null : (
        <ChevronRight size={18} aria-hidden class="shrink-0 text-text-muted" />
      )}
    </>
  );
  const rowClass = 'flex min-h-16 w-full items-center gap-3 py-3';

  if (control) {
    return (
      <div class={`${rowClass} ${disabled ? 'opacity-50' : ''}`}>
        <span class="flex min-w-0 flex-1 items-center gap-3">
          {Icon ? (
            <span
              aria-hidden
              style={iconColour ? { color: iconColour } : undefined}
              class="inline-flex size-10 shrink-0 items-center justify-center rounded-md bg-glass"
            >
              <Icon size={20} />
            </span>
          ) : null}
          <span class="min-w-0 flex-1">
            {eyebrow ? <span class="block text-caption text-text-muted">{eyebrow}</span> : null}
            <span class="block text-subheading">{title}</span>
            {subtitle ? <span class="block text-secondary text-text-muted">{subtitle}</span> : null}
          </span>
        </span>
        {control}
      </div>
    );
  }
  if (href !== undefined && !disabled) {
    return (
      <a href={href} class={`${rowClass} ${pressable}`}>
        {body}
      </a>
    );
  }
  if (shownOnly) {
    return <div class={rowClass}>{body}</div>;
  }
  return (
    <button
      type="button"
      disabled={disabled || !onClick}
      onClick={onClick}
      class={`${rowClass} ${disabled ? 'cursor-default opacity-50' : onClick ? pressable : ''}`}
    >
      {body}
    </button>
  );
}
