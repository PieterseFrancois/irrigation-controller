// SPDX-License-Identifier: MIT
import { describe, expect, it } from 'vitest';
import {
  AllowedWater,
  SourceSwitching,
  type Schedule,
  type Source,
  type Zone,
} from '@irrigation/api';
import {
  SOURCE_COLOURS,
  colourTakenBy,
  dualOffImpact,
  dualOffText,
  iconTakenBy,
  sourceOrdinal,
  sourceWiringLabel,
} from './sourceModel';

function source(over: Partial<Source>): Source {
  return {
    id: 1,
    name: 'Mains',
    icon: 'Droplet',
    colour: '#9dd3ff',
    switching: SourceSwitching.Automatic,
    output: 31,
    flowMeter: false,
    rev: 1,
    ...over,
  };
}
const first = source({});
const second = source({ id: 2, name: 'Tank', icon: 'CloudRain', colour: '#d4f26b' });

describe('source labels', () => {
  it('names the place of each source', () => {
    expect(sourceOrdinal(1)).toBe('First source');
    expect(sourceOrdinal(2)).toBe('Second source');
  });

  it('says how a source is switched', () => {
    expect(sourceWiringLabel(first)).toBe('Automatic, output 31');
    expect(
      sourceWiringLabel(source({ switching: SourceSwitching.Manual, output: undefined })),
    ).toBe('Manual, no output');
  });

  it('gives every colour a name and a different value', () => {
    expect(new Set(SOURCE_COLOURS.map((c) => c.value)).size).toBe(SOURCE_COLOURS.length);
    expect(SOURCE_COLOURS.every((c) => c.name.length > 0)).toBe(true);
  });
});

describe('icon and colour clashes', () => {
  it("finds the other source's icon and colour, but never its own", () => {
    expect(iconTakenBy([first, second], 1, 'CloudRain')?.name).toBe('Tank');
    expect(iconTakenBy([first, second], 2, 'CloudRain')).toBeUndefined();
    expect(colourTakenBy([first, second], 1, '#D4F26B')?.name).toBe('Tank');
    expect(colourTakenBy([first, second], 1, '#7fe0c3')).toBeUndefined();
  });
});

describe('turning off the second source', () => {
  const zones = [
    { id: 1, allowedWater: AllowedWater.SecondSourceOnly },
    { id: 2, allowedWater: AllowedWater.SecondSourceOnly },
    { id: 3, allowedWater: AllowedWater.Either },
    { id: 4, allowedWater: AllowedWater.FirstSourceOnly },
  ] as Zone[];
  const schedules = [{ sourceId: 2 }, { sourceId: 1 }] as Schedule[];

  it('counts what would change, including zones limited to the first source', () => {
    expect(dualOffImpact(zones, schedules)).toEqual({ secondOnly: 2, firstOnly: 1, schedules: 1 });
  });

  it('explains all of it with the sources own names', () => {
    expect(dualOffText({ secondOnly: 2, firstOnly: 1, schedules: 1 }, first, second)).toBe(
      "2 zones are set to Tank only, 1 zone is set to Mains only and 1 schedule uses Tank. Every zone's water choice will be cleared and every schedule will use Mains, and zones will stop showing a water choice.",
    );
    expect(dualOffText({ secondOnly: 1, firstOnly: 0, schedules: 0 }, first, second)).toContain(
      '1 zone is set to Tank only. Every zone',
    );
  });

  it('still makes sense when nothing depends on it', () => {
    expect(dualOffText({ secondOnly: 0, firstOnly: 0, schedules: 0 }, first, second)).toBe(
      "Every zone's water choice will be cleared and every schedule will use Mains, and zones will stop showing a water choice.",
    );
  });
});
