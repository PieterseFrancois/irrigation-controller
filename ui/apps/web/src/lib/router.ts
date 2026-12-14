// SPDX-License-Identifier: MIT
import { computed, signal } from '@preact/signals';
import { parseHistoryPath } from './historyRoute';
import { parseSchedulesPath } from './schedulesRoute';
import { parseSettingsPath } from './settingsRoute';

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

/** The whole address after the #, so pages below a top level page can read their own part. */
export const currentHash = signal(window.location.hash);

/** Which page of Settings is showing. Only meaningful while the Settings route is current. */
export const settingsLocation = computed(() => parseSettingsPath(currentHash.value));

/** Which page of Schedules is showing. Only meaningful while the Schedules route is current. */
export const schedulesLocation = computed(() => parseSchedulesPath(currentHash.value));

/** Which page of History is showing. Only meaningful while the History route is current. */
export const historyLocation = computed(() => parseHistoryPath(currentHash.value));

window.addEventListener('hashchange', () => {
  currentHash.value = window.location.hash;
  currentRoute.value = parse(window.location.hash);
});
