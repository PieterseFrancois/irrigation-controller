// SPDX-License-Identifier: MIT
import { computed, signal, type ReadonlySignal } from '@preact/signals';

export enum LoadStatus {
  /** Nothing has arrived yet. */
  Loading = 'Loading',
  Ready = 'Ready',
  /** The last fetch failed. Older data, if any, is kept. */
  Failed = 'Failed',
}

/**
 * One piece of controller data as signals. A refresh keeps showing the old value while it loads.
 * If an event sets a newer value while a fetch is in flight, the older fetch is discarded.
 */
export type Resource<T> = {
  readonly status: ReadonlySignal<LoadStatus>;
  readonly data: ReadonlySignal<T | undefined>;
  readonly error: ReadonlySignal<unknown>;
  refresh(): Promise<void>;
  /** Replace the value, for example from a live event. */
  set(value: T): void;
  /** Change the current value, for example to add or remove an item. Ignored until data exists. */
  update(change: (current: T) => T): void;
};

export function createResource<T>(fetchValue: () => Promise<T>): Resource<T> {
  const data = signal<T | undefined>(undefined);
  const status = signal(LoadStatus.Loading);
  const error = signal<unknown>(undefined);
  let latest = 0;

  return {
    status: computed(() => status.value),
    data: computed(() => data.value),
    error: computed(() => error.value),

    async refresh() {
      const ticket = ++latest;
      try {
        const value = await fetchValue();
        if (ticket !== latest) return;
        data.value = value;
        error.value = undefined;
        status.value = LoadStatus.Ready;
      } catch (e) {
        if (ticket !== latest) return;
        error.value = e;
        status.value = LoadStatus.Failed;
      }
    },

    set(value) {
      latest++;
      data.value = value;
      error.value = undefined;
      status.value = LoadStatus.Ready;
    },

    update(change) {
      if (data.value === undefined) return;
      latest++;
      data.value = change(data.value);
    },
  };
}
