// SPDX-License-Identifier: MIT
import { PageHeader } from '../layout/PageHeader';
import { SettingsPage, backFrom } from '../lib/settingsRoute';
import { settingsLocation } from '../lib/router';
import { SettingsHome } from '../settings/SettingsHome';
import { ZonesHeaderNote, ZonesPage } from '../settings/ZonesPage';
import { Placeholder } from './Placeholder';

const notes: Record<Exclude<SettingsPage, SettingsPage.Home>, { title: string; note: string }> = {
  [SettingsPage.Zones]: { title: 'Zones', note: 'The list of zones, add, edit and remove.' },
  [SettingsPage.Source]: { title: 'Water source', note: 'Name, icon, colour and switching.' },
  [SettingsPage.Controller]: { title: 'Controller', note: 'Connection, time and firmware.' },
  [SettingsPage.Licences]: { title: 'Open source licences', note: 'Licences of what is inside.' },
  [SettingsPage.Map]: { title: 'Site map', note: 'Upload a picture and place the zones.' },
};

/** Settings and the pages below it. Which one shows comes from the address. */
export function Settings() {
  const location = settingsLocation.value;
  if (location.page === SettingsPage.Home) {
    return (
      <>
        <PageHeader title="Settings" />
        <SettingsHome />
      </>
    );
  }
  if (location.page === SettingsPage.Zones) {
    return (
      <>
        <PageHeader title="Zones" back={backFrom(location)} action={<ZonesHeaderNote />} />
        <ZonesPage />
      </>
    );
  }
  const { title, note } = notes[location.page];
  return <Placeholder title={title} note={note} back={backFrom(location)} />;
}
