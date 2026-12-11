// SPDX-License-Identifier: MIT
import { describe, expect, it } from 'vitest';
import { AllowedWater, type QueueItem, type RunningItem, type Zone } from '@irrigation/api';
import {
  ZoneFilter,
  effectiveFilter,
  filterCounts,
  matchesSearch,
  normalise,
  showSearch,
  visibleZones,
} from './zoneFilter';

const zone = (id: number, output: number, name: string): Zone => ({
  id,
  output,
  name,
  allowedWater: AllowedWater.Either,
  rev: 1,
});

const zones = [
  zone(1, 1, 'Front lawn left'),
  zone(2, 2, 'Front lawn right'),
  zone(10, 10, 'Veg bed A'),
  zone(11, 11, 'Épine hedge'),
  zone(17, 17, 'Orchard south'),
];

const running = [{ zoneId: 1 }, { zoneId: 17 }] as RunningItem[];
const queue = [{ zoneId: 10 }] as QueueItem[];

describe('showSearch', () => {
  it('on Auto appears only above 10 zones', () => {
    expect(showSearch('Auto', 10)).toBe(false);
    expect(showSearch('Auto', 11)).toBe(true);
  });

  it('can be forced on or off', () => {
    expect(showSearch(true, 3)).toBe(true);
    expect(showSearch(false, 30)).toBe(false);
  });
});

describe('normalise', () => {
  it('ignores case, accents and extra spaces', () => {
    expect(normalise('  ÉPINE   Hedge ')).toBe('epine hedge');
  });
});

describe('matchesSearch', () => {
  it('matches everything when nothing is typed', () => {
    expect(zones.every((z) => matchesSearch(z, '  '))).toBe(true);
  });

  it('finds part of a name, ignoring case and accents', () => {
    expect(zones.filter((z) => matchesSearch(z, 'LAWN')).map((z) => z.id)).toEqual([1, 2]);
    expect(zones.filter((z) => matchesSearch(z, 'epine')).map((z) => z.id)).toEqual([11]);
  });

  it('finds a zone by its whole number, so 1 is not 10 to 19', () => {
    expect(zones.filter((z) => matchesSearch(z, '1')).map((z) => z.id)).toEqual([1]);
    expect(zones.filter((z) => matchesSearch(z, '17')).map((z) => z.id)).toEqual([17]);
  });

  it('also finds digits that are in a name', () => {
    expect(matchesSearch(zone(5, 5, 'Bed 12'), '12')).toBe(true);
  });
});

describe('filterCounts and visibleZones', () => {
  it('counts each filter', () => {
    expect(filterCounts(zones, '', running, queue)).toEqual({ All: 5, Running: 2, Queued: 1 });
  });

  it('counts among the zones the search matches', () => {
    expect(filterCounts(zones, 'lawn', running, queue)).toEqual({ All: 2, Running: 1, Queued: 0 });
  });

  it('shows the zones that match both, in number order', () => {
    expect(visibleZones(zones, '', ZoneFilter.Running, running, queue).map((z) => z.id)).toEqual([
      1, 17,
    ]);
    expect(
      visibleZones(zones, 'lawn', ZoneFilter.Running, running, queue).map((z) => z.id),
    ).toEqual([1]);
    expect(visibleZones([...zones].reverse(), '', ZoneFilter.All, [], []).map((z) => z.id)).toEqual(
      [1, 2, 10, 11, 17],
    );
  });
});

describe('effectiveFilter', () => {
  it('falls back to All when the chosen filter has nothing left', () => {
    const counts = filterCounts(zones, '', [], []);
    expect(effectiveFilter(ZoneFilter.Running, counts)).toBe(ZoneFilter.All);
  });

  it('keeps a filter that still has zones', () => {
    const counts = filterCounts(zones, '', running, queue);
    expect(effectiveFilter(ZoneFilter.Running, counts)).toBe(ZoneFilter.Running);
  });
});
