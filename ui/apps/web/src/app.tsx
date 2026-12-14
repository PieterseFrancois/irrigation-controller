// SPDX-License-Identifier: MIT
import { AppShell } from './layout/AppShell';
import { Route, currentRoute, settingsLocation } from './lib/router';
import { SettingsPage } from './lib/settingsRoute';
import { Dashboard } from './pages/Dashboard';
import { Gallery } from './pages/Gallery';
import { Placeholder } from './pages/Placeholder';
import { Settings } from './pages/Settings';
import { DevBadge } from './layout/DevBadge';
import { SetupFlow } from './setup/SetupFlow';
import { inSetup } from './setup/setupSession';

function Page() {
  switch (currentRoute.value) {
    case Route.Schedules:
      return <Placeholder title="Schedules" note="Schedule list, editor and upcoming runs." />;
    case Route.History:
      return <Placeholder title="History" note="Zones and runs, the water card and totals." />;
    case Route.Settings:
      return <Settings />;
    case Route.Components:
      if (import.meta.env.DEV) return <Gallery />;
      return <Placeholder title="Not found" note="There is no such page." />;
    default:
      return <Dashboard />;
  }
}

/**
 * Which pages fill the window and keep a set gap above the tab bar, with their lists scrolling
 * inside cards: the Dashboard everywhere, and the zones list from tablet width up.
 */
function fillFor(route: Route, settingsPage: SettingsPage): boolean | 'Tablet' {
  if (route === Route.Dashboard) return true;
  if (route === Route.Settings && settingsPage === SettingsPage.Zones) return 'Tablet';
  return false;
}

export function App() {
  // A controller on its own hotspot has nothing else to show until it is on a network.
  if (inSetup.value) {
    return (
      <>
        <SetupFlow />
        <DevBadge />
      </>
    );
  }
  return (
    <AppShell fill={fillFor(currentRoute.value, settingsLocation.value.page)}>
      <Page />
    </AppShell>
  );
}
