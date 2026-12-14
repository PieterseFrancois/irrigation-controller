// @vitest-environment happy-dom
// SPDX-License-Identifier: MIT
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../lib/controller', async () => {
  const { MockController } = await import('@irrigation/api');
  return { controller: new MockController({ now: () => 1_800_000_000, wifiJoinMs: 20 }) };
});
vi.mock('../store', async () => {
  const { controller } = await import('../lib/controller');
  const { createStore } = await vi.importActual<typeof import('../store/store')>('../store/store');
  const store = createStore(controller, { wallClock: () => 1_800_000_000 });
  store.start();
  return { store };
});

import { WifiMode, type MockController } from '@irrigation/api';
import { controller } from '../lib/controller';
import { store } from '../store';
import { ControllerPage } from './ControllerPage';

const mock = controller as MockController;
let host: HTMLElement;

beforeEach(async () => {
  host = document.createElement('div');
  document.body.append(host);
  mock.setSetupMode(false);
  await controller.setControllerName('');
  await vi.waitFor(() => {
    expect(store.controllerInfo.data.value).toBeDefined();
    expect(store.wifi.data.value?.mode).toBe(WifiMode.Station);
    expect(store.limits.data.value).toBeDefined();
  });
});
afterEach(() => {
  render(null, host);
  host.remove();
  document.querySelectorAll('dialog').forEach((d) => d.remove());
  mock.setNextJoin(undefined);
  vi.restoreAllMocks();
});

const tick = (ms = 30) => act(() => new Promise<void>((r) => setTimeout(r, ms)));
const show = async () => {
  await act(() => {
    render(<ControllerPage />, host);
  });
  await tick();
};
const sheet = () => document.querySelector<HTMLElement>('dialog[open]');
const button = (text: string, root: ParentNode = document) =>
  [...root.querySelectorAll<HTMLButtonElement>('button')].find((b) =>
    b.textContent?.includes(text),
  );
const click = (el: Element | null | undefined) =>
  act(() => {
    el?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  });
const type = (input: HTMLInputElement | null | undefined, value: string) =>
  act(() => {
    if (!input) return;
    input.value = value;
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
const input = () => sheet()?.querySelector<HTMLInputElement>('input');

async function openSheet(): Promise<void> {
  await show();
  await click(button('Change network', host));
  await vi.waitFor(() => expect(sheet()?.textContent).toContain('Home Fibre 2.4'));
}

describe('the Controller page', () => {
  it('has a Change network row and a Name row', async () => {
    await show();
    expect(host.textContent).toContain('Change network');
    expect(host.textContent).toContain('Not named');
  });
});

describe('Change network', () => {
  it('lists the networks with the note that the controller keeps its network until the new one works', async () => {
    await openSheet();
    expect(sheet()?.textContent).toContain('Change network');
    expect(sheet()?.textContent).toContain('Choose a network');
    expect(sheet()?.textContent).toContain(
      'The controller keeps its current network until the new one works.',
    );
    expect(sheet()?.textContent).toContain(
      'Anything running keeps running and schedules carry on.',
    );
    expect(sheet()?.textContent).toContain('My network is not listed');
    expect(sheet()?.textContent).toContain('Scan again');
  });

  it('asks for the password, checks it, and ends on where to find the controller', async () => {
    await openSheet();
    await click(button('Home Fibre Guest', sheet()!));
    expect(sheet()?.textContent).toContain('Enter the password');
    expect(button('Continue', sheet()!)?.disabled).toBe(true);
    await type(input(), 'password123');
    await click(button('Continue', sheet()!));
    expect(sheet()?.textContent).toContain('Check and connect');
    expect(sheet()?.textContent).toContain('New network');
    expect(sheet()?.textContent).toContain('Home Fibre Guest');
    await click(button('Connect', sheet()!));
    await vi.waitFor(() =>
      expect(sheet()?.textContent).toContain('The controller has joined Home Fibre Guest'),
    );
    expect(sheet()?.textContent).toContain('Join Home Fibre Guest on this device');
    expect(sheet()?.textContent).toContain('This page will stop responding, which is expected.');
    expect(sheet()?.textContent).toContain('http://192.168.1.77');
    expect(sheet()?.textContent).toContain('http://irrigation-a1b2.local');
    await click(button('Done', sheet()!));
    expect(sheet()).toBeNull();
  });

  it('skips the password for an open network', async () => {
    await openSheet();
    await click(button('Cafe Open', sheet()!));
    expect(sheet()?.textContent).toContain('Check and connect');
    expect(sheet()?.textContent).not.toContain('Enter the password');
  });

  it('says the controller is still on its old network when the password is wrong, and goes back to the password', async () => {
    await openSheet();
    await click(button('Home Fibre 2.4', sheet()!));
    await type(input(), 'wrongpassword');
    await click(button('Continue', sheet()!));
    await click(button('Connect', sheet()!));
    await vi.waitFor(() => expect(sheet()?.textContent).toContain('Did not work'));
    expect(sheet()?.textContent).toContain('The password was not accepted.');
    expect(sheet()?.textContent).toContain(
      'The controller is still on Home network and nothing has changed.',
    );
    await click(button('Try again', sheet()!));
    expect(sheet()?.textContent).toContain('That password did not work.');
    expect(input()?.value).toBe('wrongpassword');
  });

  it('goes back to the list to choose another network after a failure', async () => {
    await openSheet();
    await click(button('Cafe Open', sheet()!));
    mock.setNextJoin('NetworkNotFound' as never);
    await click(button('Connect', sheet()!));
    await vi.waitFor(() =>
      expect(sheet()?.textContent).toContain('The network could not be found.'),
    );
    await click(button('Choose another network', sheet()!));
    expect(sheet()?.textContent).toContain('Choose a network');
    expect(sheet()?.textContent).toContain('Home Fibre Guest');
  });

  it('shows connecting while it waits, and Cancel goes back to the review', async () => {
    await openSheet();
    await click(button('Cafe Open', sheet()!));
    vi.spyOn(mock, 'joinWifi').mockImplementation(async () => ({
      mode: WifiMode.Station,
      join: 'Joining' as never,
    }));
    await click(button('Connect', sheet()!));
    await vi.waitFor(() => expect(sheet()?.textContent).toContain('Connecting to Cafe Open'));
    expect(sheet()?.textContent).toContain('You are still on the old network until this works.');
    await click(button('Cancel', sheet()!));
    await vi.waitFor(() => expect(sheet()?.textContent).toContain('Check and connect'));
  });

  it('takes a hidden network by name', async () => {
    await openSheet();
    await click(button('My network is not listed', sheet()!));
    expect(sheet()?.textContent).toContain('Hidden network');
    expect(button('Continue', sheet()!)?.disabled).toBe(true);
    await type(input(), 'Hidden Garden');
    await click(button('Continue', sheet()!));
    expect(sheet()?.textContent).toContain('Enter the password');
  });
});

describe('naming the controller', () => {
  it('names it, shows the name on the page, and clears it again', async () => {
    await show();
    await click(button('Name', host));
    expect(sheet()?.textContent).toContain('Controller name');
    expect(button('Save', sheet()!)?.disabled).toBe(true);
    await type(input(), '  Back   garden ');
    await click(button('Save', sheet()!));
    await vi.waitFor(() => expect(host.textContent).toContain('Back garden'));
    expect(sheet()).toBeNull();
    await click(button('Name', host));
    expect(input()?.value).toBe('Back garden');
    await type(input(), '');
    await click(button('Save', sheet()!));
    await vi.waitFor(() => expect(host.textContent).toContain('Not named'));
  });

  it('says why a name is not allowed and keeps Save off', async () => {
    await show();
    await click(button('Name', host));
    await type(input(), '<script>');
    expect(sheet()?.textContent).toContain('not allowed');
    expect(button('Save', sheet()!)?.disabled).toBe(true);
  });
});
