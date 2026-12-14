// @vitest-environment happy-dom
// SPDX-License-Identifier: MIT
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { Clock } from 'lucide-preact';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SettingsRow, SettingsSection } from './SettingsList';
import { Toggle } from '../buttons/Toggle';

let host: HTMLElement;
beforeEach(() => {
  host = document.createElement('div');
  document.body.append(host);
});
afterEach(() => {
  render(null, host);
  host.remove();
});

describe('SettingsSection', () => {
  it('is a group named by its label', async () => {
    await act(() =>
      render(
        <SettingsSection label="Watering">
          <SettingsRow title="Next run reminder" />
        </SettingsSection>,
        host,
      ),
    );
    const group = host.querySelector('section')!;
    const heading = host.querySelector('h2')!;
    expect(heading.textContent).toBe('Watering');
    expect(group.getAttribute('aria-labelledby')).toBe(heading.id);
  });
});

describe('SettingsRow', () => {
  it('is a link when given an address, with its value and a chevron', async () => {
    await act(() =>
      render(
        <SettingsRow
          icon={Clock}
          title="Manage zones"
          subtitle="8 of 15 outputs set up"
          value="8"
          href="#/settings/zones"
        />,
        host,
      ),
    );
    const link = host.querySelector('a')!;
    expect(link.getAttribute('href')).toBe('#/settings/zones');
    expect(link.textContent).toContain('Manage zones');
    expect(link.textContent).toContain('8 of 15 outputs set up');
    expect(link.textContent).toContain('8');
  });

  it('colours the icon when given a colour, in a link and in a row with a control', async () => {
    await act(() =>
      render(
        <>
          <SettingsRow icon={Clock} iconColour="#9dd3ff" title="Mains" href="#/x" />
          <SettingsRow
            icon={Clock}
            iconColour="#d4f26b"
            title="Flow"
            control={<Toggle checked={false} onChange={vi.fn()} label="Flow" />}
          />
          <SettingsRow icon={Clock} title="Plain" href="#/y" />
        </>,
        host,
      ),
    );
    const boxes = [...host.querySelectorAll<HTMLElement>('span[aria-hidden="true"]')].filter((e) =>
      e.querySelector('svg'),
    );
    expect(boxes[0]?.style.color).toBe('#9dd3ff');
    expect(boxes[1]?.style.color).toBe('#d4f26b');
    expect(boxes[2]?.style.color).toBe('');
  });

  it('shows a small line over the title', async () => {
    await act(() =>
      render(<SettingsRow title="Mains" eyebrow="First source" href="#/x" value="Edit" />, host),
    );
    const text = host.querySelector('a')!.textContent!;
    expect(text.indexOf('First source')).toBeLessThan(text.indexOf('Mains'));
    expect(text).toContain('Edit');
  });

  it('shows only a value, with no chevron and nothing to tap, when it goes nowhere', async () => {
    await act(() =>
      render(<SettingsRow title="Firmware" subtitle="Up to date" value="2.4.1" />, host),
    );
    expect(host.querySelector('a')).toBeNull();
    expect(host.querySelector('button')).toBeNull();
    expect(host.querySelector('svg')).toBeNull();
    expect(host.textContent).toContain('2.4.1');
  });

  it('is a button when given a click handler', async () => {
    const onClick = vi.fn();
    await act(() =>
      render(<SettingsRow title="Most zones at once" value="3" onClick={onClick} />, host),
    );
    await act(() => host.querySelector('button')?.click());
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('holds a control without being tappable as a whole', async () => {
    const onChange = vi.fn();
    await act(() =>
      render(
        <SettingsRow
          title="Search and filters"
          control={<Toggle checked={false} onChange={onChange} label="Search and filters" />}
        />,
        host,
      ),
    );
    expect(host.querySelectorAll('button')).toHaveLength(1);
    expect(host.querySelector('a')).toBeNull();
    await act(() => host.querySelector('button')?.click());
    expect(onChange).toHaveBeenCalledWith(true);
  });

  it('is not a link while disabled', async () => {
    await act(() => render(<SettingsRow title="Manage zones" href="#/x" disabled />, host));
    expect(host.querySelector('a')).toBeNull();
    expect(host.querySelector('button')?.disabled).toBe(true);
  });
});
