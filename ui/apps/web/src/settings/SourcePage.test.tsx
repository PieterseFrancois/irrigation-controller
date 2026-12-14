// @vitest-environment happy-dom
// SPDX-License-Identifier: MIT
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// The real store and the real mock controller, so these are the flows as a person meets them.
vi.mock('../lib/controller', async () => {
  const { MockController } = await import('@irrigation/api');
  return { controller: new MockController({ now: () => 1_800_000_000 }) };
});
vi.mock('../store', async () => {
  const { controller } = await import('../lib/controller');
  const { createStore } = await vi.importActual<typeof import('../store/store')>('../store/store');
  const store = createStore(controller, { wallClock: () => 1_800_000_000 });
  store.start();
  return { store };
});

import { SourceSwitching, type SourceId } from '@irrigation/api';
import { controller } from '../lib/controller';
import { features } from '../lib/features';
import { store } from '../store';
import { SourcePage } from './SourcePage';

let host: HTMLElement;

beforeEach(async () => {
  HTMLElement.prototype.scrollTo = vi.fn();
  host = document.createElement('div');
  document.body.append(host);
  await vi.waitFor(() => {
    expect(store.sources.data.value).toBeDefined();
    expect(store.outputs.data.value).toBeDefined();
    expect(store.limits.data.value).toBeDefined();
    expect(store.settings.data.value).toBeDefined();
  });
});
afterEach(() => {
  render(null, host);
  host.remove();
  document.querySelectorAll('dialog').forEach((d) => d.remove());
});

const show = (id: SourceId) => act(() => render(<SourcePage id={id} />, host));
const source = (id: SourceId) => store.sources.data.value!.find((s) => s.id === id)!;
const button = (text: string, root: ParentNode = document) =>
  [...root.querySelectorAll<HTMLButtonElement>('button')].find((b) =>
    b.textContent?.includes(text),
  );
const radio = (label: string) =>
  host.querySelector<HTMLButtonElement>(`[role="radio"][aria-label^="${label}"]`)!;
const segment = (text: string) =>
  [...host.querySelectorAll<HTMLElement>('[role="radio"]')].find(
    (r) => r.textContent?.trim() === text,
  )!;
const tick = () => act(() => new Promise<void>((r) => setTimeout(r, 0)));

describe('SourcePage', () => {
  it('shows the source with its name, wiring and a preview in its own words', async () => {
    await show(2);
    expect(host.textContent).toContain('Second source');
    expect(host.textContent).toContain('Recycled open');
    expect(segment('Automatic').getAttribute('aria-checked')).toBe('true');
    expect(button('Output')?.textContent).toContain('2');
  });

  it('saves a new colour at once, and will not take the other sources colour', async () => {
    await show(2);
    expect(radio('Blue').getAttribute('aria-label')).toBe('Blue, used by Mains');
    await act(() => radio('Blue').click());
    expect(source(2).colour).toBe('#d4f26b');

    await act(() => radio('Mint').click());
    await tick();
    expect(source(2).colour).toBe('#7fe0c3');
    expect(radio('Mint').getAttribute('aria-checked')).toBe('true');
    await controller.updateSource(2, { colour: '#d4f26b' });
  });

  it('has the flow meter switched off and greyed out for now, and says why', async () => {
    await show(2);
    const toggle = host.querySelector<HTMLButtonElement>('button[aria-label="Flow meter"]')!;
    expect(toggle.disabled).toBe(true);
    expect(toggle.getAttribute('aria-checked')).toBe('false');
    expect(host.textContent).toContain('Not yet supported by the controller');
    await act(() => toggle.click());
    await tick();
    expect(source(2).flowMeter).toBe(false);
  });

  it('saves a flow meter change at once, once flow meters are switched on', async () => {
    features.flowMeter = true;
    try {
      await show(2);
      const toggle = host.querySelector<HTMLButtonElement>('button[aria-label="Flow meter"]')!;
      await act(() => toggle.click());
      await tick();
      expect(source(2).flowMeter).toBe(true);
      await controller.updateSource(2, { flowMeter: false });
    } finally {
      features.flowMeter = false;
    }
  });

  it('switches to Manual, which frees the output, and back to Automatic with an output', async () => {
    await show(2);
    await act(() => segment('Manual').click());
    await tick();
    expect(source(2).switching).toBe(SourceSwitching.Manual);
    expect(source(2).output).toBeUndefined();
    expect(store.outputs.data.value?.find((o) => o.output === 2)?.use).toBe('Free');
    expect(button('Output')).toBeUndefined();

    await act(() => segment('Automatic').click());
    const sheet = document.querySelector('dialog[open]') as HTMLElement;
    expect(sheet.textContent).toContain('Choose an output');
    await act(() => button('Use output', sheet)?.click());
    await tick();
    expect(source(2).switching).toBe(SourceSwitching.Automatic);
    expect(source(2).output).toBeDefined();
  });

  it('sets and removes a limit on zones at once', async () => {
    await show(2);
    await act(() => button('Zones at once')?.click());
    const sheet = document.querySelector('dialog[open]') as HTMLElement;
    const option = [...sheet.querySelectorAll<HTMLElement>('[role="option"]')].find(
      (o) => o.textContent === '1',
    )!;
    await act(() => option.click());
    await act(() => button('Allow 1 at once', sheet)?.click());
    await tick();
    expect(source(2).maxZonesAtOnce).toBe(1);
    expect(host.textContent).toContain('Zones at once');

    await controller.updateSource(2, { maxZonesAtOnce: null });
  });

  it('holds the wiring while a zone is running on the source', async () => {
    const zone = store.zones.data.value![0]!;
    await controller.startZone(zone.id, { durationSec: 600, sourceId: 1 });
    await vi.waitFor(() => expect(store.running.data.value?.length).toBeGreaterThan(0));
    await show(1);
    expect(host.textContent).toContain('A zone is running on Mains');
    expect(button('Output')?.disabled).toBe(true);
    await act(() => segment('Manual').click());
    expect(source(1).switching).toBe(SourceSwitching.Automatic);
    await controller.stopAll();
  });

  it('has no second source page while dual source is off: it goes back to Settings', async () => {
    window.location.hash = '#/settings/sources/2';
    await controller.updateSettings({ dualSource: false });
    await vi.waitFor(() => expect(store.settings.data.value?.dualSource).toBe(false));
    await show(2);
    expect(host.textContent).toBe('');
    expect(window.location.hash).toBe('#/settings');
    await controller.updateSettings({ dualSource: true });
  });
});
