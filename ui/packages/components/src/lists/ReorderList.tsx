// SPDX-License-Identifier: MIT
import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { dropIndex, movedTooFar, moveKey, shiftFor, type Key } from '../logic/reorder';

export type ReorderListProps<T> = {
  items: T[];
  itemKey: (item: T) => Key;
  /**
   * Called with every key in the new order. Return a promise to have the list put the old order
   * back if it fails. The list shows the new order straight away.
   */
  onReorder: (keys: Key[]) => void | Promise<void>;
  renderItem: (item: T, state: { index: number; dragging: boolean }) => ComponentChildren;
  /** Names the list for screen readers. */
  label: string;
  /** Turns reordering off, for example while the controller cannot be reached. */
  disabled?: boolean;
  /** How long a row is held before it can be dragged. Default 350 ms. */
  holdMs?: number;
};

type Active = {
  key: Key;
  index: number;
  startY: number;
  height: number;
  centre: number;
  otherCentres: number[];
  /** Where the row would land now. Kept here as well as in state, which is read a render late. */
  drop: number;
};

/**
 * A list whose rows are reordered by pressing and holding one, then dragging it. A quick swipe
 * still scrolls the page. The keyboard works too: focus a row and press Alt with the up or down
 * arrow. Buttons inside a row stay ordinary buttons and do not start a drag.
 */
export function ReorderList<T>({
  items,
  itemKey,
  onReorder,
  renderItem,
  label,
  disabled = false,
  holdMs = 350,
}: ReorderListProps<T>) {
  const list = useRef<HTMLOListElement>(null);
  const rows = useRef(new Map<Key, HTMLLIElement>());
  const press = useRef<{
    key: Key;
    index: number;
    startX: number;
    startY: number;
    timer: ReturnType<typeof setTimeout>;
  } | null>(null);
  const active = useRef<Active | null>(null);

  /** The new order while a change is on its way to the controller. */
  const [pending, setPending] = useState<Key[] | null>(null);
  const [dragKey, setDragKey] = useState<Key | null>(null);
  const [offsetY, setOffsetY] = useState(0);
  const [dropAt, setDropAt] = useState(0);

  // A fresh list from the controller replaces the order shown while it was changing.
  useEffect(() => setPending(null), [items]);

  const keys = items.map(itemKey);
  const ordered =
    pending && pending.length === keys.length && pending.every((k) => keys.includes(k))
      ? pending.map((k) => items[keys.indexOf(k)] as T)
      : items;
  const orderedKeys = ordered.map(itemKey);

  // Once a drag is on, the page must not scroll under the finger.
  useEffect(() => {
    const el = list.current;
    if (!el) return;
    const block = (e: TouchEvent): void => {
      if (active.current) e.preventDefault();
    };
    el.addEventListener('touchmove', block, { passive: false });
    return () => el.removeEventListener('touchmove', block);
  }, []);

  useEffect(
    () => () => {
      if (press.current) clearTimeout(press.current.timer);
    },
    [],
  );

  function commit(next: Key[]): void {
    setPending(next);
    const result = onReorder(next);
    if (result && typeof result.catch === 'function') void result.catch(() => setPending(null));
  }

  function reset(): void {
    if (press.current) clearTimeout(press.current.timer);
    press.current = null;
    active.current = null;
    setDragKey(null);
    setOffsetY(0);
  }

  function startDrag(key: Key, index: number, startY: number): void {
    const el = rows.current.get(key);
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const others: number[] = [];
    orderedKeys.forEach((k, i) => {
      if (i === index) return;
      const r = rows.current.get(k)?.getBoundingClientRect();
      if (r) others.push(r.top + r.height / 2);
    });
    active.current = {
      key,
      index,
      startY,
      height: rect.height,
      centre: rect.top + rect.height / 2,
      otherCentres: others,
      drop: index,
    };
    setDragKey(key);
    setDropAt(index);
    setOffsetY(0);
    navigator.vibrate?.(10);
  }

  function onPointerDown(e: PointerEvent, key: Key, index: number): void {
    if (disabled || (e.pointerType === 'mouse' && e.button !== 0)) return;
    if ((e.target as HTMLElement).closest('button, a, input, select, textarea')) return;
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    const timer = setTimeout(() => {
      if (press.current) startDrag(key, index, press.current.startY);
    }, holdMs);
    press.current = { key, index, startX: e.clientX, startY: e.clientY, timer };
  }

  function onPointerMove(e: PointerEvent): void {
    const a = active.current;
    if (a) {
      const offset = e.clientY - a.startY;
      a.drop = dropIndex(a.centre + offset, a.otherCentres);
      setOffsetY(offset);
      setDropAt(a.drop);
      return;
    }
    const p = press.current;
    // Moving before the hold finishes is a scroll, so the hold is dropped.
    if (p && movedTooFar(e.clientX - p.startX, e.clientY - p.startY)) reset();
  }

  function onPointerUp(): void {
    const a = active.current;
    if (a) {
      const next = moveKey(orderedKeys, a.index, a.drop);
      reset();
      if (next !== orderedKeys) commit(next);
      return;
    }
    reset();
  }

  function onKeyDown(e: KeyboardEvent, index: number): void {
    if (e.key === 'Escape' && active.current) {
      reset();
      return;
    }
    if (disabled || !e.altKey || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown')) return;
    e.preventDefault();
    const to = index + (e.key === 'ArrowUp' ? -1 : 1);
    if (to < 0 || to >= orderedKeys.length) return;
    const key = orderedKeys[index] as Key;
    commit(moveKey(orderedKeys, index, to));
    queueMicrotask(() => rows.current.get(key)?.focus());
  }

  const fromIndex = active.current?.index ?? 0;
  return (
    <ol ref={list} aria-label={label} class="flex flex-col gap-3">
      {ordered.map((item, index) => {
        const key = itemKey(item);
        const dragging = dragKey === key;
        let style: Record<string, string> | undefined;
        if (dragKey !== null && active.current) {
          const shift = dragging
            ? offsetY
            : shiftFor(index, fromIndex, dropAt, active.current.height + 12);
          style = { transform: `translateY(${shift}px)` };
        }
        return (
          <li
            key={key}
            ref={(el) => {
              if (el) rows.current.set(key, el);
              else rows.current.delete(key);
            }}
            tabIndex={0}
            style={style}
            onPointerDown={(e) => onPointerDown(e, key, index)}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={reset}
            onContextMenu={(e) => e.preventDefault()}
            onKeyDown={(e) => onKeyDown(e, index)}
            class={`relative touch-pan-y select-none ${disabled ? '' : 'cursor-grab'} ${
              dragging
                ? 'z-10 rounded-md bg-green-shadow shadow-dialog ring-2 ring-light-fill'
                : dragKey !== null
                  ? 'opacity-60 transition-transform duration-150'
                  : ''
            }`}
          >
            {renderItem(item, { index, dragging })}
          </li>
        );
      })}
    </ol>
  );
}
