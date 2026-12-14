// SPDX-License-Identifier: MIT
import { Button } from '@irrigation/components';
import { store } from '../store';
import { currentDeviceZone } from '../settings/controllerModel';
import { TimeZonePicker } from '../settings/TimeZonePicker';
import { findTimeZone } from '../settings/timeZones';
import { SetupLayout } from './SetupLayout';
import { SetupScreen, type SetupData } from './setupModel';

/** The time zone this device is set to, if it is one in the list. */
export function deviceZoneName(nowSec: number): string | undefined {
  const name = currentDeviceZone(nowSec).name;
  return findTimeZone(name) ? name : undefined;
}

/** Step 2: where the controller is. The zone this device keeps is taken first, and can be changed. */
export function ZoneStep({
  data,
  setData,
  back,
  banner,
  dimmed,
  onContinue,
}: {
  data: SetupData;
  setData: (data: SetupData) => void;
  back?: () => void;
  banner?: preact.ComponentChildren;
  dimmed?: boolean;
  onContinue: () => void;
}) {
  const now = store.nowSec.value;
  const fromDevice = deviceZoneName(now);
  return (
    <SetupLayout
      screen={SetupScreen.Zone}
      title="Time zone"
      onBack={back}
      banner={banner}
      dimmed={dimmed}
      actions={
        <Button block disabled={!data.zoneName} onClick={onContinue}>
          Continue
        </Button>
      }
    >
      <p class="text-body text-text-muted">So schedules run at the right local time.</p>
      <div>
        <TimeZonePicker
          value={data.zoneName}
          onChange={(name) =>
            setData({ ...data, zoneName: name, zoneFromDevice: name === fromDevice })
          }
          nowSec={now}
          note={
            data.zoneFromDevice && data.zoneName
              ? { zone: data.zoneName, text: 'Taken from this device' }
              : undefined
          }
          listClass="max-h-[45dvh]"
        />
      </div>
    </SetupLayout>
  );
}
