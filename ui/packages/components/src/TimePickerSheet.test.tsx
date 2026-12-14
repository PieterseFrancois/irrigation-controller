// @vitest-environment happy-dom
// SPDX-License-Identifier: MIT
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TimePickerSheet } from './TimePickerSheet';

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

const show = (
  value: string,
  minuteStep: number | undefined,
  onConfirm = vi.fn(),
  onClose = vi.fn(),
) =>
  act(() =>
    render(
      <TimePickerSheet
        open
        onClose={onClose}
        title="Start time"
        value={value}
        minuteStep={minuteStep}
        onConfirm={onConfirm}
      />,
      host,
    ),
  );
const options = (label: string) => [
  ...host.querySelectorAll<HTMLElement>(`[aria-label="${label}"] [role="option"]`),
];
const pick = (label: string, text: string) =>
  act(() =>
    options(label)
      .find((o) => o.textContent === text)!
      .click(),
  );
const button = (text: string) =>
  [...host.querySelectorAll<HTMLButtonElement>('button')].find((b) =>
    b.textContent?.includes(text),
  );

describe('TimePickerSheet', () => {
  it('offers 24 hours and every minute by default, starting from the given time', async () => {
    await show('21:39', undefined);
    expect(options('Hours')).toHaveLength(24);
    expect(options('Minutes')).toHaveLength(60);
    expect(button('Set 21:39')).toBeDefined();
    expect(host.textContent).toContain('Swipe a column.');
  });

  it('offers minutes in steps, and starts from the step at or below the given minute', async () => {
    await show('18:32', 5);
    expect(options('Minutes').map((o) => o.textContent)).toEqual([
      '00',
      '05',
      '10',
      '15',
      '20',
      '25',
      '30',
      '35',
      '40',
      '45',
      '50',
      '55',
    ]);
    expect(button('Set 18:30')).toBeDefined();
    expect(host.textContent).toContain('Minutes go in steps of 5.');
  });

  it('shows the time it will set, and confirms it with one button, then closes', async () => {
    const onConfirm = vi.fn();
    const onClose = vi.fn();
    await show('18:30', 5, onConfirm, onClose);
    await pick('Hours', '19');
    await pick('Minutes', '45');
    expect(button('Set 19:45')).toBeDefined();
    expect(onConfirm).not.toHaveBeenCalled();
    await act(() => button('Set 19:45')!.click());
    expect(onConfirm).toHaveBeenCalledWith('19:45');
    expect(onClose).toHaveBeenCalled();
  });
});
