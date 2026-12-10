// SPDX-License-Identifier: MIT
import type { ComponentChildren, RefObject } from 'preact';
import { useEffect, useRef } from 'preact/hooks';

export type ModalProps = {
  open: boolean;
  /** Called for Escape and for a tap on the dimmed background. The owner then sets open to false. */
  onClose: () => void;
  /** The id of the heading that names this modal. */
  labelledBy: string;
  /** Position and look. The native dialog element does the rest. */
  class: string;
  /** Lets the owner reach the dialog element, for example to move it while dragging. */
  dialogRef?: RefObject<HTMLDialogElement | null>;
  children: ComponentChildren;
};

/**
 * The shared base of Sheet and Dialog. It uses the browser's own modal dialog, which keeps focus
 * inside, makes the page behind it inert, closes on Escape and returns focus to what opened it.
 */
export function Modal({
  open,
  onClose,
  labelledBy,
  class: className,
  dialogRef,
  children,
}: ModalProps) {
  const own = useRef<HTMLDialogElement>(null);
  const ref = dialogRef ?? own;

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (open && !el.open) el.showModal();
    if (!open && el.open) el.close();
  }, [open]);

  // The page behind must not scroll while a modal is open.
  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={labelledBy}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      // A tap on the dimmed background lands on the dialog element itself, not on its content.
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
      class={`${className} text-text backdrop:bg-green-shadow/70`}
    >
      {open ? children : null}
    </dialog>
  );
}
