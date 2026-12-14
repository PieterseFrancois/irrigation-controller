// SPDX-License-Identifier: MIT
import { TriangleAlert } from 'lucide-preact';
import { pressable } from '../logic/interactive';

export enum BannerKind {
  /** Solid error fill. Says what is wrong and that the app is retrying. */
  Offline = 'Offline',
  /** Solid warning fill, with a Clear button. */
  Override = 'Override',
}

export type BannerProps = {
  kind: BannerKind;
  message: string;
  /** Required for Override: the 44 px outlined Clear button. */
  action?: { label: string; onClick: () => void };
};

/**
 * A full width strip above the page header. It stays until the problem is gone or cleared.
 * Always an alert icon, words and, where it can be acted on, an action.
 */
export function Banner({ kind, message, action }: BannerProps) {
  const offline = kind === BannerKind.Offline;
  return (
    <div
      role={offline ? 'alert' : 'status'}
      class={`w-full py-2 ${offline ? 'bg-error text-on-error' : 'bg-warning text-on-warning'}`}
    >
      {/* The colour runs edge to edge. The words and the button line up with the page below. */}
      <div class="mx-auto flex w-full max-w-[1100px] items-center gap-3 px-4 md:px-6">
        <TriangleAlert size={20} aria-hidden class="shrink-0" />
        <p class="flex-1 text-label">{message}</p>
        {action ? (
          <button
            type="button"
            onClick={action.onClick}
            class={`${pressable} h-11 min-h-touch min-w-touch rounded-pill border-[1.5px] border-current px-5 text-label ${
              offline ? 'hover:bg-on-error/15' : 'hover:bg-on-warning/15'
            }`}
          >
            {action.label}
          </button>
        ) : null}
      </div>
    </div>
  );
}
