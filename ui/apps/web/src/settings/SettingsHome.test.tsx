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

import { controller } from '../lib/controller';
import { store } from '../store';
import { SettingsHome } from './SettingsHome';

let host: HTMLElement;

beforeEach(async () => {
  host = document.createElement('div');
  document.body.append(host);
  await controller.updateSettings({ dualSource: true, oneSourceAtATime: true });
  await vi.waitFor(() => {
    expect(store.sources.data.value).toBeDefined();
    expect(store.zones.data.value).toBeDefined();
    expect(store.schedules.data.value).toBeDefined();
    expect(store.override.data.value).toBeDefined();
    expect(store.settings.data.value?.oneSourceAtATime).toBe(true);
  });
});
afterEach(async () => {
  render(null, host);
  host.remove();
  document.querySelectorAll('dialog').forEach((d) => d.remove());
  await controller.clearOverride();
});

const show = () => act(() => render(<SettingsHome />, host));
const tick = () => act(() => new Promise<void>((r) => setTimeout(r, 0)));
const button = (text: string, root: ParentNode = document) =>
  [...root.querySelectorAll<HTMLButtonElement>('button')].find((b) =>
    b.textContent?.includes(text),
  );
const toggle = (label: string) =>
  host.querySelector<HTMLButtonElement>(`button[role="switch"][aria-label="${label}"]`)!;
const dialog = () => document.querySelector('dialog[open]') as HTMLElement;

describe('Settings home, water sources', () => {
  it('lists both sources with how each is switched, each linking to its page', async () => {
    await show();
    const links = [...host.querySelectorAll<HTMLAnchorElement>('a')];
    const mains = links.find((a) => a.textContent?.includes('Mains'));
    const recycled = links.find((a) => a.textContent?.includes('Recycled'));
    expect(mains?.getAttribute('href')).toBe('#/settings/sources/1');
    expect(mains?.textContent).toContain('First source');
    expect(mains?.textContent).toContain('Automatic, output 1');
    expect(mains?.textContent).toContain('Edit');
    expect(recycled?.getAttribute('href')).toBe('#/settings/sources/2');
    expect(recycled?.textContent).toContain('Second source');
    expect(recycled?.querySelector<HTMLElement>('[aria-hidden]')?.style.color).toBe('#d4f26b');
  });

  it('asks before turning off the second source, warns it cannot be undone, and needs a hold', async () => {
    await show();
    await act(() => toggle('Dual water source setup').click());
    expect(dialog().textContent).toContain('Stop using Recycled?');
    expect(dialog().textContent).toContain('every schedule will use Mains');
    expect(dialog().textContent).toContain('destructive and cannot be undone');
    expect(dialog().textContent).toContain('Hold to stop using Recycled');
    expect(dialog().textContent).toContain('Press and hold for 5 seconds');

    await act(() => button('Keep two sources', dialog())?.click());
    await tick();
    expect(store.settings.data.value?.dualSource).toBe(true);
  });

  it('turns the second source off, hides it, and turns it on again at once', async () => {
    await show();
    await act(() => toggle('Dual water source setup').click());
    await act(() => button('Stop using Recycled', dialog())?.click());
    await tick();
    expect(store.settings.data.value?.dualSource).toBe(false);
    expect(host.textContent).not.toContain('Recycled');
    expect(host.textContent).not.toContain('One source at a time');

    await act(() => toggle('Dual water source setup').click());
    await tick();
    expect(document.querySelector('dialog[open]')).toBeNull();
    expect(store.settings.data.value?.dualSource).toBe(true);
    expect(host.textContent).toContain('Recycled');
  });

  it('tells the person zones can be limited to one source, and where to set it', async () => {
    await show();
    expect(host.textContent).toContain('Zones can be limited to one source. Set this per zone.');
  });

  it('says the override is temporary and how long to hold, and no more', async () => {
    await show();
    expect(host.textContent).toContain('Temporary. Press and hold for 3 seconds.');
    expect(host.textContent).not.toContain('A warning shows on every page');
  });

  it('asks before turning off one source at a time, and needs a longer hold than the override', async () => {
    await show();
    expect(host.textContent).toContain('Asks you to confirm when you change it');
    await act(() => toggle('One source at a time').click());
    expect(dialog().textContent).toContain('Let both sources run together?');
    expect(dialog().textContent).toContain('supply Mains and Recycled at the same time');
    expect(dialog().textContent).toContain('Press and hold for 5 seconds');
    expect(store.settings.data.value?.oneSourceAtATime).toBe(true);
  });

  it('keeps it on when the person chooses to keep one at a time', async () => {
    await show();
    await act(() => toggle('One source at a time').click());
    await act(() => button('Keep one at a time', dialog())?.click());
    await tick();
    expect(store.settings.data.value?.oneSourceAtATime).toBe(true);
  });

  it('turns it off through the alternative for people who cannot hold', async () => {
    await show();
    await act(() => toggle('One source at a time').click());
    await act(() => button('Allow both together', dialog())?.click());
    await tick();
    expect(store.settings.data.value?.oneSourceAtATime).toBe(false);
    expect(host.textContent).toContain('Off: Mains and Recycled can run together');
    expect(host.textContent).not.toContain('Hold to run both at once');
  });

  it('turns it on again without asking', async () => {
    await controller.updateSettings({ oneSourceAtATime: false });
    await vi.waitFor(() => expect(store.settings.data.value?.oneSourceAtATime).toBe(false));
    await show();
    await act(() => toggle('One source at a time').click());
    await tick();
    expect(document.querySelector('dialog[open]')).toBeNull();
    expect(store.settings.data.value?.oneSourceAtATime).toBe(true);
  });

  it('runs both sources at once after a confirmation, for people who cannot hold', async () => {
    await show();
    await act(() => button('Run both at once')?.click());
    expect(dialog().textContent).toContain('Run both sources at once?');
    await act(() => button('Run both at once', dialog())?.click());
    await tick();
    expect(store.override.data.value?.active).toBe(true);
    expect(host.textContent).toContain('Override active');
    expect(host.textContent).toContain('Both sources can run at once until you clear it.');
    expect(host.textContent).not.toContain('Hold to run both at once');

    await act(() => button('Clear override')?.click());
    await tick();
    expect(store.override.data.value?.active).toBe(false);
    expect(host.textContent).toContain('Hold to run both at once');
  });
});

describe('Settings home, controller', () => {
  it('links to the controller page, showing its firmware and whether it is online', async () => {
    await show();
    const link = host.querySelector<HTMLAnchorElement>('a[href="#/settings/controller"]')!;
    expect(link.textContent).toContain('Firmware 2.4.1');
    expect(link.textContent).toContain('Online');
  });
});

describe('Settings home, watering', () => {
  it('shows the cap and the reminder time on their rows', async () => {
    await show();
    const text = host.textContent ?? '';
    expect(text).toContain('Most zones at once');
    expect(text).toContain('Caps every schedule');
    expect(text).toContain('Next run reminder');
    expect(text).toContain('15 min');
  });

  it('sets the most zones at once from the wheel, and saves only a change', async () => {
    await controller.updateSettings({ maxZonesAtOnce: 2 });
    await vi.waitFor(() => expect(store.settings.data.value?.maxZonesAtOnce).toBe(2));
    await show();
    await act(() => button('Most zones at once')?.click());
    expect(dialog().textContent).toContain(
      'This controller can hold at most 5 zones open at once.',
    );
    const options = [...dialog().querySelectorAll<HTMLElement>('[role="option"]')];
    expect(options.map((o) => o.textContent)).toEqual(['1', '2', '3', '4', '5']);
    expect(button('Save', dialog())?.disabled).toBe(true);

    await act(() => options[3]!.click());
    await act(() => button('Save', dialog())?.click());
    await tick();
    expect(store.settings.data.value?.maxZonesAtOnce).toBe(4);
    expect(document.querySelector('dialog[open]')).toBeNull();
  });

  it('sets the next run reminder from the list, including Off', async () => {
    await controller.updateSettings({ nextRunReminderMin: 15 });
    await vi.waitFor(() => expect(store.settings.data.value?.nextRunReminderMin).toBe(15));
    await show();
    await act(() => button('Next run reminder')?.click());
    const choices = [...dialog().querySelectorAll<HTMLElement>('[role="radio"]')];
    expect(choices.map((c) => c.textContent)).toEqual([
      'Off',
      '5 minutes',
      '15 minutesDefault',
      '30 minutes',
      '1 hour',
    ]);
    expect(choices[2]?.getAttribute('aria-checked')).toBe('true');
    expect(button('Save', dialog())?.disabled).toBe(true);

    await act(() => choices[0]!.click());
    await act(() => button('Save', dialog())?.click());
    await tick();
    expect(store.settings.data.value?.nextRunReminderMin).toBe(0);
    expect(host.textContent).toContain('Off');
    await controller.updateSettings({ nextRunReminderMin: 15 });
  });
});
