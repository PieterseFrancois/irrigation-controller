// @vitest-environment happy-dom
// SPDX-License-Identifier: MIT
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AllowedWater, type QueueItem, type RunningItem, type Zone } from '@irrigation/api';

vi.mock('../../lib/media', () => ({ useIsTablet: () => true }));

import { ZoneSearchBar } from './ZoneSearchBar';
import { ZoneFilter } from './zoneFilter';
import { searchFilter, searchQuery } from './zoneSearchState';

const zones: Zone[] = [
  { id: 1, output: 1, name: 'Front lawn', allowedWater: AllowedWater.Either, rev: 1 },
  { id: 2, output: 2, name: 'Herbs', allowedWater: AllowedWater.Either, rev: 1 },
];
const running = [{ zoneId: 1 }] as RunningItem[];
const none: QueueItem[] = [];

let host: HTMLElement;
beforeEach(() => {
  searchQuery.value = '';
  searchFilter.value = ZoneFilter.All;
  host = document.createElement('div');
  document.body.append(host);
});
afterEach(() => {
  render(null, host);
  host.remove();
});

const show = (r: RunningItem[] = running) =>
  act(() => render(<ZoneSearchBar zones={zones} running={r} queue={none} />, host));

describe('ZoneSearchBar', () => {
  it('has the long placeholder on a tablet, and the filter button with the zone count', async () => {
    await show();
    expect(host.querySelector('input')?.placeholder).toBe('Find a zone by number or name');
    expect(host.querySelector('button[aria-haspopup]')?.textContent).toContain('All');
    expect(host.querySelector('button[aria-haspopup]')?.textContent).toContain('2');
  });

  it('writes what is typed to the shared search', async () => {
    await show();
    const input = host.querySelector('input') as HTMLInputElement;
    await act(() => {
      input.value = 'herb';
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    expect(searchQuery.value).toBe('herb');
    // The count follows the search: one zone matches.
    expect(host.querySelector('button[aria-haspopup]')?.textContent).toContain('1');
  });

  it('goes back to All when nothing is left under the chosen filter', async () => {
    searchFilter.value = ZoneFilter.Running;
    await show([]);
    expect(searchFilter.value).toBe(ZoneFilter.All);
  });

  it('keeps the filter while zones are still under it', async () => {
    searchFilter.value = ZoneFilter.Running;
    await show();
    expect(searchFilter.value).toBe(ZoneFilter.Running);
  });
});
