// SPDX-License-Identifier: MIT
import { describe, expect, it } from 'vitest';
import { parseSchedulesPath, schedulesPath } from './schedulesRoute';

describe('the Schedules addresses', () => {
  it('knows the list, a new schedule and one to edit', () => {
    expect(parseSchedulesPath('#/schedules')).toEqual({ page: 'List' });
    expect(parseSchedulesPath('#/schedules/')).toEqual({ page: 'List' });
    expect(parseSchedulesPath('#/schedules/new')).toEqual({ page: 'New' });
    expect(parseSchedulesPath('#/schedules/12')).toEqual({ page: 'Edit', id: 12 });
  });

  it('takes anything else as the list', () => {
    expect(parseSchedulesPath('#/schedules/abc')).toEqual({ page: 'List' });
    expect(parseSchedulesPath('#/schedules/0')).toEqual({ page: 'List' });
    expect(parseSchedulesPath('#/schedules/-3')).toEqual({ page: 'List' });
    expect(parseSchedulesPath('#/settings')).toEqual({ page: 'List' });
    expect(parseSchedulesPath('')).toEqual({ page: 'List' });
  });

  it('builds the links it parses', () => {
    expect(parseSchedulesPath(schedulesPath.new)).toEqual({ page: 'New' });
    expect(parseSchedulesPath(schedulesPath.edit(7))).toEqual({ page: 'Edit', id: 7 });
    expect(parseSchedulesPath(schedulesPath.list)).toEqual({ page: 'List' });
  });
});
