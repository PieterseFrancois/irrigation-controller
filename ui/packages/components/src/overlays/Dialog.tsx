// SPDX-License-Identifier: MIT
import type { ComponentChildren } from 'preact';
import { useId } from 'preact/hooks';
import { Modal } from './Modal';

export type DialogProps = {
  open: boolean;
  onClose: () => void;
  title: string;
  /** What will happen, in plain words. */
  children: ComponentChildren;
  /** The buttons, stacked full width. Put the safe choice last, for example Keep it. */
  actions: ComponentChildren;
};

/** A centred confirmation. Use it to confirm a destructive or hard to undo action. */
export function Dialog({ open, onClose, title, children, actions }: DialogProps) {
  const titleId = useId();
  return (
    <Modal
      open={open}
      onClose={onClose}
      labelledBy={titleId}
      class="m-auto w-[calc(100%-2rem)] max-w-[420px] rounded-sheet border border-edge bg-green-shadow p-5 shadow-dialog"
    >
      <h2 id={titleId} class="text-heading">
        {title}
      </h2>
      <div class="mt-3 text-body">{children}</div>
      <div class="mt-4 flex flex-col gap-2">{actions}</div>
    </Modal>
  );
}
