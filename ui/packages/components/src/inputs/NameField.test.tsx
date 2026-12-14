// @vitest-environment happy-dom
// SPDX-License-Identifier: MIT
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NameField } from './NameField';

let host: HTMLElement;
beforeEach(() => {
  host = document.createElement('div');
  document.body.append(host);
});
afterEach(() => {
  render(null, host);
  host.remove();
});

const validate = (text: string) => (text.trim().length > 5 ? 'Too long.' : undefined);
const input = () => host.querySelector('input')!;
const byLabel = (label: string) =>
  host.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`);
const type = (value: string) =>
  act(() => {
    input().value = value;
    input().dispatchEvent(new Event('input', { bubbles: true }));
  });
const show = (value: string, onChange = vi.fn(), onEditingChange = vi.fn()) =>
  act(() =>
    render(
      <NameField
        label="Name"
        value={value}
        onChange={onChange}
        validate={validate}
        onEditingChange={onEditingChange}
      />,
      host,
    ),
  );

describe('NameField with a name set', () => {
  it('is read only with a pencil, and no tick or cross yet', async () => {
    await show('Herbs');
    expect(input().readOnly).toBe(true);
    expect(byLabel('Change name')).not.toBeNull();
    expect(byLabel('Confirm name')).toBeNull();
    expect(byLabel('Cancel changing name')).toBeNull();
  });

  it('opens with the pencil, and confirming sends the new name and goes back to read only', async () => {
    const onChange = vi.fn();
    await show('Herbs', onChange);
    await act(() => byLabel('Change name')?.click());
    expect(input().readOnly).toBe(false);
    await type('Roses');
    expect(onChange).not.toHaveBeenCalled(); // not until the tick
    await act(() => byLabel('Confirm name')?.click());
    expect(onChange).toHaveBeenCalledWith('Roses');
    expect(input().readOnly).toBe(true);
    expect(byLabel('Change name')).not.toBeNull();
  });

  it('cancels with the cross, and puts the old name back', async () => {
    const onChange = vi.fn();
    await show('Herbs', onChange);
    await act(() => byLabel('Change name')?.click());
    await type('Roses');
    await act(() => byLabel('Cancel changing name')?.click());
    expect(onChange).not.toHaveBeenCalled();
    expect(input().value).toBe('Herbs');
    expect(input().readOnly).toBe(true);
  });

  it('confirms with Enter and cancels with Escape', async () => {
    const onChange = vi.fn();
    await show('Herbs', onChange);
    await act(() => byLabel('Change name')?.click());
    await type('Roses');
    await act(() => {
      input().dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }),
      );
    });
    expect(onChange).toHaveBeenCalledWith('Roses');

    await act(() => byLabel('Change name')?.click());
    await type('Pots');
    await act(() => {
      input().dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
      );
    });
    expect(input().value).toBe('Herbs');
  });

  it('will not confirm a name that is not allowed, and says why', async () => {
    const onChange = vi.fn();
    await show('Herbs', onChange);
    await act(() => byLabel('Change name')?.click());
    await type('Far too long');
    expect(host.querySelector('[role="alert"]')?.textContent).toBe('Too long.');
    expect(byLabel('Confirm name')?.disabled).toBe(true);
    await act(() => {
      input().dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }),
      );
    });
    expect(onChange).not.toHaveBeenCalled();
  });

  it('tidies spaces in the name it sends', async () => {
    const onChange = vi.fn();
    await show('Herbs', onChange);
    await act(() => byLabel('Change name')?.click());
    await type('  A   B ');
    await act(() => byLabel('Confirm name')?.click());
    expect(onChange).toHaveBeenCalledWith('A B');
  });
});

describe('NameField with no name yet', () => {
  it('is open at once, with only a tick and no pencil or cross', async () => {
    await show('');
    expect(input().readOnly).toBe(false);
    expect(byLabel('Change name')).toBeNull();
    expect(byLabel('Cancel changing name')).toBeNull();
    expect(byLabel('Confirm name')?.disabled).toBe(true);
  });

  it('shows the pencil once a name is confirmed', async () => {
    const onChange = vi.fn();
    await show('', onChange);
    await type('Roses');
    await act(() => byLabel('Confirm name')?.click());
    expect(onChange).toHaveBeenCalledWith('Roses');
    // The owner now holds the name, so it is shown read only with a pencil.
    await show('Roses', onChange);
    expect(byLabel('Change name')).not.toBeNull();
  });
});

describe('NameField editing notice', () => {
  it('tells the owner when a name is being typed and when it is done', async () => {
    const onEditingChange = vi.fn();
    await show('Herbs', vi.fn(), onEditingChange);
    expect(onEditingChange).toHaveBeenLastCalledWith(false);
    await act(() => byLabel('Change name')?.click());
    expect(onEditingChange).toHaveBeenLastCalledWith(true);
    await act(() => byLabel('Cancel changing name')?.click());
    expect(onEditingChange).toHaveBeenLastCalledWith(false);
  });
});
