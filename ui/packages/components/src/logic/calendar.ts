// SPDX-License-Identifier: MIT
/*
 * Calendar arithmetic for the date picker. Dates are "YYYY-MM-DD" text and are never turned into
 * local times, so a date means the same day whatever time zone the screen is in.
 */

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const two = (n: number): string => String(n).padStart(2, '0');

export function isoDate(year: number, month: number, day: number): string {
  return `${String(year).padStart(4, '0')}-${two(month)}-${two(day)}`;
}

/** Year, month (1 to 12) and day of a "YYYY-MM-DD" date. Undefined when it is not a real date. */
export function parseIso(iso: string): { year: number; month: number; day: number } | undefined {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return undefined;
  const [year, month, day] = [Number(m[1]), Number(m[2]), Number(m[3])] as [number, number, number];
  const check = new Date(Date.UTC(year, month - 1, day));
  if (check.getUTCFullYear() !== year || check.getUTCMonth() !== month - 1) return undefined;
  if (check.getUTCDate() !== day) return undefined;
  return { year, month, day };
}

/** 0 is Monday, because the week in the design starts on Monday. */
function weekdayMonFirst(year: number, month: number, day: number): number {
  return (new Date(Date.UTC(year, month - 1, day)).getUTCDay() + 6) % 7;
}

export function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export type DayCell = { iso: string; day: number };

/** The weeks of a month, Monday first. A cell is empty where the week belongs to another month. */
export function monthGrid(year: number, month: number): (DayCell | undefined)[][] {
  const lead = weekdayMonFirst(year, month, 1);
  const count = daysInMonth(year, month);
  const cells: (DayCell | undefined)[] = [];
  for (let i = 0; i < lead; i++) cells.push(undefined);
  for (let day = 1; day <= count; day++) cells.push({ iso: isoDate(year, month, day), day });
  while (cells.length % 7 !== 0) cells.push(undefined);
  const weeks: (DayCell | undefined)[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}

/** The month n months on, from a year and month. Negative n goes back. */
export function addMonths(year: number, month: number, n: number): { year: number; month: number } {
  const index = year * 12 + (month - 1) + n;
  return { year: Math.floor(index / 12), month: (index % 12) + 1 };
}

export function monthName(month: number): string {
  return MONTHS[month - 1] ?? '';
}

export function monthShortName(month: number): string {
  return monthName(month).slice(0, 3);
}

/** "December 2026". */
export function monthLabel(year: number, month: number): string {
  return `${monthName(month)} ${year}`;
}

/** "Saturday 12 December". */
export function longDateLabel(iso: string): string {
  const d = parseIso(iso);
  if (!d) return '';
  return `${WEEKDAYS[(weekdayMonFirst(d.year, d.month, d.day) + 1) % 7]} ${d.day} ${monthName(d.month)}`;
}

/** "Saturday 12 Dec". */
export function shortDateLabel(iso: string): string {
  const d = parseIso(iso);
  if (!d) return '';
  return `${WEEKDAYS[(weekdayMonFirst(d.year, d.month, d.day) + 1) % 7]} ${d.day} ${monthShortName(d.month)}`;
}

/** "Saturday 12 December 2026". */
export function fullDateLabel(iso: string): string {
  const d = parseIso(iso);
  return d ? `${longDateLabel(iso)} ${d.year}` : '';
}
