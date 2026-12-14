// @vitest-environment happy-dom
// SPDX-License-Identifier: MIT
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const hoisted = vi.hoisted(() => ({ tablet: false }));
vi.mock('../lib/media', () => ({ useIsTablet: () => hoisted.tablet }));

// The real store and the real mock controller, so these are the flows as a person meets them.
vi.mock('../lib/controller', async () => {
  const { MockController } = await import('@irrigation/api');
  return { controller: new MockController({ now: () => 1_800_000_000 }) };
});
vi.mock('../store', async () => {
  const { controller } = await import('../lib/controller');
  const { createStore } = await vi.importActual<typeof import('../store/store')>('../store/store');
  const store = createStore(controller, { wallClock: () => 1_800_000_000 });
  store.start();
  return { store };
});

import { store } from '../store';
import { ZonesPage } from './ZonesPage';

let host: HTMLElement;

beforeEach(async () => {
  hoisted.tablet = false;
  HTMLElement.prototype.scrollTo = vi.fn();
  host = document.createElement('div');
  document.body.append(host);
  await vi.waitFor(() => {
    expect(store.zones.data.value).toBeDefined();
    expect(store.outputs.data.value).toBeDefined();
    expect(store.limits.data.value).toBeDefined();
    expect(store.settings.data.value).toBeDefined();
    expect(store.sources.data.value).toBeDefined();
  });
});
afterEach(() => {
  render(null, host);
  host.remove();
  document.querySelectorAll('dialog').forEach((d) => d.remove());
});

const show = () => act(() => render(<ZonesPage />, host));
const tick = () => act(() => new Promise<void>((r) => setTimeout(r, 0)));
const button = (text: string, root: ParentNode = document) =>
  [...root.querySelectorAll<HTMLButtonElement>('button')].find((b) =>
    b.textContent?.includes(text),
  );
const type = (input: HTMLInputElement, value: string) =>
  act(() => {
    input.value = value;
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });

const ariaButton = (label: string, root: ParentNode) =>
  root.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`);

/** Change a name the way a person does: open it if it is set, type, and press the tick. */
async function rename(root: ParentNode, text: string): Promise<void> {
  const pencil = ariaButton('Change name', root);
  if (pencil) await act(() => pencil.click());
  await type(root.querySelector('input')!, text);
  await act(() => ariaButton('Confirm name', root)?.click());
}

describe('ZonesPage', () => {
  it('lists every zone with its output number, and the water it is limited to', async () => {
    await show();
    const rows = [...host.querySelectorAll('li')];
    expect(rows.length).toBeGreaterThanOrEqual(8);
    expect(rows[0]?.textContent).toContain('3');
    expect(rows[0]?.textContent).toContain('Front lawn');
    const vegBeds = rows.find((r) => r.textContent?.includes('Veg beds'));
    expect(vegBeds?.textContent).toContain('Mains only');
  });

  it('adds a zone: choose an output, name it, and it appears in the list', async () => {
    await show();
    await act(() => button('Add a zone')?.click());
    const sheet = document.querySelector('dialog[open]') as HTMLElement;
    expect(sheet.textContent).toContain('Add a zone');
    // Nothing can be added until an output is chosen and the zone is named.
    expect(button('Add zone', sheet)?.disabled).toBe(true);

    await act(() => button('Output number', sheet)?.click());
    const wheel = document.querySelectorAll('dialog[open]')[1] as HTMLElement;
    expect(wheel.textContent).toContain('Choose an output');
    const options = [...wheel.querySelectorAll<HTMLElement>('[role="option"]')];
    expect(options.map((o) => o.textContent)).toContain('11');
    await act(() => options.find((o) => o.textContent === '11')?.click());
    await act(() => button('Use output 11', wheel)?.click());
    await tick();

    await type(sheet.querySelector('input')!, 'Vegetable patch');
    // Typed, but not confirmed with the tick yet, so it is not added.
    expect(button('Add zone', sheet)?.disabled).toBe(true);
    await act(() => ariaButton('Confirm name', sheet)?.click());
    expect(button('Add zone', sheet)?.disabled).toBe(false);
    await act(() => button('Add zone', sheet)?.click());
    await tick();
    await vi.waitFor(() => expect(store.zones.data.value).toHaveLength(9));
    expect(
      store.zones.data.value?.some((z) => z.name === 'Vegetable patch' && z.output === 11),
    ).toBe(true);
    // The controller has a site map, so the new zone says it is not on it yet and offers the editor.
    const toast = host.querySelector('[role="status"]');
    expect(toast?.textContent).toContain('Zone 11 added, not on the map yet');
    expect(toast?.querySelector('a')?.getAttribute('href')).toBe('#/settings/map');
  });

  it('says why a name is not allowed and keeps Add zone off', async () => {
    await show();
    await act(() => button('Add a zone')?.click());
    const sheet = document.querySelector('dialog[open]') as HTMLElement;
    await type(sheet.querySelector('input')!, 'Rose; bed');
    expect(sheet.textContent).toContain('Use letters, numbers');
    expect(button('Add zone', sheet)?.disabled).toBe(true);
  });

  it('edits a zone: its output is fixed, and Save sends the new name', async () => {
    await show();
    const row = [...host.querySelectorAll('li button')].find((b) =>
      b.textContent?.includes('Herbs'),
    );
    await act(() => (row as HTMLElement).click());
    const sheet = document.querySelector('dialog[open]') as HTMLElement;
    expect(sheet.textContent).toContain('Fixed by the wiring');
    // Nothing changed yet, so Save is off.
    expect(button('Save', sheet)?.disabled).toBe(true);

    await rename(sheet, 'Herb garden');
    expect(button('Save', sheet)?.disabled).toBe(false);
    await act(() => button('Save', sheet)?.click());
    await tick();
    await vi.waitFor(() =>
      expect(store.zones.data.value?.some((z) => z.name === 'Herb garden')).toBe(true),
    );
  });

  it('asks before removing a zone, saying what it affects, and Keep zone changes nothing', async () => {
    await show();
    const before = store.zones.data.value?.length;
    const row = [...host.querySelectorAll('li button')].find((b) =>
      b.textContent?.includes('Front lawn'),
    );
    await act(() => (row as HTMLElement).click());
    const sheet = document.querySelector('dialog[open]') as HTMLElement;
    await act(() => button('Remove zone', sheet)?.click());
    const dialog = [...document.querySelectorAll<HTMLElement>('dialog[open]')].find((d) =>
      d.textContent?.includes('Remove zone 3, Front lawn?'),
    )!;
    expect(dialog.textContent).toContain('Output 3 becomes free to use again.');
    expect(dialog.textContent).toContain('1 schedule');

    await act(() => button('Keep zone', dialog)?.click());
    expect(store.zones.data.value).toHaveLength(before ?? -1);
  });

  describe('on a tablet', () => {
    beforeEach(() => {
      hoisted.tablet = true;
    });
    const panel = () => host.querySelector('section[aria-label="Zone details"]') as HTMLElement;

    it('opens a zone in a panel beside the list instead of a sheet, and Save keeps it open', async () => {
      await show();
      expect(panel().textContent).toContain('Choose a zone to edit it');
      const row = [...host.querySelectorAll('li button')].find((b) =>
        b.textContent?.includes('Hedge'),
      );
      await act(() => (row as HTMLElement).click());
      expect(document.querySelector('dialog[open]')).toBeNull();
      expect(panel().textContent).toContain('Edit zone');
      expect(row?.getAttribute('aria-current')).toBe('true');

      await rename(panel(), 'Hedge row');
      await act(() => button('Save', panel())?.click());
      await tick();
      await vi.waitFor(() =>
        expect(store.zones.data.value?.some((z) => z.name === 'Hedge row')).toBe(true),
      );
      // Still showing the zone, now as saved, and nothing left to save.
      expect(panel().textContent).toContain('Edit zone');
      expect(button('Save', panel())?.disabled).toBe(true);
    });

    it('shows the add form in the panel', async () => {
      await show();
      await act(() => button('Add a zone')?.click());
      expect(panel().textContent).toContain('Add a zone');
      expect(button('Add zone', panel())?.disabled).toBe(true);
    });
  });
});
