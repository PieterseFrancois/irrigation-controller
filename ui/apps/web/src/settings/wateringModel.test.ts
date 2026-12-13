// SPDX-License-Identifier: MIT
import { describe, expect, it } from 'vitest';
import { REMINDER_OPTIONS, reminderRowLabel, zonesAtOnceChoice } from './wateringModel';

describe('reminder choices', () => {
  it('offers Off, 5, 15, 30 and 60 minutes, marking the default', () => {
    expect(REMINDER_OPTIONS.map((o) => o.value)).toEqual([0, 5, 15, 30, 60]);
    expect(REMINDER_OPTIONS.filter((o) => o.note).map((o) => [o.value, o.note])).toEqual([
      [15, 'Default'],
    ]);
  });

  it('gives each a short form for a row', () => {
    expect(REMINDER_OPTIONS.map((o) => reminderRowLabel(o.value))).toEqual([
      'Off',
      '5 min',
      '15 min',
      '30 min',
      '1 hour',
    ]);
  });
});

describe('zonesAtOnceChoice', () => {
  it('stops at what the controller can hold open, leaving room for a source valve', () => {
    const choice = zonesAtOnceChoice({ maxValvesEnergised: 6 });
    expect(choice.max).toBe(5);
    expect(choice.help).toBe('This controller can hold at most 5 zones open at once.');
  });

  it('is never below one', () => {
    expect(zonesAtOnceChoice({ maxValvesEnergised: 1 }).max).toBe(1);
  });
});
