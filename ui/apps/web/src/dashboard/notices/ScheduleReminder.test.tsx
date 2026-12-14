// @vitest-environment happy-dom
// SPDX-License-Identifier: MIT
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AllowedWater, RepeatType, type Schedule, type Zone } from '@irrigation/api';

const hoisted = vi.hoisted(() => ({ tablet: { value: false }, skipNext: vi.fn() }));

vi.mock('../../lib/media', () => ({ useIsTablet: () => hoisted.tablet.value }));
vi.mock('../../lib/controller', () => ({ controller: { skipNext: hoisted.skipNext } }));
vi.mock('../../store', async () => {
  const { signal } = await import('@preact/signals');
  return {
    store: {
      nextSchedule: { data: signal(), refresh: vi.fn(() => Promise.resolve()) },
      settings: { data: signal({ nextRunReminderMin: 15, dualSource: true }) },
      nowSec: signal(1_800_000_000),
      zonesById: signal(new Map()),
      sourcesById: signal(new Map()),
      online: signal(true),
    },
  };
});

import { ApiError, ErrorCode } from '@irrigation/api';
import { store } from '../../store';
import { ScheduleReminder, dismissedRunAt } from './ScheduleReminder';

type Sig<T> = { value: T };
const set = <T,>(signal: unknown, value: T) => ((signal as Sig<T>).value = value);

const NOW = 1_800_000_000;
const schedule = (over: Partial<Schedule> = {}): Schedule => ({
  id: 7,
  name: 'Evening',
  startTime: '18:30',
  repeat: { type: RepeatType.Weekly, days: [true, true, true, true, true, true, true] },
  sourceId: 1,
  zones: [{ zoneId: 1, durationSec: 1200 }],
  zonesAtOnce: 1,
  rev: 1,
  nextRunAt: NOW + 720,
  ...over,
});

let host: HTMLElement;
beforeEach(() => {
  dismissedRunAt.value = undefined;
  hoisted.tablet.value = false;
  hoisted.skipNext.mockReset().mockResolvedValue({ skippedDate: '2027-01-01' });
  set(store.online, true);
  set(store.nowSec, NOW);
  set(store.settings.data, { nextRunReminderMin: 15, dualSource: true });
  set(
    store.zonesById,
    new Map<number, Zone>([
      [1, { id: 1, output: 1, name: 'Front lawn', allowedWater: AllowedWater.Either, rev: 1 }],
    ]),
  );
  set(store.nextSchedule.data, schedule());
  host = document.createElement('div');
  document.body.append(host);
});
afterEach(() => {
  render(null, host);
  host.remove();
});

const show = () => act(() => render(<ScheduleReminder />, host));
const text = () => host.textContent ?? '';
const button = (name: string) =>
  [...host.querySelectorAll<HTMLButtonElement>('button')].find((b) =>
    b.textContent?.includes(name),
  );

describe('ScheduleReminder', () => {
  it('shows the countdown and a Skip button when the run is close', async () => {
    await show();
    expect(text()).toContain('Schedule starting in 12 min');
    expect(button('Skip')).toBeDefined();
  });

  it('shows nothing when the run is far off, or the reminder is off', async () => {
    set(store.nextSchedule.data, schedule({ nextRunAt: NOW + 3600 }));
    await show();
    expect(host.innerHTML).toBe('');

    set(store.nextSchedule.data, schedule());
    set(store.settings.data, { nextRunReminderMin: 0, dualSource: true });
    await show();
    expect(host.innerHTML).toBe('');
  });

  it('keeps the detail folded on a phone until tapped, and always shows it on a tablet', async () => {
    await show();
    expect(text()).not.toContain('Runs 1 Front lawn');
    const toggle = host.querySelector<HTMLButtonElement>('button[aria-expanded]')!;
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    await act(() => toggle.click());
    expect(text()).toContain('Runs 1 Front lawn for 20 min');

    hoisted.tablet.value = true;
    render(null, host);
    await show();
    expect(text()).toContain('Runs 1 Front lawn for 20 min');
  });

  it('asks before skipping, and Keep it goes back without skipping', async () => {
    await show();
    await act(() => button('Skip')?.click());
    expect(text()).toContain('Skip the 18:30 run?');
    expect(text()).toContain('Only this run is skipped. The schedule stays on.');
    await act(() => button('Keep it')?.click());
    expect(text()).toContain('Schedule starting in 12 min');
    expect(hoisted.skipNext).not.toHaveBeenCalled();
  });

  it('skips this schedule when confirmed, and refreshes the next run', async () => {
    await show();
    await act(() => button('Skip')?.click());
    await act(() => button('Skip run')?.click());
    expect(hoisted.skipNext).toHaveBeenCalledWith(7);
    expect(store.nextSchedule.refresh).toHaveBeenCalled();
  });

  it("shows the controller's message and stays open when skipping fails", async () => {
    hoisted.skipNext.mockRejectedValue(
      new ApiError(409, {
        code: ErrorCode.ScheduleInvalid,
        message: 'There is no coming run to skip.',
      }),
    );
    await show();
    await act(() => button('Skip')?.click());
    await act(async () => {
      button('Skip run')?.click();
      await new Promise((r) => setTimeout(r, 0));
    });
    expect(text()).toContain('There is no coming run to skip.');
    expect(text()).toContain('Skip the 18:30 run?');
  });

  it('cannot start a skip while offline', async () => {
    set(store.online, false);
    await show();
    expect(button('Skip')?.disabled).toBe(true);
  });

  it('can be dismissed, and stays dismissed when the card is built again', async () => {
    await show();
    await act(() =>
      host.querySelector<HTMLButtonElement>('button[aria-label="Dismiss this reminder"]')?.click(),
    );
    expect(host.innerHTML).toBe('');
    render(null, host);
    await show();
    expect(host.innerHTML).toBe('');
  });

  it('reminds about the next run again after a dismissal', async () => {
    dismissedRunAt.value = NOW + 720;
    set(store.nextSchedule.data, schedule({ nextRunAt: NOW + 600 }));
    await show();
    expect(text()).toContain('Schedule starting in 10 min');
  });

  it('can be dismissed while offline', async () => {
    set(store.online, false);
    await show();
    expect(
      host.querySelector<HTMLButtonElement>('button[aria-label="Dismiss this reminder"]')?.disabled,
    ).toBe(false);
  });
});
