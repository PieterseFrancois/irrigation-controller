// @vitest-environment happy-dom
// SPDX-License-Identifier: MIT
import { render } from 'preact';
import { act } from 'preact/test-utils';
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

vi.mock('../../lib/controller', () => ({ controller: { mapImageUrl: () => 'garden.png' } }));
vi.mock('../../store', async () => {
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

import { store } from '../../store';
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

  it('draws no zones and no controls when there is no map', () => {
    showMap({ present: false, rev: 0, layout: { aspect: 1, zones: [] } });
    render(<SiteMap onSelect={() => {}} />, host);
    expect(host.querySelectorAll('[role="button"]')).toHaveLength(0);
    expect(host.querySelectorAll('button')).toHaveLength(0);
  });

  describe('zoom', () => {
    const pictureWidth = () =>
      Number.parseFloat(host.querySelector<HTMLElement>('img')?.parentElement?.style.width ?? '0');
    const control = (label: string) =>
      host.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`);
    /** Render, then let the effects measure the room. */
    const show = async () => {
      await act(() => render(<SiteMap onSelect={() => {}} />, host));
    };
    const press = async (label: string) => {
      await act(() => control(label)?.click());
    };

    it('starts fitted, so zooming out and fitting are not offered yet', async () => {
      await show();
      expect(control('Zoom out')?.disabled).toBe(true);
      expect(control('Fit the whole map in view')?.disabled).toBe(true);
      expect(control('Zoom in')?.disabled).toBe(false);
      // The room is 600 by 400 and the picture is 1.5 times as wide as tall: it fits at 600 by 400.
      expect(pictureWidth()).toBeCloseTo(600);
    });

    it('zooms in with the button, and fits again', async () => {
      await show();
      const fitted = pictureWidth();
      await press('Zoom in');
      expect(pictureWidth()).toBeGreaterThan(fitted);
      expect(control('Fit the whole map in view')?.disabled).toBe(false);
      await press('Fit the whole map in view');
      expect(pictureWidth()).toBeCloseTo(fitted);
    });

    it('does not open a zone when a drag ends on it, but does for a plain tap', async () => {
      const onSelect = vi.fn();
      await act(() => render(<SiteMap onSelect={onSelect} />, host));
      await press('Zoom in');
      const root = host.firstElementChild as HTMLElement;
      const zone = host.querySelector('[role="button"]') as SVGElement;
      const fire = (type: string, x: number, y: number) =>
        root.dispatchEvent(
          new PointerEvent(type, { pointerId: 1, clientX: x, clientY: y, bubbles: true }),
        );

      await act(() => {
        fire('pointerdown', 200, 200);
        fire('pointermove', 260, 230);
        fire('pointerup', 260, 230);
        zone.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
      });
      expect(onSelect).not.toHaveBeenCalled();

      await new Promise((r) => setTimeout(r, 5));
      await act(() => {
        fire('pointerdown', 200, 200);
        fire('pointerup', 200, 200);
        zone.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
      });
      expect(onSelect).toHaveBeenCalledTimes(1);
    });

    it('zooms, fits and pans with the keyboard while focus is on a zone', async () => {
      await show();
      const zone = host.querySelector('[role="button"]') as SVGElement;
      const key = (k: string, extra: KeyboardEventInit = {}) =>
        act(() => {
          zone.dispatchEvent(
            new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, ...extra }),
          );
        });
      const left = () =>
        Number.parseFloat(host.querySelector<HTMLElement>('img')?.parentElement?.style.left ?? '0');
      const fitted = pictureWidth();

      await key('+');
      expect(pictureWidth()).toBeGreaterThan(fitted);
      await key('+');
      const zoomed = pictureWidth();
      const before = left();
      await key('ArrowLeft');
      // The view moves left, so the picture moves right, but it cannot leave its edge: it is clamped.
      expect(left()).toBeGreaterThanOrEqual(before);
      await key('ArrowRight');
      expect(left()).toBeLessThan(before + 1);
      await key('-');
      expect(pictureWidth()).toBeLessThan(zoomed);
      await key('0');
      expect(pictureWidth()).toBeCloseTo(fitted);
    });

    it('leaves the arrows alone while fitted, and Ctrl plus to the browser', async () => {
      await show();
      const zone = host.querySelector('[role="button"]') as SVGElement;
      const fitted = pictureWidth();
      const down = new KeyboardEvent('keydown', {
        key: 'ArrowDown',
        bubbles: true,
        cancelable: true,
      });
      await act(() => {
        zone.dispatchEvent(down);
      });
      expect(down.defaultPrevented).toBe(false);
      const ctrlPlus = new KeyboardEvent('keydown', {
        key: '+',
        ctrlKey: true,
        bubbles: true,
        cancelable: true,
      });
      await act(() => {
        zone.dispatchEvent(ctrlPlus);
      });
      expect(ctrlPlus.defaultPrevented).toBe(false);
      expect(pictureWidth()).toBeCloseTo(fitted);
    });

    it('zooms with the wheel', async () => {
      await show();
      const fitted = pictureWidth();
      await act(() => {
        host.firstElementChild?.dispatchEvent(
          new WheelEvent('wheel', { deltaY: -300, clientX: 100, clientY: 100, cancelable: true }),
        );
      });
      expect(pictureWidth()).toBeGreaterThan(fitted);
    });
  });
});
