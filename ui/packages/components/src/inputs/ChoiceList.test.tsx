// @vitest-environment happy-dom
// SPDX-License-Identifier: MIT
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ChoiceList } from './ChoiceList';

let host: HTMLElement;
beforeEach(() => {
  host = document.createElement('div');
  document.body.append(host);
});
afterEach(() => {
  render(null, host);
  host.remove();
});

const options = [
  { value: 0, label: 'Off' },
  { value: 15, label: '15 minutes', note: 'Default' },
  { value: 60, label: '1 hour' },
];
const radios = () => [...host.querySelectorAll<HTMLElement>('[role="radio"]')];
const show = (value: number, onChange = vi.fn()) =>
  act(() =>
    render(
      <ChoiceList options={options} value={value} onChange={onChange} label="Reminder" />,
      host,
    ),
  );

describe('ChoiceList', () => {
  it('is a named group with one choice ticked, and shows each note', async () => {
    await show(15);
    expect(host.querySelector('[role="radiogroup"]')?.getAttribute('aria-label')).toBe('Reminder');
    expect(radios().map((r) => r.getAttribute('aria-checked'))).toEqual(['false', 'true', 'false']);
    expect(radios()[1]?.querySelector('svg')).not.toBeNull();
    expect(radios()[0]?.querySelector('svg')).toBeNull();
    expect(radios()[1]?.textContent).toContain('Default');
  });

  it('reports the row that is tapped', async () => {
    const onChange = vi.fn();
    await show(15, onChange);
    await act(() => radios()[2]!.click());
    expect(onChange).toHaveBeenCalledWith(60);
  });

  it('moves with the arrow keys, wrapping round', async () => {
    const onChange = vi.fn();
    await show(60, onChange);
    await act(() => {
      radios()[2]!.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    });
    expect(onChange).toHaveBeenCalledWith(0);
    await act(() => {
      radios()[2]!.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }));
    });
    expect(onChange).toHaveBeenCalledWith(15);
  });
});
