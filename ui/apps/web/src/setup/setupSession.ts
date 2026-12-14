// SPDX-License-Identifier: MIT
import { computed, effect, signal } from '@preact/signals';
import { WifiMode } from '@irrigation/api';
import { Connection, store } from '../store';

/**
 * Whether the page is the first-run setup. It is while the controller says it is on its own hotspot.
 * Once the controller joins a network it leaves the hotspot, but this page is still showing the last
 * screen, so setup stays on until the page has lost the controller and found it again on the home
 * network, which is the person opening it at its new address.
 */
const started = signal(false);

export const inSetup = computed(
  () => started.value || store.wifi.data.value?.mode === WifiMode.Hotspot,
);

let wasOffline = false;
effect(() => {
  const mode = store.wifi.data.value?.mode;
  const connection = store.connection.value;
  if (mode === WifiMode.Hotspot) started.value = true;
  if (connection === Connection.Offline) wasOffline = true;
  // Back online, on a home network, after being cut off: setup is over.
  if (
    started.value &&
    wasOffline &&
    connection === Connection.Online &&
    mode === WifiMode.Station
  ) {
    started.value = false;
    wasOffline = false;
  }
});
