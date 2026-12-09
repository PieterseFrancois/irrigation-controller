// SPDX-License-Identifier: MIT
import type { ComponentChildren } from 'preact';
import { BottomNav } from './BottomNav';
import { DevBadge } from './DevBadge';

/**
 * Page frame shared by every screen.
 * Phone: 16 px side padding. Tablet and desktop (md and up): 24 px, content centred with a maximum width.
 * The banner slot sits above the page header, full width, for the offline and override banners later.
 */
export function AppShell({ children }: { children: ComponentChildren }) {
  return (
    <div class="min-h-dvh bg-page font-sans text-body text-text">
      <DevBadge />
      <div id="banners" />
      <main class="mx-auto w-full max-w-[1100px] px-4 pt-4 pb-[calc(6rem+env(safe-area-inset-bottom))] md:px-6">
        {children}
      </main>
      <BottomNav />
    </div>
  );
}
