// @vitest-environment happy-dom
// SPDX-License-Identifier: MIT
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DatePickerSheet } from './DatePickerSheet';

let host: HTMLElement;
beforeEach(() => {
  HTMLElement.prototype.scrollTo = vi.fn();
  host = document.createElement('div');
  document.body.append(host);
});
afterEach(() => {
  render(null, host);
  host.remove();
});

type Extra = { min?: string; max?: string };
const show = (value: string, onConfirm = vi.fn(), onClose = vi.fn(), extra: Extra = {}) =>
  act(() =>
    render(
      <DatePickerSheet
        open
        onClose={onClose}
        value={value}
        today="2026-12-08"
        years={{ from: 2024, to: 2030 }}
        onConfirm={onConfirm}
        {...extra}
      />,
      host,
    ),
  );
const day = (label: string) =>
  host.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`)!;
const button = (text: string) =>
  [...host.querySelectorAll<HTMLButtonElement>('button')].find((b) =>
    b.textContent?.includes(text),
  );

describe('DatePickerSheet, days', () => {
  it('shows the month of the given date, Monday first, with the chosen day and today marked', async () => {
    await show('2026-12-12');
    expect(host.textContent).toContain('December 2026');
    expect(host.textContent).toContain('MTWTFSS');
    expect(day('Saturday 12 December').getAttribute('aria-pressed')).toBe('true');
    expect(day('Tuesday 8 December').className).toContain('border-[1.5px]');
    expect(day('Sunday 13 December').getAttribute('aria-pressed')).toBe('false');
    expect(button('Set Saturday 12 Dec')).toBeDefined();
  });

  it('chooses a day, then confirms it with one button and closes', async () => {
    const onConfirm = vi.fn();
    const onClose = vi.fn();
    await show('2026-12-12', onConfirm, onClose);
    await act(() => day('Monday 14 December').click());
    expect(onConfirm).not.toHaveBeenCalled();
    await act(() => button('Set Monday 14 Dec')!.click());
    expect(onConfirm).toHaveBeenCalledWith('2026-12-14');
    expect(onClose).toHaveBeenCalled();
  });

  it('moves between months, across the end of the year', async () => {
    await show('2026-12-12');
    await act(() => host.querySelector<HTMLButtonElement>('[aria-label="Next month"]')!.click());
    expect(host.textContent).toContain('January 2027');
    expect(day('Friday 1 January')).not.toBeNull();
    await act(() =>
      host.querySelector<HTMLButtonElement>('[aria-label="Previous month"]')!.click(),
    );
    expect(host.textContent).toContain('December 2026');
  });

  it('does not let a day outside the allowed range be chosen', async () => {
    await show('2026-12-12', vi.fn(), vi.fn(), { min: '2026-12-10', max: '2026-12-20' });
    expect(day('Wednesday 9 December').disabled).toBe(true);
    expect(day('Thursday 10 December').disabled).toBe(false);
    expect(day('Monday 21 December').disabled).toBe(true);
  });
});

describe('DatePickerSheet, jumping to a month', () => {
  it('opens from the month name, shows the months, and goes back to that month', async () => {
    await show('2026-12-12');
    await act(() =>
      host.querySelector<HTMLButtonElement>('[aria-label^="December 2026"]')!.click(),
    );
    expect(document.body.textContent).toContain('Jump to a month');
    expect(host.querySelectorAll('button[aria-pressed]').length).toBe(12);
    expect(button('Show December 2026')).toBeDefined();

    await act(() => host.querySelector<HTMLButtonElement>('[aria-label="March"]')!.click());
    await act(() => host.querySelector<HTMLButtonElement>('[aria-label="Next year"]')!.click());
    expect(button('Show March 2027')).toBeDefined();
    await act(() => button('Show March 2027')!.click());
    expect(host.textContent).toContain('March 2027');
    // The chosen date is still the one it started with.
    expect(button('Set Saturday 12 Dec')).toBeDefined();
  });

  it('stops the year at the ends of the range, and can pick a year from a wheel', async () => {
    await show('2030-06-01');
    await act(() => host.querySelector<HTMLButtonElement>('[aria-label^="June 2030"]')!.click());
    expect(host.querySelector<HTMLButtonElement>('[aria-label="Next year"]')!.disabled).toBe(true);
    await act(() =>
      host.querySelector<HTMLButtonElement>('[aria-label^="2030, change the year"]')!.click(),
    );
    const years = [...host.querySelectorAll<HTMLElement>('[aria-label="Year"] [role="option"]')];
    expect(years.map((y) => y.textContent)).toEqual([
      '2024',
      '2025',
      '2026',
      '2027',
      '2028',
      '2029',
      '2030',
    ]);
    await act(() => years[1]!.click());
    expect(button('Show June 2025')).toBeDefined();
  });
});
