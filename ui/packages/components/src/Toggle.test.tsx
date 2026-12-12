// @vitest-environment happy-dom
// SPDX-License-Identifier: MIT
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Toggle } from './Toggle';

let host: HTMLElement;
beforeEach(() => {
  host = document.createElement('div');
  document.body.append(host);
});
afterEach(() => {
  render(null, host);
  host.remove();
});

const show = (checked: boolean, onChange = vi.fn(), disabled = false) =>
  act(() =>
    render(
      <Toggle
        checked={checked}
        onChange={onChange}
        label="Search and filters"
        disabled={disabled}
      />,
      host,
    ),
  );
const button = () => host.querySelector('button')!;

describe('Toggle', () => {
  it('is a named switch that shows the word On or Off', async () => {
    await show(true);
    expect(button().getAttribute('role')).toBe('switch');
    expect(button().getAttribute('aria-label')).toBe('Search and filters');
    expect(button().getAttribute('aria-checked')).toBe('true');
    expect(button().textContent).toContain('On');
    await show(false);
    expect(button().getAttribute('aria-checked')).toBe('false');
    expect(button().textContent).toContain('Off');
  });

  it('reports the opposite state when pressed', async () => {
    const onChange = vi.fn();
    await show(false, onChange);
    await act(() => button().click());
    expect(onChange).toHaveBeenCalledWith(true);
  });

  it('does nothing when disabled', async () => {
    const onChange = vi.fn();
    await show(false, onChange, true);
    await act(() => button().click());
    expect(onChange).not.toHaveBeenCalled();
    expect(button().disabled).toBe(true);
  });
});
