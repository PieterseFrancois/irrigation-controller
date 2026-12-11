// SPDX-License-Identifier: MIT
import { useEffect, useState } from 'preact/hooks';

/** True from tablet width up. Matches Tailwind's md breakpoint (48rem). */
export function useIsTablet(): boolean {
  const query = '(min-width: 48rem)';
  const [matches, setMatches] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const list = window.matchMedia(query);
    const onChange = (): void => setMatches(list.matches);
    list.addEventListener('change', onChange);
    return () => list.removeEventListener('change', onChange);
  }, []);
  return matches;
}

/** True on a tablet or wider that is held sideways: the layout with the zones beside the status. */
export function useIsWideLayout(): boolean {
  const query = '(min-width: 48rem) and (orientation: landscape)';
  const [matches, setMatches] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const list = window.matchMedia(query);
    const onChange = (): void => setMatches(list.matches);
    list.addEventListener('change', onChange);
    return () => list.removeEventListener('change', onChange);
  }, []);
  return matches;
}
