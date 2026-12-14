// @vitest-environment happy-dom
// SPDX-License-Identifier: MIT
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ColourPicker, IconPicker } from './SourcePickers';

let host: HTMLElement;
beforeEach(() => {
  host = document.createElement('div');
  document.body.append(host);
});
afterEach(() => {
  render(null, host);
  host.remove();
});

const radios = () => [...host.querySelectorAll<HTMLElement>('[role="radio"]')];
const named = (n: string) => radios().find((r) => r.getAttribute('aria-label')?.startsWith(n))!;

describe('IconPicker', () => {
  it('marks the chosen icon and reports a new choice', async () => {
    const onChange = vi.fn();
    await act(() => render(<IconPicker value="Droplet" onChange={onChange} />, host));
    expect(named('Droplet').getAttribute('aria-checked')).toBe('true');
    expect(named('Waves').getAttribute('aria-checked')).toBe('false');
    await act(() => named('Waves').click());
    expect(onChange).toHaveBeenCalledWith('Waves');
  });

  it('greys out an icon the other source has, says so in words, and ignores a tap on it', async () => {
    const onChange = vi.fn();
    await act(() =>
      render(
        <IconPicker value="Droplet" onChange={onChange} taken={{ CloudRain: 'Tank' }} />,
        host,
      ),
    );
    expect(named('CloudRain').getAttribute('aria-label')).toBe('CloudRain, used by Tank');
    expect(named('CloudRain').getAttribute('aria-disabled')).toBe('true');
    expect(host.textContent).not.toContain('greyed out');
    await act(() => named('CloudRain').click());
    expect(onChange).not.toHaveBeenCalled();
  });
});

describe('ColourPicker', () => {
  const colours = [
    { name: 'Blue', value: '#9dd3ff' },
    { name: 'Lime', value: '#d4f26b' },
  ];

  it('names every colour, ticks the chosen one and reports a new choice', async () => {
    const onChange = vi.fn();
    await act(() =>
      render(<ColourPicker colours={colours} value="#9DD3FF" onChange={onChange} />, host),
    );
    expect(named('Blue').getAttribute('aria-checked')).toBe('true');
    expect(named('Blue').querySelector('svg')).not.toBeNull();
    expect(named('Lime').querySelector('svg')).toBeNull();
    await act(() => named('Lime').click());
    expect(onChange).toHaveBeenCalledWith('#d4f26b');
  });

  it('does not let a colour the other source has be chosen', async () => {
    const onChange = vi.fn();
    await act(() =>
      render(
        <ColourPicker
          colours={colours}
          value="#9dd3ff"
          onChange={onChange}
          taken={{ '#d4f26b': 'Tank' }}
        />,
        host,
      ),
    );
    expect(named('Lime').getAttribute('aria-label')).toBe('Lime, used by Tank');
    expect(named('Lime').querySelector('svg')).not.toBeNull();
    await act(() => named('Lime').click());
    expect(onChange).not.toHaveBeenCalled();
  });
});
