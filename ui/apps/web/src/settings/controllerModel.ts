// SPDX-License-Identifier: MIT
import { ClockSource, posixOffsetMin } from '@irrigation/api';

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const two = (n: number): string => String(n).padStart(2, '0');

/** The controller's own clock: "14:32" and "Tue 8 Dec", in the zone it is set to. */
export function controllerClock(nowSec: number, posix: string): { time: string; date: string } {
  const local = new Date((nowSec + posixOffsetMin(posix, nowSec) * 60) * 1000);
  return {
    time: `${two(local.getUTCHours())}:${two(local.getUTCMinutes())}`,
    date: `${DAYS[local.getUTCDay()]} ${local.getUTCDate()} ${MONTHS[local.getUTCMonth()]}`,
  };
}

/** "Last heard 12 seconds ago". Counts from the moment the controller was last heard from. */
export function lastHeardText(nowSec: number, heardAt: number | undefined): string {
  if (heardAt === undefined) return 'Not heard from yet';
  const sec = Math.max(0, nowSec - heardAt);
  if (sec < 5) return 'Last heard just now';
  if (sec < 60) return `Last heard ${sec} seconds ago`;
  const min = Math.floor(sec / 60);
  if (min < 60) return `Last heard ${min} ${min === 1 ? 'minute' : 'minutes'} ago`;
  const hours = Math.floor(min / 60);
  return `Last heard ${hours} ${hours === 1 ? 'hour' : 'hours'} ago`;
}

export type SignalQuality = {
  /** 1 to 4 bars. */
  bars: 1 | 2 | 3 | 4;
  label: string;
};

/** Wi-Fi signal in words and bars, from the strength in dBm. */
export function signalQuality(rssi: number): SignalQuality {
  if (rssi >= -50) return { bars: 4, label: 'Excellent signal' };
  if (rssi >= -60) return { bars: 3, label: 'Good signal' };
  if (rssi >= -70) return { bars: 2, label: 'Fair signal' };
  return { bars: 1, label: 'Weak signal' };
}

/** "3 days 4 hours", "5 hours 12 min", "12 min", or "Under a minute". */
export function uptimeText(totalSec: number): string {
  const min = Math.floor(totalSec / 60);
  if (min < 1) return 'Under a minute';
  const days = Math.floor(min / 1440);
  const hours = Math.floor((min % 1440) / 60);
  if (days > 0)
    return `${days} ${days === 1 ? 'day' : 'days'} ${hours} ${hours === 1 ? 'hour' : 'hours'}`;
  if (hours > 0) return `${hours} ${hours === 1 ? 'hour' : 'hours'} ${min % 60} min`;
  return `${min} min`;
}

export type DeviceZone = { name: string; offsetMin: number };

/** The zone this device is set to, now. */
export function currentDeviceZone(nowSec: number): DeviceZone {
  return {
    name: Intl.DateTimeFormat().resolvedOptions().timeZone,
    offsetMin: -new Date(nowSec * 1000).getTimezoneOffset(),
  };
}

function gapWords(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  const h = hours > 0 ? `${hours} ${hours === 1 ? 'hour' : 'hours'}` : '';
  const m = rest > 0 ? `${rest} ${rest === 1 ? 'minute' : 'minutes'}` : '';
  return [h, m].filter(Boolean).join(' ');
}

/**
 * A note for when the device keeps a different time from the controller, so the person is not
 * confused by schedule times. Nothing when they agree.
 */
export function deviceZoneNote(
  controllerPosix: string,
  device: DeviceZone,
  nowSec: number,
): string | undefined {
  const diff = device.offsetMin - posixOffsetMin(controllerPosix, nowSec);
  if (diff === 0) return undefined;
  const place = device.name.split('/').pop()!.replaceAll('_', ' ');
  return `Your device is on ${place} time, ${gapWords(Math.abs(diff))} ${
    diff > 0 ? 'ahead' : 'behind'
  }. Schedule times are always the controller time shown here.`;
}

/** The date and time as an input shows them, "2026-12-13" and "14:32", on the controller's clock. */
export function clockFields(nowSec: number, posix: string): { date: string; time: string } {
  const local = new Date((nowSec + posixOffsetMin(posix, nowSec) * 60) * 1000);
  return {
    date: `${local.getUTCFullYear()}-${two(local.getUTCMonth() + 1)}-${two(local.getUTCDate())}`,
    time: `${two(local.getUTCHours())}:${two(local.getUTCMinutes())}`,
  };
}

/**
 * The moment, in Unix seconds, for a date and time typed as the controller's own clock reads.
 * Undefined when either is missing or not a real date.
 */
export function momentFromFields(date: string, time: string, posix: string): number | undefined {
  const d = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  const t = /^(\d{2}):(\d{2})$/.exec(time);
  if (!d || !t) return undefined;
  const [y, mo, day, h, mi] = [d[1], d[2], d[3], t[1], t[2]].map(Number) as [
    number,
    number,
    number,
    number,
    number,
  ];
  const check = new Date(Date.UTC(y, mo - 1, day, h, mi));
  if (check.getUTCMonth() !== mo - 1 || check.getUTCDate() !== day || h > 23 || mi > 59) {
    return undefined;
  }
  const local = check.getTime() / 1000;
  // Take the offset at the guessed moment, then again at the moment that gives, for daylight saving.
  const guess = local - posixOffsetMin(posix, local) * 60;
  return local - posixOffsetMin(posix, guess) * 60;
}

/** Where the clock gets its time from, in words, and what that means for the person. */
export function clockSourceText(source: ClockSource): { value: string; note: string } {
  switch (source) {
    case ClockSource.Network:
      return { value: 'Network time', note: 'Set automatically from the network' };
    case ClockSource.Rtc:
      return { value: 'Backup clock', note: 'No network time. Using the battery backed clock' };
    case ClockSource.Manual:
      return { value: 'Set by hand', note: 'Not corrected by the network' };
    case ClockSource.NotSet:
      return { value: 'Not set', note: 'Schedules wait until the time is set' };
  }
}
