// SPDX-License-Identifier: MIT
import type {
  Alert,
  AllowedWater,
  ApiErrorBody,
  Bypass,
  ClockInfo,
  ControllerInfo,
  Licence,
  TimeZoneSetting,
  ErrorCode,
  ErrorParams,
  Limits,
  OutputInfo,
  Override,
  QueueItem,
  PeriodTotals,
  Run,
  RunningItem,
  RunsPage,
  RunsQuery,
  Schedule,
  ScheduleDraft,
  ScheduleValidation,
  Settings,
  MapLayout,
  SiteMap,
  WifiJoinRequest,
  WifiNetwork,
  WifiStatus,
  Source,
  SourceId,
  SourceStatus,
  SourceSwitching,
  StartOutcome,
  Zone,
  ZoneLastStart,
  ZoneSummary,
} from './types';
import type { SourceState } from './types';

/** Thrown by every adapter method when the controller (or the mock) rejects a request. */
export class ApiError extends Error {
  readonly status: number;
  readonly code: ErrorCode;
  readonly params?: ErrorParams;
  readonly field?: string;
  readonly reason?: string;

  constructor(status: number, body: ApiErrorBody) {
    super(body.message);
    this.name = 'ApiError';
    this.status = status;
    this.code = body.code;
    this.params = body.params;
    this.field = body.field;
    this.reason = body.reason;
  }
}

/** Events from the live stream. There is no snapshot: clients fetch resources, then apply events. */
export type ControllerEvent =
  | { type: 'hello'; now: number }
  | { type: 'heartbeat' }
  | { type: 'running'; items: RunningItem[] }
  | { type: 'queue'; items: QueueItem[] }
  | { type: 'bypass'; value: Bypass }
  | { type: 'override'; value: Override }
  | { type: 'alert'; raised: Alert }
  | { type: 'alert'; cleared: string }
  | { type: 'sourceStatus'; id: SourceId; state: SourceState }
  | { type: 'run'; run: Run }
  | { type: 'wifi'; status: WifiStatus }
  | {
      type: 'config';
      resource: 'Zones' | 'Sources' | 'Settings' | 'Schedules' | 'Map' | 'Controller';
      rev: number;
    };

export type EventHandler = (event: ControllerEvent) => void;

export type ZoneCreate = { output: number; name: string; allowedWater: AllowedWater };
export type ZoneUpdate = { name?: string; allowedWater?: AllowedWater };

export type SourceUpdate = {
  name?: string;
  icon?: string;
  colour?: string;
  switching?: SourceSwitching;
  output?: number;
  flowMeter?: boolean;
  /** A whole number of at least 1, or null to remove the limit. */
  maxZonesAtOnce?: number | null;
};

export type SettingsUpdate = Partial<Omit<Settings, 'rev'>>;

export type StartRequest = { durationSec: number; sourceId: SourceId };

/**
 * One method per endpoint. `rev` is the optional If-Match value: a mismatch rejects with
 * RevisionMismatch. The mock and the device adapter both implement this interface.
 * History summaries, the site map, controller info and licences are added in later slices.
 */
export interface ControllerAdapter {
  // Live resources
  running(): Promise<RunningItem[]>;
  queue(): Promise<QueueItem[]>;
  bypass(): Promise<Bypass>;
  override(): Promise<Override>;
  alerts(): Promise<Alert[]>;
  sourceStatus(): Promise<SourceStatus[]>;
  nextSchedule(): Promise<Schedule | null>;
  clock(): Promise<ClockInfo>;
  /** Set the clock by hand, in Unix seconds. Refused while network time is keeping it. */
  setClock(now: number): Promise<ClockInfo>;
  controllerInfo(): Promise<ControllerInfo>;
  /** Name the controller, or clear the name with an empty string. */
  setControllerName(name: string): Promise<ControllerInfo>;

  // Wi-Fi
  wifiStatus(): Promise<WifiStatus>;
  /** The networks the controller can see now. A scan can pause the hotspot for a few seconds. */
  wifiNetworks(): Promise<WifiNetwork[]>;
  /** Start joining a network. The result arrives as `wifi` events. */
  joinWifi(request: WifiJoinRequest): Promise<WifiStatus>;
  /** Stop joining. The controller stays where it was. */
  cancelWifi(): Promise<WifiStatus>;
  licences(): Promise<Licence[]>;

  // Configuration
  limits(): Promise<Limits>;
  outputs(): Promise<OutputInfo[]>;
  zones(): Promise<Zone[]>;
  zone(zoneId: number): Promise<Zone>;
  createZone(zone: ZoneCreate): Promise<Zone>;
  updateZone(zoneId: number, patch: ZoneUpdate, rev?: number): Promise<Zone>;
  deleteZone(zoneId: number, rev?: number): Promise<void>;
  sources(): Promise<Source[]>;
  source(id: SourceId): Promise<Source>;
  updateSource(id: SourceId, patch: SourceUpdate, rev?: number): Promise<Source>;
  setTimeZone(zone: TimeZoneSetting): Promise<ControllerInfo>;
  settings(): Promise<Settings>;
  updateSettings(patch: SettingsUpdate, rev?: number): Promise<Settings>;
  schedules(): Promise<Schedule[]>;
  schedule(id: number): Promise<Schedule>;
  createSchedule(draft: ScheduleDraft): Promise<Schedule>;
  updateSchedule(id: number, draft: ScheduleDraft, rev?: number): Promise<Schedule>;
  deleteSchedule(id: number, rev?: number): Promise<void>;
  skipNext(id: number): Promise<{ skippedDate: string }>;
  validateSchedule(draft: ScheduleDraft): Promise<ScheduleValidation>;

  // Actions
  startZone(zoneId: number, request: StartRequest): Promise<StartOutcome>;
  stopZone(zoneId: number): Promise<void>;
  stopAll(): Promise<void>;
  removeFromQueue(queueId: number): Promise<void>;
  reorderQueue(ids: number[]): Promise<void>;
  armBypass(sourceId: SourceId, confirm: boolean): Promise<Bypass>;
  cancelBypass(): Promise<void>;
  startOverride(confirm: boolean): Promise<Override>;
  clearOverride(): Promise<void>;

  /** Clear a latched output fault (`OutputFaultLatched`). Needs the Admin scope later. */
  clearFault(): Promise<void>;

  /** The site map layout. The picture is fetched from `mapImageUrl`. */
  siteMap(): Promise<SiteMap>;
  /** Where the map picture is. `rev` makes the browser fetch it again after a change. */
  mapImageUrl(rev: number): string;
  /** Save where the zones sit. The picture is not touched. */
  saveMapLayout(layout: MapLayout, rev?: number): Promise<SiteMap>;
  /** Replace the picture (already cropped and resized). The layout is not touched. */
  uploadMapImage(image: Blob, rev?: number): Promise<SiteMap>;
  /** Hide the picture and keep the layout. Nothing in the app uses this yet. */
  deleteMapImage(rev?: number): Promise<SiteMap>;

  // History
  /** One small entry per zone that has run, for captions and the start sheet's defaults. */
  lastStarts(): Promise<ZoneLastStart[]>;
  runs(query?: RunsQuery): Promise<RunsPage>;
  run(id: number): Promise<Run>;
  /** One entry for every day from `from` to `to` inclusive ("YYYY-MM-DD"), empty days too. */
  dailyTotals(from: string, to: string): Promise<PeriodTotals[]>;
  /** The months of a year that have data. */
  monthlyTotals(year: number): Promise<PeriodTotals[]>;
  /** The years that have data. */
  yearlyTotals(): Promise<PeriodTotals[]>;
  zoneSummary(zoneId: number): Promise<ZoneSummary>;

  /** Subscribe to the live stream. Returns an unsubscribe function. */
  events(handler: EventHandler): () => void;
}
