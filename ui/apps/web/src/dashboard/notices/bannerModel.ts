// SPDX-License-Identifier: MIT
import { AlertKind, ErrorCode, type Alert } from '@irrigation/api';
import { NoticeTone } from '@irrigation/components';

/** Whole seconds until the bypass disarms, never below zero. */
export function secondsLeft(expiresAt: number, nowSec: number): number {
  return Math.max(0, Math.ceil(expiresAt - nowSec));
}

/** The bypass notice. The source name is the user's own. */
export function bypassMessage(sourceName: string, seconds: number): string {
  return `${sourceName} water is allowed on any zone for the next start only. Disarms in ${seconds} s.`;
}

/** An alert's colour and tone. The words always come from the controller. */
export function alertTone(alert: Alert): NoticeTone {
  switch (alert.kind) {
    case AlertKind.Error:
      return NoticeTone.Error;
    case AlertKind.Warning:
      return NoticeTone.Warning;
    case AlertKind.Info:
      return NoticeTone.Info;
  }
}

/** Only a latched fault can be cleared from the UI. The others clear themselves. */
export function canClearFault(alert: Alert): boolean {
  return alert.code === ErrorCode.OutputFaultLatched;
}
