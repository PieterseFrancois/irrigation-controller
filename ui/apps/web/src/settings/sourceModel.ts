// SPDX-License-Identifier: MIT
import {
  AllowedWater,
  SourceSwitching,
  type Schedule,
  type Source,
  type SourceId,
  type Zone,
} from '@irrigation/api';

export type SourceColour = { name: string; value: string };

/**
 * The colours a source can have. The first two are the colours the design uses for its two example
 * sources. Each has a name, so a colour is never the only way to tell one from another.
 */
export const SOURCE_COLOURS: SourceColour[] = [
  { name: 'Blue', value: '#9dd3ff' },
  { name: 'Lime', value: '#d4f26b' },
  { name: 'Mint', value: '#7fe0c3' },
  { name: 'Lilac', value: '#b9a6f5' },
  { name: 'Pink', value: '#f5a3c8' },
  { name: 'Sand', value: '#ecd4a0' },
];

/** The words for a source's place: "First source" or "Second source". */
export function sourceOrdinal(id: SourceId): string {
  return id === 1 ? 'First source' : 'Second source';
}

/** How a source is switched, in one line: "Automatic, output 31" or "Manual, no output". */
export function sourceWiringLabel(source: Source): string {
  return source.switching === SourceSwitching.Automatic && source.output !== undefined
    ? `Automatic, output ${source.output}`
    : 'Manual, no output';
}

/** The other source, if it has already taken this icon. The two cannot share one. */
export function iconTakenBy(sources: Source[], self: SourceId, icon: string): Source | undefined {
  return sources.find((s) => s.id !== self && s.icon === icon);
}

/** The other source, if it has already taken this colour. The two cannot share one. */
export function colourTakenBy(
  sources: Source[],
  self: SourceId,
  colour: string,
): Source | undefined {
  return sources.find((s) => s.id !== self && s.colour.toLowerCase() === colour.toLowerCase());
}

export type DualOffImpact = {
  /** Zones that can use the second source only. */
  zones: number;
  /** Schedules that run on the second source. */
  schedules: number;
};

/** What would change if the second source were turned off. */
export function dualOffImpact(zones: Zone[], schedules: Schedule[]): DualOffImpact {
  return {
    zones: zones.filter((z) => z.allowedWater === AllowedWater.SecondSourceOnly).length,
    schedules: schedules.filter((s) => s.sourceId === 2).length,
  };
}

function plural(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`;
}

/** What turning off the second source does, in the user's own names. */
export function dualOffText(impact: DualOffImpact, first: Source, second: Source): string {
  const parts: string[] = [];
  if (impact.zones > 0) {
    parts.push(`${plural(impact.zones, 'zone is', 'zones are')} set to ${second.name} only`);
  }
  if (impact.schedules > 0) {
    parts.push(`${plural(impact.schedules, 'schedule uses', 'schedules use')} ${second.name}`);
  }
  const lead = parts.length > 0 ? `${parts.join(' and ')}. ` : '';
  const everything = parts.length > 0 ? 'They will all use' : 'Everything will use';
  return `${lead}${everything} ${first.name} instead, and zones will stop showing a water choice.`;
}
