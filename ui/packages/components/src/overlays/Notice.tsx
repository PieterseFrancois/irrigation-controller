// SPDX-License-Identifier: MIT
import { Info, TriangleAlert } from 'lucide-preact';
import type { ComponentChildren } from 'preact';
import { pressable } from '../logic/interactive';

export enum NoticeTone {
  /** An outlined amber card: something is armed or needs care, for example the bypass. */
  Warning = 'Warning',
  /** A solid error card: something went wrong, for example a rejected start or a controller fault. */
  Error = 'Error',
  /** A quiet glass card: information only. */
  Info = 'Info',
}

export type NoticeProps = {
  tone: NoticeTone;
  children: ComponentChildren;
  /** A 44 px outlined button on the right, for example Cancel or Clear fault. */
  action?: { label: string; onClick: () => void };
};

const toneClass: Record<NoticeTone, string> = {
  [NoticeTone.Warning]: 'border border-warning bg-warning-bg text-warning',
  [NoticeTone.Error]: 'bg-error text-on-error',
  [NoticeTone.Info]: 'border border-edge bg-glass text-text',
};

const actionHover: Record<NoticeTone, string> = {
  [NoticeTone.Warning]: 'hover:bg-warning/15',
  [NoticeTone.Error]: 'hover:bg-on-error/15',
  [NoticeTone.Info]: 'hover:bg-glass',
};

/**
 * A card inside a page for one thing the person should know. Always an icon and words, never
 * colour alone. For the strips above every page, use Banner.
 */
export function Notice({ tone, children, action }: NoticeProps) {
  const Icon = tone === NoticeTone.Info ? Info : TriangleAlert;
  return (
    <div
      role={tone === NoticeTone.Error ? 'alert' : 'status'}
      class={`flex w-full items-center gap-3 rounded-lg px-4 py-3 ${toneClass[tone]}`}
    >
      <Icon size={20} aria-hidden class="shrink-0" />
      <p class="flex-1 text-label">{children}</p>
      {action ? (
        <button
          type="button"
          onClick={action.onClick}
          class={`${pressable} h-11 min-h-touch min-w-touch shrink-0 rounded-pill border-[1.5px] border-current px-5 text-label ${actionHover[tone]}`}
        >
          {action.label}
        </button>
      ) : null}
    </div>
  );
}
