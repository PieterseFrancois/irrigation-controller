// @vitest-environment happy-dom
// SPDX-License-Identifier: MIT
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SearchField } from './SearchField';

let host: HTMLElement;
beforeEach(() => {
  host = document.createElement('div');
  document.body.append(host);
});
afterEach(() => {
  render(null, host);
  host.remove();
});

const input = () => host.querySelector<HTMLInputElement>('input')!;
const clear = () => host.querySelector<HTMLButtonElement>('button[aria-label="Clear search"]');
const show = (value: string, onChange: (v: string) => void = () => {}) =>
  act(() =>
    render(
      <SearchField
        value={value}
        onChange={onChange}
        placeholder="Find a zone"
        label="Search zones"
      />,
      host,
    ),
  );

describe('SearchField', () => {
  it('is named, and has a placeholder', async () => {
    await show('');
    expect(input().getAttribute('aria-label')).toBe('Search zones');
    expect(input().placeholder).toBe('Find a zone');
  });

  it('has no clear button while empty', async () => {
    await show('');
    expect(clear()).toBeNull();
  });

  it('reports what is typed', async () => {
    const onChange = vi.fn();
    await show('', onChange);
    await act(() => {
      input().value = 'herb';
      input().dispatchEvent(new Event('input', { bubbles: true }));
    });
    expect(onChange).toHaveBeenCalledWith('herb');
  });

  it('clears with its button, and with Escape', async () => {
    const onChange = vi.fn();
    await show('herb', onChange);
    await act(() => clear()?.click());
    await act(() => {
      input().dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    });
    expect(onChange.mock.calls).toEqual([[''], ['']]);
  });
});
