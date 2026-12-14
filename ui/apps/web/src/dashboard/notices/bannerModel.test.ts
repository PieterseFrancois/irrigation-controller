// SPDX-License-Identifier: MIT
import { describe, expect, it } from 'vitest';
import { AlertKind, type Alert } from '@irrigation/api';
import { NoticeTone } from '@irrigation/components';
import { alertTone, bypassMessage, canClearFault, secondsLeft } from './bannerModel';

const alert = (kind: AlertKind, code = 'X'): Alert => ({
  id: 'a',
  kind,
  code,
  message: 'm',
  since: 0,
  dismissible: false,
});

describe('secondsLeft', () => {
  it('counts down in whole seconds, rounding up, and stops at zero', () => {
    expect(secondsLeft(1060, 1000)).toBe(60);
    expect(secondsLeft(1060, 1000.4)).toBe(60);
    expect(secondsLeft(1060, 1059)).toBe(1);
    expect(secondsLeft(1060, 1060)).toBe(0);
    expect(secondsLeft(1060, 1100)).toBe(0);
  });
});

describe('bypassMessage', () => {
  it("uses the source's own name", () => {
    expect(bypassMessage('Recycled', 42)).toBe(
      'Recycled water is allowed on any zone for the next start only. Disarms in 42 s.',
    );
    expect(bypassMessage('Tank', 5)).toContain('Tank water');
  });
});

describe('alertTone', () => {
  it('matches the alert kind', () => {
    expect(alertTone(alert(AlertKind.Error))).toBe(NoticeTone.Error);
    expect(alertTone(alert(AlertKind.Warning))).toBe(NoticeTone.Warning);
    expect(alertTone(alert(AlertKind.Info))).toBe(NoticeTone.Info);
  });
});

describe('canClearFault', () => {
  it('is only for a latched fault', () => {
    expect(canClearFault(alert(AlertKind.Error, 'OutputFaultLatched'))).toBe(true);
    expect(canClearFault(alert(AlertKind.Error, 'OutputFault'))).toBe(false);
    expect(canClearFault(alert(AlertKind.Warning, 'ClockNotValid'))).toBe(false);
  });
});
