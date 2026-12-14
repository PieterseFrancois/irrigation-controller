// @vitest-environment happy-dom
// SPDX-License-Identifier: MIT
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const hoisted = vi.hoisted(() => ({ device: { name: 'Africa/Johannesburg', offsetMin: 120 } }));
vi.mock('./controllerModel', async (importActual) => ({
  ...(await importActual<typeof import('./controllerModel')>()),
  currentDeviceZone: () => hoisted.device,
}));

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

import { controller } from '../lib/controller';
import { store } from '../store';
import { ControllerPage } from './ControllerPage';

let host: HTMLElement;

beforeEach(async () => {
  hoisted.device = { name: 'Africa/Johannesburg', offsetMin: 120 };
  host = document.createElement('div');
  document.body.append(host);
  await controller.setTimeZone({ name: 'Africa/Johannesburg', posix: 'SAST-2' });
  await vi.waitFor(() => {
    expect(store.controllerInfo.data.value?.timeZone.name).toBe('Africa/Johannesburg');
    expect(store.lastHeardAt.value).toBeDefined();
  });
});
afterEach(() => {
  render(null, host);
  host.remove();
  document.querySelectorAll('dialog').forEach((d) => d.remove());
});

const show = () => act(() => render(<ControllerPage />, host));
const tick = () => act(() => new Promise<void>((r) => setTimeout(r, 0)));
const button = (text: string, root: ParentNode = document) =>
  [...root.querySelectorAll<HTMLButtonElement>('button')].find((b) =>
    b.textContent?.includes(text),
  );
const dialog = () => document.querySelector('dialog[open]') as HTMLElement;

describe('ControllerPage', () => {
  it('shows the connection: status with an icon and word, Wi-Fi with its signal, the address', async () => {
    await show();
    const text = host.textContent ?? '';
    expect(text).toContain('Online');
    expect(text).toContain('Last heard');
    expect(text).toContain('Home network');
    expect(text).toContain('Good signal');
    expect(text).toContain('192.168.1.40');
  });

  it('shows the controllers own time in its zone, and the zone with its offset', async () => {
    await show();
    // 1_800_000_000 is 08:00 UTC on Friday 15 January 2027, which is 10:00 in South Africa.
    expect(host.textContent).toContain('10:00');
    expect(host.textContent).toContain('Fri 15 Jan');
    expect(host.textContent).toContain('Johannesburg, UTC+2');
  });

  it('shows what the controller is running and links to the licences', async () => {
    await show();
    const text = host.textContent ?? '';
    expect(text).toContain('2.4.1');
    expect(text).toContain('IRR-0042-7731');
    expect(text).toContain('Power on');
    expect(host.querySelector('a[href="#/settings/controller/licences"]')).not.toBeNull();
    expect(text).not.toContain('Check for updates');
  });

  it('warns when the device keeps another time, and says nothing when it matches', async () => {
    await show();
    expect(host.textContent).not.toContain('Your device is on');
    await act(() => render(null, host));
    hoisted.device = { name: 'Europe/London', offsetMin: 0 };
    await show();
    expect(host.textContent).toContain('Your device is on London time, 2 hours behind.');
  });

  it('changes the time zone from a searchable list, and the clock follows', async () => {
    await show();
    await act(() => button('Controller time zone')?.click());
    expect(button('Save', dialog())?.disabled).toBe(true);

    const search = dialog().querySelector<HTMLInputElement>('input[type="search"]')!;
    await act(() => {
      search.value = 'lond';
      search.dispatchEvent(new Event('input', { bubbles: true }));
    });
    const options = [...dialog().querySelectorAll<HTMLElement>('[role="radio"]')];
    expect(options.map((o) => o.textContent)).toEqual(['London, UTC']);
    await act(() => options[0]!.click());
    await act(() => button('Save', dialog())?.click());
    await tick();

    expect(store.controllerInfo.data.value?.timeZone.name).toBe('Europe/London');
    expect(document.querySelector('dialog[open]')).toBeNull();
    expect(host.textContent).toContain('London, UTC');
    expect(host.textContent).toContain('08:00');
  });

  it('finds cities by their UTC offset as well as by name', async () => {
    await show();
    await act(() => button('Controller time zone')?.click());
    const search = dialog().querySelector<HTMLInputElement>('input[type="search"]')!;
    await act(() => {
      search.value = 'utc+2';
      search.dispatchEvent(new Event('input', { bubbles: true }));
    });
    const labels = [...dialog().querySelectorAll<HTMLElement>('[role="radio"]')].map(
      (o) => o.textContent,
    );
    expect(labels).toContain('Johannesburg, UTC+2');
    expect(labels.every((l) => l?.endsWith('UTC+2'))).toBe(true);
  });

  it('says when nothing matches the search', async () => {
    await show();
    await act(() => button('Controller time zone')?.click());
    const search = dialog().querySelector<HTMLInputElement>('input[type="search"]')!;
    await act(() => {
      search.value = 'zzzz';
      search.dispatchEvent(new Event('input', { bubbles: true }));
    });
    expect(dialog().textContent).toContain('No city matches that.');
  });
});
