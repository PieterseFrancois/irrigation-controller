// SPDX-License-Identifier: MIT
import { describe, expect, it } from 'vitest';
import { SetupStatus, needsSetup, optionalLeftLabel, setupSteps } from './setupModel';

describe('setupSteps', () => {
  it('has the controller connected, and zones as the next step, on a first run', () => {
    const steps = setupSteps(0, '192.168.1.40');
    expect(steps.map((s) => s.status)).toEqual([
      SetupStatus.Done,
      SetupStatus.Next,
      SetupStatus.Optional,
      SetupStatus.Optional,
    ]);
    expect(steps[0]?.caption).toBe('Found at 192.168.1.40');
  });

  it('marks zones done once there is one', () => {
    expect(setupSteps(1, 'x')[1]?.status).toBe(SetupStatus.Done);
  });

  it('never promises a usual time for a zone, because zones have none', () => {
    expect(setupSteps(0, 'x')[1]?.caption.toLowerCase()).not.toContain('time');
  });

  it("never hard-codes a source name, because those are the user's own", () => {
    const text = setupSteps(0, 'x')
      .map((s) => `${s.title} ${s.caption} ${s.compactCaption ?? ''}`)
      .join(' ');
    expect(text).not.toMatch(/mains|recycled/i);
  });
});

describe('optionalLeftLabel', () => {
  it('counts the optional steps', () => {
    expect(optionalLeftLabel(setupSteps(3, 'x'))).toBe('Zones added. 2 optional steps left');
  });

  it('says one step, and says when none are left', () => {
    const steps = setupSteps(3, 'x').slice(0, 3);
    expect(optionalLeftLabel(steps)).toBe('Zones added. 1 optional step left');
    expect(optionalLeftLabel(steps.slice(0, 2))).toBe('Zones added. Setup is complete.');
  });
});

describe('needsSetup', () => {
  it('is only true once the zones have loaded and there are none', () => {
    expect(needsSetup(undefined)).toBe(false);
    expect(needsSetup(0)).toBe(true);
    expect(needsSetup(4)).toBe(false);
  });
});
