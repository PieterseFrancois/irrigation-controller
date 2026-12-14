// @vitest-environment happy-dom
// SPDX-License-Identifier: MIT
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../lib/controller', async () => {
  const { MockController } = await import('@irrigation/api');
  return {
    controller: new MockController({
      now: () => 1_800_000_000,
      seed: 'SourcesOnly',
      setup: true,
      wifiJoinMs: 20,
    }),
  };
});
vi.mock('../store', async () => {
  const { controller } = await import('../lib/controller');
  const { createStore } = await vi.importActual<typeof import('../store/store')>('../store/store');
  const store = createStore(controller, { wallClock: () => 1_800_000_000 });
  store.start();
  return { store };
});

import { WifiFailure, WifiMode, type MockController } from '@irrigation/api';
import { controller } from '../lib/controller';
import { store } from '../store';
import { Connection } from '../store/store';
import { SetupFlow } from './SetupFlow';
import { SetupScreen } from './setupModel';

const mock = controller as MockController;
const realNetworks = mock.wifiNetworks;
let host: HTMLElement;

beforeEach(async () => {
  host = document.createElement('div');
  document.body.append(host);
  mock.setSetupMode(true);
  await vi.waitFor(() => expect(store.wifi.data.value?.mode).toBe(WifiMode.Hotspot));
  store.connection.value = Connection.Online;
});
afterEach(() => {
  render(null, host);
  host.remove();
  document.querySelectorAll('dialog').forEach((d) => d.remove());
  mock.setNextJoin(undefined);
  mock.wifiNetworks = realNetworks;
  vi.restoreAllMocks();
});

const tick = (ms = 30) => act(() => new Promise<void>((r) => setTimeout(r, ms)));
const show = async (initial?: Parameters<typeof SetupFlow>[0]['initial']) => {
  await act(() => {
    render(<SetupFlow initial={initial} />, host);
  });
  await tick();
};
const button = (text: string, root: ParentNode = host) =>
  [...root.querySelectorAll<HTMLButtonElement>('button')].find((b) =>
    b.textContent?.includes(text),
  );
const click = (el: Element | null | undefined) =>
  act(() => {
    el?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  });
const type = (input: HTMLInputElement | null, value: string) =>
  act(() => {
    if (!input) return;
    input.value = value;
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
const field = () => host.querySelector<HTMLInputElement>('input');
const text = () => host.textContent ?? '';
const title = () => host.querySelector('h1')?.textContent;

/** Welcome, then the network list, then a network. */
async function toNetwork(name: string): Promise<void> {
  await click(button('Start'));
  await vi.waitFor(() => expect(text()).toContain('Home Fibre 2.4'));
  await click(button(name));
}

describe('the welcome', () => {
  it('says what is needed, and Start goes to the networks', async () => {
    await show();
    expect(title()).toBe('Set up your controller');
    expect(text()).toContain('Your home Wi-Fi name');
    expect(text()).toContain('A 2.4 GHz network');
    await click(button('Start'));
    await vi.waitFor(() => expect(title()).toBe('Choose your network'));
  });

  it('has Help, which names the hotspot and says how to start again', async () => {
    await show();
    await click(button('Help'));
    const sheet = document.querySelector<HTMLElement>('dialog[open]')!;
    expect(sheet.textContent).toContain('Irrigation-Setup-A1B2');
    expect(sheet.textContent).toContain('label on the controller');
    expect(sheet.textContent).toContain('Start again');
  });
});

describe('choosing the network', () => {
  it('lists the networks strongest first, with signal in words, and says only 2.4 GHz is shown', async () => {
    await show({ screen: SetupScreen.Networks });
    await vi.waitFor(() => expect(text()).toContain('Home Fibre 2.4'));
    const rows = [...host.querySelectorAll('li button')].map((b) => b.getAttribute('aria-label'));
    expect(rows).toEqual([
      'Home Fibre 2.4, Excellent, secured',
      'Home Fibre Guest, Good, secured',
      'Cafe Open, Good, open',
      'Neighbour_5, Fair, secured',
      'Garden Extender, Weak, secured',
    ]);
    expect(text()).toContain('Only 2.4 GHz networks are shown. Strongest first.');
    expect(text()).toContain('Step 1 of 4');
  });

  it('shows the scanning state first, with the pause note', async () => {
    mock.wifiNetworks = () => new Promise(() => undefined);
    await show({ screen: SetupScreen.Networks });
    expect(text()).toContain('This page may pause for a few seconds');
    expect(button('Scanning...')?.disabled).toBe(true);
  });

  it('says so when no networks are found, and when the scan fails', async () => {
    const original = mock.wifiNetworks;
    mock.wifiNetworks = () => Promise.resolve([]);
    await show({ screen: SetupScreen.Networks });
    await vi.waitFor(() => expect(text()).toContain('No networks found'));
    expect(button('Scan again')).toBeDefined();
    render(null, host);
    mock.wifiNetworks = () => Promise.reject(new Error('x'));
    await show({ screen: SetupScreen.Networks });
    await vi.waitFor(() =>
      expect(text()).toContain('The scan did not finish. Nothing has been changed.'),
    );
    expect(button('Try again')).toBeDefined();
    mock.wifiNetworks = original;
  });

  it('scans again on request', async () => {
    await show({ screen: SetupScreen.Networks });
    await vi.waitFor(() => expect(text()).toContain('Home Fibre 2.4'));
    const spy = vi.spyOn(mock, 'wifiNetworks');
    await click(button('Scan again'));
    expect(spy).toHaveBeenCalled();
  });

  it('goes to the password for a secured network and past it for an open one', async () => {
    await show();
    await toNetwork('Home Fibre Guest');
    expect(title()).toBe('Enter the password');
    render(null, host);
    await show();
    await toNetwork('Cafe Open');
    expect(title()).toBe('Time zone');
  });

  it('takes a hidden network by name, and warns when it is open', async () => {
    await show({ screen: SetupScreen.Hidden });
    expect(button('Continue')?.disabled).toBe(true);
    await type(field(), 'Hidden Garden');
    expect(button('Continue')?.disabled).toBe(false);
    expect(text()).not.toContain('Open networks have no password');
    await click(
      [...host.querySelectorAll<HTMLElement>('[role="radio"]')].find(
        (r) => r.textContent === 'Open',
      ),
    );
    expect(text()).toContain('Open networks have no password');
    await click(button('Continue'));
    expect(title()).toBe('Time zone');
  });
});

describe('the password', () => {
  const secured = { ssid: 'Home Fibre 2.4', rssi: -45, secured: true };

  it('shows the network, hides the password, and needs 8 to 63 characters', async () => {
    await show({ screen: SetupScreen.Password, data: secured });
    expect(text()).toContain('Home Fibre 2.4');
    expect(text()).toContain('8 to 63 characters.');
    expect(text()).toContain('stored only on the controller');
    expect(field()?.type).toBe('password');
    expect(button('Continue')?.disabled).toBe(true);
    await type(field(), '1234567');
    expect(button('Continue')?.disabled).toBe(true);
    await type(field(), '12345678');
    expect(button('Continue')?.disabled).toBe(false);
  });

  it('shows and hides what is typed', async () => {
    await show({ screen: SetupScreen.Password, data: { ...secured, password: 'hunter22' } });
    await click(button('Show'));
    expect(field()?.type).toBe('text');
    expect(button('Hide')).toBeDefined();
    await click(button('Hide'));
    expect(field()?.type).toBe('password');
  });
});

describe('the time zone, the time and the name', () => {
  const data = {
    ssid: 'Home Fibre 2.4',
    secured: true,
    password: 'hunter22',
    zoneName: 'Africa/Johannesburg',
  };

  it('has a zone chosen already, and Continue needs one', async () => {
    await show({ screen: SetupScreen.Zone, data });
    expect(host.querySelector('[role="radio"][aria-checked="true"]')?.textContent).toContain(
      'Johannesburg',
    );
    render(null, host);
    await show({ screen: SetupScreen.Zone, data: { ...data, zoneName: undefined } });
    expect(button('Continue')?.disabled).toBe(true);
  });

  it('says where a zone came from only when it came from this device', async () => {
    await show({ screen: SetupScreen.Zone, data: { ...data, zoneFromDevice: true } });
    expect(text()).toContain('Taken from this device');
    render(null, host);
    await show({ screen: SetupScreen.Zone, data });
    expect(text()).not.toContain('Taken from this device');
  });

  it('shows the time as the controller will read it, and Confirm time goes on to the name', async () => {
    await show({ screen: SetupScreen.Time, data });
    expect(text()).toContain('Step 3 of 4');
    expect(text()).toContain('The controller has no internet');
    expect(text()).toMatch(/\d\d:\d\d/);
    expect(button("Use this device's time")).toBeDefined();
    await click(button('Confirm time'));
    expect(title()).toBe('Name your controller');
  });

  it('keeps a time set by hand and works out how far it is from this device', async () => {
    await show({
      screen: SetupScreen.Time,
      data: { ...data, date: '2026-12-14', time: '14:32', timeEdited: true },
    });
    expect(text()).toContain('14:32');
    await click(button('Confirm time'));
    expect(title()).toBe('Name your controller');
  });

  it('names the controller, checks the name, and Skip leaves it out', async () => {
    await show({ screen: SetupScreen.Name, data });
    expect(text()).toContain('Step 4 of 4');
    expect(button('Continue')?.disabled).toBe(true);
    await type(field(), '<script>');
    expect(text()).toContain('not allowed');
    expect(button('Continue')?.disabled).toBe(true);
    await type(field(), '  Back   garden ');
    expect(button('Continue')?.disabled).toBe(false);
    await click(button('Continue'));
    expect(title()).toBe('Check and connect');
    expect(text()).toContain('Back garden');
    render(null, host);
    await show({ screen: SetupScreen.Name, data: { ...data, name: 'Old' } });
    await click(button('Skip'));
    expect(text()).toContain('Not named');
  });
});

describe('going back', () => {
  it('goes back the way it came, and not before the welcome', async () => {
    await show();
    expect(host.querySelector('button[aria-label="Back"]')).toBeNull();
    await toNetwork('Cafe Open');
    expect(title()).toBe('Time zone');
    await click(host.querySelector('button[aria-label="Back"]'));
    expect(title()).toBe('Choose your network');
    await click(host.querySelector('button[aria-label="Back"]'));
    expect(title()).toBe('Set up your controller');
  });
});

describe('the review', () => {
  const ready = {
    ssid: 'Home Fibre 2.4',
    rssi: -45,
    secured: true,
    password: 'hunter22',
    zoneName: 'Africa/Johannesburg',
    date: '2026-12-14',
    time: '14:32',
    timeEdited: true,
    name: 'Back garden',
  };

  it('lists what was chosen, and says the device will lose the controller for a moment', async () => {
    await show({ screen: SetupScreen.Review, data: ready });
    expect(text()).toContain('Last step');
    for (const line of [
      'Home Fibre 2.4',
      'Johannesburg, UTC+2',
      '14:32, 14 December 2026',
      'Back garden',
    ]) {
      expect(text()).toContain(line);
    }
    expect(text()).toContain('your device will lose the controller for a moment');
    expect(text()).not.toContain('phone');
    expect(host.querySelectorAll('button[aria-label^="Change "]')).toHaveLength(4);
  });

  it('changes one thing and comes straight back to the review', async () => {
    await show({ screen: SetupScreen.Review, data: ready });
    await click(host.querySelector('button[aria-label="Change name"]'));
    expect(title()).toBe('Name your controller');
    await type(field(), 'Front garden');
    await click(button('Continue'));
    expect(title()).toBe('Check and connect');
    expect(text()).toContain('Front garden');
    // Back from a change goes to the review too.
    await click(host.querySelector('button[aria-label="Change time zone"]'));
    await click(host.querySelector('button[aria-label="Back"]'));
    expect(title()).toBe('Check and connect');
  });

  it('changes the network from the list, and an open one comes straight back', async () => {
    await show({ screen: SetupScreen.Review, data: ready });
    await click(host.querySelector('button[aria-label="Change network"]'));
    await vi.waitFor(() => expect(text()).toContain('Cafe Open'));
    await click(button('Cafe Open'));
    expect(title()).toBe('Check and connect');
    expect(text()).toContain('Cafe Open');
  });
});

describe('connecting', () => {
  const ready = {
    ssid: 'Home Fibre 2.4',
    rssi: -45,
    secured: true,
    password: 'hunter22',
    zoneName: 'Africa/Johannesburg',
    date: '2026-12-14',
    time: '14:32',
    timeEdited: true,
    skewSec: 0,
    name: 'Back garden',
  };

  it('sends the time zone, the clock and the name, then joins, and ends on where to find the controller', async () => {
    await show({ screen: SetupScreen.Review, data: ready });
    const zone = vi.spyOn(mock, 'setTimeZone');
    const clock = vi.spyOn(mock, 'setClock');
    const name = vi.spyOn(mock, 'setControllerName');
    const join = vi.spyOn(mock, 'joinWifi');
    await click(button('Connect'));
    await vi.waitFor(() => expect(title()).toBe('Now join Home Fibre 2.4 on this device'));
    expect(zone).toHaveBeenCalledWith({ name: 'Africa/Johannesburg', posix: expect.any(String) });
    expect(clock).toHaveBeenCalled();
    expect(name).toHaveBeenCalledWith('Back garden');
    expect(join).toHaveBeenCalledWith({ ssid: 'Home Fibre 2.4', password: 'hunter22' });
    expect(text()).toContain('http://192.168.1.52');
    expect(text()).toContain('http://irrigation-a1b2.local');
    expect(text()).toContain('This page will stop responding now. That is expected.');
    expect(text()).toContain(
      'Once you open the controller on your home network, you can set up your zones.',
    );
    expect(text()).not.toContain('Show these steps again');
    expect(text()).not.toContain('phone');
  });

  it('does not send a name that was skipped, or a password for an open network', async () => {
    await show({
      screen: SetupScreen.Review,
      data: { ...ready, ssid: 'Cafe Open', secured: false, password: '', name: '' },
    });
    const name = vi.spyOn(mock, 'setControllerName');
    const join = vi.spyOn(mock, 'joinWifi');
    await click(button('Connect'));
    await vi.waitFor(() => expect(title()).toBe('Now join Cafe Open on this device'));
    expect(name).not.toHaveBeenCalled();
    expect(join).toHaveBeenCalledWith({ ssid: 'Cafe Open' });
  });

  it('shows the connecting screen while it waits, and Cancel goes back to the review', async () => {
    mock.setNextJoin('Joined');
    await show({ screen: SetupScreen.Review, data: ready });
    vi.spyOn(mock, 'joinWifi').mockImplementation(async () => ({
      mode: WifiMode.Hotspot,
      join: 'Joining' as never,
    }));
    await click(button('Connect'));
    await vi.waitFor(() => expect(title()).toBe('Connecting'));
    expect(text()).toContain('Joining Home Fibre 2.4');
    expect(text()).toContain("The controller's own Wi-Fi stays on until this works.");
    await click(button('Cancel'));
    await vi.waitFor(() => expect(title()).toBe('Check and connect'));
  });

  it('says why when the password was wrong, and goes back to the password with a problem', async () => {
    mock.setNextJoin(WifiFailure.WrongPassword);
    await show({ screen: SetupScreen.Review, data: ready });
    await click(button('Connect'));
    await vi.waitFor(() => expect(title()).toBe('That did not work'));
    expect(text()).toContain('The password was not accepted.');
    expect(text()).toContain('Nothing was changed');
    expect(text()).toContain(
      "Your name and time settings are kept. The controller's own Wi-Fi is still on.",
    );
    await click(button('Try again'));
    expect(title()).toBe('Enter the password');
    expect(text()).toContain(
      'That password did not work. Check it and try again. Passwords are case sensitive.',
    );
    // What was typed is still there, shown, to be corrected, and Continue goes to the review.
    expect(field()?.value).toBe('hunter22');
    expect(field()?.type).toBe('text');
    await click(button('Continue'));
    expect(title()).toBe('Check and connect');
  });

  it.each([
    [WifiFailure.NetworkNotFound, 'The network could not be found.'],
    [WifiFailure.NoAddress, 'Joined, but no address was given.'],
    [WifiFailure.TimedOut, 'The network did not answer.'],
  ])('says so for %s, and Try again joins again at once', async (failure, lead) => {
    mock.setNextJoin(failure);
    await show({ screen: SetupScreen.Review, data: ready });
    await click(button('Connect'));
    await vi.waitFor(() => expect(text()).toContain(lead));
    const join = vi.spyOn(mock, 'joinWifi');
    await click(button('Try again'));
    expect(join).toHaveBeenCalled();
    await vi.waitFor(() => expect(title()).toBe('Now join Home Fibre 2.4 on this device'));
  });

  it('goes back to the networks to choose another', async () => {
    mock.setNextJoin(WifiFailure.NetworkNotFound);
    await show({ screen: SetupScreen.Review, data: ready });
    await click(button('Connect'));
    await vi.waitFor(() => expect(title()).toBe('That did not work'));
    await click(button('Choose another network'));
    await vi.waitFor(() => expect(title()).toBe('Choose your network'));
  });

  it('stops and says what went wrong when the clock cannot be set', async () => {
    await show({ screen: SetupScreen.Review, data: ready });
    vi.spyOn(mock, 'setTimeZone').mockRejectedValueOnce(new TypeError('Failed to fetch'));
    await click(button('Connect'));
    await vi.waitFor(() => expect(text()).toContain('Could not reach the controller.'));
    expect(title()).toBe('Check and connect');
  });
});

describe('losing the controller', () => {
  it('says to rejoin the hotspot by name, and fades the page so it cannot be used', async () => {
    await show({ screen: SetupScreen.Networks });
    await vi.waitFor(() => expect(text()).toContain('Home Fibre 2.4'));
    store.connection.value = Connection.Offline;
    await tick();
    expect(text()).toContain('Lost the controller.');
    expect(text()).toContain('rejoin the Wi-Fi called Irrigation-Setup-A1B2');
    expect(host.querySelector('section[inert]')).not.toBeNull();
    store.connection.value = Connection.Online;
    await tick();
    expect(text()).not.toContain('Lost the controller.');
  });

  it('does not say it on the connected screen, where the silence is expected', async () => {
    await show({ screen: SetupScreen.Connected, data: { ssid: 'Home Fibre 2.4' } });
    store.connection.value = Connection.Offline;
    await tick();
    expect(text()).not.toContain('Lost the controller.');
  });
});
