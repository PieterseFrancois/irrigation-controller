// SPDX-License-Identifier: MIT

/**
 * Things the app can do that are switched off until the firmware supports them. They are one
 * object so a test can turn one on, and so turning one on for real is a single change here.
 */
export const features = {
  /**
   * Flow meters. Off for now: the Flow meter switch on a source is greyed out, nothing is
   * measured in litres, and History shows minutes only. The litres code stays in place.
   */
  flowMeter: false,
};
