// SPDX-License-Identifier: MIT
import type { ComponentChildren } from 'preact';
import { BottomNav } from './BottomNav';
import { DevBadge } from './DevBadge';
import { GlobalBanners } from './GlobalBanners';

/**
 * Page frame shared by every screen.
 * Phone: 16 px side padding. Tablet and desktop (md and up): 24 px, content centred with a maximum width.
 * The content ends 20 px above the tab bar (69 px tall), as in the design.
 * The banners (offline, override) sit above the page header, full width.
 */
export function AppShell({
  children,
  fill = false,
}: {
  children: ComponentChildren;
  /**
   * The page fills the window and does not scroll itself, so a list inside it scrolls in its own
   * card and the page ends a set distance above the tab bar. True is for every screen size.
   * 'Tablet' is from tablet width up only, and a phone scrolls the whole page as usual.
   * 'Wide' is a tablet held sideways only: upright and on a phone the page scrolls as usual.
   */
  fill?: boolean | 'Tablet' | 'Wide';
}) {
  return (
    <div
      class={`flex min-h-dvh flex-col overflow-x-hidden bg-page font-sans text-body text-text ${
        fill === 'Tablet'
          ? 'md:fixed md:inset-0 md:overflow-hidden'
          : fill === 'Wide'
            ? 'md:landscape:fixed md:landscape:inset-0 md:landscape:overflow-hidden'
            : fill
              ? 'fixed inset-0 overflow-hidden'
              : ''
      }`}
    >
      <DevBadge />
      <GlobalBanners />
      <main class="mx-auto flex w-full max-w-[1100px] min-h-0 min-w-0 flex-1 flex-col px-4 pt-4 pb-[calc(69px+20px+env(safe-area-inset-bottom))] md:px-6">
        {children}
      </main>
      <BottomNav />
    </div>
  );
}
