// @vitest-environment happy-dom
// SPDX-License-Identifier: MIT
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

const hoisted = vi.hoisted(() => ({ tablet: false, wide: false }));
vi.mock('../lib/media', () => ({
  useIsTablet: () => hoisted.tablet,
  useIsWideLayout: () => hoisted.wide,
}));
vi.mock('../lib/controller', async () => {
  const { MockController } = await import('@irrigation/api');
  const mock = new MockController({ now: () => 1_800_000_000 });
  mock.seedHistory();
  return { controller: mock };
});
vi.mock('../store', async () => {
  const { controller } = await import('../lib/controller');
  const { createStore } = await vi.importActual<typeof import('../store/store')>('../store/store');
  const store = createStore(controller, { wallClock: () => 1_800_000_000 });
  store.start();
  return { store };
});

import { features } from '../lib/features';
import { store } from '../store';
import { HistoryZones } from './HistoryZones';
import { RunsList } from './RunsList';
import { ZoneHistoryPage } from './ZoneHistoryPage';
import { HistoryRange, Measure, ZoneSort } from './historyModel';
import {
  historyMeasure,
  historyRange,
  historyYear,
  pickedColumn,
  zoneQuery,
  zoneSort,
} from './historyState';

let host: HTMLElement;

beforeAll(async () => {
  await vi.waitFor(() => {
    expect(store.settings.data.value).toBeDefined();
    expect(store.sources.data.value).toBeDefined();
    expect(store.zones.data.value).toBeDefined();
    expect(store.controllerInfo.data.value).toBeDefined();
  });
});
beforeEach(() => {
  features.flowMeter = true;
  hoisted.tablet = false;
  hoisted.wide = false;
  historyRange.value = HistoryRange.Last7;
  historyMeasure.value = Measure.Litres;
  historyYear.value = undefined;
  pickedColumn.value = undefined;
  zoneSort.value = ZoneSort.Number;
  zoneQuery.value = '';
  host = document.createElement('div');
  document.body.append(host);
});
afterEach(() => {
  features.flowMeter = false;
  render(null, host);
  host.remove();
});

const tick = (ms = 60) => act(() => new Promise<void>((r) => setTimeout(r, ms)));
const show = async (node: preact.VNode) => {
  await act(() => {
    render(node, host);
  });
  await tick();
  await tick();
};
const text = () => host.textContent ?? '';
const click = (el: Element | null | undefined) =>
  act(() => {
    el?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  });
const radio = (name: string) =>
  [...host.querySelectorAll<HTMLElement>('[role="radio"]')].find((r) =>
    r.textContent?.startsWith(name),
  );
const columns = () =>
  host.querySelectorAll('[role="group"][aria-label="Water by period"] > button');

describe('the Zones tab', () => {
  it('shows the water of the last seven days, one column for each, and a total', async () => {
    await show(<HistoryZones />);
    expect(text()).toContain('Water');
    expect(text()).toContain('Last 7 days');
    expect(columns()).toHaveLength(7);
    expect(text()).toMatch(/[\d,]+ L total/);
  });

  it('leaves the source with no meter out of the litres, and says so', async () => {
    await show(<HistoryZones />);
    expect(text()).toContain('Recycled has no flow meter, so it is not in the litres.');
    expect(host.querySelector('ul.flex-wrap')?.textContent).toContain('Mains');
    expect(host.querySelector('ul.flex-wrap')?.textContent).not.toContain('Recycled');
  });

  it('shows both sources in minutes', async () => {
    await show(<HistoryZones />);
    await click(radio('Minutes'));
    await tick();
    expect(host.querySelector('ul.flex-wrap')?.textContent).toContain('Recycled');
    expect(text()).not.toContain('has no flow meter');
  });

  it('says what each source used on the picked day', async () => {
    await show(<HistoryZones />);
    const first = columns()[0];
    await click(first);
    expect(first?.getAttribute('aria-pressed')).toBe('true');
    expect(text()).toContain('See the runs');
    expect(text()).toMatch(/Mains[\d, ]+L/);
  });

  it('marks the days that had a problem', async () => {
    await show(<HistoryZones />);
    const withProblem = [...columns()].filter((c) =>
      /problem/.test(c.getAttribute('aria-label') ?? ''),
    );
    expect(withProblem.length).toBeGreaterThan(0);
  });

  it('lists the zones with litres, and "estimate" for those that ran together', async () => {
    await show(<HistoryZones />);
    expect(text()).toContain('This week');
    expect(text()).toContain('estimate');
    expect(text()).toContain('Zones marked estimate ran together with others.');
    expect(host.querySelectorAll('section[aria-label="Zones"] li').length).toBeGreaterThan(5);
  });

  it('finds a zone by name, or says none matches', async () => {
    await show(<HistoryZones />);
    zoneQuery.value = 'hedge';
    await tick();
    expect(host.querySelectorAll('section[aria-label="Zones"] li')).toHaveLength(1);
    zoneQuery.value = 'zzz';
    await tick();
    expect(text()).toContain('No zone matches that.');
  });

  it('goes to month on month, with a year stepper that cannot go past this year', async () => {
    await show(<HistoryZones />);
    await click(host.querySelector('button[aria-haspopup="dialog"]'));
    await click(radio('Month on month'));
    await tick();
    await tick();
    expect(columns()).toHaveLength(12);
    expect(text()).toContain('Jan to Dec 2027');
    expect(host.querySelector<HTMLButtonElement>('button[aria-label="Later year"]')?.disabled).toBe(
      true,
    );
    expect(
      host.querySelector<HTMLButtonElement>('button[aria-label="Earlier year"]')?.disabled,
    ).toBe(false);
    expect(text()).toContain('Per run data is kept for the last 30 days.');
  });

  it('shows a column for each year on year on year', async () => {
    historyRange.value = HistoryRange.Years;
    await show(<HistoryZones />);
    expect(columns().length).toBeGreaterThanOrEqual(2);
    expect(text()).toContain('See the months');
  });
});

describe('with flow meters switched off, as they are for now', () => {
  it('shows the minutes chart only, with no Litres choice and no litres anywhere', async () => {
    features.flowMeter = false;
    await show(<HistoryZones />);
    expect(columns()).toHaveLength(7);
    expect(radio('Litres')).toBeUndefined();
    expect(text()).toContain('In minutes');
    expect(text()).toMatch(/\d+ (h|min)/);
    expect(text()).not.toContain('has no flow meter');
    expect(text()).not.toMatch(/[\d,]+ L\b/);
  });

  it('shows no litres on a zone page either', async () => {
    features.flowMeter = false;
    await show(<ZoneHistoryPage id={6} />);
    expect(text()).toContain('Water this month');
    expect(text()).not.toMatch(/[\d,]+ L\b/);
  });
});

describe('a tablet held sideways', () => {
  it('keeps the card beside the zones, and the zones scroll inside their card', async () => {
    hoisted.tablet = true;
    hoisted.wide = true;
    await show(<HistoryZones />);
    const list = host.querySelector('section[aria-label="Zones"] ul');
    expect(list?.className).toContain('overflow-y-auto');
    expect(host.querySelector('section[aria-label="Water"]')).not.toBeNull();
  });

  it('stacks the card over the zones when upright, and the zones still scroll inside their card', async () => {
    hoisted.tablet = true;
    await show(<HistoryZones />);
    expect(host.querySelector('section[aria-label="Zones"] ul')?.className).toContain(
      'overflow-y-auto',
    );
    expect(host.querySelector('.grid-cols-2')).toBeNull();
  });

  it('lets the whole page scroll on a phone', async () => {
    await show(<HistoryZones />);
    expect(host.querySelector('section[aria-label="Zones"] ul')?.className).not.toContain(
      'overflow-y-auto',
    );
  });
});

describe('the Runs tab', () => {
  it('lists the runs by day, newest first, with the time each day ran', async () => {
    await show(<RunsList />);
    const headings = [...host.querySelectorAll('h2')].map((h) => h.textContent);
    expect(headings[0]).toBe('Today');
    expect(headings).toContain('Yesterday');
    expect(text()).toContain('Completed');
    expect(text()).toContain('20 of 20 min');
  });

  it('shows only what went wrong under Problems, with the reason in words', async () => {
    await show(<RunsList />);
    await click(radio('Problems'));
    await tick();
    await tick();
    expect(text()).not.toContain('Completed');
    expect(text()).toContain('Rejected');
    expect(text()).toContain('Recycled is not allowed on this zone.');
    expect(text()).toContain('Power was lost during the run.');
  });

  it('opens the details of a run', async () => {
    await show(<RunsList />);
    await click(radio('Problems'));
    await tick();
    await tick();
    const rejected = [...host.querySelectorAll<HTMLButtonElement>('li button')].find((b) =>
      b.textContent?.includes('Rejected'),
    );
    await click(rejected);
    await tick();
    expect(text()).toContain('Run details');
    expect(text()).toContain('Started by');
    expect(text()).toContain('Manual');
    expect(text()).toMatch(/See .* history/);
  });

  it('narrows the runs by result from the Filter sheet', async () => {
    await show(<RunsList />);
    const filter = [...host.querySelectorAll<HTMLButtonElement>('button')].find((b) =>
      b.textContent?.startsWith('Filter'),
    );
    await click(filter);
    await tick();
    await click(radio('Stop all'));
    await click(
      [...document.querySelectorAll<HTMLButtonElement>('button')].find(
        (b) => b.textContent === 'Show runs',
      ),
    );
    await tick();
    await tick();
    const rows = host.querySelectorAll('li button');
    expect(rows.length).toBe(1);
    expect(text()).toContain('Stop all');
    expect(text()).toContain('Filter 1');
  });
});

describe('a zone', () => {
  it('shows the zone this month and its recent runs', async () => {
    await show(<ZoneHistoryPage id={6} />);
    expect(text()).toContain('Fruit trees');
    expect(text()).toContain('Runs this month');
    expect(text()).toContain('Last interrupted');
    expect(text()).toContain('Allowed water');
    expect(text()).toContain('Recent runs');
    expect(text()).toContain('Power was lost during the run.');
  });

  it('keeps the history of a zone that was removed, under the name it had', async () => {
    await show(<ZoneHistoryPage id={999} />);
    expect(text()).toContain('This zone has not run in the last 30 days.');
    expect(text()).toContain('This zone was removed. Its history stays.');
  });
});
