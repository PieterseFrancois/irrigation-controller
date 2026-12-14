// SPDX-License-Identifier: MIT
import { useEffect, useState } from 'preact/hooks';
import { AlertKind, ClockSource } from '@irrigation/api';
import { devMock, usingMock } from '../lib/controller';

const buttonClass = 'cursor-pointer rounded-sm border border-edge px-2 py-1 hover:bg-glass';

type FaultStep = 'None' | 'Fault' | 'Latched';

/**
 * Development only. Says which controller the app is using, so a mock is never mistaken for the
 * device. It sits at the bottom left, out of the way of the banners. With the mock it also has buttons to make things happen that are otherwise hard to see:
 * the controller going quiet, the override, and a controller fault. Removed from production builds
 * because import.meta.env.DEV is false there.
 */
export function DevBadge() {
  const [open, setOpen] = useState(false);
  /** When the controller went quiet, in milliseconds, or null while it is reachable. */
  const [quietSince, setQuietSince] = useState<number | null>(null);
  const [, setTick] = useState(0);
  const [override, setOverride] = useState(false);
  const [fault, setFault] = useState<FaultStep>('None');
  const [clockSource, setClockSource] = useState<ClockSource>(ClockSource.Network);
  // While quiet, count up so the 15 seconds before the offline banner can be seen.
  useEffect(() => {
    if (quietSince === null) return;
    const timer = setInterval(() => setTick((n) => n + 1), 1000);
    return () => clearInterval(timer);
  }, [quietSince]);
  if (!import.meta.env.DEV) return null;
  const secondsQuiet = quietSince === null ? 0 : Math.floor((Date.now() - quietSince) / 1000);

  const raise = (id: string, code: string, message: string): void =>
    devMock?.raiseAlert({
      id,
      kind: AlertKind.Error,
      code,
      message,
      since: Math.floor(Date.now() / 1000),
      dismissible: false,
    });

  /** Network time, then the backup clock, then a clock that was never set, then network again. */
  function stepClock(): void {
    const next =
      clockSource === ClockSource.Network
        ? ClockSource.Rtc
        : clockSource === ClockSource.Rtc
          ? ClockSource.NotSet
          : ClockSource.Network;
    devMock?.setClockSource(next);
    setClockSource(next);
  }

  /** None, then a fault that clears itself, then one that latches until cleared, then none again. */
  function stepFault(): void {
    if (fault === 'None') {
      raise('dev-fault', 'OutputFault', 'Outputs 3 to 10 are not responding.');
      setFault('Fault');
    } else if (fault === 'Fault') {
      devMock?.clearAlert('dev-fault');
      raise(
        'dev-fault-latched',
        'OutputFaultLatched',
        'An output fault keeps coming back, so the controller has stopped. Close the tap or the master switch.',
      );
      setFault('Latched');
    } else {
      devMock?.clearAlert('dev-fault-latched');
      setFault('None');
    }
  }

  return (
    <div class="fixed bottom-[84px] left-2 z-50 flex flex-col items-start gap-1 rounded-sm border border-edge bg-green-shadow px-2 py-1 text-caption text-text">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        class="cursor-pointer"
      >
        Dev: {usingMock ? 'mock controller' : 'real device'} {open ? '(hide)' : '(tools)'}
      </button>
      {quietSince !== null ? (
        <p role="status">
          {secondsQuiet < 15
            ? `Quiet for ${secondsQuiet} s. Offline at 15 s.`
            : 'Quiet. The app should be offline now.'}
        </p>
      ) : null}
      {devMock && open ? (
        <div class="flex flex-wrap gap-1">
          <button
            type="button"
            class={buttonClass}
            onClick={() => {
              devMock?.setReachable(quietSince !== null);
              setQuietSince(quietSince === null ? Date.now() : null);
            }}
          >
            {quietSince !== null ? 'Reconnect' : 'Go quiet'}
          </button>
          <button
            type="button"
            class={buttonClass}
            onClick={() => {
              void (override ? devMock?.clearOverride() : devMock?.startOverride(true));
              setOverride(!override);
            }}
          >
            {override ? 'Clear override' : 'Override'}
          </button>
          <button type="button" class={buttonClass} onClick={stepClock}>
            Clock: {clockSource}
          </button>
          <button type="button" class={buttonClass} onClick={stepFault}>
            {fault === 'None' ? 'Fault' : fault === 'Fault' ? 'Latch fault' : 'Remove fault'}
          </button>
        </div>
      ) : null}
    </div>
  );
}
