// @vitest-environment happy-dom
// SPDX-License-Identifier: MIT
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { useState } from 'preact/hooks';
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

  it('moves one row for each notch of a mouse wheel, however far it would have scrolled', async () => {
    const seen: number[] = [];
    await act(() => render(<Held start={5} seen={seen} />, host));
    const wheel = (deltaY: number) =>
      act(() => {
        box().dispatchEvent(new WheelEvent('wheel', { deltaY, bubbles: true, cancelable: true }));
      });
    await wheel(300); // a big spin is still one row
    expect(seen).toEqual([7]);
    await wheel(-300);
    expect(seen).toEqual([7, 5]);
    await wheel(-300);
    expect(seen).toEqual([7, 5, 4]);
  });

  it('adds up small trackpad nudges before moving a row', async () => {
    const seen: number[] = [];
    await act(() => render(<Held start={5} seen={seen} />, host));
    const wheel = (deltaY: number) =>
      act(() => {
        box().dispatchEvent(new WheelEvent('wheel', { deltaY, bubbles: true, cancelable: true }));
      });
    await wheel(10);
    await wheel(10);
    expect(seen).toEqual([]);
    await wheel(25);
    expect(seen).toEqual([7]);
  });

  it('puts the chosen row exactly in the middle after it has moved', async () => {
    const seen: number[] = [];
    const scrollTo = vi.fn();
    HTMLElement.prototype.scrollTo = scrollTo;
    await act(() => render(<Held start={5} seen={seen} />, host));
    await act(() => {
      box().dispatchEvent(
        new WheelEvent('wheel', { deltaY: 100, bubbles: true, cancelable: true }),
      );
    });
    // Row 3 of 0 to 4 sits 3 rows down, and the request is always for an exact multiple of a row.
    const last = scrollTo.mock.calls.at(-1)?.[0] as { top: number };
    expect(last.top % 48).toBe(0);
    expect(last.top).toBe(3 * 48);
  });
});

/** The wheel with its value held by its owner, as on a real screen, recording each choice. */
function Held({ start, seen }: { start: number; seen: number[] }) {
  const [value, setValue] = useState(start);
  return (
    <WheelPicker
      options={options}
      value={value}
      onChange={(v) => {
        seen.push(v);
        setValue(v);
      }}
      label="Output number"
    />
  );
}
