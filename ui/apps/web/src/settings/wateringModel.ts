// SPDX-License-Identifier: MIT
import type { Limits, Settings } from '@irrigation/api';
import { maxZonesAtOnceAllowed } from '../dashboard/queue/queueModel';

export type ReminderMinutes = Settings['nextRunReminderMin'];

export type ReminderOption = {
  value: ReminderMinutes;
  label: string;
  /** A small word under the label, for the one the controller starts with. */
  note?: string;
};

/** The times the next run reminder can be set to. Off shows nothing. */
export const REMINDER_OPTIONS: ReminderOption[] = [
  { value: 0, label: 'Off' },
  { value: 5, label: '5 minutes' },
  { value: 15, label: '15 minutes', note: 'Default' },
  { value: 30, label: '30 minutes' },
  { value: 60, label: '1 hour' },
];

/** The short form for a settings row: "Off", "15 min", "1 hour". */
export function reminderRowLabel(minutes: ReminderMinutes): string {
  if (minutes === 0) return 'Off';
  return minutes === 60 ? '1 hour' : `${minutes} min`;
}

export type ZonesAtOnceChoice = {
  /** The most the wheel offers. */
  max: number;
  /** One line under the wheel saying why the wheel stops there. */
  help: string;
};

/**
 * What the "most zones at once" wheel offers. It stops at what the controller can hold open
 * together, a limit built into its firmware from the power supply. How many zones are set up does
 * not change it.
 */
export function zonesAtOnceChoice(limits: Pick<Limits, 'maxValvesEnergised'>): ZonesAtOnceChoice {
  const max = maxZonesAtOnceAllowed(limits);
  return { max, help: `This controller can hold at most ${max} zones open at once.` };
}
