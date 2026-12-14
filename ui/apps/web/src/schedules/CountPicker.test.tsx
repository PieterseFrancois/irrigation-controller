// @vitest-environment happy-dom
// SPDX-License-Identifier: MIT
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CountPicker } from './CountPicker';

let host: HTMLElement;
beforeEach(() => {
  HTMLElement.prototype.scrollIntoView = vi.fn();
  host = document.createElement('div');
  document.body.append(host);
});
afterEach(() => {
  render(null, host);
  host.remove();
});

const show = (value: number, max: number, onChange = vi.fn()) => {
  act(() =>
    render(<CountPicker value={value} max={max} onChange={onChange} label="Zones at once" />, host),
  );
  return onChange;
};
const options = () => [...host.querySelectorAll<HTMLElement>('[role="radio"]')];

describe('CountPicker', () => {
  it('is a switch for a few choices, with the chosen one marked', () => {
    const onChange = show(2, 3);
    expect(options().map((o) => o.textContent)).toEqual(['1', '2', '3']);
    expect(options()[1]?.getAttribute('aria-checked')).toBe('true');
    act(() => options()[2]?.click());
    expect(onChange).toHaveBeenCalledWith(3);
    expect(host.textContent).not.toContain('Swipe to change');
  });

  it('is a row to swipe for many, with a hint, and the chosen number marked', () => {
    const onChange = show(4, 9);
    expect(options()).toHaveLength(9);
    expect(host.textContent).toContain('Swipe to change');
    expect(options()[3]?.getAttribute('aria-checked')).toBe('true');
    act(() => options()[6]?.click());
    expect(onChange).toHaveBeenCalledWith(7);
  });

  it('moves with the arrow keys and stops at both ends', () => {
    const onChange = show(1, 9);
    const group = host.querySelector('[role="radiogroup"]')!;
    const press = (key: string) =>
      act(() => {
        group.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
      });
    press('ArrowRight');
    expect(onChange).toHaveBeenLastCalledWith(2);
    press('ArrowLeft');
    expect(onChange).toHaveBeenLastCalledWith(1);
    const top = show(9, 9);
    host
      .querySelector('[role="radiogroup"]')!
      .dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    expect(top).toHaveBeenLastCalledWith(9);
  });

  it('keeps one in the tab order', () => {
    show(4, 9);
    expect(options().filter((o) => o.tabIndex === 0)).toHaveLength(1);
  });
});
