// SPDX-License-Identifier: MIT
import { AppShell } from './layout/AppShell';
import { Route, currentRoute } from './lib/router';
import { Gallery } from './pages/Gallery';
import { Placeholder } from './pages/Placeholder';

function Page() {
  switch (currentRoute.value) {
    case Route.Schedules:
      return <Placeholder title="Schedules" note="Schedule list, editor and upcoming runs." />;
    case Route.History:
      return <Placeholder title="History" note="Zones and runs, the water card and totals." />;
    case Route.Settings:
      return (
        <Placeholder
          title="Settings"
          note="Zones, water sources, watering limits, site map and controller."
        />
      );
    case Route.Components:
      if (import.meta.env.DEV) return <Gallery />;
      return <Placeholder title="Not found" note="There is no such page." />;
    default:
      return (
        <Placeholder title="Dashboard" note="Site map or list, running zones, queue and alerts." />
      );
  }
}

export function App() {
  return (
    <AppShell>
      <Page />
    </AppShell>
  );
}
