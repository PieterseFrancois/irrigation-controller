// @vitest-environment happy-dom
// SPDX-License-Identifier: MIT
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FilterMenu, type FilterOption } from './FilterMenu';

type Choice = 'All' | 'Running' | 'Queued';

const options: FilterOption<Choice>[] = [
  { value: 'All', label: 'All', count: 17 },
  { value: 'Running', label: 'Running', count: 2 },
  { value: 'Queued', label: 'Queued', count: 0 },
];

let host: HTMLElement;
beforeEach(() => {
  host = document.createElement('div');
  document.body.append(host);
});
afterEach(() => {
  render(null, host);
  host.remove();
});

const trigger = () => host.querySelector<HTMLButtonElement>('button[aria-haspopup]')!;
const radios = () => [...host.querySelectorAll<HTMLButtonElement>('[role="radio"]')];
const show = (value: Choice = 'All', onChange: (v: Choice) => void = () => {}) =>
  act(() =>
    render(
      <FilterMenu options={options} value={value} onChange={onChange} label="Show zones" />,
      host,
    ),
  );

describe('FilterMenu', () => {
  it('shows the current choice and its count on the button, closed', async () => {
    await show();
    expect(trigger().textContent).toContain('All');
    expect(trigger().textContent).toContain('17');
    expect(trigger().getAttribute('aria-expanded')).toBe('false');
    expect(radios()).toHaveLength(0);
  });

  it('opens a list with every choice, its count, and the chosen one ticked', async () => {
    await show('Running');
    await act(() => trigger().click());
    expect(radios().map((r) => r.getAttribute('aria-checked'))).toEqual(['false', 'true', 'false']);
    expect(radios()[1]?.textContent).toContain('2');
  });

  it('greys out a choice with nothing in it', async () => {
    await show();
    await act(() => trigger().click());
    expect(radios()[2]?.disabled).toBe(true);
    expect(radios()[1]?.disabled).toBe(false);
  });

  it('chooses and closes', async () => {
    const onChange = vi.fn();
    await show('All', onChange);
    await act(() => trigger().click());
    await act(() => radios()[1]?.click());
    expect(onChange).toHaveBeenCalledWith('Running');
    expect(radios()).toHaveLength(0);
  });

  it('closes with Escape, and moves with the arrow keys over choices that are not greyed out', async () => {
    await show();
    await act(() => trigger().click());
    const group = host.querySelector('[role="radiogroup"]')!;
    radios()[0]?.focus();
    await act(() => {
      group.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    });
    expect(document.activeElement).toBe(radios()[1]);
    await act(() => {
      group.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    });
    // The greyed out one is skipped, so it comes back to the first.
    expect(document.activeElement).toBe(radios()[0]);

    await act(() => {
      host.firstElementChild?.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
      );
    });
    expect(radios()).toHaveLength(0);
  });
});
