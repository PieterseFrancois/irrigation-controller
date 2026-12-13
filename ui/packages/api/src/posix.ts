// SPDX-License-Identifier: MIT
/*
 * Reads a POSIX time zone rule, the form the controller stores, such as "SAST-2" or
 * "GMT0BST,M3.5.0/1,M10.5.0", and says how far that zone is ahead of UTC at a given moment.
 * It handles the rules in common use: a standard offset, and an optional daylight saving offset
 * with start and end days written as Mm.w.d[/time]. A rule it cannot read counts as UTC.
 */

type Transition = {
  month: number;
  /** 1 to 5, where 5 means the last such day of the month. */
  week: number;
  /** 0 is Sunday. */
  day: number;
  /** Seconds after local midnight. */
  timeSec: number;
};

type Zone = {
  /** Minutes ahead of UTC in standard time. */
  stdOffsetMin: number;
  dst?: { offsetMin: number; start: Transition; end: Transition };
};

class Scanner {
  pos = 0;
  constructor(readonly text: string) {}
  get done(): boolean {
    return this.pos >= this.text.length;
  }
  peek(): string {
    return this.text.charAt(this.pos);
  }
  /** A zone abbreviation: letters, or text in angle brackets. */
  name(): boolean {
    if (this.peek() === '<') {
      const close = this.text.indexOf('>', this.pos);
      if (close < 0) return false;
      this.pos = close + 1;
      return true;
    }
    const start = this.pos;
    while (/[A-Za-z]/.test(this.peek())) this.pos++;
    return this.pos - start >= 3;
  }
  /** [+-]hh[:mm[:ss]] as seconds, with the sign as written. */
  clock(): number | undefined {
    let sign = 1;
    if (this.peek() === '+' || this.peek() === '-') {
      sign = this.peek() === '-' ? -1 : 1;
      this.pos++;
    }
    const match = /^(\d{1,3})(?::(\d{1,2}))?(?::(\d{1,2}))?/.exec(this.text.slice(this.pos));
    if (!match) return undefined;
    this.pos += match[0].length;
    return sign * (Number(match[1]) * 3600 + Number(match[2] ?? 0) * 60 + Number(match[3] ?? 0));
  }
  transition(): Transition | undefined {
    const match = /^M(\d{1,2})\.(\d)\.(\d)/.exec(this.text.slice(this.pos));
    if (!match) return undefined;
    this.pos += match[0].length;
    let timeSec = 2 * 3600;
    if (this.peek() === '/') {
      this.pos++;
      const time = this.clock();
      if (time === undefined) return undefined;
      timeSec = time;
    }
    return { month: Number(match[1]), week: Number(match[2]), day: Number(match[3]), timeSec };
  }
}

function parse(posix: string): Zone | undefined {
  const s = new Scanner(posix.trim());
  if (!s.name()) return undefined;
  const std = s.clock();
  if (std === undefined) return undefined;
  // POSIX counts hours west of UTC, so the sign is turned round.
  const zone: Zone = { stdOffsetMin: 0 - std / 60 };
  if (s.done) return zone;
  if (!s.name()) return undefined;
  let dstOffsetMin = zone.stdOffsetMin + 60;
  if (s.peek() !== ',' && !s.done) {
    const dst = s.clock();
    if (dst === undefined) return undefined;
    dstOffsetMin = 0 - dst / 60;
  }
  if (s.peek() !== ',') return zone;
  s.pos++;
  const start = s.transition();
  if (!start || s.peek() !== ',') return zone;
  s.pos++;
  const end = s.transition();
  if (!end) return zone;
  zone.dst = { offsetMin: dstOffsetMin, start, end };
  return zone;
}

/** Is this a time zone rule that can be read? */
export function isPosixRule(posix: string): boolean {
  return parse(posix) !== undefined;
}

/** The local clock reading, as seconds since 1970 as if it were UTC, of a transition in a year. */
function transitionLocalSec(year: number, t: Transition): number {
  const first = new Date(Date.UTC(year, t.month - 1, 1));
  const firstOfDay = 1 + ((t.day - first.getUTCDay() + 7) % 7);
  const daysInMonth = new Date(Date.UTC(year, t.month, 0)).getUTCDate();
  let day = firstOfDay + (t.week - 1) * 7;
  while (day > daysInMonth) day -= 7;
  return Date.UTC(year, t.month - 1, day) / 1000 + t.timeSec;
}

/** Minutes the zone is ahead of UTC at this moment, counting daylight saving where it applies. */
export function posixOffsetMin(posix: string, utcSec: number): number {
  const zone = parse(posix);
  if (!zone) return 0;
  const { dst } = zone;
  if (!dst) return zone.stdOffsetMin;
  const year = new Date((utcSec + zone.stdOffsetMin * 60) * 1000).getUTCFullYear();
  // Daylight saving starts at the standard clock and ends at the daylight clock.
  const startUtc = transitionLocalSec(year, dst.start) - zone.stdOffsetMin * 60;
  const endUtc = transitionLocalSec(year, dst.end) - dst.offsetMin * 60;
  const inDst =
    startUtc <= endUtc
      ? utcSec >= startUtc && utcSec < endUtc
      : utcSec >= startUtc || utcSec < endUtc;
  return inDst ? dst.offsetMin : zone.stdOffsetMin;
}
