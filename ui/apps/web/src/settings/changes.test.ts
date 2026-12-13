// SPDX-License-Identifier: MIT
import { describe, expect, it } from 'vitest';
import { MockController } from '@irrigation/api';
import { createResource } from '../store';
import { changeSettings, changeSource } from './changes';

const NOW = 1_800_000_000;

async function setup() {
  const mock = new MockController({ now: () => NOW });
  const settings = createResource(() => mock.settings());
  await settings.refresh();
  return { mock, settings, deps: { controller: mock, settings } };
}

describe('changeSettings', () => {
  it('saves, and shows the new value at once', async () => {
    const { settings, deps } = await setup();
    expect(await changeSettings(deps, { searchAndFilters: true })).toBeUndefined();
    expect(settings.data.value?.searchAndFilters).toBe(true);
  });

  it('refuses a change made from an out of date copy, and reloads the newer one', async () => {
    const { mock, settings, deps } = await setup();
    await mock.updateSettings({ nextRunReminderMin: 30 }); // another phone changed it
    const message = await changeSettings(deps, { searchAndFilters: true });
    expect(message).toContain('changed somewhere else');
    expect(settings.data.value?.nextRunReminderMin).toBe(30);
    expect(settings.data.value?.searchAndFilters).toBe(false);
    // With the newer copy, the same change now goes through.
    expect(await changeSettings(deps, { searchAndFilters: true })).toBeUndefined();
  });

  it("gives the controller's message when it refuses", async () => {
    const { deps } = await setup();
    const message = await changeSettings(deps, { maxZonesAtOnce: 99 });
    expect(message).toBeTruthy();
  });

  it('says the controller cannot be reached when it is quiet', async () => {
    const { mock, deps } = await setup();
    mock.setReachable(false);
    expect(await changeSettings(deps, { searchAndFilters: true })).toBe(
      'Could not reach the controller.',
    );
  });
});

describe('changeSource', () => {
  async function sourceSetup() {
    const mock = new MockController({ now: () => NOW });
    const sources = createResource(() => mock.sources());
    const outputs = createResource(() => mock.outputs());
    await sources.refresh();
    await outputs.refresh();
    return { mock, sources, outputs, deps: { controller: mock, sources, outputs } };
  }

  it('saves, and shows the new value at once', async () => {
    const { sources, deps } = await sourceSetup();
    expect(await changeSource(deps, 2, { name: 'Grey water' })).toBeUndefined();
    expect(sources.data.value?.find((s) => s.id === 2)?.name).toBe('Grey water');
  });

  it('refreshes the output list when the output moves', async () => {
    const { sources, outputs, deps } = await sourceSetup();
    const before = sources.data.value?.find((s) => s.id === 2)?.output;
    expect(await changeSource(deps, 2, { output: 15 })).toBeUndefined();
    const use = (n: number) => outputs.data.value?.find((o) => o.output === n)?.use;
    expect(use(15)).toBe('Source');
    if (before !== undefined) expect(use(before)).toBe('Free');
  });

  it('refuses a change made from an out of date copy, and reloads the newer one', async () => {
    const { mock, sources, deps } = await sourceSetup();
    await mock.updateSource(2, { name: 'Tank' }); // another phone changed it
    expect(await changeSource(deps, 2, { name: 'Rain' })).toContain('changed somewhere else');
    expect(sources.data.value?.find((s) => s.id === 2)?.name).toBe('Tank');
  });

  it("gives the controller's message when it refuses", async () => {
    const { deps } = await sourceSetup();
    expect(await changeSource(deps, 2, { output: 3 })).toBeTruthy();
  });
});
