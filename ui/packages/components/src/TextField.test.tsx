// @vitest-environment happy-dom
// SPDX-License-Identifier: MIT
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TextField } from './TextField';

let host: HTMLElement;
beforeEach(() => {
  host = document.createElement('div');
  document.body.append(host);
});
afterEach(() => {
  render(null, host);
  host.remove();
});

const input = () => host.querySelector('input')!;
const show = (props: Partial<Parameters<typeof TextField>[0]> = {}) =>
  act(() => render(<TextField label="Name" value="Herbs" onChange={() => {}} {...props} />, host));

describe('TextField', () => {
  it('has its label tied to the input, and shows the value', async () => {
    await show();
    const label = host.querySelector('label')!;
    expect(label.getAttribute('for')).toBe(input().id);
    expect(label.textContent).toContain('Name');
    expect(input().value).toBe('Herbs');
  });

  it('reports what is typed, and never cuts it short', async () => {
    const onChange = vi.fn();
    await show({ onChange });
    const long = 'x'.repeat(60);
    await act(() => {
      input().value = long;
      input().dispatchEvent(new Event('input', { bubbles: true }));
    });
    expect(onChange).toHaveBeenCalledWith(long);
    expect(input().hasAttribute('maxlength')).toBe(false);
  });

  it('shows an error under the box, as an alert, and marks the input wrong', async () => {
    await show({ error: 'That name is too long.', hint: 'Up to 24 characters' });
    const note = host.querySelector('[role="alert"]')!;
    expect(note.textContent).toBe('That name is too long.');
    expect(input().getAttribute('aria-invalid')).toBe('true');
    expect(input().getAttribute('aria-describedby')).toBe(note.id);
    expect(host.textContent).not.toContain('Up to 24 characters');
  });

  it('shows the hint while there is no error', async () => {
    await show({ hint: 'Up to 24 characters' });
    expect(host.textContent).toContain('Up to 24 characters');
    expect(host.querySelector('[role="alert"]')).toBeNull();
    expect(input().hasAttribute('aria-invalid')).toBe(false);
  });
});
