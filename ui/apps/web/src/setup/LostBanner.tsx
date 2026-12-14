// SPDX-License-Identifier: MIT
import { Wifi } from 'lucide-preact';

/** The setup page lost the controller, which is on its own hotspot, so the person has to rejoin it. */
export function LostBanner({ hotspotName }: { hotspotName: string | undefined }) {
  return (
    <div
      role="alert"
      class="flex items-start gap-3 border-b border-warning bg-ink px-4 py-4 text-body"
    >
      <Wifi size={24} aria-hidden class="mt-0.5 shrink-0 text-warning" />
      <p>
        <strong>Lost the controller.</strong> On your device, rejoin the Wi-Fi called{' '}
        <strong>{hotspotName ?? "the controller's Wi-Fi"}</strong>, then come back to this page.
      </p>
    </div>
  );
}
