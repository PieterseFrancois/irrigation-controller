// SPDX-License-Identifier: MIT
import { posixOffsetMin } from '@irrigation/api';

export type TimeZoneChoice = {
  /** The IANA name, which the controller stores and shows back. */
  name: string;
  /** The city the person looks for. */
  city: string;
  /** The POSIX rule the controller uses to keep the time and change the clocks. */
  posix: string;
};

/**
 * The time zones the person can choose from: the common cities of every offset and daylight
 * saving rule in use. The controller needs the POSIX rule, which a browser cannot produce, so the
 * rules are written out here. One city stands for every place that keeps the same time.
 */
export const TIME_ZONES: TimeZoneChoice[] = [
  { name: 'Africa/Johannesburg', city: 'Johannesburg', posix: 'SAST-2' },
  { name: 'Africa/Cairo', city: 'Cairo', posix: 'EET-2EEST,M4.5.5/0,M10.5.4/24' },
  { name: 'Africa/Lagos', city: 'Lagos', posix: 'WAT-1' },
  { name: 'Africa/Nairobi', city: 'Nairobi', posix: 'EAT-3' },
  { name: 'Africa/Casablanca', city: 'Casablanca', posix: '<+01>-1' },
  { name: 'Africa/Algiers', city: 'Algiers', posix: 'CET-1' },
  { name: 'Africa/Accra', city: 'Accra', posix: 'GMT0' },
  { name: 'Africa/Addis_Ababa', city: 'Addis Ababa', posix: 'EAT-3' },
  { name: 'Africa/Harare', city: 'Harare', posix: 'CAT-2' },
  { name: 'Africa/Windhoek', city: 'Windhoek', posix: 'CAT-2' },
  { name: 'Africa/Tunis', city: 'Tunis', posix: 'CET-1' },
  { name: 'Africa/Dakar', city: 'Dakar', posix: 'GMT0' },
  { name: 'Africa/Kinshasa', city: 'Kinshasa', posix: 'WAT-1' },
  { name: 'Africa/Maputo', city: 'Maputo', posix: 'CAT-2' },
  { name: 'Africa/Luanda', city: 'Luanda', posix: 'WAT-1' },
  { name: 'Africa/Dar_es_Salaam', city: 'Dar es Salaam', posix: 'EAT-3' },
  { name: 'Africa/Khartoum', city: 'Khartoum', posix: 'CAT-2' },
  { name: 'Africa/Tripoli', city: 'Tripoli', posix: 'EET-2' },
  { name: 'Africa/Lusaka', city: 'Lusaka', posix: 'CAT-2' },
  { name: 'Africa/Gaborone', city: 'Gaborone', posix: 'CAT-2' },
  { name: 'Europe/London', city: 'London', posix: 'GMT0BST,M3.5.0/1,M10.5.0' },
  { name: 'Europe/Dublin', city: 'Dublin', posix: 'GMT0IST,M3.5.0/1,M10.5.0' },
  { name: 'Europe/Lisbon', city: 'Lisbon', posix: 'WET0WEST,M3.5.0/1,M10.5.0/2' },
  { name: 'Europe/Madrid', city: 'Madrid', posix: 'CET-1CEST,M3.5.0,M10.5.0/3' },
  { name: 'Europe/Paris', city: 'Paris', posix: 'CET-1CEST,M3.5.0,M10.5.0/3' },
  { name: 'Europe/Berlin', city: 'Berlin', posix: 'CET-1CEST,M3.5.0,M10.5.0/3' },
  { name: 'Europe/Rome', city: 'Rome', posix: 'CET-1CEST,M3.5.0,M10.5.0/3' },
  { name: 'Europe/Amsterdam', city: 'Amsterdam', posix: 'CET-1CEST,M3.5.0,M10.5.0/3' },
  { name: 'Europe/Brussels', city: 'Brussels', posix: 'CET-1CEST,M3.5.0,M10.5.0/3' },
  { name: 'Europe/Vienna', city: 'Vienna', posix: 'CET-1CEST,M3.5.0,M10.5.0/3' },
  { name: 'Europe/Zurich', city: 'Zurich', posix: 'CET-1CEST,M3.5.0,M10.5.0/3' },
  { name: 'Europe/Stockholm', city: 'Stockholm', posix: 'CET-1CEST,M3.5.0,M10.5.0/3' },
  { name: 'Europe/Oslo', city: 'Oslo', posix: 'CET-1CEST,M3.5.0,M10.5.0/3' },
  { name: 'Europe/Copenhagen', city: 'Copenhagen', posix: 'CET-1CEST,M3.5.0,M10.5.0/3' },
  { name: 'Europe/Prague', city: 'Prague', posix: 'CET-1CEST,M3.5.0,M10.5.0/3' },
  { name: 'Europe/Warsaw', city: 'Warsaw', posix: 'CET-1CEST,M3.5.0,M10.5.0/3' },
  { name: 'Europe/Budapest', city: 'Budapest', posix: 'CET-1CEST,M3.5.0,M10.5.0/3' },
  { name: 'Europe/Belgrade', city: 'Belgrade', posix: 'CET-1CEST,M3.5.0,M10.5.0/3' },
  { name: 'Europe/Athens', city: 'Athens', posix: 'EET-2EEST,M3.5.0/3,M10.5.0/4' },
  { name: 'Europe/Helsinki', city: 'Helsinki', posix: 'EET-2EEST,M3.5.0/3,M10.5.0/4' },
  { name: 'Europe/Kyiv', city: 'Kyiv', posix: 'EET-2EEST,M3.5.0/3,M10.5.0/4' },
  { name: 'Europe/Bucharest', city: 'Bucharest', posix: 'EET-2EEST,M3.5.0/3,M10.5.0/4' },
  { name: 'Europe/Sofia', city: 'Sofia', posix: 'EET-2EEST,M3.5.0/3,M10.5.0/4' },
  { name: 'Europe/Riga', city: 'Riga', posix: 'EET-2EEST,M3.5.0/3,M10.5.0/4' },
  { name: 'Europe/Vilnius', city: 'Vilnius', posix: 'EET-2EEST,M3.5.0/3,M10.5.0/4' },
  { name: 'Europe/Tallinn', city: 'Tallinn', posix: 'EET-2EEST,M3.5.0/3,M10.5.0/4' },
  { name: 'Europe/Istanbul', city: 'Istanbul', posix: '<+03>-3' },
  { name: 'Europe/Moscow', city: 'Moscow', posix: 'MSK-3' },
  { name: 'Europe/Minsk', city: 'Minsk', posix: '<+03>-3' },
  { name: 'Atlantic/Reykjavik', city: 'Reykjavik', posix: 'GMT0' },
  { name: 'Atlantic/Azores', city: 'Azores', posix: '<-01>1<+00>,M3.5.0/0,M10.5.0/1' },
  { name: 'Atlantic/Cape_Verde', city: 'Cape Verde', posix: '<-01>1' },
  { name: 'America/New_York', city: 'New York', posix: 'EST5EDT,M3.2.0,M11.1.0' },
  { name: 'America/Chicago', city: 'Chicago', posix: 'CST6CDT,M3.2.0,M11.1.0' },
  { name: 'America/Denver', city: 'Denver', posix: 'MST7MDT,M3.2.0,M11.1.0' },
  { name: 'America/Phoenix', city: 'Phoenix', posix: 'MST7' },
  { name: 'America/Los_Angeles', city: 'Los Angeles', posix: 'PST8PDT,M3.2.0,M11.1.0' },
  { name: 'America/Anchorage', city: 'Anchorage', posix: 'AKST9AKDT,M3.2.0,M11.1.0' },
  { name: 'America/Toronto', city: 'Toronto', posix: 'EST5EDT,M3.2.0,M11.1.0' },
  { name: 'America/Vancouver', city: 'Vancouver', posix: 'PST8PDT,M3.2.0,M11.1.0' },
  { name: 'America/Edmonton', city: 'Edmonton', posix: 'MST7MDT,M3.2.0,M11.1.0' },
  { name: 'America/Winnipeg', city: 'Winnipeg', posix: 'CST6CDT,M3.2.0,M11.1.0' },
  { name: 'America/Halifax', city: 'Halifax', posix: 'AST4ADT,M3.2.0,M11.1.0' },
  { name: 'America/St_Johns', city: "St John's", posix: 'NST3:30NDT,M3.2.0,M11.1.0' },
  { name: 'America/Mexico_City', city: 'Mexico City', posix: 'CST6' },
  { name: 'America/Guatemala', city: 'Guatemala City', posix: 'CST6' },
  { name: 'America/Costa_Rica', city: 'San Jose', posix: 'CST6' },
  { name: 'America/Panama', city: 'Panama', posix: 'EST5' },
  { name: 'America/Jamaica', city: 'Kingston', posix: 'EST5' },
  { name: 'America/Havana', city: 'Havana', posix: 'CST5CDT,M3.2.0/0,M11.1.0/1' },
  { name: 'America/Puerto_Rico', city: 'San Juan', posix: 'AST4' },
  { name: 'America/Bogota', city: 'Bogota', posix: '<-05>5' },
  { name: 'America/Lima', city: 'Lima', posix: '<-05>5' },
  { name: 'America/Caracas', city: 'Caracas', posix: '<-04>4' },
  { name: 'America/La_Paz', city: 'La Paz', posix: '<-04>4' },
  { name: 'America/Santiago', city: 'Santiago', posix: '<-04>4<-03>,M9.1.6/24,M4.1.6/24' },
  { name: 'America/Argentina/Buenos_Aires', city: 'Buenos Aires', posix: '<-03>3' },
  { name: 'America/Sao_Paulo', city: 'Sao Paulo', posix: '<-03>3' },
  { name: 'America/Montevideo', city: 'Montevideo', posix: '<-03>3' },
  { name: 'Asia/Dubai', city: 'Dubai', posix: '<+04>-4' },
  { name: 'Asia/Muscat', city: 'Muscat', posix: '<+04>-4' },
  { name: 'Asia/Riyadh', city: 'Riyadh', posix: '<+03>-3' },
  { name: 'Asia/Kuwait', city: 'Kuwait', posix: '<+03>-3' },
  { name: 'Asia/Qatar', city: 'Doha', posix: '<+03>-3' },
  { name: 'Asia/Baghdad', city: 'Baghdad', posix: '<+03>-3' },
  { name: 'Asia/Amman', city: 'Amman', posix: '<+03>-3' },
  { name: 'Asia/Tehran', city: 'Tehran', posix: '<+0330>-3:30' },
  { name: 'Asia/Jerusalem', city: 'Jerusalem', posix: 'IST-2IDT,M3.4.4/26,M10.5.0' },
  { name: 'Asia/Beirut', city: 'Beirut', posix: 'EET-2EEST,M3.5.0/0,M10.5.0/0' },
  { name: 'Asia/Baku', city: 'Baku', posix: '<+04>-4' },
  { name: 'Asia/Tbilisi', city: 'Tbilisi', posix: '<+04>-4' },
  { name: 'Asia/Yerevan', city: 'Yerevan', posix: '<+04>-4' },
  { name: 'Asia/Kabul', city: 'Kabul', posix: '<+0430>-4:30' },
  { name: 'Asia/Karachi', city: 'Karachi', posix: 'PKT-5' },
  { name: 'Asia/Tashkent', city: 'Tashkent', posix: '<+05>-5' },
  { name: 'Asia/Almaty', city: 'Almaty', posix: '<+05>-5' },
  { name: 'Asia/Yekaterinburg', city: 'Yekaterinburg', posix: '<+05>-5' },
  { name: 'Asia/Kolkata', city: 'Kolkata', posix: 'IST-5:30' },
  { name: 'Asia/Colombo', city: 'Colombo', posix: '<+0530>-5:30' },
  { name: 'Asia/Kathmandu', city: 'Kathmandu', posix: '<+0545>-5:45' },
  { name: 'Asia/Dhaka', city: 'Dhaka', posix: '<+06>-6' },
  { name: 'Asia/Yangon', city: 'Yangon', posix: '<+0630>-6:30' },
  { name: 'Asia/Bangkok', city: 'Bangkok', posix: '<+07>-7' },
  { name: 'Asia/Jakarta', city: 'Jakarta', posix: 'WIB-7' },
  { name: 'Asia/Ho_Chi_Minh', city: 'Ho Chi Minh City', posix: '<+07>-7' },
  { name: 'Asia/Novosibirsk', city: 'Novosibirsk', posix: '<+07>-7' },
  { name: 'Asia/Singapore', city: 'Singapore', posix: '<+08>-8' },
  { name: 'Asia/Kuala_Lumpur', city: 'Kuala Lumpur', posix: '<+08>-8' },
  { name: 'Asia/Hong_Kong', city: 'Hong Kong', posix: 'HKT-8' },
  { name: 'Asia/Shanghai', city: 'Shanghai', posix: 'CST-8' },
  { name: 'Asia/Taipei', city: 'Taipei', posix: 'CST-8' },
  { name: 'Asia/Manila', city: 'Manila', posix: 'PST-8' },
  { name: 'Asia/Ulaanbaatar', city: 'Ulaanbaatar', posix: '<+08>-8' },
  { name: 'Asia/Seoul', city: 'Seoul', posix: 'KST-9' },
  { name: 'Asia/Tokyo', city: 'Tokyo', posix: 'JST-9' },
  { name: 'Asia/Vladivostok', city: 'Vladivostok', posix: '<+10>-10' },
  { name: 'Indian/Mauritius', city: 'Mauritius', posix: '<+04>-4' },
  { name: 'Indian/Maldives', city: 'Maldives', posix: '<+05>-5' },
  { name: 'Indian/Reunion', city: 'Reunion', posix: '<+04>-4' },
  { name: 'Indian/Mahe', city: 'Seychelles', posix: '<+04>-4' },
  { name: 'Australia/Sydney', city: 'Sydney', posix: 'AEST-10AEDT,M10.1.0,M4.1.0/3' },
  { name: 'Australia/Melbourne', city: 'Melbourne', posix: 'AEST-10AEDT,M10.1.0,M4.1.0/3' },
  { name: 'Australia/Hobart', city: 'Hobart', posix: 'AEST-10AEDT,M10.1.0,M4.1.0/3' },
  { name: 'Australia/Brisbane', city: 'Brisbane', posix: 'AEST-10' },
  { name: 'Australia/Adelaide', city: 'Adelaide', posix: 'ACST-9:30ACDT,M10.1.0,M4.1.0/3' },
  { name: 'Australia/Darwin', city: 'Darwin', posix: 'ACST-9:30' },
  { name: 'Australia/Perth', city: 'Perth', posix: 'AWST-8' },
  { name: 'Pacific/Auckland', city: 'Auckland', posix: 'NZST-12NZDT,M9.5.0,M4.1.0/3' },
  { name: 'Pacific/Fiji', city: 'Fiji', posix: '<+12>-12' },
  { name: 'Pacific/Port_Moresby', city: 'Port Moresby', posix: '<+10>-10' },
  { name: 'Pacific/Guam', city: 'Guam', posix: 'ChST-10' },
  { name: 'Pacific/Noumea', city: 'Noumea', posix: '<+11>-11' },
  { name: 'Pacific/Tongatapu', city: 'Tongatapu', posix: '<+13>-13' },
  { name: 'Pacific/Apia', city: 'Apia', posix: '<+13>-13' },
  { name: 'Pacific/Pago_Pago', city: 'Pago Pago', posix: 'SST11' },
  { name: 'Pacific/Honolulu', city: 'Honolulu', posix: 'HST10' },
  { name: 'Etc/UTC', city: 'UTC', posix: 'UTC0' },
];

/** "UTC+2", "UTC+5:30", "UTC-3" or "UTC". */
export function utcLabel(offsetMin: number): string {
  if (offsetMin === 0) return 'UTC';
  const sign = offsetMin < 0 ? '-' : '+';
  const abs = Math.abs(offsetMin);
  const minutes = abs % 60;
  return `UTC${sign}${Math.floor(abs / 60)}${minutes ? `:${String(minutes).padStart(2, '0')}` : ''}`;
}

/** The zone the controller is set to, found by its name. A name that is not in the list is shown as it is. */
export function findTimeZone(name: string): TimeZoneChoice | undefined {
  return TIME_ZONES.find((z) => z.name === name);
}

/** "Johannesburg, UTC+2" for a zone, using the offset at this moment so daylight saving shows. */
export function timeZoneLabel(zone: { name: string; posix: string }, nowSec: number): string {
  const city = findTimeZone(zone.name)?.city ?? zone.name.split('/').pop()!.replaceAll('_', ' ');
  return `${city}, ${utcLabel(posixOffsetMin(zone.posix, nowSec))}`;
}

/** How far ahead of UTC a typed offset is, in minutes: "UTC+2", "+5:30", "-3", "gmt" or "utc". */
function typedOffsetMin(text: string): number | undefined {
  const match = /^(?:(?:utc|gmt)\s*)?([+-])?\s*(\d{1,2})?(?::?(\d{2}))?$/i.exec(text.trim());
  if (!match) return undefined;
  const [, sign, hours, minutes] = match;
  const typedPrefix = /^(utc|gmt)/i.test(text.trim());
  if (hours === undefined) return typedPrefix ? 0 : undefined;
  const total = Number(hours) * 60 + Number(minutes ?? 0);
  return sign === '-' ? -total : total;
}

/** Zones from the west to the east of UTC, and by city within the same offset. */
function byOffset(nowSec: number): (a: TimeZoneChoice, b: TimeZoneChoice) => number {
  return (a, b) =>
    posixOffsetMin(a.posix, nowSec) - posixOffsetMin(b.posix, nowSec) ||
    a.city.localeCompare(b.city);
}

/**
 * The zones that match what was typed, in order of their offset from UTC, west to east. The text
 * can be a city, part of the IANA name, or an offset such as "UTC+2" or "+5:30". Cities that start
 * with the text come before ones that only contain it. Empty text lists every zone.
 */
export function searchTimeZones(text: string, nowSec: number): TimeZoneChoice[] {
  const q = text.trim().toLowerCase();
  const sorted = [...TIME_ZONES].sort(byOffset(nowSec));
  if (!q) return sorted;
  const offset = typedOffsetMin(q);
  const atOffset =
    offset === undefined ? [] : sorted.filter((z) => posixOffsetMin(z.posix, nowSec) === offset);
  const starts = sorted.filter((z) => !atOffset.includes(z) && z.city.toLowerCase().startsWith(q));
  const contains = sorted.filter(
    (z) =>
      !atOffset.includes(z) &&
      !starts.includes(z) &&
      (z.city.toLowerCase().includes(q) || z.name.toLowerCase().replaceAll('_', ' ').includes(q)),
  );
  return [...atOffset, ...starts, ...contains];
}
