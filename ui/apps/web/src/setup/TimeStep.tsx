// SPDX-License-Identifier: MIT
import { useEffect } from 'preact/hooks';
import { Button } from '@irrigation/components';
import { ClockEditor } from '../settings/ClockEditor';
import { clockFields, momentFromFields } from '../settings/controllerModel';
import { findTimeZone } from '../settings/timeZones';
import { SetupLayout } from './SetupLayout';
import { SetupScreen, clockSkew, type SetupData } from './setupModel';

/** The posix rule of the chosen zone, or UTC if none was chosen. */
export const zonePosix = (data: Pick<SetupData, 'zoneName'>): string =>
  (data.zoneName ? findTimeZone(data.zoneName)?.posix : undefined) ?? 'UTC0';

/** Step 3: the time. This device's clock is the start, and the person confirms it or sets it. */
export function TimeStep({
  data,
  setData,
  back,
  banner,
  dimmed,
  onContinue,
  deviceNowSec = () => Math.floor(Date.now() / 1000),
}: {
  data: SetupData;
  setData: (data: SetupData) => void;
  back?: () => void;
  banner?: preact.ComponentChildren;
  dimmed?: boolean;
  onContinue: () => void;
  /** This device's clock, in Unix seconds. Tests give their own. */
  deviceNowSec?: () => number;
}) {
  const posix = zonePosix(data);
  const device = clockFields(deviceNowSec(), posix);

  // Until it is changed by hand, the time follows this device's clock, and the zone chosen.
  useEffect(() => {
    if (!data.timeEdited && (data.date !== device.date || data.time !== device.time)) {
      setData({ ...data, date: device.date, time: device.time });
    }
  }, [data.timeEdited, data.zoneName]);

  const date = data.date || device.date;
  const time = data.time || device.time;
  const moment = momentFromFields(date, time, posix);

  return (
    <SetupLayout
      screen={SetupScreen.Time}
      title="Check the time"
      onBack={back}
      banner={banner}
      dimmed={dimmed}
      actions={
        <Button
          block
          disabled={moment === undefined}
          onClick={() => {
            if (moment === undefined) return;
            setData({ ...data, date, time, skewSec: clockSkew(moment, deviceNowSec()) });
            onContinue();
          }}
        >
          Confirm time
        </Button>
      }
    >
      <p class="text-body text-text-muted">
        The controller has no internet, so it cannot find the time itself. Schedules run on this
        clock, so set it as exactly as you can.
      </p>
      <ClockEditor
        date={date}
        time={time}
        posix={posix}
        today={device.date}
        onChange={(next) =>
          setData({
            ...data,
            date: next.date,
            time: next.time,
            timeEdited: !(next.date === device.date && next.time === device.time),
          })
        }
      />
    </SetupLayout>
  );
}
