// SPDX-License-Identifier: MIT
import type { ComponentChildren } from 'preact';
import { BottomNav } from './BottomNav';
import { DevBadge } from './DevBadge';
import { GlobalBanners } from './GlobalBanners';

/**
 * Page frame shared by every screen.
 * Phone: 16 px side padding. Tablet and desktop (md and up): 24 px, content centred with a maximum width.
 * The banners (offline, override) sit above the page header, full width.
 */
export function AppShell({ children }: { children: ComponentChildren }) {
  return (
    <div class="min-h-dvh bg-page font-sans text-body text-text">
      <DevBadge />
      <GlobalBanners />
      <main class="mx-auto w-full max-w-[1100px] px-4 pt-4 pb-[calc(6rem+env(safe-area-inset-bottom))] md:px-6">
        {children}
      </main>
      <BottomNav />
    </div>
  );
}
