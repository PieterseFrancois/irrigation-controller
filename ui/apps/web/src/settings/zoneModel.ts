// SPDX-License-Identifier: MIT
import {
  AllowedWater,
  NameInvalidReason,
  checkName,
  type Schedule,
  type SiteMap,
  type Source,
  type Zone,
} from '@irrigation/api';

/** Why a name is not allowed, in words for the person. Undefined when it is fine. */
export function nameProblem(raw: string, maxLength: number): string | undefined {
  const check = checkName(raw, maxLength);
  if (check.ok) return undefined;
  switch (check.reason) {
    case NameInvalidReason.Empty:
      return 'Give it a name.';
    case NameInvalidReason.TooLong:
      return `Use at most ${maxLength} characters.`;
    case NameInvalidReason.InvalidCharacter:
      return "Use letters, numbers, spaces and these only: ' - & . ( ) /";
  }
}

export type AllowedWaterOption = { value: AllowedWater; label: string };

/** The three choices, in the user's own names for the two sources. */
export function allowedWaterOptions(first: Source, second: Source): AllowedWaterOption[] {
  return [
    { value: AllowedWater.Either, label: 'Either' },
    { value: AllowedWater.FirstSourceOnly, label: `${first.name} only` },
    { value: AllowedWater.SecondSourceOnly, label: `${second.name} only` },
  ];
}

/** One line under the choices saying what the choice means. */
export function allowedWaterHelp(value: AllowedWater, first: Source, second: Source): string {
  switch (value) {
    case AllowedWater.Either:
      return `This zone can use ${first.name} or ${second.name}, whichever the schedule picks.`;
    case AllowedWater.FirstSourceOnly:
      return `This zone can only use ${first.name}.`;
    case AllowedWater.SecondSourceOnly:
      return `This zone can only use ${second.name}.`;
  }
}

/** The schedules a zone is in, and how many would be left with no zones if it went. */
export function scheduleImpact(
  zone: Zone,
  schedules: Schedule[],
): { inSchedules: number; leftEmpty: number } {
  const using = schedules.filter((s) => s.zones.some((z) => z.zoneId === zone.id));
  return {
    inSchedules: using.length,
    leftEmpty: using.filter((s) => s.zones.every((z) => z.zoneId === zone.id)).length,
  };
}

/**
 * What removing a zone will do, as a plain paragraph: its output is freed, it leaves the schedules
 * it is in (and any left with no zones are switched off) and it leaves the map.
 */
export function removeZoneText(
  zone: Zone,
  schedules: Schedule[],
  map: SiteMap | undefined,
): string {
  const { inSchedules, leftEmpty } = scheduleImpact(zone, schedules);
  const onMap = map?.layout.zones.some((p) => p.zoneId === zone.id) ?? false;
  const leaves: string[] = [];
  if (inSchedules > 0) {
    leaves.push(`out of ${inSchedules} ${inSchedules === 1 ? 'schedule' : 'schedules'}`);
  }
  if (onMap) leaves.push('off the map');
  const parts = [`Output ${zone.output} becomes free to use again.`];
  if (leaves.length > 0) parts.push(`The zone is taken ${leaves.join(' and ')}.`);
  if (leftEmpty > 0) {
    parts.push(
      leftEmpty === 1
        ? 'A schedule left with no zones is switched off.'
        : 'Schedules left with no zones are switched off.',
    );
  }
  return parts.join(' ');
}
