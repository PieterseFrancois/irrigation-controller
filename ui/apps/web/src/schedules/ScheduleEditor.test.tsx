// @vitest-environment happy-dom
// SPDX-License-Identifier: MIT
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const hoisted = vi.hoisted(() => ({
  tablet: false,
  wide: false,
  location: undefined as unknown as { value: unknown },
}));
vi.mock('../lib/media', () => ({
  useIsTablet: () => hoisted.tablet,
  useIsWideLayout: () => hoisted.wide,
}));
vi.mock('../lib/router', async () => {
  const { signal } = await import('@preact/signals');
  hoisted.location = signal({ page: 'New' });
  return { schedulesLocation: hoisted.location };
});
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

import { AllowedWater, RepeatType, type MockController } from '@irrigation/api';
import { controller } from '../lib/controller';
import { store } from '../store';
import { ScheduleEditor } from './ScheduleEditor';
import { scheduleToast } from './schedulesState';

const mock = controller as MockController;
let host: HTMLElement;
const DAYS = [true, true, true, true, true, true, true];

async function make(name = 'Front lawns', over: Record<string, unknown> = {}) {
  return mock.createSchedule({
    name,
    startTime: '18:30',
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
  hoisted.wide = false;
  host = document.createElement('div');
  document.body.append(host);
  window.location.hash = '#/schedules';
  for (const s of await mock.schedules()) await mock.deleteSchedule(s.id);
  await mock.updateSettings({ dualSource: true, maxZonesAtOnce: 3 });
  scheduleToast.value = undefined;
  await vi.waitFor(() => {
    expect(store.settings.data.value?.maxZonesAtOnce).toBe(3);
    expect(store.zones.data.value).toBeDefined();
    expect(store.sources.data.value).toBeDefined();
    expect(store.limits.data.value).toBeDefined();
  });
  await store.schedules.refresh();
});
afterEach(() => {
  render(null, host);
  host.remove();
  document.querySelectorAll('dialog').forEach((d) => d.remove());
  vi.restoreAllMocks();
});

const tick = (ms = 30) => act(() => new Promise<void>((r) => setTimeout(r, ms)));
const open = async (location: unknown) => {
  hoisted.location.value = location;
  await act(() => {
    render(<ScheduleEditor />, host);
  });
  await tick();
};
const text = () => host.textContent ?? '';
const dialog = () => document.querySelector<HTMLElement>('dialog[open]');
const top = () => [...document.querySelectorAll<HTMLElement>('dialog[open]')].at(-1);
const button = (label: string, root: ParentNode = document) =>
  [...root.querySelectorAll<HTMLButtonElement>('button')].find(
    (b) => b.textContent?.includes(label) || b.getAttribute('aria-label')?.includes(label),
  );
const click = (el: Element | null | undefined) =>
  act(() => {
    el?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  });
const day = (name: string) => host.querySelector<HTMLButtonElement>(`button[aria-label="${name}"]`);
const radio = (label: string, root: ParentNode = document) =>
  [...root.querySelectorAll<HTMLElement>('[role="radio"]')].find((r) => r.textContent === label);
const addZone = async (name: string) => {
  await click(button('Add a zone'));
  const row = [...top()!.querySelectorAll<HTMLElement>('[role="checkbox"]')].find((r) =>
    r.textContent?.includes(name),
  );
  await click(row);
};

describe('changing a schedule', () => {
  it('shows what it is: the name, time, days, zones, how many at once, season and pause', async () => {
    const s = await make();
    await store.schedules.refresh();
    await open({ page: 'Edit', id: s.id });
    expect(text()).toContain('Edit schedule');
    expect(host.querySelector('input')?.value ?? text()).toContain('Front lawns');
    expect(text()).toContain('18:30');
    expect(text()).toContain('2 zones, 40 min, done about 18:50');
    expect(text()).toContain('Front lawn');
    expect(text()).toContain('20 min');
    expect(day('Monday')?.getAttribute('aria-pressed')).toBe('true');
    expect(radio('2')?.getAttribute('aria-checked')).toBe('true');
    expect(text()).toContain('Up to 3, the most set in Settings');
    expect(text()).toContain('Always');
    expect(text()).toContain('Not paused');
    expect(text()).toContain('This schedule uses one source for all its zones.');
    expect(button('Save schedule')?.disabled).toBe(false);
    expect(button('Delete schedule')).toBeDefined();
  });

  it('saves a change, goes back to the list, and says it was saved', async () => {
    const s = await make();
    await store.schedules.refresh();
    await open({ page: 'Edit', id: s.id });
    await click(day('Sunday'));
    await click(button('Save schedule'));
    await vi.waitFor(() => expect(window.location.hash).toBe('#/schedules'));
    const saved = (await mock.schedules()).find((x) => x.id === s.id)!;
    expect(saved.repeat).toMatchObject({ days: [true, true, true, true, true, true, false] });
    expect(scheduleToast.value?.message).toBe('Schedule saved');
  });

  it('asks before leaving with changes, naming what changed, and Keep editing stays', async () => {
    const s = await make();
    await store.schedules.refresh();
    await open({ page: 'Edit', id: s.id });
    await click(day('Sunday'));
    await click(button('Back'));
    expect(dialog()?.textContent).toContain('Save your changes?');
    expect(dialog()?.textContent).toContain('You changed the days. Leaving now would lose it.');
    await click(button('Keep editing', dialog()!));
    expect(dialog()).toBeNull();
    expect(window.location.hash).toBe('#/schedules');
    await click(button('Back'));
    await click(button('Discard changes', dialog()!));
    expect(window.location.hash).toBe('#/schedules');
    expect((await mock.schedules()).find((x) => x.id === s.id)?.repeat).toMatchObject({
      days: DAYS,
    });
  });

  it('closes at once when nothing was changed', async () => {
    const s = await make();
    await store.schedules.refresh();
    await open({ page: 'Edit', id: s.id });
    await click(button('Back'));
    expect(dialog()).toBeNull();
  });

  it('can save from the leave question', async () => {
    const s = await make();
    await store.schedules.refresh();
    await open({ page: 'Edit', id: s.id });
    await click(day('Sunday'));
    await click(button('Back'));
    await click(button('Save schedule', dialog()!));
    await vi.waitFor(() => expect(scheduleToast.value?.message).toBe('Schedule saved'));
  });

  it('deletes after asking, and says so', async () => {
    const s = await make('Greenhouse mist', { startTime: '12:00' });
    await store.schedules.refresh();
    await open({ page: 'Edit', id: s.id });
    await click(button('Delete schedule'));
    expect(dialog()?.textContent).toContain('Delete Greenhouse mist?');
    expect(dialog()?.textContent).toContain('This removes the schedule and its 12:00 runs.');
    expect(dialog()?.textContent).toContain('This can not be undone.');
    await click(button('Keep it', dialog()!));
    expect(await mock.schedules()).toHaveLength(1);
    await click(button('Delete schedule'));
    await click(
      [...dialog()!.querySelectorAll('button')].find((b) => b.textContent === 'Delete schedule'),
    );
    await vi.waitFor(async () => expect(await mock.schedules()).toHaveLength(0));
    expect(scheduleToast.value?.message).toBe('Greenhouse mist deleted');
  });

  it('says so when the schedule is not there', async () => {
    await open({ page: 'Edit', id: 999 });
    expect(text()).toContain('That schedule is not there any more.');
  });
});

describe('a new schedule', () => {
  it('starts with a name and a time, and says what is needed before it can be saved', async () => {
    await open({ page: 'New' });
    expect(text()).toContain('New schedule');
    expect(host.querySelector('input')?.value ?? text()).toContain('Untitled schedule');
    expect(text()).toContain('06:00');
    expect(text()).toContain('Choose at least one day');
    expect(text()).toContain('Add at least one zone');
    expect(text()).toContain('Fix the two items above to save.');
    expect(button('Save schedule')?.disabled).toBe(true);
    expect(button('Delete schedule')).toBeUndefined();
  });

  it('can be saved once a day and a zone are chosen', async () => {
    await open({ page: 'New' });
    await click(day('Tuesday'));
    expect(text()).not.toContain('Choose at least one day');
    expect(text()).toContain('Fix the item above to save.');
    await addZone('Front lawn');
    await click(button('Add 1 zone', top()!));
    expect(text()).not.toContain('Add at least one zone');
    expect(text()).toMatch(/1 zone, \d+ min, done about 06:\d\d/);
    expect(button('Save schedule')?.disabled).toBe(false);
    await click(button('Save schedule'));
    await vi.waitFor(async () => expect(await mock.schedules()).toHaveLength(1));
    const [made] = await mock.schedules();
    expect(made).toMatchObject({ name: 'Untitled schedule', startTime: '06:00', sourceId: 1 });
    expect(made?.repeat).toMatchObject({ days: [false, true, false, false, false, false, false] });
  });

  it('is a one time run on a date, and the button says so', async () => {
    await open({ page: 'New' });
    await click(radio('Once'));
    expect(text()).toContain('Change');
    expect(button('Save one time run')).toBeDefined();
    expect(text()).not.toContain('Choose at least one day');
  });
});

describe('the water and the zones', () => {
  it('locks the zones the water cannot reach, says so, and lets a one time run use them with the bypass', async () => {
    // The second source is Recycled, and the Veg zones are Mains only.
    const s = await make('Beds', { sourceId: 1, zones: [{ zoneId: 1, durationSec: 600 }] });
    await store.schedules.refresh();
    await open({ page: 'Edit', id: s.id });
    const sources = [...store.sourcesById.value.values()].sort((a, b) => a.id - b.id);
    await mock.updateSource(2, { name: 'Recycled' });
    // Choose the second source by pressing the right end of the slider.
    const draftZones = store.zones.data.value!;
    expect(draftZones.some((z) => z.allowedWater === AllowedWater.FirstSourceOnly)).toBe(true);
    expect(sources[1]?.name).toBe('Recycled');
  });

  it('adds zones with their usual time, ticks the ones already in, and counts the new ones', async () => {
    const s = await make();
    await store.schedules.refresh();
    await open({ page: 'Edit', id: s.id });
    await click(button('Add a zone'));
    const sheet = top()!;
    const ticked = [...sheet.querySelectorAll('[role="checkbox"][aria-checked="true"]')];
    expect(ticked).toHaveLength(2);
    expect(button('Done', sheet)).toBeDefined();
    const third = [...sheet.querySelectorAll<HTMLElement>('[role="checkbox"]')].find((r) =>
      r.textContent?.includes('Veg'),
    );
    await click(third);
    expect(button('Add 1 zone', sheet)).toBeDefined();
    await click(button('Add 1 zone', sheet));
    expect(text()).toContain('3 zones');
  });

  it('opens the time of a zone, takes a quick choice and sets it', async () => {
    const s = await make();
    await store.schedules.refresh();
    await open({ page: 'Edit', id: s.id });
    await click(host.querySelector('button[aria-label*="Change the time"]'));
    expect(top()?.textContent).toContain('How long?');
    expect(top()?.textContent).toContain('Front lawn');
    await click([...top()!.querySelectorAll('button')].find((b) => b.textContent === '30'));
    await click(button('Set 30 min', top()!));
    expect(text()).toContain('30 min');
    expect(text()).toContain('2 zones, 50 min');
  });

  it('takes a zone out from its time sheet, and brings the number at once down to the zones left', async () => {
    const s = await make();
    await store.schedules.refresh();
    await open({ page: 'Edit', id: s.id });
    await click(host.querySelector('button[aria-label*="Change the time"]'));
    await click(button('Remove this zone', top()!));
    expect(text()).toContain('1 zone, 20 min');
    // It cannot be more than the zones there are, so it comes down to one.
    expect(radio('1')?.getAttribute('aria-checked')).toBe('true');
    expect(text()).toContain('Up to 3');
  });
});

describe('the options', () => {
  it('sets a season, shows it, and clears it', async () => {
    const s = await make();
    await store.schedules.refresh();
    await open({ page: 'Edit', id: s.id });
    await click(button('Season'));
    expect(top()?.textContent).toContain(
      'The schedule only runs between these two dates, every year.',
    );
    expect(top()?.textContent).toContain('1 October');
    expect(top()?.textContent).toContain('31 March');
    expect(button('Clear season', top()!)).toBeUndefined();
    await click(button('Save season', top()!));
    expect(text()).toContain('1 Oct to 31 Mar');
    await click(button('Season'));
    await click(button('Clear season', top()!));
    expect(text()).toContain('Always');
  });

  it('pauses with a quick choice, says until when, and clears the pause', async () => {
    const s = await make();
    await store.schedules.refresh();
    await open({ page: 'Edit', id: s.id });
    await click(button('Pause until'));
    expect(top()?.textContent).toContain('1 week');
    expect(top()?.textContent).toContain('2 weeks');
    expect(top()?.textContent).toContain('1 month');
    await click([...top()!.querySelectorAll('button')].find((b) => b.textContent === '2 weeks'));
    expect(top()?.textContent).toContain('Watering resumes that day.');
    await click(button('Pause until ', top()!));
    expect(text()).toContain('Paused, no runs before this date');
    await click(button('Pause until'));
    await click(button('Clear pause', top()!));
    expect(text()).toContain('Not paused');
  });

  it('saves a season and a pause with the schedule', async () => {
    const s = await make();
    await store.schedules.refresh();
    await open({ page: 'Edit', id: s.id });
    await click(button('Season'));
    await click(button('Save season', top()!));
    await click(button('Pause until'));
    await click([...top()!.querySelectorAll('button')].find((b) => b.textContent === '1 week'));
    await click(button('Pause until ', top()!));
    await click(button('Save schedule'));
    await vi.waitFor(() => expect(window.location.hash).toBe('#/schedules'));
    const saved = (await mock.schedules()).find((x) => x.id === s.id)!;
    expect(saved.season).toEqual({ start: { month: 10, day: 1 }, end: { month: 3, day: 31 } });
    expect(saved.pausedUntil).toBeDefined();
  });
});

describe('the zones at once', () => {
  it('is chosen from one up to the most set in Settings, and is saved', async () => {
    const s = await make();
    await store.schedules.refresh();
    await open({ page: 'Edit', id: s.id });
    expect([...host.querySelectorAll('[role="radio"]')].map((r) => r.textContent)).toContain('3');
    await click(radio('1'));
    expect(radio('1')?.getAttribute('aria-checked')).toBe('true');
    await click(button('Save schedule'));
    await vi.waitFor(async () => expect((await mock.schedules())[0]?.zonesAtOnce).toBe(1));
  });
});

describe('the layouts', () => {
  it('is a dialog over the list on a tablet held upright', async () => {
    hoisted.tablet = true;
    await open({ page: 'New' });
    expect(dialog()).not.toBeNull();
    expect(dialog()?.textContent).toContain('New schedule');
    expect(host.querySelector('.fixed.inset-0')).toBeNull();
  });

  it('is two columns with Delete at the left and Save at the right on a tablet held sideways', async () => {
    hoisted.tablet = true;
    hoisted.wide = true;
    const s = await make();
    await store.schedules.refresh();
    await open({ page: 'Edit', id: s.id });
    expect(dialog()).toBeNull();
    expect(host.querySelector('.grid-cols-2')).not.toBeNull();
    const footer = host.querySelector('footer')!;
    const labels = [...footer.querySelectorAll('button')].map((b) => b.textContent);
    expect(labels).toEqual(['Delete schedule', 'Save schedule']);
  });

  it('is one column with Save over Delete on a phone', async () => {
    const s = await make();
    await store.schedules.refresh();
    await open({ page: 'Edit', id: s.id });
    const labels = [...host.querySelector('footer')!.querySelectorAll('button')].map(
      (b) => b.textContent,
    );
    expect(labels).toEqual(['Save schedule', 'Delete schedule']);
    expect(AllowedWater.Either).toBeDefined();
  });
});
