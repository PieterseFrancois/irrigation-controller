// @vitest-environment happy-dom
// SPDX-License-Identifier: MIT
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../lib/controller', async () => {
  const { MockController } = await import('@irrigation/api');
  return { controller: new MockController({ now: () => 1_800_000_000, demoZones: 12 }) };
});
vi.mock('../store', async () => {
  const { controller } = await import('../lib/controller');
  const { createStore } = await vi.importActual<typeof import('../store/store')>('../store/store');
  const store = createStore(controller, { wallClock: () => 1_800_000_000 });
  store.start();
  return { store };
});

import { ApiError, ErrorCode, type MapLayout } from '@irrigation/api';
import { controller } from '../lib/controller';
import { store } from '../store';
import { mapDraft } from './mapDraft';
import { MapEditor } from './MapEditor';

let host: HTMLElement;
let saved: MapLayout;

beforeEach(async () => {
  host = document.createElement('div');
  document.body.append(host);
  await vi.waitFor(() => {
    expect(store.siteMap.data.value).toBeDefined();
    expect(store.zones.data.value).toBeDefined();
  });
  saved ??= structuredClone(store.siteMap.data.value!.layout);
  await controller.saveMapLayout(saved);
  await store.siteMap.refresh();
  mapDraft.value = undefined;
  window.localStorage.clear();
  window.location.hash = '#/settings/map';
});
afterEach(() => {
  render(null, host);
  host.remove();
  document.querySelectorAll('dialog').forEach((d) => d.remove());
});

const tick = () => act(() => new Promise<void>((r) => setTimeout(r, 10)));
const show = async () => {
  await act(() => {
    render(<MapEditor />, host);
  });
  await tick();
  // The picture is square, 1000 px on a side, in these tests.
  stage().getBoundingClientRect = () =>
    ({
      left: 0,
      top: 0,
      width: 1000,
      height: 1000,
      right: 1000,
      bottom: 1000,
      x: 0,
      y: 0,
    }) as DOMRect;
};
const stage = () => host.querySelector<HTMLElement>('[data-testid="map-stage"]')!;
const named = (label: string, root: ParentNode = host) =>
  root.querySelector<HTMLElement>(`[aria-label="${label}"]`);
const button = (text: string, root: ParentNode = document) =>
  [...root.querySelectorAll<HTMLButtonElement>('button')].find((b) =>
    b.textContent?.includes(text),
  );
const pointer = (el: Element | null | undefined, type: string, x = 0, y = 0) =>
  act(() => {
    el?.dispatchEvent(new MouseEvent(type, { clientX: x, clientY: y, bubbles: true }));
  });
const click = (el: Element | null | undefined) =>
  act(() => {
    el?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  });
/** Tap a tray chip, then the map. */
async function placeByTap(chipText: string, x: number, y: number): Promise<void> {
  const chip = button(chipText, host)!;
  await pointer(chip, 'pointerdown', 10, 10);
  await pointer(chip, 'pointerup', 10, 10);
  await pointer(stage(), 'pointerdown', x, y);
}
const counts = () =>
  host.textContent
    ?.match(/(\d+) of (\d+) placed/)
    ?.slice(1)
    .map(Number) ?? [];
const status = () => host.querySelector('[role="status"]')?.textContent ?? '';
const tipButton = () => host.querySelector<HTMLElement>('button[aria-expanded]')!;

describe('the map editor', () => {
  it('counts the zones placed and lists the ones that are not, with Undo waiting', async () => {
    await show();
    const [placed, total] = counts();
    expect(total).toBe(store.zones.data.value!.length);
    expect(placed).toBe(saved.zones.length);
    expect(host.textContent).toContain(`Not placed yet ${total! - placed!}`);
    expect(named('Undo')?.hasAttribute('disabled')).toBe(true);
  });

  it('has a handle on the list that opens and closes it, and none on the zone panel', async () => {
    await show();
    const handle = () =>
      host.querySelector<HTMLElement>(
        'button[aria-label$="the list"], button[aria-label="Show more of the list"]',
      )!;
    expect(handle().getAttribute('aria-expanded')).toBe('false');
    await click(handle());
    expect(handle().getAttribute('aria-expanded')).toBe('true');
    expect(handle().getAttribute('aria-label')).toBe('Shrink the list');
    await click(handle());
    expect(handle().getAttribute('aria-expanded')).toBe('false');
    // A zone picked: the panel has no handle, because it cannot grow.
    const first = saved.zones[0]!;
    const info = store.zones.data.value!.find((z) => z.id === first.zoneId)!;
    await pointer(named(`${info.output} ${info.name}, on the map`), 'pointerdown', 100, 100);
    await pointer(stage(), 'pointerup', 100, 100);
    expect(
      host.querySelector(`section[aria-label="Zone ${info.output}"] button[aria-expanded]`),
    ).toBeNull();
  });

  it('shows the tip from an info button, and a closed tip stays closed next time', async () => {
    await show();
    expect(status()).toContain('Drag a zone from the');
    await click(tipButton());
    expect(status()).toBe('');
    expect(tipButton().getAttribute('aria-label')).toBe('Show a tip');
    await act(() => {
      render(null, host);
    });
    await show();
    expect(status()).toBe('');
    await click(tipButton());
    expect(status()).toContain('Drag a zone from the');
  });

  it('shows the tip anyway while a zone waits for a tap on the map', async () => {
    await show();
    await click(tipButton());
    const next = store.zones.data.value!.find((z) => !saved.zones.some((p) => p.zoneId === z.id))!;
    const chip = button(next.name, host)!;
    await pointer(chip, 'pointerdown', 10, 10);
    await pointer(chip, 'pointerup', 10, 10);
    expect(status()).toContain(`Tap the map to place ${next.name}.`);
  });

  it('chooses how heavily the zones are drawn, saves it with the layout, and can undo it', async () => {
    await show();
    await click(named('Zone lines'));
    const sheet = document.querySelector<HTMLElement>('dialog[open]')!;
    expect(sheet.textContent).toContain('Zone lines');
    expect(sheet.textContent).toContain('Follows the picture');
    const choose = (name: string) =>
      [...sheet.querySelectorAll<HTMLElement>('[role="radio"]')].find((r) =>
        r.textContent?.includes(name),
      )!;
    expect(choose('Auto').getAttribute('aria-checked')).toBe('true');
    await click(choose('Strong'));
    expect(choose('Strong').getAttribute('aria-checked')).toBe('true');
    // It is a change to save, so Undo is on.
    expect(named('Undo')?.hasAttribute('disabled')).toBe(false);
    await click(sheet.querySelector('button[aria-label="Close"]'));
    await click(button('Save', host));
    await tick();
    expect(store.siteMap.data.value!.layout.lines).toBe('Strong');
  });

  it('starts from the way the zones were saved', async () => {
    await controller.saveMapLayout({ ...saved, lines: 'Light' as never });
    await store.siteMap.refresh();
    await show();
    await click(named('Zone lines'));
    const sheet = document.querySelector<HTMLElement>('dialog[open]')!;
    expect(sheet.querySelector('[role="radio"][aria-checked="true"]')?.textContent).toContain(
      'Light',
    );
  });

  it('places a zone by tapping it in the tray and then the map', async () => {
    await show();
    const [before] = counts();
    const next = store.zones.data.value!.find((z) => !saved.zones.some((p) => p.zoneId === z.id))!;
    const chip = button(next.name, host)!;
    await pointer(chip, 'pointerdown', 10, 10);
    await pointer(chip, 'pointerup', 10, 10);
    expect(status()).toContain(`Tap the map to place ${next.name}.`);
    await pointer(stage(), 'pointerdown', 500, 500);
    expect(counts()[0]).toBe(before! + 1);
    // It is picked, as a box, with what can be done to it.
    expect(host.textContent).toContain('Drag to move or resize');
    expect(named(`${next.output} ${next.name}, selected`)).not.toBeNull();
    expect(named('Undo')?.hasAttribute('disabled')).toBe(false);
  });

  it('places a zone by dragging it from the tray onto the map', async () => {
    await show();
    const [before] = counts();
    const next = store.zones.data.value!.find((z) => !saved.zones.some((p) => p.zoneId === z.id))!;
    const chip = button(next.name, host)!;
    await pointer(chip, 'pointerdown', 10, 10);
    await pointer(chip, 'pointermove', 300, 300);
    expect(document.body.textContent).toContain(`${next.output} ${next.name}`);
    // The label follows the pointer, in pixels, and does not sit in the corner of the screen.
    const ghost = [...host.querySelectorAll<HTMLElement>('div[aria-hidden]')].find(
      (d) => d.style.left,
    );
    expect(ghost?.style.left).toBe('300px');
    expect(ghost?.style.top).toBe('300px');
    await pointer(chip, 'pointerup', 400, 400);
    expect(counts()[0]).toBe(before! + 1);
  });

  it('lets go of a drag that ends off the map', async () => {
    await show();
    const [before] = counts();
    const next = store.zones.data.value!.find((z) => !saved.zones.some((p) => p.zoneId === z.id))!;
    const chip = button(next.name, host)!;
    await pointer(chip, 'pointerdown', 10, 10);
    await pointer(chip, 'pointermove', 1500, 300);
    await pointer(chip, 'pointerup', 1500, 300);
    expect(counts()[0]).toBe(before);
  });

  it('lets go of the picked zone when it is tapped again, or when the map or its dark ground is tapped', async () => {
    await show();
    const first = saved.zones[0]!;
    const info = store.zones.data.value!.find((z) => z.id === first.zoneId)!;
    const zone = () =>
      named(`${info.output} ${info.name}, on the map`) ??
      named(`${info.output} ${info.name}, selected`);
    const picked = () => host.textContent?.includes('Drag to move or resize') ?? false;
    // Tap it: picked. Tap it again, without dragging: let go.
    await pointer(zone(), 'pointerdown', 100, 100);
    await pointer(stage(), 'pointerup', 100, 100);
    expect(picked()).toBe(true);
    await pointer(zone(), 'pointerdown', 100, 100);
    await pointer(stage(), 'pointerup', 100, 100);
    expect(picked()).toBe(false);
    // The picture outside any zone.
    await pointer(zone(), 'pointerdown', 100, 100);
    await pointer(stage(), 'pointerup', 100, 100);
    expect(picked()).toBe(true);
    await pointer(stage(), 'pointerdown', 990, 990);
    expect(picked()).toBe(false);
    // The dark ground round the picture.
    await pointer(zone(), 'pointerdown', 100, 100);
    await pointer(stage(), 'pointerup', 100, 100);
    expect(picked()).toBe(true);
    await pointer(stage().parentElement, 'pointerdown', 5, 5);
    expect(picked()).toBe(false);
  });

  it('keeps a picked zone picked when it is dragged', async () => {
    await show();
    const first = saved.zones[0]!;
    const info = store.zones.data.value!.find((z) => z.id === first.zoneId)!;
    const zone = () =>
      named(`${info.output} ${info.name}, on the map`) ??
      named(`${info.output} ${info.name}, selected`);
    await pointer(zone(), 'pointerdown', 100, 100);
    await pointer(stage(), 'pointerup', 100, 100);
    await pointer(zone(), 'pointerdown', 100, 100);
    await pointer(stage(), 'pointermove', 140, 120);
    await pointer(stage(), 'pointerup', 140, 120);
    expect(host.textContent).toContain('Drag to move or resize');
  });

  it('takes a placed zone back to the tray with Remove, and Undo puts it back', async () => {
    await show();
    const [before] = counts();
    const first = saved.zones[0]!;
    const info = store.zones.data.value!.find((z) => z.id === first.zoneId)!;
    await pointer(named(`${info.output} ${info.name}, on the map`), 'pointerdown', 100, 100);
    await pointer(stage(), 'pointerup', 100, 100);
    await click(button('Remove', host));
    expect(counts()[0]).toBe(before! - 1);
    expect(button(info.name, host)).toBeDefined();
    await click(named('Undo'));
    expect(counts()[0]).toBe(before);
  });

  it('makes an outline, adds a corner, picks one and removes it', async () => {
    await show();
    const first = saved.zones[0]!;
    const info = store.zones.data.value!.find((z) => z.id === first.zoneId)!;
    await pointer(named(`${info.output} ${info.name}, on the map`), 'pointerdown', 100, 100);
    await pointer(stage(), 'pointerup', 100, 100);
    await click(host.querySelector('[role="radio"]:nth-child(2)'));
    expect(host.textContent).toContain('Drag a corner or tap a dot');
    await click(named('Add corner'));
    // Now it waits for a tap on the edge where the corner goes.
    expect(status()).toContain('Tap the edge where the new corner goes.');
    expect(host.textContent).toContain('Drag a corner or tap a dot');
    const edge = saved.zones[0]!.points;
    const mid = { x: (edge[0]!.x + edge[1]!.x) / 2, y: (edge[0]!.y + edge[1]!.y) / 2 };
    await pointer(stage(), 'pointerdown', mid.x * 1000, mid.y * 1000);
    expect(host.textContent).toContain('5 corners, 1 selected');
    expect(status()).toContain('Corner added. Drag it into place.');
    await click(named('Remove corner'));
    expect(host.textContent).toContain('Drag a corner or tap a dot');
    expect(named('Remove corner')?.hasAttribute('disabled')).toBe(true);
    await pointer(named('Corner 2'), 'pointerdown', 100, 100);
    await pointer(stage(), 'pointerup', 100, 100);
    expect(status()).toContain('Corner selected. A zone needs at least 3 corners.');
  });

  it('turns an outline with the buttons, and Reset puts it back', async () => {
    await show();
    const first = saved.zones[0]!;
    const info = store.zones.data.value!.find((z) => z.id === first.zoneId)!;
    await pointer(named(`${info.output} ${info.name}, on the map`), 'pointerdown', 100, 100);
    await pointer(stage(), 'pointerup', 100, 100);
    await click(host.querySelector('[role="radio"]:nth-child(2)'));
    await click(button('Rotate', host));
    expect(host.textContent).toContain('Turned 0°, snaps every 15°');
    expect(named('Turn the zone, now 0 degrees')).not.toBeNull();
    await click(button('Turn right 90', host));
    expect(host.textContent).toContain('Turned 90°');
    expect(named('Turn the zone, now 90 degrees')).not.toBeNull();
    await click(button('Reset', host));
    expect(host.textContent).toContain('Turned 0°');
    await click(button('Done', host));
    expect(host.textContent).toContain('Drag a corner or tap a dot');
  });

  it('turns a box with the buttons', async () => {
    await show();
    const first = saved.zones[0]!;
    const info = store.zones.data.value!.find((z) => z.id === first.zoneId)!;
    await pointer(named(`${info.output} ${info.name}, on the map`), 'pointerdown', 100, 100);
    await pointer(stage(), 'pointerup', 100, 100);
    await click(button('Rotate', host));
    expect(host.textContent).toContain('Turned 0°, snaps every 15°');
    expect(status()).toContain('Drag the round handle to turn the zone.');
    await click(button('Turn right 90', host));
    expect(host.textContent).toContain('Turned 90°');
    await click(button('Reset', host));
    expect(host.textContent).toContain('Turned 0°');
  });

  it('saves the layout and goes back to Settings', async () => {
    await show();
    const next = store.zones.data.value!.find((z) => !saved.zones.some((p) => p.zoneId === z.id))!;
    await placeByTap(next.name, 500, 500);
    const rev = store.siteMap.data.value!.rev;
    await click(button('Save', host));
    await tick();
    expect(store.siteMap.data.value!.rev).toBeGreaterThan(rev);
    expect(store.siteMap.data.value!.layout.zones.some((z) => z.zoneId === next.id)).toBe(true);
    expect(window.location.hash).toBe('#/settings');
    expect(mapDraft.value).toBeUndefined();
  });

  it('asks before leaving with changes, and Keep editing stays', async () => {
    await show();
    const next = store.zones.data.value!.find((z) => !saved.zones.some((p) => p.zoneId === z.id))!;
    await placeByTap(next.name, 500, 500);
    await click(named('Close'));
    const dialog = document.querySelector<HTMLElement>('dialog[open]')!;
    expect(dialog.textContent).toContain('Leave without saving?');
    expect(dialog.textContent).toContain('Zones you placed in this session will be lost.');
    await click(button('Keep editing', dialog));
    expect(document.querySelector('dialog[open]')).toBeNull();
    expect(window.location.hash).toBe('#/settings/map');
  });

  it('Discard changes leaves, and nothing is kept', async () => {
    await show();
    const next = store.zones.data.value!.find((z) => !saved.zones.some((p) => p.zoneId === z.id))!;
    await placeByTap(next.name, 500, 500);
    await click(named('Close'));
    await click(button('Discard changes', document.querySelector('dialog[open]')!));
    expect(window.location.hash).toBe('#/settings');
    expect(mapDraft.value).toBeUndefined();
    expect(store.siteMap.data.value!.layout).toEqual(saved);
  });

  it('leaves at once when nothing changed', async () => {
    await show();
    await click(named('Close'));
    expect(document.querySelector('dialog[open]')).toBeNull();
    expect(window.location.hash).toBe('#/settings');
  });

  it('keeps unsaved work in memory when the editor is left some other way', async () => {
    await show();
    const [before] = counts();
    const next = store.zones.data.value!.find((z) => !saved.zones.some((p) => p.zoneId === z.id))!;
    await placeByTap(next.name, 500, 500);
    await act(() => {
      render(null, host);
    });
    expect(mapDraft.value).toBeDefined();
    await show();
    expect(counts()[0]).toBe(before! + 1);
  });

  it('drops a kept draft when the map has changed since', async () => {
    await show();
    const [before] = counts();
    const next = store.zones.data.value!.find((z) => !saved.zones.some((p) => p.zoneId === z.id))!;
    await placeByTap(next.name, 500, 500);
    await act(() => {
      render(null, host);
    });
    await controller.saveMapLayout({ ...saved });
    await store.siteMap.refresh();
    await show();
    expect(counts()[0]).toBe(before);
  });

  it('shows a problem when the save is refused, and stays', async () => {
    await show();
    const next = store.zones.data.value!.find((z) => !saved.zones.some((p) => p.zoneId === z.id))!;
    await placeByTap(next.name, 500, 500);
    // Someone else saved first, so the controller turns this save down.
    vi.spyOn(controller, 'saveMapLayout').mockRejectedValueOnce(
      new ApiError(412, { code: ErrorCode.RevisionMismatch, message: 'Changed elsewhere.' }),
    );
    await click(button('Save', host));
    await tick();
    expect(host.textContent).toContain('This was changed somewhere else');
    expect(window.location.hash).toBe('#/settings/map');
  });

  it('says all zones are placed, with a Save layout button', async () => {
    await show();
    for (let i = 0; i < 40; i++) {
      const chip = host.querySelector<HTMLElement>(
        'section[aria-label="Not placed yet"] button[aria-pressed]',
      );
      if (!chip) break;
      await pointer(chip, 'pointerdown', 10, 10);
      await pointer(chip, 'pointerup', 10, 10);
      await pointer(stage(), 'pointerdown', 100 + i * 10, 100);
    }
    // Pick nothing, so the card shows.
    await pointer(stage(), 'pointerdown', 990, 990);
    const total = store.zones.data.value!.length;
    expect(host.textContent).toContain(`All ${total} zones placed`);
    expect(button('Save layout', host)).toBeDefined();
  });
});
