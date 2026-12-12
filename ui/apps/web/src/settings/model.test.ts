// SPDX-License-Identifier: MIT
import { describe, expect, it } from 'vitest';
import { ApiError, ErrorCode, OutputUse, type OutputInfo } from '@irrigation/api';
import {
  describeError,
  freeOutputs,
  skippedOutputExample,
  zoneOutputLabel,
  zoneOutputSummary,
} from './model';

const outputs: OutputInfo[] = [
  { output: 1, use: OutputUse.Source, refId: 1 },
  { output: 2, use: OutputUse.Source, refId: 2 },
  { output: 3, use: OutputUse.Zone, refId: 1 },
  { output: 4, use: OutputUse.Zone, refId: 2 },
  { output: 5, use: OutputUse.Free },
  { output: 6, use: OutputUse.Free },
  { output: 7, use: OutputUse.Free },
];

describe('zoneOutputSummary', () => {
  it('counts zones against the outputs zones could use, leaving source outputs out', () => {
    expect(zoneOutputSummary(outputs)).toEqual({ used: 2, total: 5 });
    expect(zoneOutputLabel(outputs)).toBe('2 of 5 outputs set up');
  });

  it('is 0 of 0 with no outputs', () => {
    expect(zoneOutputLabel([])).toBe('0 of 0 outputs set up');
  });
});

describe('describeError', () => {
  it("uses the controller's own message", () => {
    const error = new ApiError(422, { code: ErrorCode.SettingsConflict, message: 'Too many.' });
    expect(describeError(error)).toBe('Too many.');
  });

  it('explains a revision mismatch in plain words', () => {
    const error = new ApiError(412, { code: ErrorCode.RevisionMismatch, message: 'Stale.' });
    expect(describeError(error)).toContain('changed somewhere else');
  });

  it('says the controller cannot be reached for anything else', () => {
    expect(describeError(new TypeError('Failed to fetch'))).toBe('Could not reach the controller.');
  });
});

describe('freeOutputs and skippedOutputExample', () => {
  it('lists the free outputs, lowest first', () => {
    expect(freeOutputs([...outputs].reverse())).toEqual([5, 6, 7]);
  });

  it('names a skipped number only when a free one is below a used one', () => {
    expect(skippedOutputExample(outputs)).toBeUndefined();
    const gap: OutputInfo[] = [
      { output: 5, use: OutputUse.Zone },
      { output: 6, use: OutputUse.Free },
      { output: 7, use: OutputUse.Zone },
      { output: 8, use: OutputUse.Free },
    ];
    expect(skippedOutputExample(gap)).toBe(6);
  });
});
