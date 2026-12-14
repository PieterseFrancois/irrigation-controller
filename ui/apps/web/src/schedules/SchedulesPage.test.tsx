// @vitest-environment happy-dom
// SPDX-License-Identifier: MIT
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const hoisted = vi.hoisted(() => ({ tablet: false }));
vi.mock('../lib/media', () => ({ useIsTablet: () => hoisted.tablet }));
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

import { RepeatType, type MockController } from '@irrigation/api';
import { controller } from '../lib/controller';
import { store } from '../store';
import { SchedulesPage } from './SchedulesPage';
import { scheduleToast } from './schedulesState';

const mock = controller as MockController;
let host: HTMLElement;

const DAYS = [true, true, true, true, true, true, true];

async function add(name: string, startTime: string, over: Record<string, unknown> = {}) {
  return mock.createSchedule({
    name,
    startTime,
    repeat: { type: RepeatType.Weekly, days: DAYS },
    sourceId: 1,
    zones: [
      { zoneId: 1, durationSec: 1200 },
      { zoneId: 2, durationSec: 1200 },
    ],
    zonesAtOnce: 2,
    ...over,
  });
}

beforeEach(async () => {
  hoisted.tablet = false;
  host = document.createElement('div');
  document.body.append(host);
  // A clean list, then the ones each test needs.
  for (const s of await mock.schedules()) await mock.deleteSchedule(s.id);
  scheduleToast.value = undefined;
  await vi.waitFor(() => {
    expect(store.settings.data.value).toBeDefined();
    expect(store.sources.data.value).toBeDefined();
    expect(store.zones.data.value).toBeDefined();
  });
  await store.schedules.refresh();
});
afterEach(() => {
  render(null, host);
  host.remove();
  vi.restoreAllMocks();
});

const tick = (ms = 30) => act(() => new Promise<void>((r) => setTimeout(r, ms)));
const show = async () => {
  await act(() => {
    render(<SchedulesPage />, host);
  });
  await tick();
};
const text = () => host.textContent ?? '';
const click = (el: Element | null | undefined) =>
  act(() => {
    el?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  });
const switchFor = (name: string) =>
  host.querySelector<HTMLButtonElement>(`button[role="switch"][aria-label="${name} on"]`);

describe('with no schedules', () => {
  it('says so, and offers to add one', async () => {
    await show();
    expect(text()).toContain('No schedules yet');
    expect(text()).toContain('A schedule starts chosen zones at a set time on the days you pick.');
    const links = [...host.querySelectorAll<HTMLAnchorElement>('a')].map((a) =>
      a.getAttribute('href'),
    );
    expect(links).toEqual(['#/schedules/new', '#/schedules/new']);
    expect(text()).toContain('Add a schedule');
  });
});

describe('the list on a phone', () => {
  it('lists the schedules by the time they start, each linking to its editor', async () => {
    const late = await add('Front lawns', '18:30');
    const early = await add('Back lawns', '05:00');
    await store.schedules.refresh();
    await show();
    const cards = [...host.querySelectorAll('article')];
    expect(cards.map((c) => c.querySelector('h2')?.textContent)).toEqual([
      'Back lawns',
      'Front lawns',
    ]);
    expect(cards[0]?.querySelector('a')?.getAttribute('href')).toBe(`#/schedules/${early.id}`);
    expect(cards[1]?.querySelector('a')?.getAttribute('href')).toBe(`#/schedules/${late.id}`);
    expect(cards[0]?.textContent).toContain('05:00');
    expect(cards[0]?.textContent).toContain('2 zones, 40 min');
  });

  it('shows the days, or the date of a one-time schedule', async () => {
    await add('Pond top-up', '07:00', {
      repeat: { type: RepeatType.Once, date: '2027-01-20', bypass: false },
    });
    await store.schedules.refresh();
    await show();
    expect(text()).toContain('Once, Wed 20 Jan');
  });

  it('says it is paused with the date, and has an amber outline', async () => {
    await add('Beds', '06:30', { pausedUntil: '2027-02-05' });
    await store.schedules.refresh();
    await show();
    expect(text()).toContain('Paused until 5 Feb');
    expect(host.querySelector('article')?.className).toContain('border-warning');
  });

  it('says it is running now, and which zone, with a lime outline', async () => {
    const s = await add('Front lawns', '18:30');
    mock.runScheduleNow(s.id);
    await vi.waitFor(() => expect(store.running.data.value?.length).toBeGreaterThan(0));
    await store.schedules.refresh();
    await show();
    expect(text()).toContain('Running now, zone 1 of 2');
    expect(host.querySelector('article')?.className).toContain('border-recycled');
  });

  it('shows the Upcoming tab, with the runs by day and what is not listed', async () => {
    await add('Front lawns', '18:30');
    await add('Greenhouse mist', '12:00', { enabled: false });
    await store.schedules.refresh();
    await show();
    await click(
      [...host.querySelectorAll<HTMLElement>('[role="radio"]')].find(
        (r) => r.textContent === 'Upcoming',
      ),
    );
    expect(text()).toContain('Today');
    expect(text()).toContain('18:30');
    expect(text()).toContain('Front lawns');
    expect(text()).toContain('Greenhouse mist is paused, so it is not listed.');
    expect(text()).not.toContain('12:00');
  });
});

describe('switching a schedule', () => {
  it('switches it off, says so with Undo, and Undo switches it on again', async () => {
    const s = await add('Greenhouse mist', '12:00');
    await store.schedules.refresh();
    await show();
    expect(switchFor('Greenhouse mist')?.getAttribute('aria-checked')).toBe('true');
    await click(switchFor('Greenhouse mist'));
    await vi.waitFor(() =>
      expect(store.schedules.data.value?.find((x) => x.id === s.id)?.enabled).toBe(false),
    );
    await tick();
    expect(text()).toContain('Greenhouse mist paused');
    expect(switchFor('Greenhouse mist')?.getAttribute('aria-checked')).toBe('false');
    expect(text()).toContain('Switched off');
    await click([...host.querySelectorAll('button')].find((b) => b.textContent === 'Undo'));
    await vi.waitFor(() =>
      expect(store.schedules.data.value?.find((x) => x.id === s.id)?.enabled).toBe(true),
    );
    expect(scheduleToast.value).toBeUndefined();
  });

  it('says what went wrong when the controller refuses', async () => {
    await add('Front lawns', '18:30');
    await store.schedules.refresh();
    await show();
    vi.spyOn(mock, 'updateSchedule').mockRejectedValueOnce(new TypeError('Failed to fetch'));
    await click(switchFor('Front lawns'));
    await tick();
    expect(text()).toContain('Could not reach the controller.');
  });
});

describe('the list on a tablet', () => {
  it('shows the next seven days and the schedules as rows', async () => {
    hoisted.tablet = true;
    await add('Back lawns', '05:00');
    await add('Front lawns', '18:30');
    await store.schedules.refresh();
    await show();
    expect(text()).toContain('Next 7 days');
    expect(text()).toContain('Your schedules');
    expect(text()).toContain('Today');
    expect(host.querySelectorAll('section[aria-label="Next 7 days"] li').length).toBeGreaterThan(7);
    expect(host.querySelectorAll('article')).toHaveLength(2);
    // There are no tabs: both are on the page.
    expect(host.querySelector('[role="radiogroup"]')).toBeNull();
  });
});
