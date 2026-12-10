// SPDX-License-Identifier: MIT
import { Calendar, History, House, SlidersHorizontal } from 'lucide-preact';
import type { ComponentType } from 'preact';
import { Route, currentRoute, pathFor } from '../lib/router';

type NavItem = { route: Route; label: string; Icon: ComponentType<{ size?: number }> };

const items: NavItem[] = [
  { route: Route.Dashboard, label: 'Dashboard', Icon: House },
  { route: Route.Schedules, label: 'Schedules', Icon: Calendar },
  { route: Route.History, label: 'History', Icon: History },
  { route: Route.Settings, label: 'Settings', Icon: SlidersHorizontal },
];

export function BottomNav() {
  return (
    <nav
      aria-label="Main"
      class="fixed inset-x-0 bottom-0 z-10 border-t border-edge bg-green-shadow pb-[env(safe-area-inset-bottom)]"
    >
      <ul class="mx-auto flex max-w-[880px]">
        {items.map(({ route, label, Icon }) => {
          const selected = currentRoute.value === route;
          return (
            <li class="flex-1">
              <a
                href={pathFor(route)}
                aria-current={selected ? 'page' : undefined}
                class={`cursor-pointer focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-text flex min-h-[68px] min-w-touch flex-col items-center justify-center gap-1 text-caption ${
                  selected ? 'bg-light-fill text-on-light' : 'text-text hover:bg-glass'
                }`}
              >
                <Icon size={24} />
                <span>{label}</span>
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
