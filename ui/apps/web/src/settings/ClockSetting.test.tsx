// @vitest-environment happy-dom
// SPDX-License-Identifier: MIT
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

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

import { ClockSource, type MockController } from '@irrigation/api';
import { controller } from '../lib/controller';
import { store } from '../store';
import { ControllerPage } from './ControllerPage';

const mock = controller as MockController;
let host: HTMLElement;

beforeEach(async () => {
  host = document.createElement('div');
  document.body.append(host);
  await vi.waitFor(() => {
    expect(store.controllerInfo.data.value).toBeDefined();
    expect(store.clock.data.value).toBeDefined();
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

describe('Clock source and setting the time by hand', () => {
  it('shows the clock source, and offers no way to set the time while the network keeps it', async () => {
    await show();
    expect(host.textContent).toContain('Clock source');
    expect(host.textContent).toContain('Network time');
    expect(host.textContent).toContain('Set automatically from the network');
    expect(button('Set the time')).toBeUndefined();
  });

  it('offers to set the time once network time is gone, and warns when the clock was never set', async () => {
    mock.setClockSource(ClockSource.NotSet);
    await vi.waitFor(() => expect(store.clock.data.value?.source).toBe('NotSet'));
    await show();
    expect(host.textContent).toContain('Not set');
    expect(host.textContent).toContain(
      'The clock is not set, so schedules will not run until it is.',
    );
    expect(button('Set the time')).toBeDefined();
  });

  it('sets the time by hand with the pickers, in the controllers own zone, and then shows it as set by hand', async () => {
    mock.setClockSource(ClockSource.Rtc);
    await vi.waitFor(() => expect(store.clock.data.value?.source).toBe('Rtc'));
    await show();
    expect(host.textContent).toContain('Backup clock');

    await act(() => button('Set the time')?.click());
    const sheet = dialog();
    expect(sheet.textContent).toContain('Schedules run on this clock');
    // The readout starts from the controllers current time: 10:00 on 15 January 2027 in South Africa.
    expect(sheet.textContent).toContain('10:00');
    expect(sheet.textContent).toContain('Friday 15 January 2027');

    // The time: 09:30, with the two wheels.
    await act(() => button('Change time', sheet)?.click());
    const wheel = (label: string, text: string) =>
      act(() =>
        [...sheet.querySelectorAll<HTMLElement>(`[aria-label="${label}"] [role="option"]`)]
          .find((o) => o.textContent === text)!
          .click(),
      );
    await wheel('Hours', '09');
    await wheel('Minutes', '30');
    await act(() => button('Set 09:30', sheet)?.click());
    expect(sheet.textContent).toContain('09:30');

    // The date: Monday 1 March 2027, two months on, from the calendar.
    await act(() => button('Change date', sheet)?.click());
    const next = () =>
      act(() => sheet.querySelector<HTMLButtonElement>('[aria-label="Next month"]')!.click());
    await next();
    await next();
    await act(() =>
      sheet.querySelector<HTMLButtonElement>('[aria-label="Monday 1 March"]')!.click(),
    );
    await act(() => button('Set Monday 1 Mar', sheet)?.click());
    expect(sheet.textContent).toContain('Monday 1 March 2027');

    await act(() => button('Save', sheet)?.click());
    await tick();

    // 09:30 in South Africa (UTC+2) is 07:30 UTC.
    expect(store.clock.data.value).toMatchObject({
      source: 'Manual',
      now: Date.UTC(2027, 2, 1, 7, 30) / 1000,
    });
    expect(document.querySelector('dialog[open]')).toBeNull();
    expect(host.textContent).toContain('Set by hand');
    await vi.waitFor(() =>
      expect(store.nowSec.value).toBeGreaterThanOrEqual(Date.UTC(2027, 2, 1, 7, 30) / 1000),
    );
  });

  it('fills the readout from this device on request', async () => {
    mock.setClockSource(ClockSource.Rtc);
    await vi.waitFor(() => expect(store.clock.data.value?.source).toBe('Rtc'));
    await show();
    await act(() => button('Set the time')?.click());
    const sheet = dialog();
    await act(() => button("Use this device's time", sheet)?.click());
    expect(sheet.textContent).toMatch(/\d{2}:\d{2}/);
    expect(button('Save', sheet)?.disabled).toBe(false);
  });
});
