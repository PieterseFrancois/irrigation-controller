// SPDX-License-Identifier: MIT
import { describe, expect, it } from 'vitest';
import { SettingsPage, backFrom, parseSettingsPath, settingsPath } from './settingsRoute';

describe('parseSettingsPath', () => {
  it.each([
    ['#/settings', { page: SettingsPage.Home }],
    ['#/settings/', { page: SettingsPage.Home }],
    ['#/settings/zones', { page: SettingsPage.Zones }],
    ['#/settings/sources/1', { page: SettingsPage.Source, sourceId: 1 }],
    ['#/settings/sources/2', { page: SettingsPage.Source, sourceId: 2 }],
    ['#/settings/controller', { page: SettingsPage.Controller }],
    ['#/settings/controller/licences', { page: SettingsPage.Licences }],
    ['#/settings/map', { page: SettingsPage.Map }],
  ])('%s', (hash, expected) => {
    expect(parseSettingsPath(hash)).toEqual(expected);
  });

  it('takes anything it does not know to the Settings home', () => {
    expect(parseSettingsPath('#/settings/sources/3')).toEqual({ page: SettingsPage.Home });
    expect(parseSettingsPath('#/settings/sources')).toEqual({ page: SettingsPage.Home });
    expect(parseSettingsPath('#/settings/nothing')).toEqual({ page: SettingsPage.Home });
    expect(parseSettingsPath('#/dashboard')).toEqual({ page: SettingsPage.Home });
  });

  it('builds links that parse back to the same page', () => {
    expect(parseSettingsPath(settingsPath.source(2))).toEqual({
      page: SettingsPage.Source,
      sourceId: 2,
    });
    expect(parseSettingsPath(settingsPath.licences)).toEqual({ page: SettingsPage.Licences });
  });
});

describe('backFrom', () => {
  it('goes one level up, and nowhere from the home', () => {
    expect(backFrom({ page: SettingsPage.Home })).toBeUndefined();
    expect(backFrom({ page: SettingsPage.Zones })).toBe(settingsPath.home);
    expect(backFrom({ page: SettingsPage.Licences })).toBe(settingsPath.controller);
  });
});
