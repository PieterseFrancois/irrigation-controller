// @vitest-environment happy-dom
// SPDX-License-Identifier: MIT
import { render } from 'preact';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AllowedWater, MapShape, type SiteMap as SiteMapData, type Zone } from '@irrigation/api';

const zones: Zone[] = [
  { id: 1, output: 3, name: 'Front lawn', allowedWater: AllowedWater.Either, rev: 1 },
  { id: 2, output: 4, name: 'Herbs', allowedWater: AllowedWater.FirstSourceOnly, rev: 1 },
];

const box = (zoneId: number, x: number) => ({
  zoneId,
  shape: MapShape.Box,
  points: [
    { x, y: 0.1 },
    { x: x + 0.3, y: 0.1 },
    { x: x + 0.3, y: 0.6 },
    { x, y: 0.6 },
  ],
});

vi.mock('../lib/controller', () => ({ controller: { mapImageUrl: () => 'garden.png' } }));
vi.mock('../store', async () => {
  const { signal } = await import('@preact/signals');
  return {
    remainingSec: () => 0,
    store: {
      siteMap: { data: signal() },
      settings: { data: signal({ dualSource: true }) },
      running: { data: signal([]) },
      queue: { data: signal([]) },
      zonesById: signal(new Map()),
      sourcesById: signal(new Map()),
      nowSec: signal(0),
    },
  };
});

import { store } from '../store';
import { SiteMap } from './SiteMap';

let host: HTMLElement;

function showMap(data: SiteMapData): void {
  (store.siteMap.data as unknown as { value: SiteMapData }).value = data;
}

beforeEach(() => {
  (store.zonesById as unknown as { value: Map<number, Zone> }).value = new Map(
    zones.map((z) => [z.id, z]),
  );
  showMap({
    present: true,
    rev: 1,
    layout: { aspect: 1.5, zones: [box(1, 0.05), box(2, 0.5)] },
  });
  host = document.createElement('div');
  document.body.append(host);
  // happy-dom has no layout, so give the map some room.
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(600);
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(400);
});

afterEach(() => {
  render(null, host);
  host.remove();
  vi.restoreAllMocks();
});

describe('SiteMap', () => {
  it('has a button for every placed zone, named with its number and name', () => {
    render(<SiteMap onSelect={() => {}} />, host);
    const names = [...host.querySelectorAll('[role="button"]')].map((b) =>
      b.getAttribute('aria-label'),
    );
    expect(names).toEqual(['3 Front lawn', '4 Herbs']);
  });

  it('selects a zone when it is tapped, and with Enter or Space', () => {
    const onSelect = vi.fn();
    render(<SiteMap onSelect={onSelect} />, host);
    const [first, second] = [...host.querySelectorAll<SVGElement>('[role="button"]')];
    first?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    second?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    second?.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true }));
    expect(onSelect.mock.calls.map(([z]) => (z as Zone).id)).toEqual([1, 2, 2]);
  });

  it('marks the selected zone', () => {
    render(<SiteMap onSelect={() => {}} selectedZoneId={2} />, host);
    const pressed = [...host.querySelectorAll('[role="button"]')].map((b) =>
      b.getAttribute('aria-pressed'),
    );
    expect(pressed).toEqual(['false', 'true']);
  });

  it('draws nothing when there is no map', () => {
    showMap({ present: false, rev: 0, layout: { aspect: 1, zones: [] } });
    render(<SiteMap onSelect={() => {}} />, host);
    expect(host.innerHTML).toBe('');
  });
});
