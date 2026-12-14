// SPDX-License-Identifier: MIT
import { describe, expect, it } from 'vitest';
import { historyPath, parseHistoryPath } from './historyRoute';

describe('the History addresses', () => {
  it('knows the two tabs and a zone', () => {
    expect(parseHistoryPath('#/history')).toEqual({ page: 'Zones' });
    expect(parseHistoryPath(historyPath.runs)).toEqual({ page: 'Runs' });
    expect(parseHistoryPath(historyPath.zone(7))).toEqual({ page: 'Zone', id: 7 });
  });

  it('falls back to the Zones tab for anything else', () => {
    expect(parseHistoryPath('#/history/zones/abc')).toEqual({ page: 'Zones' });
    expect(parseHistoryPath('#/history/zones/0')).toEqual({ page: 'Zones' });
    expect(parseHistoryPath('#/schedules')).toEqual({ page: 'Zones' });
  });
});
