// SPDX-License-Identifier: MIT
import { Check, Loader, WifiOff } from 'lucide-preact';
import { useState } from 'preact/hooks';
import { ClockSource } from '@irrigation/api';
import { Notice, NoticeTone, SettingsRow, SettingsSection } from '@irrigation/components';
import { store } from '../store';
import { Connection } from '../store/store';
import { settingsPath } from '../lib/settingsRoute';
import {
  clockSourceText,
  controllerClock,
  currentDeviceZone,
  lastHeardText,
  deviceZoneNote,
  signalQuality,
  uptimeText,
} from './controllerModel';
import { SetTimeSheet } from './SetTimeSheet';
import { TimeZoneSheet } from './TimeZoneSheet';
import { timeZoneLabel } from './timeZones';

/** Wi-Fi bars: up to four, the strong ones solid. The word under the name says the same. */
function SignalBars({ bars }: { bars: number }) {
  return (
    <span aria-hidden class="inline-flex items-end gap-0.5">
      {[1, 2, 3, 4].map((n) => (
        <span
          key={n}
          style={{ height: `${n * 4 + 2}px` }}
          class={`w-1 rounded-sm ${n <= bars ? 'bg-text' : 'bg-edge'}`}
        />
      ))}
    </span>
  );
}

/** Online, Connecting or Offline, always with an icon as well as the word. */
function StatusValue({ connection }: { connection: Connection }) {
  if (connection === Connection.Online) {
    return (
      <span class="inline-flex items-center gap-1 text-recycled">
        <Check size={16} aria-hidden /> Online
      </span>
    );
  }
  if (connection === Connection.Offline) {
    return (
      <span class="inline-flex items-center gap-1 text-error">
        <WifiOff size={16} aria-hidden /> Offline
      </span>
    );
  }
  return (
    <span class="inline-flex items-center gap-1 text-text-muted">
      <Loader size={16} aria-hidden /> Connecting
    </span>
  );
}

/** What the controller says about itself: connection, time, version. Only the time zone can change. */
export function ControllerPage() {
  const info = store.controllerInfo.data.value;
  const [choosingZone, setChoosingZone] = useState(false);
  const [settingTime, setSettingTime] = useState(false);
  const now = store.nowSec.value;
  const online = store.online.value;
  if (!info) return null;

  const quality = signalQuality(info.wifi.rssi);
  const clock = controllerClock(now, info.timeZone.posix);
  const source = store.clock.data.value?.source;
  const sourceText = source ? clockSourceText(source) : undefined;
  const note = deviceZoneNote(info.timeZone.posix, currentDeviceZone(now), now);

  return (
    <>
      <div class="md:landscape:grid md:landscape:grid-cols-2 md:landscape:items-start md:landscape:gap-x-6">
        <div>
          <SettingsSection label="Connection">
            <SettingsRow
              title="Status"
              subtitle={lastHeardText(now, store.lastHeardAt.value)}
              value={<StatusValue connection={store.connection.value} />}
            />
            <SettingsRow
              title="Wi-Fi"
              subtitle={quality.label}
              value={
                <span class="inline-flex items-center gap-2">
                  <SignalBars bars={quality.bars} />
                  {info.wifi.ssid}
                </span>
              }
            />
            <SettingsRow title="Address" value={info.ipAddress} />
          </SettingsSection>

          <SettingsSection label="Time">
            <SettingsRow title="Controller time" subtitle={clock.date} value={clock.time} />
            {sourceText ? (
              <SettingsRow
                title="Clock source"
                subtitle={sourceText.note}
                value={sourceText.value}
              />
            ) : null}
            {source !== undefined && source !== ClockSource.Network ? (
              <SettingsRow
                title="Set the time"
                subtitle="Manually set date and time until network time is available"
                onClick={() => setSettingTime(true)}
                disabled={!online}
              />
            ) : null}
            <SettingsRow
              title="Controller time zone"
              subtitle={timeZoneLabel(info.timeZone, now)}
              onClick={() => setChoosingZone(true)}
              disabled={!online}
            />
          </SettingsSection>
          {source === ClockSource.NotSet ? (
            <div class="-mt-3 mb-6">
              <Notice tone={NoticeTone.Warning}>
                The clock is not set, so schedules will not run until it is.
              </Notice>
            </div>
          ) : null}
          {note ? (
            <div class="-mt-3 mb-6">
              <Notice tone={NoticeTone.Warning}>{note}</Notice>
            </div>
          ) : null}
        </div>

        <SettingsSection label="About">
          <SettingsRow title="Firmware" value={info.firmwareVersion} />
          <SettingsRow title="ESPHome" value={info.esphomeVersion} />
          <SettingsRow title="Serial number" value={info.serial} />
          <SettingsRow title="Running for" value={uptimeText(info.uptimeSec)} />
          <SettingsRow title="Last restart" value={info.resetReason} />
          <SettingsRow title="Open source licences" href={settingsPath.licences} />
        </SettingsSection>
      </div>
      <SetTimeSheet open={settingTime} onClose={() => setSettingTime(false)} />
      <TimeZoneSheet open={choosingZone} onClose={() => setChoosingZone(false)} />
    </>
  );
}
