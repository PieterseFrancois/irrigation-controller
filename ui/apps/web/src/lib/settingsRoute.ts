// SPDX-License-Identifier: MIT
import type { SourceId } from '@irrigation/api';

export enum SettingsPage {
  Home = 'Home',
  Zones = 'Zones',
  Source = 'Source',
  Controller = 'Controller',
  Licences = 'Licences',
  Map = 'Map',
}

export type SettingsLocation =
  | { page: SettingsPage.Home }
  | { page: SettingsPage.Zones }
  | { page: SettingsPage.Source; sourceId: SourceId }
  | { page: SettingsPage.Controller }
  | { page: SettingsPage.Licences }
  | { page: SettingsPage.Map };

/** The addresses of the Settings pages. Links are built from these, so they cannot drift. */
export const settingsPath = {
  home: '#/settings',
  zones: '#/settings/zones',
  source: (id: SourceId) => `#/settings/sources/${id}`,
  controller: '#/settings/controller',
  licences: '#/settings/controller/licences',
  map: '#/settings/map',
};

/** Which Settings page an address means. Anything it does not know is the Settings home. */
export function parseSettingsPath(hash: string): SettingsLocation {
  const parts = hash
    .replace(/^#/, '')
    .split('/')
    .filter((p) => p !== '');
  if (parts[0] !== 'settings') return { page: SettingsPage.Home };
  switch (parts[1]) {
    case 'zones':
      return { page: SettingsPage.Zones };
    case 'sources':
      return parts[2] === '1' || parts[2] === '2'
        ? { page: SettingsPage.Source, sourceId: Number(parts[2]) as SourceId }
        : { page: SettingsPage.Home };
    case 'controller':
      return parts[2] === 'licences'
        ? { page: SettingsPage.Licences }
        : { page: SettingsPage.Controller };
    case 'map':
      return { page: SettingsPage.Map };
    default:
      return { page: SettingsPage.Home };
  }
}

/** Where the back button of a Settings page goes: one level up. */
export function backFrom(location: SettingsLocation): string | undefined {
  switch (location.page) {
    case SettingsPage.Home:
      return undefined;
    case SettingsPage.Licences:
      return settingsPath.controller;
    default:
      return settingsPath.home;
  }
}
