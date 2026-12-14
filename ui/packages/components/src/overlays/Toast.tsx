// SPDX-License-Identifier: MIT
import { Check } from 'lucide-preact';
import { useEffect } from 'preact/hooks';

export type ToastProps = {
  message: string;
  /** The one thing that can be done about it, for example Undo. */
  actionLabel?: string;
  onAction?: () => void;
  onDismiss: () => void;
  /** How long it stays before it goes by itself. Default 6 seconds. */
  durationMs?: number;
};

/**
 * A short message over the page, above the tab bar, for something that has just happened. It can
 * offer one action, such as Undo, and goes by itself. It is announced to screen readers.
 */
export function Toast({
  message,
  actionLabel,
  onAction,
  onDismiss,
  durationMs = 6000,
}: ToastProps) {
  useEffect(() => {
    const timer = setTimeout(onDismiss, durationMs);
    return () => clearTimeout(timer);
  }, [message, durationMs]);
  return (
    <div
      role="status"
      class="fixed inset-x-4 bottom-[calc(69px+16px+env(safe-area-inset-bottom))] z-30 mx-auto flex max-w-md items-center justify-between gap-3 rounded-pill bg-light-fill px-5 py-3 text-on-light shadow-dialog"
    >
      <span class="flex min-w-0 items-center gap-3 text-label">
        <Check size={18} aria-hidden class="shrink-0" />
        <span class="min-w-0">{message}</span>
      </span>
      {actionLabel ? (
        <button
          type="button"
          onClick={() => {
            onAction?.();
            onDismiss();
          }}
          class="inline-flex min-h-touch shrink-0 cursor-pointer items-center text-label underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-on-light"
        >
          {actionLabel}
        </button>
      ) : null}
    </div>
  );
}
