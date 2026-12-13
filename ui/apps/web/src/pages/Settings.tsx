// SPDX-License-Identifier: MIT
import { PageHeader } from '../layout/PageHeader';
import { SettingsPage, backFrom } from '../lib/settingsRoute';
import { settingsLocation } from '../lib/router';
import { SettingsHome } from '../settings/SettingsHome';
import { SourcePage } from '../settings/SourcePage';
import { store } from '../store';
import { ZonesHeaderNote, ZonesPage } from '../settings/ZonesPage';
import { Placeholder } from './Placeholder';

const notes: Record<
  Exclude<SettingsPage, SettingsPage.Home | SettingsPage.Zones | SettingsPage.Source>,
  { title: string; note: string }
> = {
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
  if (location.page === SettingsPage.Source) {
    // The second source does not exist while dual source is off, so its name is not shown.
    const exists = location.sourceId === 1 || store.settings.data.value?.dualSource;
    const name = exists ? store.sourcesById.value.get(location.sourceId)?.name : undefined;
    return (
      <>
        <PageHeader title={name ?? 'Water source'} back={backFrom(location)} />
        <SourcePage id={location.sourceId} />
      </>
    );
  }
  const { title, note } = notes[location.page];
  return <Placeholder title={title} note={note} back={backFrom(location)} />;
}
