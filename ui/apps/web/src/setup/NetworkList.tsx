// SPDX-License-Identifier: MIT
import { ChevronRight, Lock } from 'lucide-preact';
import type { WifiNetwork } from '@irrigation/api';
import { SignalBars } from '../settings/SignalBars';
import { signalQuality } from '../settings/controllerModel';
import { networkSubtitle } from './setupModel';

/** The networks as rows: the name, the signal in bars and words, a padlock when secured. */
export function NetworkList({
  networks,
  chosen,
  onChoose,
}: {
  networks: WifiNetwork[];
  /** The name of the network already picked, which is outlined. */
  chosen?: string;
  onChoose: (network: WifiNetwork) => void;
}) {
  return (
    <ul class="flex flex-col gap-2">
      {networks.map((n) => (
        <li key={n.ssid}>
          <button
            type="button"
            onClick={() => onChoose(n)}
            aria-label={`${n.ssid}, ${networkSubtitle(n)}`}
            class={`flex min-h-[64px] w-full cursor-pointer items-center gap-3 rounded-lg border bg-glass px-4 py-3 text-left hover:bg-edge focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text ${
              chosen === n.ssid ? 'border-text' : 'border-edge'
            }`}
          >
            <span class="min-w-0 flex-1">
              <span class="block truncate text-subheading">{n.ssid}</span>
              <span class="flex items-center gap-2 text-secondary text-text-muted">
                <SignalBars bars={signalQuality(n.rssi).bars} />
                {networkSubtitle(n)}
              </span>
            </span>
            {n.secured ? <Lock size={18} aria-hidden class="shrink-0" /> : null}
            <ChevronRight size={18} aria-hidden class="shrink-0" />
          </button>
        </li>
      ))}
    </ul>
  );
}

/** Rows that stand where the networks will be while the scan runs. */
export function NetworkSkeleton() {
  return (
    <ul aria-hidden class="flex flex-col gap-2">
      {[0, 1, 2, 3].map((n) => (
        <li
          key={n}
          class="h-16 animate-pulse rounded-lg border border-edge bg-glass motion-reduce:animate-none"
        />
      ))}
    </ul>
  );
}
