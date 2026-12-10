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
