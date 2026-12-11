// SPDX-License-Identifier: MIT

export enum SetupStatus {
  Done = 'Done',
  /** The step to do now. It gets the main button. */
  Next = 'Next',
  Optional = 'Optional',
}

export type SetupStep = {
  id: 'Connected' | 'Zones' | 'Sources' | 'Map';
  title: string;
  /** What the step is for, in plain words. */
  caption: string;
  /** A shorter line for the compact card that shows once zones exist. */
  compactCaption?: string;
  status: SetupStatus;
};

/**
 * The first-run checklist. Only two things can be known today: the controller answered, because the
 * page came from it, and whether any zones exist. The two optional steps stay optional until the
 * Settings screens can say they are done.
 */
export function setupSteps(zoneCount: number, host: string): SetupStep[] {
  return [
    {
      id: 'Connected',
      title: 'Controller connected',
      caption: `Found at ${host}`,
      status: SetupStatus.Done,
    },
    {
      id: 'Zones',
      title: 'Add your zones',
      caption: 'Name each zone and choose its output',
      status: zoneCount > 0 ? SetupStatus.Done : SetupStatus.Next,
    },
    {
      id: 'Sources',
      title: 'Configure your water source',
      caption: 'One source by default. Add a second in Settings.',
      status: SetupStatus.Optional,
    },
    {
      id: 'Map',
      title: 'Add a site map',
      caption: 'Control zones from a map view',
      status: SetupStatus.Optional,
    },
  ];
}

/** "Zones added. 2 optional steps left", or nothing once only the zones step mattered. */
export function optionalLeftLabel(steps: SetupStep[]): string {
  const left = steps.filter((s) => s.status === SetupStatus.Optional).length;
  if (left === 0) return 'Zones added. Setup is complete.';
  return `Zones added. ${left} optional ${left === 1 ? 'step' : 'steps'} left`;
}

/** Whether the full checklist should show: there is nothing to water yet. */
export function needsSetup(zoneCount: number | undefined): boolean {
  return zoneCount === 0;
}
