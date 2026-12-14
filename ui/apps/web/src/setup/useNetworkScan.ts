// SPDX-License-Identifier: MIT
import { useEffect, useRef, useState } from 'preact/hooks';
import type { WifiNetwork } from '@irrigation/api';
import { controller } from '../lib/controller';

export enum ScanState {
  Scanning = 'Scanning',
  Found = 'Found',
  /** The scan worked and saw nothing. */
  Empty = 'Empty',
  /** The scan did not finish. */
  Failed = 'Failed',
}

/**
 * Scan for networks when it is first used, and again on request. A scan can pause the controller's
 * hotspot for a few seconds, so it is never started on a timer. The list is strongest first.
 */
export function useNetworkScan(): {
  state: ScanState;
  networks: WifiNetwork[];
  scan: () => void;
} {
  const [state, setState] = useState(ScanState.Scanning);
  const [networks, setNetworks] = useState<WifiNetwork[]>([]);
  // A newer scan makes an older one's answer stale.
  const latest = useRef(0);

  function scan(): void {
    const mine = ++latest.current;
    setState(ScanState.Scanning);
    controller
      .wifiNetworks()
      .then((list) => {
        if (mine !== latest.current) return;
        const sorted = [...list].sort((a, b) => b.rssi - a.rssi);
        setNetworks(sorted);
        setState(sorted.length > 0 ? ScanState.Found : ScanState.Empty);
      })
      .catch(() => {
        if (mine !== latest.current) return;
        setNetworks([]);
        setState(ScanState.Failed);
      });
  }

  useEffect(() => {
    scan();
    return () => {
      latest.current += 1;
    };
  }, []);

  return { state, networks, scan };
}
