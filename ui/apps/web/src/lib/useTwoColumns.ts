// SPDX-License-Identifier: MIT
import type { RefObject } from 'preact';
import { useEffect, useState } from 'preact/hooks';

/**
 * Whether a list should run in two columns: only when it is allowed to, and only when it would not
 * fit in one column without scrolling. A short list stays in one column and keeps its natural row
 * height. The decision compares the height the rows need in one column with the room there is, so
 * it does not flip back and forth when the columns change the height.
 */
export function useTwoColumns(
  list: RefObject<HTMLElement | null>,
  count: number,
  allowed: boolean,
): boolean {
  const [two, setTwo] = useState(false);

  useEffect(() => {
    const el = list.current;
    if (!el) return;
    const measure = () => {
      const row = el.firstElementChild?.getBoundingClientRect().height ?? 0;
      const needed = row * count;
      setTwo(allowed && count > 1 && needed > el.clientHeight + 1);
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [list, count, allowed]);

  return two;
}
