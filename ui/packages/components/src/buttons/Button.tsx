// SPDX-License-Identifier: MIT
import type { ComponentChildren, ComponentType } from 'preact';
import { pressable } from '../logic/interactive';

export enum ButtonVariant {
  /** Light fill. One per screen or sheet. */
  Primary = 'Primary',
  /** Lime fill, for starting water. */
  Start = 'Start',
  /** Transparent with an edge outline, the safe alternative such as Keep zone. */
  Ghost = 'Ghost',
  /** Transparent with error text and a 1.5 px error outline. Remove and Delete are never filled. */
  Remove = 'Remove',
  /** The only filled error button, because stopping must be found at once. */
  Stop = 'Stop',
}

export enum ButtonSize {
  /** 52 px tall. The default. */
  Normal = 'Normal',
  /** 44 px tall, the smallest allowed touch target. For buttons inside a row or a list. */
  Slim = 'Slim',
  /** As tall as Slim but with less room at the sides, for three buttons side by side. */
  Compact = 'Compact',
}

export type IconComponent = ComponentType<{
  size?: number;
  'aria-hidden'?: boolean;
  class?: string;
}>;

export type ButtonProps = {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Add an icon only when it helps. The word stays. */
  icon?: IconComponent;
  disabled?: boolean;
  type?: 'button' | 'submit';
  /** Stretch to the full width of the parent. */
  block?: boolean;
  /** A name for screen readers when the words on the button are short, for example "Corner" with a plus. */
  ariaLabel?: string;
  /** A custom fill, for example the colour of a water source. The words stay on it in dark ink. */
  accent?: string;
  onClick?: (event: MouseEvent) => void;
  children: ComponentChildren;
};

const variantClass: Record<ButtonVariant, string> = {
  [ButtonVariant.Primary]: 'bg-light-fill text-on-light hover:bg-light-fill/85',
  [ButtonVariant.Start]: 'bg-recycled text-on-light hover:bg-recycled/85',
  [ButtonVariant.Ghost]: 'border border-edge text-text hover:bg-glass',
  [ButtonVariant.Remove]: 'border-[1.5px] border-error text-error hover:bg-error-bg',
  [ButtonVariant.Stop]: 'bg-error text-on-error hover:bg-error/85',
};

/** An unavailable button is dashed and muted, so it is never mistaken for an active one. */
const disabledClass = 'cursor-not-allowed border border-dashed border-edge text-text-muted';

export function Button({
  variant = ButtonVariant.Primary,
  size = ButtonSize.Normal,
  icon: Icon,
  disabled = false,
  type = 'button',
  block = false,
  accent,
  ariaLabel,
  onClick,
  children,
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled}
      aria-label={ariaLabel}
      onClick={onClick}
      style={accent && !disabled ? { backgroundColor: accent } : undefined}
      class={`inline-flex ${size === ButtonSize.Normal ? 'h-13' : 'h-11'} min-h-touch min-w-touch items-center justify-center gap-2 rounded-pill ${size === ButtonSize.Compact ? 'px-3' : 'px-5'} text-label ${
        block ? 'w-full' : ''
      } ${disabled ? disabledClass : `${pressable} ${variantClass[variant]} ${accent ? 'text-on-light hover:brightness-90' : ''}`}`}
    >
      {Icon ? <Icon size={20} aria-hidden /> : null}
      {children}
    </button>
  );
}
