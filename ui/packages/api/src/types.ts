// SPDX-License-Identifier: MIT
/*
 * Domain types for the controller API, version 1 (see work/api.md).
 * Enum values are PascalCase strings equal to the member name, so the JSON on the wire,
 * the TypeScript enums and the C++ enum classes all use the same names.
 * Timestamps are Unix seconds in UTC. Durations are whole seconds.
 */

export type SourceId = 1 | 2;

export enum SourceSwitching {
  Automatic = 'Automatic',
  Manual = 'Manual',
}

export enum AllowedWater {
  Either = 'Either',
  FirstSourceOnly = 'FirstSourceOnly',
  SecondSourceOnly = 'SecondSourceOnly',
}

export enum RunResult {
  Completed = 'Completed',
  Stopped = 'Stopped',
  StopAll = 'StopAll',
  Rejected = 'Rejected',
  Interrupted = 'Interrupted',
  NoFlow = 'NoFlow',
  Skipped = 'Skipped',
  /** Reserved for the flow meter slice: far more water than the zone's learnt flow. */
  HighFlow = 'HighFlow',
  /** Reserved for the flow meter slice: a pressure input reports no water. */
  NoPressure = 'NoPressure',
}

export enum OutputUse {
  Free = 'Free',
  Zone = 'Zone',
  Source = 'Source',
}

export enum AlertKind {
  Error = 'Error',
  Warning = 'Warning',
  Info = 'Info',
}

export enum QueueOrigin {
  Manual = 'Manual',
  Schedule = 'Schedule',
}

export enum SourceState {
  Open = 'Open',
  Closed = 'Closed',
}

export enum RepeatType {
  Weekly = 'Weekly',
  Once = 'Once',
}

export enum ScheduleWarning {
  EndsAfterMidnight = 'EndsAfterMidnight',
  OverlapsOtherSchedule = 'OverlapsOtherSchedule',
  ZoneNotAllowedOnSource = 'ZoneNotAllowedOnSource',
  NoZones = 'NoZones',
}

export enum ErrorCode {
  InvalidValue = 'InvalidValue',
  NameInvalid = 'NameInvalid',
  OutputNotFree = 'OutputNotFree',
  ZoneNotFound = 'ZoneNotFound',
  SourceNotFound = 'SourceNotFound',
  ScheduleNotFound = 'ScheduleNotFound',
  ZoneSourceNotAllowed = 'ZoneSourceNotAllowed',
  DurationTooLong = 'DurationTooLong',
  ZoneAlreadyRunning = 'ZoneAlreadyRunning',
  SourceConflict = 'SourceConflict',
  TooManyValves = 'TooManyValves',
  OutputFault = 'OutputFault',
  OutputFaultLatched = 'OutputFaultLatched',
  ClockNotValid = 'ClockNotValid',
  ScheduleInvalid = 'ScheduleInvalid',
  OverrideNotAvailable = 'OverrideNotAvailable',
  BypassNotArmed = 'BypassNotArmed',
  SettingsConflict = 'SettingsConflict',
  ConfirmationRequired = 'ConfirmationRequired',
  /** The clock is kept by network time, so it cannot be set by hand. */
  ClockManagedByNetwork = 'ClockManagedByNetwork',
  /** A join to a network is already under way. */
  WifiBusy = 'WifiBusy',
  /** A map layout broke a rule. `field` names the part and `reason` says which rule. */
  MapInvalid = 'MapInvalid',
  RevisionMismatch = 'RevisionMismatch',
}

/** Why a name was rejected. */
export enum NameInvalidReason {
  Empty = 'Empty',
  TooLong = 'TooLong',
  InvalidCharacter = 'InvalidCharacter',
}

export type ErrorParams = Record<string, string | number>;

export type ApiErrorBody = {
  code: ErrorCode;
  message: string;
  params?: ErrorParams;
  field?: string;
  reason?: string;
};

export type Source = {
  id: SourceId;
  name: string;
  icon: string;
  colour: string;
  switching: SourceSwitching;
  /** Only an Automatic source has an output. */
  output?: number;
  flowMeter: boolean;
  /** Optional limit on zones running at once on this source. Unset: only the global cap applies. */
  maxZonesAtOnce?: number;
  rev: number;
};

/** Configuration only. Running and queued state live in RunningItem and QueueItem. */
export type Zone = {
  /** Stable identity, never reused, never shown to the user. */
  id: number;
  /** The output number the zone is linked to, shown to the user as "zone 7". */
  output: number;
  name: string;
  allowedWater: AllowedWater;
  rev: number;
};

export type OutputInfo = { output: number; use: OutputUse; refId?: number };

export type Settings = {
  dualSource: boolean;
  oneSourceAtATime: boolean;
  maxZonesAtOnce: number;
  nextRunReminderMin: 0 | 5 | 15 | 30 | 60;
  /**
   * Whether the zone list has a search box and filter. The controller turns it on by itself when
   * the number of zones first goes above 10. After that it is only ever changed by the person.
   */
  searchAndFilters: boolean;
  rev: number;
};

/** From firmware configuration. */
export type Limits = {
  maxRunSec: number;
  outputCount: number;
  nameMaxLength: number;
  /** The most valves (zones plus open automatic source valves) the supply can hold open at once. */
  maxValvesEnergised: number;
};

export type MonthDay = { month: number; day: number };

export type ScheduleRepeat =
  /** `days` is Monday first. */
  | { type: RepeatType.Weekly; days: boolean[] }
  | { type: RepeatType.Once; date: string; bypass: boolean };

export type ScheduleZone = { zoneId: number; durationSec: number };

export type Schedule = {
  id: number;
  name: string;
  /** Local controller time "HH:MM". */
  startTime: string;
  repeat: ScheduleRepeat;
  sourceId: SourceId;
  zones: ScheduleZone[];
  zonesAtOnce: number;
  /** Switched off means it never runs until it is switched on. Left out means on. */
  enabled?: boolean;
  season?: { start: MonthDay; end: MonthDay };
  /** Local date "YYYY-MM-DD". */
  pausedUntil?: string;
  rev: number;
  /** Read only. */
  nextRunAt?: number;
  estimatedEndAt?: number;
  warnings?: ScheduleWarning[];
};

/** A schedule as sent by the client: the server owns id, rev and the read only fields. */
export type ScheduleDraft = Omit<
  Schedule,
  'id' | 'rev' | 'nextRunAt' | 'estimatedEndAt' | 'warnings'
>;

export type ScheduleValidation = { errors: ApiErrorBody[]; warnings: ScheduleWarning[] };

export type RunningItem = {
  zoneId: number;
  sourceId: SourceId;
  startedAt: number;
  plannedSec: number;
  /** The schedule that started it, if one did. */
  scheduleId?: number;
};

export type QueueItem = {
  id: number;
  zoneId: number;
  sourceId: SourceId;
  durationSec: number;
  origin: QueueOrigin;
  scheduleId?: number;
};

export type Run = {
  id: number;
  zoneId: number;
  /** Snapshot at the time of the run, so old runs read correctly after a rename or removal. */
  zoneOutput: number;
  zoneName: string;
  sourceId: SourceId;
  origin: { type: QueueOrigin; scheduleId?: number; scheduleName?: string };
  startedAt: number;
  /** False when the run began before the clock was valid. */
  startTimeReliable: boolean;
  plannedSec: number;
  actualSec: number;
  result: RunResult;
  reason?: ErrorCode;
  note?: string;
  litres?: number;
  litresEstimated?: boolean;
  ranWith?: number[];
};

export type Alert = {
  id: string;
  kind: AlertKind;
  code: ErrorCode | string;
  message: string;
  params?: ErrorParams;
  since: number;
  dismissible: boolean;
};

export type Bypass = { armed: boolean; sourceId?: SourceId; expiresAt?: number };
export type Override = { active: boolean; since?: number };
export type SourceStatus = { id: SourceId; state: SourceState };
/** Where the controller's clock last got its time from. */
export enum ClockSource {
  /** Network time (SNTP). The accurate source, and the only one that overrides a manual setting. */
  Network = 'Network',
  /** The battery backed clock (RTC), used when there is no network time. */
  Rtc = 'Rtc',
  /** Set by hand from the Controller page, for a site with no network time at all. */
  Manual = 'Manual',
  /** Never set. Schedules wait until it is. */
  NotSet = 'NotSet',
}

export type ClockInfo = {
  now: number;
  clockValid: boolean;
  uptimeSec: number;
  source: ClockSource;
};

export type WifiInfo = {
  /** The name of the network the controller is joined to. */
  ssid: string;
  /** Signal strength in dBm. Closer to zero is stronger. */
  rssi: number;
};

/** Whether the controller is on its own setup hotspot or joined to a home network. */
export enum WifiMode {
  /** No usable network: the controller runs its own hotspot and shows the first-run setup. */
  Hotspot = 'Hotspot',
  /** Joined to a home network. */
  Station = 'Station',
}

/** Where a join to a network has got to. */
export enum WifiJoinState {
  Idle = 'Idle',
  Joining = 'Joining',
  Joined = 'Joined',
  Failed = 'Failed',
}

/** Why a join failed. */
export enum WifiFailure {
  WrongPassword = 'WrongPassword',
  NetworkNotFound = 'NetworkNotFound',
  /** Joined, but the router gave no address. */
  NoAddress = 'NoAddress',
  TimedOut = 'TimedOut',
}

/** A network the controller can see. It only sees 2.4 GHz. */
export type WifiNetwork = { ssid: string; rssi: number; secured: boolean };

/** What a join asks for. The password is never read back. A hidden or open network has none. */
export type WifiJoinRequest = { ssid: string; password?: string };

/**
 * The state of the controller's Wi-Fi. In `Hotspot` mode the setup shows. After a join works, `ssid`,
 * `address` and `hostName` say where to find the controller on the home network.
 */
export type WifiStatus = {
  mode: WifiMode;
  /** The home network the controller is joined to, or being joined to. */
  ssid?: string;
  /** The name of the controller's own hotspot, in Hotspot mode, for example Irrigation-Setup-A1B2. */
  hotspotName?: string;
  join: WifiJoinState;
  failure?: WifiFailure;
  /** The address on the home network, once joined. */
  address?: string;
  /** A friendlier name for it, for example irrigation-a1b2.local. */
  hostName?: string;
};

/** The controller's time zone: its name, and the POSIX rule that says when the clocks change. */
export type TimeZoneSetting = { name: string; posix: string };

/** What the Controller page shows. Read only, apart from the time zone. */
export type ControllerInfo = {
  /** What the owner called it, if they did. */
  name?: string;
  wifi: WifiInfo;
  ipAddress: string;
  timeZone: TimeZoneSetting;
  firmwareVersion: string;
  esphomeVersion: string;
  /** From the MAC address. */
  serial: string;
  uptimeSec: number;
  /** Why the controller last restarted, for example "Power on". */
  resetReason: string;
};

/** One open source component and its licence. The text is generated when the firmware is built. */
export type Licence = { name: string; licence: string; text: string };

export type StartOutcome = { outcome: 'Started' } | { outcome: 'Queued'; queueId: number };

/**
 * What a zone was last started with: the time asked for and the water it used. A zone that has
 * never run, or only ever been rejected or skipped, has no entry. The controller keeps these in
 * RAM, updates them as runs finish and rebuilds them from the run log at boot, so nothing extra
 * is written to flash.
 */
export type ZoneLastStart = { zoneId: number; durationSec: number; sourceId: SourceId };

/**
 * Whether a result counts as a problem in History: everything that did not go to plan
 * (spec section 8). Used by the Problems filter and the warning marks on the water chart.
 */
export function isProblemResult(result: RunResult): boolean {
  return (
    result === RunResult.Rejected ||
    result === RunResult.Interrupted ||
    result === RunResult.Skipped ||
    result === RunResult.NoFlow ||
    result === RunResult.HighFlow ||
    result === RunResult.NoPressure
  );
}

/** Water and time for one source over a period. `litres` is only there for a metered source. */
export type SourceTotal = { sourceId: SourceId; sec: number; litres?: number };

/**
 * Water and time for one zone over a period. The name and output are those it had at the time,
 * so a removed zone still reads correctly. `litresEstimated` is set when the zone ran together
 * with others and its share was worked out from the shared flow.
 */
export type ZoneTotal = {
  zoneId: number;
  zoneOutput: number;
  zoneName: string;
  sec: number;
  runs: number;
  problems: number;
  litres?: number;
  litresEstimated?: boolean;
};

/**
 * Totals for one day, month or year. `key` is "YYYY-MM-DD", "YYYY-MM" or "YYYY", in the
 * controller's time zone. Days come from the last 30 days of runs. Months and years are kept
 * for good, so they can be older than any run.
 */
export type PeriodTotals = {
  key: string;
  sources: SourceTotal[];
  zones: ZoneTotal[];
  /** Runs in the period that were problems. */
  problems: number;
};

/** What the zone detail page shows above its recent runs. */
export type ZoneSummary = {
  zoneId: number;
  runsThisMonth: number;
  secThisMonth: number;
  /** Only when the zone's source has a meter. */
  litresThisMonth?: number;
  /** When it was last interrupted, if it ever was. */
  lastInterruptedAt?: number;
};

export type RunsPage = { runs: Run[]; next: number | null; latest: number };

export type RunsQuery = {
  /** Collector cursor: runs with id greater than `since`, oldest first. */
  since?: number;
  /** UI paging: runs with id less than `before`, newest first. */
  before?: number;
  limit?: number;
  zoneId?: number;
  sourceId?: SourceId;
  result?: RunResult;
  problems?: boolean;
};

/** How a zone is drawn on the site map. The shape only tells the editor which handles to show. */
export enum MapShape {
  Box = 'Box',
  Outline = 'Outline',
}

/** A point on the map as a fraction of the picture: 0, 0 is the top left and 1, 1 the bottom right. */
export type MapPoint = { x: number; y: number };

/** One zone on the map. A Box is four points, an Outline has three or more. */
export type MapZone = { zoneId: number; shape: MapShape; points: MapPoint[] };

/**
 * How heavily the zones are drawn on the picture. Auto lets each screen judge from the picture, a
 * plain one getting light lines and a busy photograph heavy ones. The others fix it for everyone.
 */
export enum LineWeight {
  Auto = 'Auto',
  Light = 'Light',
  Medium = 'Medium',
  Strong = 'Strong',
}

/** Where the zones sit on the picture. A zone with no entry is not placed yet. */
export type MapLayout = {
  /** The picture's width divided by its height. */
  aspect: number;
  zones: MapZone[];
  /** How heavily zones are drawn. Left out means Auto. */
  lines?: LineWeight;
};

/**
 * The site map. `present` is false until a picture has been uploaded (a blank one counts), and then
 * the layout is empty. The picture itself is a separate request, cached by `rev`.
 */
export type SiteMap = { present: boolean; rev: number; layout: MapLayout };

/** Why a map layout was refused (`reason` on a `MapInvalid` error). */
export enum MapInvalidReason {
  AspectOutOfRange = 'AspectOutOfRange',
  UnknownZone = 'UnknownZone',
  DuplicateZone = 'DuplicateZone',
  TooFewPoints = 'TooFewPoints',
  TooManyPoints = 'TooManyPoints',
  BoxNeedsFourPoints = 'BoxNeedsFourPoints',
  PointOutOfRange = 'PointOutOfRange',
  LinesInvalid = 'LinesInvalid',
}

/** The limits on a layout, shared by the mock and the editor. The firmware checks the same ones. */
export const MAP_LIMITS = {
  minPoints: 3,
  maxPoints: 16,
  boxPoints: 4,
  minAspect: 0.25,
  maxAspect: 4,
} as const;
