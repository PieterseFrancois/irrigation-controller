// SPDX-License-Identifier: MIT
import { ApiError, ErrorCode, OutputUse, type OutputInfo } from '@irrigation/api';

/**
 * How many of the outputs a zone could use have one. Outputs that belong to a water source are not
 * available to zones, so they count on neither side: "8 of 15 outputs set up".
 */
export function zoneOutputSummary(outputs: OutputInfo[]): { used: number; total: number } {
  const used = outputs.filter((o) => o.use === OutputUse.Zone).length;
  const free = outputs.filter((o) => o.use === OutputUse.Free).length;
  return { used, total: used + free };
}

export function zoneOutputLabel(outputs: OutputInfo[]): string {
  const { used, total } = zoneOutputSummary(outputs);
  return `${used} of ${total} outputs set up`;
}

/** What to tell the person when a change did not go through. */
export function describeError(error: unknown): string {
  if (error instanceof ApiError) {
    return error.code === ErrorCode.RevisionMismatch
      ? 'This was changed somewhere else. It has been reloaded, so please try again.'
      : error.message;
  }
  return 'Could not reach the controller.';
}
