// @vitest-environment happy-dom
// SPDX-License-Identifier: MIT
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { WheelPicker, type WheelOption } from './WheelPicker';

const options: WheelOption<number>[] = [3, 4, 5, 7, 9].map((n) => ({ value: n, label: String(n) }));

let host: HTMLElement;
beforeEach(() => {
  host = document.createElement('div');
  document.body.append(host);
  // happy-dom has no layout, so scrolling does nothing, which is all these tests need.
  HTMLElement.prototype.scrollTo = vi.fn();
});
afterEach(() => {
  render(null, host);
  host.remove();
});

const show = (value: number, onChange: (v: number) => void = () => {}) =>
  act(() =>
    render(
      <WheelPicker options={options} value={value} onChange={onChange} label="Output number" />,
      host,
    ),
  );
const box = () => host.querySelector('[role="listbox"]')!;
const rows = () => [...host.querySelectorAll('[role="option"]')];

describe('WheelPicker', () => {
  it('is a named list box with the chosen option marked', async () => {
    await show(5);
    expect(box().getAttribute('aria-label')).toBe('Output number');
    expect(rows().map((r) => r.getAttribute('aria-selected'))).toEqual([
      'false',
      'false',
      'true',
      'false',
      'false',
    ]);
    expect(box().getAttribute('aria-activedescendant')).toBe(rows()[2]?.id);
  });

  it('chooses a row that is tapped', async () => {
    const onChange = vi.fn();
    await show(3, onChange);
    await act(() => (rows()[3] as HTMLElement).click());
    expect(onChange).toHaveBeenCalledWith(7);
  });

  it('moves with the keys, and stops at the ends', async () => {
    const onChange = vi.fn();
    await show(5, onChange);
    const key = (k: string) =>
      act(() => {
        box().dispatchEvent(
          new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }),
        );
      });
    await key('ArrowDown');
    expect(onChange).toHaveBeenLastCalledWith(7);
    await key('End');
    expect(onChange).toHaveBeenLastCalledWith(9);
    await key('Home');
    expect(onChange).toHaveBeenLastCalledWith(3);
    onChange.mockClear();
    await show(3, onChange);
    await key('ArrowUp'); // already first: nothing to move to
    expect(onChange).not.toHaveBeenCalled();
  });

  it('ignores keys it does not use', async () => {
    const onChange = vi.fn();
    await show(5, onChange);
    await act(() => {
      box().dispatchEvent(new KeyboardEvent('keydown', { key: 'a', bubbles: true }));
    });
    expect(onChange).not.toHaveBeenCalled();
  });
});
