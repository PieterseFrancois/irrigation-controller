// SPDX-License-Identifier: MIT
import { useEffect, useRef, useState } from 'preact/hooks';

/** How far from an edge the fade reaches, in px. */
const FADE_PX = 28;

/**
 * For a scrolling list: fades the edge that has more content beyond it, so a row that is cut off
 * at the top or bottom melts away instead of ending sharply. Nothing is faded at an end of the list,
 * and nothing at all when the list is short enough not to scroll.
 * Put `ref` on the scrolling element, `onScroll` on it, and spread `style` on it.
 */
export function useScrollFade<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [more, setMore] = useState({ above: false, below: false });

  function measure(): void {
    const el = ref.current;
    if (!el) return;
    const above = el.scrollTop > 1;
    const below = el.scrollTop + el.clientHeight < el.scrollHeight - 1;
    setMore((m) => (m.above === above && m.below === below ? m : { above, below }));
  }

  // The list grows and shrinks as zones change, and the card as the window does.
  useEffect(() => {
    measure();
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  });

  const top = more.above ? `transparent 0, #000 ${FADE_PX}px` : '#000 0, #000 0';
  const bottom = more.below ? `#000 calc(100% - ${FADE_PX}px), transparent 100%` : '#000 100%';
  const mask = `linear-gradient(to bottom, ${top}, ${bottom})`;
  return {
    ref,
    onScroll: measure,
    style: { maskImage: mask, WebkitMaskImage: mask },
  };
}
