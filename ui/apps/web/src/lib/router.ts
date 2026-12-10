// SPDX-License-Identifier: MIT
import { signal } from '@preact/signals';

export enum Route {
  Dashboard = 'Dashboard',
  Schedules = 'Schedules',
  History = 'History',
  Settings = 'Settings',
  /** Development only: every shared component in each state. */
  Components = 'Components',
}

const paths: Record<Route, string> = {
  [Route.Dashboard]: '/dashboard',
  [Route.Schedules]: '/schedules',
  [Route.History]: '/history',
  [Route.Settings]: '/settings',
  [Route.Components]: '/components',
};

export function pathFor(route: Route): string {
  return `#${paths[route]}`;
}

function parse(hash: string): Route {
  const path = hash.replace(/^#/, '');
  const found = (Object.keys(paths) as Route[]).find((r) => path.startsWith(paths[r]));
  return found ?? Route.Dashboard;
}

/** The current top level page, taken from the URL hash. A hash router needs no server support. */
export const currentRoute = signal<Route>(parse(window.location.hash));

window.addEventListener('hashchange', () => {
  currentRoute.value = parse(window.location.hash);
});
