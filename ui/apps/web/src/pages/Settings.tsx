// SPDX-License-Identifier: MIT
import { PageHeader } from '../layout/PageHeader';
import { SettingsPage, backFrom } from '../lib/settingsRoute';
import { settingsLocation } from '../lib/router';
import { ControllerPage } from '../settings/ControllerPage';
import { LicencesPage } from '../settings/LicencesPage';
import { MapEditor } from '../settings/MapEditor';
import { SettingsHome } from '../settings/SettingsHome';
import { SourcePage } from '../settings/SourcePage';
import { store } from '../store';
import { ZonesHeaderNote, ZonesPage } from '../settings/ZonesPage';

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
  if (location.page === SettingsPage.Controller) {
    return (
      <>
        <PageHeader title="Controller" back={backFrom(location)} />
        <ControllerPage />
      </>
    );
  }
  if (location.page === SettingsPage.Licences) {
    return (
      <>
        <PageHeader title="Licences" back={backFrom(location)} />
        <LicencesPage />
      </>
    );
  }
  // The map editor fills the screen and has its own header.
  return <MapEditor />;
}
