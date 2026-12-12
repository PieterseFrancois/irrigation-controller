// SPDX-License-Identifier: MIT
import { describe, expect, it } from 'vitest';
import { MockController } from '@irrigation/api';
import { createResource } from '../store';
import { changeSettings } from './changes';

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
