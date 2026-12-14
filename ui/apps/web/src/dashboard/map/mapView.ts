// SPDX-License-Identifier: MIT
import { signal } from '@preact/signals';

export enum MapView {
  Map = 'Map',
  List = 'List',
}

const KEY = 'irrigation.mapView';

function read(): MapView | undefined {
  try {
    const value = window.localStorage.getItem(KEY);
    return value === MapView.Map || value === MapView.List ? value : undefined;
  } catch {
    return undefined; // storage can be blocked, for example in a private window
  }
}

/** What the person picked last on this device, or nothing yet. */
export const chosenView = signal<MapView | undefined>(read());

export function chooseView(view: MapView): void {
  chosenView.value = view;
  try {
    window.localStorage.setItem(KEY, view);
  } catch {
    // It just starts from the default next time.
  }
}

/** The choice if there is one. Otherwise the map when there is a map, and the list when there is not. */
export function currentView(chosen: MapView | undefined, mapPresent: boolean): MapView {
  return chosen ?? (mapPresent ? MapView.Map : MapView.List);
}
