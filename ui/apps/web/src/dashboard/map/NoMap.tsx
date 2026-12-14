// SPDX-License-Identifier: MIT
import { LayoutDashboard, Plus } from 'lucide-preact';
import { Button, ButtonVariant } from '@irrigation/components';
import { settingsPath } from '../../lib/settingsRoute';
import { MapView, chooseView } from './mapView';

/** The Map tab before any picture has been uploaded. The list works fine without one. */
export function NoMap() {
  return (
    <div class="flex min-h-0 flex-1 flex-col items-center justify-center gap-3 rounded-md border border-dashed border-edge p-6 text-center">
      <span class="inline-flex size-14 items-center justify-center rounded-md border border-edge">
        <LayoutDashboard size={26} aria-hidden />
      </span>
      <h3 class="text-subheading">No site map yet</h3>
      <p class="max-w-[28ch] text-body text-text-muted">
        Upload a picture or plan of your garden, then place your zones on it. Until then, use the
        list.
      </p>
      <div class="flex w-full max-w-[320px] flex-col gap-2">
        <Button icon={Plus} onClick={() => (window.location.hash = settingsPath.map)}>
          Add site map
        </Button>
        <Button variant={ButtonVariant.Ghost} onClick={() => chooseView(MapView.List)}>
          Use the list
        </Button>
      </div>
    </div>
  );
}
