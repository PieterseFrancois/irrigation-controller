// SPDX-License-Identifier: MIT
import { schedulesLocation } from '../lib/router';
import { ScheduleEditor } from '../schedules/ScheduleEditor';
import { SchedulesPage } from '../schedules/SchedulesPage';

/**
 * Schedules and the pages below it. The editor sits over the list, which stays underneath it, so a
 * tablet held upright shows the list behind the editor's dialog.
 */
export function Schedules() {
  const location = schedulesLocation.value;
  return (
    <>
      <SchedulesPage />
      {location.page === 'List' ? null : (
        <ScheduleEditor key={location.page === 'Edit' ? location.id : 'new'} />
      )}
    </>
  );
}
