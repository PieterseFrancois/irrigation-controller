// SPDX-License-Identifier: MIT
import { useEffect, useState } from 'preact/hooks';

export type Fetched<T> = { data: T | undefined; loading: boolean; error: string | undefined };

/**
 * Loads something when the page opens and again when `deps` change, and keeps the last answer
 * while it loads the next, so a chart does not flash empty when the range changes. A slow answer
 * for an earlier choice is dropped.
 */
export function useFetched<T>(load: () => Promise<T>, deps: unknown[]): Fetched<T> {
  const [state, setState] = useState<Fetched<T>>({
    data: undefined,
    loading: true,
    error: undefined,
  });
  useEffect(() => {
    let current = true;
    setState((s) => ({ ...s, loading: true }));
    load().then(
      (data) => {
        if (current) setState({ data, loading: false, error: undefined });
      },
      (e: unknown) => {
        if (current)
          setState((s) => ({
            ...s,
            loading: false,
            error: e instanceof Error ? e.message : 'Could not load this.',
          }));
      },
    );
    return () => {
      current = false;
    };
  }, deps);
  return state;
}
