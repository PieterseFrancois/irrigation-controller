// SPDX-License-Identifier: MIT
import { TriangleAlert } from 'lucide-preact';
import type { ComponentChildren } from 'preact';
import { Button, Dialog, HoldButton, HoldTone } from '@irrigation/components';

/** How long the button is held for a change that is hard to undo. Longer than the 3 second override hold. */
export const CONFIRM_HOLD_MS = 5000;

/**
 * A confirmation that cannot be done by a stray tap: the safe choice is a button, and the action is
 * a button that must be held for 5 seconds. People who cannot hold have a hidden alternative that
 * appears when it is focused. Use it where a change loosens a safety rule or cannot be undone.
 */
export function HoldConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  children,
  warning,
  keepLabel,
  holdLabel,
  alternativeLabel,
  danger = false,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  /** What will happen. */
  children: ComponentChildren;
  /** An amber line that says what makes this serious, for example "This cannot be undone." */
  warning?: string;
  /** The safe button, for example "Keep two sources". */
  keepLabel: string;
  /** The held button, for example "Hold to stop using Recycled". */
  holdLabel: string;
  /** The hidden button for people who cannot hold, for example "Stop using Recycled". */
  alternativeLabel: string;
  /** Red instead of amber, for a change that cannot be undone. */
  danger?: boolean;
}) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={title}
      actions={
        <>
          <Button block onClick={onClose}>
            {keepLabel}
          </Button>
          <HoldButton
            label={holdLabel}
            tone={danger ? HoldTone.Danger : HoldTone.Caution}
            durationMs={CONFIRM_HOLD_MS}
            onComplete={onConfirm}
            alternative={{ label: alternativeLabel, onActivate: onConfirm }}
          />
        </>
      }
    >
      <div class="flex flex-col gap-3">
        <p>{children}</p>
        {warning ? (
          <p class={`flex items-start gap-2 text-label ${danger ? 'text-error' : 'text-warning'}`}>
            <TriangleAlert size={18} aria-hidden class="mt-0.5 shrink-0" />
            {warning}
          </p>
        ) : null}
      </div>
    </Dialog>
  );
}
