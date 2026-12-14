// SPDX-License-Identifier: MIT
import {
  RepeatType,
  type MonthDay,
  type Schedule,
  type ScheduleDraft,
  type SourceId,
  type Zone,
} from '@irrigation/api';
import { allowedSources } from '../dashboard/startModel';

/** What a new schedule starts as: nothing chosen yet but a time and the first source. */
export function newDraft(): ScheduleDraft {
  return {
    name: 'Untitled schedule',
    startTime: '06:00',
    repeat: { type: RepeatType.Weekly, days: new Array<boolean>(7).fill(false) },
    sourceId: 1,
    zones: [],
    zonesAtOnce: 1,
  };
}

/** The part of a schedule the editor changes. The controller owns the rest. */
export function toDraft(s: Schedule): ScheduleDraft {
  const draft: ScheduleDraft = {
    name: s.name,
    startTime: s.startTime,
    repeat: structuredClone(s.repeat),
    sourceId: s.sourceId,
    zones: structuredClone(s.zones),
    zonesAtOnce: s.zonesAtOnce,
    ...(s.enabled !== undefined ? { enabled: s.enabled } : {}),
    ...(s.season ? { season: structuredClone(s.season) } : {}),
    ...(s.pausedUntil ? { pausedUntil: s.pausedUntil } : {}),
  };
  return draft;
}

export const sameDraft = (a: ScheduleDraft, b: ScheduleDraft): boolean =>
  JSON.stringify(a) === JSON.stringify(b);

/** Repeating or once. A one-time schedule starts on today's date until another is chosen. */
export function setRepeatType(
  draft: ScheduleDraft,
  type: RepeatType,
  todayIso: string,
): ScheduleDraft {
  if (draft.repeat.type === type) return draft;
  return {
    ...draft,
    repeat:
      type === RepeatType.Once
        ? { type: RepeatType.Once, date: todayIso, bypass: false }
        : { type: RepeatType.Weekly, days: new Array<boolean>(7).fill(false) },
  };
}

/** Switch a weekday on or off. Monday is 0. */
export function toggleDay(draft: ScheduleDraft, day: number): ScheduleDraft {
  if (draft.repeat.type !== RepeatType.Weekly) return draft;
  const days = draft.repeat.days.map((on, i) => (i === day ? !on : on));
  return { ...draft, repeat: { type: RepeatType.Weekly, days } };
}

export function setOnceDate(draft: ScheduleDraft, date: string): ScheduleDraft {
  if (draft.repeat.type !== RepeatType.Once) return draft;
  return { ...draft, repeat: { ...draft.repeat, date } };
}

/** Whether a zone may use a source, as its "allowed water" says. */
export const zoneAllowedOn = (zone: Zone, sourceId: SourceId): boolean =>
  allowedSources(zone, true).includes(sourceId);

/** The zones of a draft that cannot use the source it has chosen. */
export function blockedZones(draft: ScheduleDraft, zones: Map<number, Zone>): Zone[] {
  return draft.zones.flatMap((step) => {
    const zone = zones.get(step.zoneId);
    return zone && !zoneAllowedOn(zone, draft.sourceId) ? [zone] : [];
  });
}

/**
 * A one-time run can use water a zone is not normally allowed, for that run only. It is the bypass,
 * and it is on exactly when a zone in the list needs it. A repeating schedule never has it.
 */
export function withBypass(draft: ScheduleDraft, zones: Map<number, Zone>): ScheduleDraft {
  if (draft.repeat.type !== RepeatType.Once) return draft;
  const bypass = blockedZones(draft, zones).length > 0;
  return draft.repeat.bypass === bypass ? draft : { ...draft, repeat: { ...draft.repeat, bypass } };
}

export function setSource(
  draft: ScheduleDraft,
  sourceId: SourceId,
  zones: Map<number, Zone>,
): ScheduleDraft {
  return withBypass({ ...draft, sourceId }, zones);
}

/** A zone's time when it is added, if nothing better is known: ten minutes. */
export const DEFAULT_ZONE_SEC = 600;

/**
 * Make the zones in the draft exactly `zoneIds`. Zones already there keep their place and time. New
 * ones go on the end with their usual time.
 */
export function setZones(
  draft: ScheduleDraft,
  zoneIds: number[],
  usualSec: (zoneId: number) => number | undefined,
  zones: Map<number, Zone>,
): ScheduleDraft {
  const keep = draft.zones.filter((z) => zoneIds.includes(z.zoneId));
  const added = zoneIds
    .filter((id) => !draft.zones.some((z) => z.zoneId === id))
    .map((zoneId) => ({ zoneId, durationSec: usualSec(zoneId) ?? DEFAULT_ZONE_SEC }));
  return withBypass(clampAtOnce({ ...draft, zones: [...keep, ...added] }, undefined), zones);
}

export function removeZone(
  draft: ScheduleDraft,
  zoneId: number,
  zones: Map<number, Zone>,
): ScheduleDraft {
  return withBypass({ ...draft, zones: draft.zones.filter((z) => z.zoneId !== zoneId) }, zones);
}

/** Move a zone to a new place in the list. */
export function moveZone(draft: ScheduleDraft, from: number, to: number): ScheduleDraft {
  if (from === to || from < 0 || to < 0 || from >= draft.zones.length || to >= draft.zones.length) {
    return draft;
  }
  const zones = draft.zones.slice();
  const [item] = zones.splice(from, 1);
  if (item) zones.splice(to, 0, item);
  return { ...draft, zones };
}

export function setDuration(
  draft: ScheduleDraft,
  zoneId: number,
  durationSec: number,
): ScheduleDraft {
  return {
    ...draft,
    zones: draft.zones.map((z) => (z.zoneId === zoneId ? { ...z, durationSec } : z)),
  };
}

/** Never more zones at once than there are zones, or than the controller allows. */
export function clampAtOnce(draft: ScheduleDraft, max: number | undefined): ScheduleDraft {
  const cap = Math.max(1, Math.min(max ?? Infinity, Math.max(1, draft.zones.length)));
  return draft.zonesAtOnce > cap ? { ...draft, zonesAtOnce: cap } : draft;
}

export function setAtOnce(draft: ScheduleDraft, n: number, max: number): ScheduleDraft {
  return { ...draft, zonesAtOnce: Math.max(1, Math.min(n, max)) };
}

export function setSeason(
  draft: ScheduleDraft,
  season: { start: MonthDay; end: MonthDay } | undefined,
): ScheduleDraft {
  const { season: _old, ...rest } = draft;
  void _old;
  return season ? { ...rest, season } : rest;
}

export function setPausedUntil(draft: ScheduleDraft, date: string | undefined): ScheduleDraft {
  const { pausedUntil: _old, ...rest } = draft;
  void _old;
  return date ? { ...rest, pausedUntil: date } : rest;
}

export function setEnabled(draft: ScheduleDraft, enabled: boolean): ScheduleDraft {
  return { ...draft, enabled };
}

/** The most zones a schedule can run at once: the number set in Settings. */
export const maxAtOnce = (settingsMax: number | undefined): number => Math.max(1, settingsMax ?? 1);
