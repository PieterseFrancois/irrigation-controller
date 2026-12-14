// SPDX-License-Identifier: MIT
import { signal } from '@preact/signals';
import type { Schedule } from '@irrigation/api';
import { controller } from '../lib/controller';
import { describeError } from '../settings/model';
import { store } from '../store';
import { toDraft } from './scheduleDraft';

/** A message over the Schedules pages. It outlives the page that set it, such as the editor closing. */
export type ScheduleToast = { message: string; action?: { label: string; run: () => void } };
export const scheduleToast = signal<ScheduleToast | undefined>(undefined);

/** Replace a schedule in the store with the controller's answer. */
function keep(saved: Schedule): void {
  store.schedules.update((list) => list.map((s) => (s.id === saved.id ? saved : s)));
}

/**
 * Switch a schedule on or off. It is sent with the revision this browser last saw. Switching off
 * says so over the list, with Undo. Returns what to tell the person if it failed.
 */
export async function switchSchedule(schedule: Schedule, on: boolean): Promise<string | undefined> {
  try {
    const saved = await controller.updateSchedule(
      schedule.id,
      { ...toDraft(schedule), enabled: on },
      schedule.rev,
    );
    keep(saved);
    if (!on) {
      scheduleToast.value = {
        message: `${schedule.name} paused`,
        action: { label: 'Undo', run: () => void switchSchedule(saved, true) },
      };
    }
    return undefined;
  } catch (error) {
    void store.schedules.refresh();
    return describeError(error);
  }
}
