// SPDX-License-Identifier: MIT
import { describe, expect, it } from 'vitest';
import { LoadStatus, createResource } from './resource';

/** A promise the test settles by hand. */
function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe('resource', () => {
  it('starts loading with no data, then becomes ready', async () => {
    const resource = createResource(() => Promise.resolve([1, 2]));
    expect(resource.status.value).toBe(LoadStatus.Loading);
    expect(resource.data.value).toBeUndefined();
    await resource.refresh();
    expect(resource.status.value).toBe(LoadStatus.Ready);
    expect(resource.data.value).toEqual([1, 2]);
  });

  it('keeps the old data when a refresh fails', async () => {
    let fail = false;
    const resource = createResource(() =>
      fail ? Promise.reject(new Error('down')) : Promise.resolve('ok'),
    );
    await resource.refresh();
    fail = true;
    await resource.refresh();
    expect(resource.status.value).toBe(LoadStatus.Failed);
    expect(resource.data.value).toBe('ok');
    expect(resource.error.value).toBeInstanceOf(Error);
  });

  it('recovers after a failure', async () => {
    let fail = true;
    const resource = createResource(() =>
      fail ? Promise.reject(new Error('down')) : Promise.resolve(7),
    );
    await resource.refresh();
    expect(resource.status.value).toBe(LoadStatus.Failed);
    fail = false;
    await resource.refresh();
    expect(resource.status.value).toBe(LoadStatus.Ready);
    expect(resource.error.value).toBeUndefined();
  });

  it('ignores a fetch that finishes after a newer value was set', async () => {
    const slow = deferred<string>();
    const resource = createResource(() => slow.promise);
    const refreshing = resource.refresh();
    resource.set('from event');
    slow.resolve('stale');
    await refreshing;
    expect(resource.data.value).toBe('from event');
  });

  it('uses only the newest of two overlapping fetches', async () => {
    const first = deferred<string>();
    const second = deferred<string>();
    const queue = [first, second];
    const resource = createResource(() => queue.shift()!.promise);
    const a = resource.refresh();
    const b = resource.refresh();
    second.resolve('new');
    first.resolve('old');
    await Promise.all([a, b]);
    expect(resource.data.value).toBe('new');
  });

  it('updates the current value, and ignores an update before any data', async () => {
    const resource = createResource(() => Promise.resolve([1]));
    resource.update((list) => [...list, 2]);
    expect(resource.data.value).toBeUndefined();
    await resource.refresh();
    resource.update((list) => [...list, 2]);
    expect(resource.data.value).toEqual([1, 2]);
  });
});
