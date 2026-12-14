// SPDX-License-Identifier: MIT
import { X } from 'lucide-preact';
import type { ComponentChildren } from 'preact';
import { useEffect, useId, useRef } from 'preact/hooks';
import { pressable } from '../logic/interactive';
import { Modal } from './Modal';
import { shouldDismiss } from '../logic/sheetDrag';

export type SheetProps = {
  open: boolean;
  onClose: () => void;
  title: string;
  /** A line under the title, for example what a zone may use. */
  subtitle?: string;
  /** Something before the title, for example a tile with a zone number. */
  lead?: ComponentChildren;
  children: ComponentChildren;
  /** Pinned under the content, usually the Save button. */
  footer?: ComponentChildren;
};

/**
 * A panel for choosing or editing one thing. On a phone it comes up from the bottom of the screen
 * and can be dragged down to close. From tablet width up it is a centred dialog with all its
 * corners rounded, because a panel stuck to the bottom of a wide screen is far from where the
 * person is looking, and there is no drag handle.
 */
export function Sheet({ open, onClose, title, subtitle, lead, children, footer }: SheetProps) {
  const titleId = useId();
  const panel = useRef<HTMLDialogElement>(null);
  const drag = useRef<{ startY: number; startAt: number } | null>(null);

  // Each time it opens, start from rest, not from wherever the last drag left it.
  useEffect(() => {
    if (open && panel.current) {
      panel.current.style.transition = '';
      panel.current.style.transform = '';
    }
  }, [open]);

  function onDragStart(e: PointerEvent): void {
    drag.current = { startY: e.clientY, startAt: e.timeStamp };
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    if (panel.current) panel.current.style.transition = 'none';
  }

  function onDragMove(e: PointerEvent): void {
    if (!drag.current || !panel.current) return;
    const distance = Math.max(0, e.clientY - drag.current.startY);
    panel.current.style.transform = `translateY(${distance}px)`;
  }

  function onDragEnd(e: PointerEvent): void {
    const el = panel.current;
    const start = drag.current;
    drag.current = null;
    if (!el || !start) return;
    const distance = e.clientY - start.startY;
    el.style.transition = 'transform 200ms ease-out';
    if (shouldDismiss(distance, e.timeStamp - start.startAt, el.offsetHeight)) {
      el.style.transform = 'translateY(100%)';
      setTimeout(onClose, 200);
    } else {
      el.style.transform = '';
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      labelledBy={titleId}
      dialogRef={panel}
      class="fixed inset-x-0 top-auto bottom-0 m-0 mx-auto max-h-[90dvh] w-full max-w-full overflow-y-auto rounded-t-sheet border border-b-0 border-edge bg-green-shadow px-4 pt-2 pb-[calc(1rem+env(safe-area-inset-bottom))] shadow-dialog md:inset-y-0 md:m-auto md:h-fit md:max-h-[85dvh] md:max-w-[520px] md:rounded-sheet md:border-b md:px-6 md:pt-5 md:pb-6"
    >
      {/* The handle, phone only. Drag it down to close. The tall hit area makes it easy to grab. */}
      <div
        aria-hidden
        onPointerDown={onDragStart}
        onPointerMove={onDragMove}
        onPointerUp={onDragEnd}
        onPointerCancel={onDragEnd}
        class="-mx-4 -mt-2 mb-1 flex cursor-grab touch-none justify-center py-3 active:cursor-grabbing md:hidden"
      >
        <div class="h-1 w-10 rounded-full bg-edge" />
      </div>
      <div class="mb-4 flex items-center justify-between gap-3">
        <div class="flex min-w-0 flex-1 items-center gap-3">
          {lead}
          <div class="min-w-0">
            <h2 id={titleId} class="truncate text-heading">
              {title}
            </h2>
            {subtitle ? <p class="truncate text-secondary text-text-muted">{subtitle}</p> : null}
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          class={`${pressable} inline-flex size-11 shrink-0 items-center justify-center rounded-full border border-edge hover:bg-glass`}
        >
          <X size={18} aria-hidden />
        </button>
      </div>
      {children}
      {footer ? <div class="mt-4">{footer}</div> : null}
    </Modal>
  );
}
