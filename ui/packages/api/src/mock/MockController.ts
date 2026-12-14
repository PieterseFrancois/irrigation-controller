// SPDX-License-Identifier: MIT
/*
 * In-browser mock of the controller. It applies the same rules the firmware will apply
 * (work/api.md and work/spec.md), so the UI is built against real behaviour, not happy paths.
 * Schedule times are the controller's local time, in the time zone it is set to. Schedules are
 * stored and validated but are not executed by the mock yet.
 */
import {
  ApiError,
  type ControllerAdapter,
  type ControllerEvent,
  type EventHandler,
  type SettingsUpdate,
  type SourceUpdate,
  type StartRequest,
  type ZoneCreate,
  type ZoneUpdate,
} from '../adapter';
import {
  AllowedWater,
  ErrorCode,
  NameInvalidReason,
  OutputUse,
  QueueOrigin,
  RepeatType,
  RunResult,
  ScheduleWarning,
  SourceState,
  SourceSwitching,
  type Alert,
  type ApiErrorBody,
  type Bypass,
  type ClockInfo,
  ClockSource,
  type ControllerInfo,
  type Licence,
  type TimeZoneSetting,
  type ErrorParams,
  type Limits,
  type OutputInfo,
  type PeriodTotals,
  type SourceTotal,
  type ZoneSummary,
  type ZoneTotal,
  isProblemResult,
  type Override,
  type QueueItem,
  type Run,
  type RunningItem,
  type RunsPage,
  type RunsQuery,
  type Schedule,
  type ScheduleDraft,
  type ScheduleValidation,
  type Settings,
  type MapLayout,
  LineWeight,
  MapInvalidReason,
  MapShape,
  MAP_LIMITS,
  type SiteMap,
  WifiFailure,
  WifiJoinState,
  type WifiJoinRequest,
  WifiMode,
  type WifiNetwork,
  type WifiStatus,
  type Source,
  type SourceId,
  type SourceStatus,
  type StartOutcome,
  type Zone,
  type ZoneLastStart,
} from '../types';
import { checkName } from '../names';
import { isPosixRule, posixOffsetMin } from '../posix';
import { DEMO_MAP_IMAGE, demoLayout } from './demoMap';

/** Placeholder licence texts. The device generates the real ones when the firmware is built. */
const SAMPLE_LICENCES: Licence[] = [
  ['Web server component', 'MIT'],
  ['JSON parser', 'MIT'],
  ['Scheduler library', 'BSD 3-clause'],
  ['Time zone database', 'Public domain'],
  ['Network stack', 'Apache 2.0'],
  ['UI icons', 'ISC'],
].map(([name, licence]) => ({
  name: name!,
  licence: licence!,
  text: `${name}\n\nLicence: ${licence}\n\nThis is sample text. The controller supplies the full licence text of each component.`,
}));

/** Search and filters switch on by themselves when the zones first go above this many. */
export const AUTO_SEARCH_ABOVE_ZONES = 10;

export type MockOptions = {
  /** Unix seconds. Inject a fake clock in tests. */
  now?: () => number;
  /** Simulated network delay for every call. Default 0. */
  latencyMs?: number;
  limits?: Partial<Limits>;
  /**
   * What to fill the mock with. True (the default) is example zones, sources, a schedule and some
   * history. 'SourcesOnly' is a controller on its first run: the two sources exist, but there are
   * no zones, schedules or runs. False is completely empty.
   */
  seed?: boolean | 'SourcesOnly';
  /** How many example zones the full seed makes, 8 to 17. Default 8. */
  demoZones?: number;
  /** Seconds a bypass stays armed. Default 60 (a firmware setting on the device). */
  bypassTimeoutSec?: number;
  /** Start as a controller on its own setup hotspot, with no network, no name and no clock. */
  setup?: boolean;
  /** How long a join to a network takes, in ms. Default 1500. */
  wifiJoinMs?: number;
  /**
   * After a join works, how long until the controller leaves the network the page is on, which
   * cuts the page off, as it does for real. 0 means it never does. Default 0.
   */
  wifiHandoverMs?: number;
};

/** The networks the mock can see. The names are example names. */
const MOCK_NETWORKS: WifiNetwork[] = [
  { ssid: 'Home Fibre 2.4', rssi: -45, secured: true },
  { ssid: 'Home Fibre Guest', rssi: -58, secured: true },
  { ssid: 'Neighbour_5', rssi: -68, secured: true },
  { ssid: 'Garden Extender', rssi: -78, secured: true },
  { ssid: 'Cafe Open', rssi: -60, secured: false },
];
/** A network that is not listed, because it is hidden, but can be joined by typing its name. */
const HIDDEN_NETWORK = 'Hidden Garden';

/** How a join ends: it works, or it fails for a reason. */
export type JoinOutcome = 'Joined' | WifiFailure;

type RunningRec = RunningItem & { origin: QueueOrigin; scheduleId?: number };

const TIME_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const DAY = 86400;

const pad = (n: number): string => String(n).padStart(2, '0');
const isoDate = (d: Date): string =>
  `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
const weekdayMonFirst = (d: Date): number => (d.getUTCDay() + 6) % 7;

/** Adds up several periods into one, for example the months of a year. */
function mergeTotals(key: string, parts: PeriodTotals[]): PeriodTotals {
  const sources = new Map<number, SourceTotal>();
  const zones = new Map<number, ZoneTotal>();
  for (const p of parts) {
    for (const s of p.sources) {
      const t = sources.get(s.sourceId) ?? { sourceId: s.sourceId, sec: 0 };
      t.sec += s.sec;
      if (s.litres !== undefined) t.litres = (t.litres ?? 0) + s.litres;
      sources.set(s.sourceId, t);
    }
    for (const z of p.zones) {
      const t = zones.get(z.zoneId) ?? {
        zoneId: z.zoneId,
        zoneOutput: z.zoneOutput,
        zoneName: z.zoneName,
        sec: 0,
        runs: 0,
        problems: 0,
      };
      t.sec += z.sec;
      t.runs += z.runs;
      t.problems += z.problems;
      if (z.litres !== undefined) t.litres = (t.litres ?? 0) + z.litres;
      if (z.litresEstimated) t.litresEstimated = true;
      zones.set(z.zoneId, t);
    }
  }
  return {
    key,
    sources: [...sources.values()],
    zones: [...zones.values()].sort((a, b) => a.zoneOutput - b.zoneOutput),
    problems: parts.reduce((t, p) => t + p.problems, 0),
  };
}

function fail(
  status: number,
  code: ErrorCode,
  message: string,
  extra?: Partial<ApiErrorBody>,
): never {
  throw new ApiError(status, { code, message, ...extra });
}

function toRunningItem(r: RunningRec): RunningItem {
  return {
    zoneId: r.zoneId,
    sourceId: r.sourceId,
    startedAt: r.startedAt,
    plannedSec: r.plannedSec,
    ...(r.scheduleId !== undefined ? { scheduleId: r.scheduleId } : {}),
  };
}

function toQueueItem(q: QueueItem): QueueItem {
  const item: QueueItem = {
    id: q.id,
    zoneId: q.zoneId,
    sourceId: q.sourceId,
    durationSec: q.durationSec,
    origin: q.origin,
  };
  if (q.scheduleId !== undefined) item.scheduleId = q.scheduleId;
  return item;
}

function inSeason(season: NonNullable<Schedule['season']>, month: number, day: number): boolean {
  const v = month * 100 + day;
  const start = season.start.month * 100 + season.start.day;
  const end = season.end.month * 100 + season.end.day;
  return start <= end ? v >= start && v <= end : v >= start || v <= end;
}

export class MockController implements ControllerAdapter {
  private readonly now: () => number;
  private readonly baseNow: () => number;
  /** What setting the clock by hand added to the real time. */
  private clockSkewSec = 0;
  private clockSource: ClockSource = ClockSource.Network;
  private readonly latencyMs: number;
  private readonly lim: Limits;
  private readonly bypassTimeoutSec: number;
  private readonly bootedAt: number;
  private timeZone: TimeZoneSetting = { name: 'Africa/Johannesburg', posix: 'SAST-2' };

  private sourceList: Source[] = [];
  private zoneList: Zone[] = [];
  private scheduleList: Schedule[] = [];
  private skipped = new Set<string>();
  private cfg: Settings = {
    dualSource: true,
    oneSourceAtATime: true,
    maxZonesAtOnce: 2,
    nextRunReminderMin: 15,
    searchAndFilters: false,
    rev: 1,
  };
  private runningList: RunningRec[] = [];
  private queueList: QueueItem[] = [];
  private runList: Run[] = [];
  /** Kept monthly totals for months older than the run log, by "YYYY-MM". */
  private rollups = new Map<string, PeriodTotals>();
  private bypassState: Bypass = { armed: false };
  private overrideState: Override = { active: false };
  private alertList: Alert[] = [];
  private mapState: SiteMap = { present: false, rev: 0, layout: { aspect: 1, zones: [] } };
  /** Where the picture is. The demo's own picture until one is uploaded. */
  private mapImage = DEMO_MAP_IMAGE;

  private nextZoneId = 1;
  private nextScheduleId = 1;
  private nextRunId = 1;
  private nextQueueId = 1;

  // Wi-Fi
  private wifiMode = WifiMode.Station;
  private wifiSsid = 'Home network';
  private wifiRssi = -58;
  private address = '192.168.1.40';
  private joinState = WifiJoinState.Idle;
  private joinFailure: WifiFailure | undefined;
  private joinTimer: ReturnType<typeof setTimeout> | undefined;
  private nextJoin: JoinOutcome | undefined;
  private controllerName: string | undefined;
  private readonly wifiJoinMs: number;
  private readonly wifiHandoverMs: number;

  private handlers = new Set<EventHandler>();
  private timer: ReturnType<typeof setInterval> | undefined;
  private ticks = 0;
  private reachable = true;
  private timerWasRunning = false;

  constructor(options: MockOptions = {}) {
    const base = options.now ?? (() => Math.floor(Date.now() / 1000));
    this.baseNow = base;
    this.now = () => base() + this.clockSkewSec;
    this.latencyMs = options.latencyMs ?? 0;
    this.bypassTimeoutSec = options.bypassTimeoutSec ?? 60;
    this.lim = {
      maxRunSec: 3600,
      outputCount: 17,
      nameMaxLength: 24,
      maxValvesEnergised: 6,
      ...options.limits,
    };
    this.wifiJoinMs = options.wifiJoinMs ?? 1500;
    this.wifiHandoverMs = options.wifiHandoverMs ?? 0;
    this.bootedAt = this.now();
    const seed = options.seed ?? true;
    if (seed) this.seed(seed === 'SourcesOnly', options.demoZones ?? 8);
    if (options.setup) this.setSetupMode(true);
  }

  /** Whether the controller can be reached, which a controller on a hotspot stops being for a page it was setting up. */
  isReachable(): boolean {
    return this.reachable;
  }

  /** Start the one second timer that completes runs and expires the bypass. */
  start(): void {
    if (this.timer === undefined) this.timer = setInterval(() => this.tick(), 1000);
  }

  stop(): void {
    if (this.timer !== undefined) clearInterval(this.timer);
    this.timer = undefined;
  }

  /**
   * A development and test helper, not part of the adapter interface. While unreachable the mock
   * sends no events and no heartbeats, and every call fails the way a dropped connection does, so
   * the app can be seen going offline. Becoming reachable again says hello, as a reconnection does.
   */
  setReachable(value: boolean): void {
    if (value === this.reachable) return;
    this.reachable = value;
    if (!value) {
      this.timerWasRunning = this.timer !== undefined;
      this.stop();
      return;
    }
    if (this.timerWasRunning) this.start();
    this.emit({ type: 'hello', now: this.now() });
  }

  /** One second of controller time. Public so tests can drive it with a fake clock. */
  tick(): void {
    const now = this.now();
    for (const rec of [...this.runningList]) {
      if (now - rec.startedAt >= rec.plannedSec) this.finishRun(rec, RunResult.Completed);
    }
    if (this.bypassState.armed && (this.bypassState.expiresAt ?? 0) <= now) {
      this.setBypass({ armed: false });
    }
    this.ticks += 1;
    if (this.ticks % 10 === 0) this.emit({ type: 'heartbeat' });
  }

  /**
   * Raise an alert, as the firmware would for an output fault. Not part of the adapter interface:
   * it exists so the UI can be shown an alert without hardware, and for tests.
   */
  raiseAlert(alert: Alert): void {
    this.alertList = [...this.alertList.filter((x) => x.id !== alert.id), alert];
    this.emit({ type: 'alert', raised: alert });
  }

  clearFault = () =>
    this.respond((): void => {
      const latched = this.alertList.filter((a) => a.code === ErrorCode.OutputFaultLatched);
      if (latched.length === 0) {
        fail(409, ErrorCode.InvalidValue, 'There is no latched fault to clear.');
      }
      for (const alert of latched) this.clearAlert(alert.id);
    });

  clearAlert(id: string): void {
    this.alertList = this.alertList.filter((x) => x.id !== id);
    this.emit({ type: 'alert', cleared: id });
  }

  // ---- Live resources ----

  running = () => this.respond(() => this.runningList.map(toRunningItem));
  queue = () => this.respond(() => this.queueList.map(toQueueItem));
  bypass = () => this.respond(() => this.bypassState);
  override = () => this.respond(() => this.overrideState);
  alerts = () => this.respond(() => this.alertList);

  sourceStatus = () =>
    this.respond((): SourceStatus[] =>
      this.sourceList.map((s) => ({ id: s.id, state: this.stateOf(s.id) })),
    );

  nextSchedule = () =>
    this.respond((): Schedule | null => {
      let best: Schedule | undefined;
      for (const s of this.scheduleList) {
        const d = this.decorate(s);
        if (d.nextRunAt !== undefined && (!best || d.nextRunAt < (best.nextRunAt ?? Infinity))) {
          best = d;
        }
      }
      return best ?? null;
    });

  clock = () =>
    this.respond((): ClockInfo => ({
      now: this.now(),
      clockValid: this.clockSource !== ClockSource.NotSet,
      uptimeSec: this.now() - this.bootedAt,
      source: this.clockSource,
    }));

  setClock = (now: number) =>
    this.respond((): ClockInfo => {
      if (this.clockSource === ClockSource.Network) {
        fail(409, ErrorCode.ClockManagedByNetwork, 'The clock is set from the network.');
      }
      // A plausible date: after 2020 and before 2100.
      if (!Number.isInteger(now) || now < 1_577_836_800 || now > 4_102_444_800) {
        fail(400, ErrorCode.InvalidValue, 'That is not a sensible date and time.', {
          field: 'now',
        });
      }
      this.clockSkewSec = now - this.baseNow();
      this.clockSource = ClockSource.Manual;
      this.emit({ type: 'config', resource: 'Controller', rev: 0 });
      return {
        now: this.now(),
        clockValid: true,
        uptimeSec: this.now() - this.bootedAt,
        source: this.clockSource,
      };
    });

  /** For development tools and tests: pretend the clock last came from this source. */
  setClockSource(source: ClockSource): void {
    this.clockSource = source;
    this.emit({ type: 'config', resource: 'Controller', rev: 0 });
  }

  controllerInfo = () => this.respond((): ControllerInfo => this.info());

  setControllerName = (name: string) =>
    this.respond((): ControllerInfo => {
      const raw = name.trim();
      if (raw.length === 0) {
        this.controllerName = undefined;
      } else {
        const checked = checkName(raw, this.lim.nameMaxLength);
        if (!checked.ok) {
          fail(400, ErrorCode.NameInvalid, 'That name is not allowed.', {
            field: 'name',
            reason: checked.reason,
          });
        }
        this.controllerName = checked.name;
      }
      this.emit({ type: 'config', resource: 'Controller', rev: 0 });
      return this.info();
    });

  // ---- Wi-Fi ----

  private wifiStatusNow(): WifiStatus {
    const status: WifiStatus = { mode: this.wifiMode, join: this.joinState };
    if (this.wifiMode === WifiMode.Hotspot) status.hotspotName = 'Irrigation-Setup-A1B2';
    if (this.joinState === WifiJoinState.Failed) status.failure = this.joinFailure;
    if (this.wifiSsid) status.ssid = this.wifiSsid;
    if (this.joinState === WifiJoinState.Joined) {
      status.address = this.address;
      status.hostName = 'irrigation-a1b2.local';
    }
    return status;
  }

  private emitWifi(): void {
    this.emit({ type: 'wifi', status: this.wifiStatusNow() });
  }

  wifiStatus = () => this.respond((): WifiStatus => this.wifiStatusNow());

  wifiNetworks = () =>
    this.respond((): WifiNetwork[] => [...MOCK_NETWORKS].sort((a, b) => b.rssi - a.rssi));

  joinWifi = (request: WifiJoinRequest) =>
    this.respond((): WifiStatus => {
      if (this.joinState === WifiJoinState.Joining) {
        fail(409, ErrorCode.WifiBusy, 'The controller is already joining a network.');
      }
      const ssid = request.ssid?.trim();
      if (!ssid || ssid.length > 32) {
        fail(400, ErrorCode.InvalidValue, 'A network name is 1 to 32 characters.', {
          field: 'ssid',
        });
      }
      const password = request.password;
      if (password !== undefined && (password.length < 8 || password.length > 63)) {
        fail(400, ErrorCode.InvalidValue, 'A password is 8 to 63 characters.', {
          field: 'password',
        });
      }
      const listed = MOCK_NETWORKS.find((n) => n.ssid === ssid);
      if (listed?.secured && password === undefined) {
        fail(400, ErrorCode.InvalidValue, 'That network needs a password.', { field: 'password' });
      }
      const found = listed !== undefined || ssid === HIDDEN_NETWORK;
      // What a router would do, with a typed word standing in for a wrong password.
      const outcome: JoinOutcome =
        this.nextJoin ??
        (!found
          ? WifiFailure.NetworkNotFound
          : password?.toLowerCase().includes('wrong')
            ? WifiFailure.WrongPassword
            : 'Joined');
      this.nextJoin = undefined;
      this.wifiSsid = ssid;
      this.wifiRssi = listed?.rssi ?? -62;
      this.joinState = WifiJoinState.Joining;
      this.joinFailure = undefined;
      this.emitWifi();
      this.joinTimer = setTimeout(() => this.finishJoin(outcome), this.wifiJoinMs);
      return this.wifiStatusNow();
    });

  /** A join ends. When the controller leaves its hotspot, the page that asked is cut off. */
  private finishJoin(outcome: JoinOutcome): void {
    this.joinTimer = undefined;
    if (outcome === 'Joined') {
      this.joinState = WifiJoinState.Joined;
      this.address = this.wifiMode === WifiMode.Hotspot ? '192.168.1.52' : '192.168.1.77';
      this.wifiMode = WifiMode.Station;
      this.emitWifi();
      if (this.wifiHandoverMs > 0) setTimeout(() => this.setReachable(false), this.wifiHandoverMs);
      return;
    }
    this.joinState = WifiJoinState.Failed;
    this.joinFailure = outcome;
    this.emitWifi();
  }

  cancelWifi = () =>
    this.respond((): WifiStatus => {
      if (this.joinState === WifiJoinState.Joining) {
        if (this.joinTimer !== undefined) clearTimeout(this.joinTimer);
        this.joinTimer = undefined;
        this.joinState = WifiJoinState.Idle;
        this.emitWifi();
      }
      return this.wifiStatusNow();
    });

  /**
   * For development tools and tests: make the controller one on its own setup hotspot, with no
   * network, no name and a clock that was never set, or put it back on a home network.
   */
  setSetupMode(on: boolean): void {
    if (this.joinTimer !== undefined) clearTimeout(this.joinTimer);
    this.joinTimer = undefined;
    this.joinState = WifiJoinState.Idle;
    this.joinFailure = undefined;
    if (on) {
      this.wifiMode = WifiMode.Hotspot;
      this.wifiSsid = '';
      this.controllerName = undefined;
      this.clockSource = ClockSource.NotSet;
    } else {
      this.wifiMode = WifiMode.Station;
      this.wifiSsid = 'Home network';
      this.wifiRssi = -58;
      this.address = '192.168.1.40';
      this.clockSource = ClockSource.Network;
    }
    this.emitWifi();
    this.emit({ type: 'config', resource: 'Controller', rev: 0 });
  }

  /** For development tools and tests: how the next join ends, whatever is typed. */
  setNextJoin(outcome: JoinOutcome | undefined): void {
    this.nextJoin = outcome;
  }

  licences = () => this.respond((): Licence[] => structuredClone(SAMPLE_LICENCES));

  setTimeZone = (zone: TimeZoneSetting) =>
    this.respond((): ControllerInfo => {
      const name = zone.name?.trim();
      const posix = zone.posix?.trim();
      if (!name || name.length > 64) {
        fail(400, ErrorCode.InvalidValue, 'The time zone needs a name of up to 64 characters.', {
          field: 'name',
        });
      }
      if (!posix || posix.length > 64 || !isPosixRule(posix)) {
        fail(400, ErrorCode.InvalidValue, 'That is not a valid time zone rule.', {
          field: 'posix',
        });
      }
      this.timeZone = { name, posix };
      this.emit({ type: 'config', resource: 'Controller', rev: 0 });
      return this.info();
    });

  private info(): ControllerInfo {
    const onNetwork = this.wifiMode === WifiMode.Station;
    return {
      ...(this.controllerName ? { name: this.controllerName } : {}),
      wifi: { ssid: onNetwork ? this.wifiSsid : '', rssi: onNetwork ? this.wifiRssi : -100 },
      ipAddress: onNetwork ? this.address : '192.168.4.1',
      timeZone: { ...this.timeZone },
      firmwareVersion: '2.4.1',
      esphomeVersion: '2026.4.0',
      serial: 'IRR-0042-7731',
      uptimeSec: this.now() - this.bootedAt,
      resetReason: 'Power on',
    };
  }

  // ---- Configuration ----

  limits = () => this.respond(() => this.lim);

  outputs = () =>
    this.respond((): OutputInfo[] => {
      const list: OutputInfo[] = [];
      for (let output = 1; output <= this.lim.outputCount; output++) {
        const zone = this.zoneList.find((z) => z.output === output);
        const source = this.sourceList.find((s) => s.output === output);
        if (zone) list.push({ output, use: OutputUse.Zone, refId: zone.id });
        else if (source) list.push({ output, use: OutputUse.Source, refId: source.id });
        else list.push({ output, use: OutputUse.Free });
      }
      return list;
    });

  zones = () => this.respond(() => this.zoneList);
  zone = (zoneId: number) => this.respond(() => this.findZone(zoneId));

  createZone = (input: ZoneCreate) =>
    this.respond((): Zone => {
      const name = this.cleanName(input.name);
      this.checkOutput(input.output);
      this.requireValue(input.allowedWater, Object.values(AllowedWater), 'allowedWater');
      const zone: Zone = {
        id: this.nextZoneId++,
        output: input.output,
        name,
        allowedWater: input.allowedWater,
        rev: 1,
      };
      this.zoneList.push(zone);
      this.emit({ type: 'config', resource: 'Zones', rev: zone.rev });
      this.watchZoneCount();
      return zone;
    });

  /**
   * Turns search and filters on by itself the moment the zones first go above ten. It is a
   * watcher, not a mode: afterwards the person can switch it off, and more zones do not switch it
   * back on. Removing zones never switches it off.
   */
  private watchZoneCount(): void {
    if (this.zoneList.length !== AUTO_SEARCH_ABOVE_ZONES + 1 || this.cfg.searchAndFilters) return;
    this.cfg = { ...this.cfg, searchAndFilters: true, rev: this.cfg.rev + 1 };
    this.emit({ type: 'config', resource: 'Settings', rev: this.cfg.rev });
  }

  updateZone = (zoneId: number, patch: ZoneUpdate, rev?: number) =>
    this.respond((): Zone => {
      const zone = this.findZone(zoneId);
      this.checkRev(zone.rev, rev);
      if (patch.name !== undefined) zone.name = this.cleanName(patch.name);
      if (patch.allowedWater !== undefined) {
        this.requireValue(patch.allowedWater, Object.values(AllowedWater), 'allowedWater');
        zone.allowedWater = patch.allowedWater;
      }
      zone.rev += 1;
      this.emit({ type: 'config', resource: 'Zones', rev: zone.rev });
      return zone;
    });

  deleteZone = (zoneId: number, rev?: number) =>
    this.respond((): void => {
      const zone = this.findZone(zoneId);
      this.checkRev(zone.rev, rev);
      if (this.isBusy(zoneId)) {
        fail(409, ErrorCode.ZoneAlreadyRunning, `${zone.name} is running or waiting.`, {
          params: { zoneName: zone.name },
        });
      }
      this.zoneList = this.zoneList.filter((z) => z.id !== zoneId);
      this.removeFromMap(zoneId);
      // A removed zone leaves every schedule. A schedule left empty is kept and flagged NoZones.
      for (const s of this.scheduleList) {
        const before = s.zones.length;
        s.zones = s.zones.filter((z) => z.zoneId !== zoneId);
        if (s.zones.length !== before) s.rev += 1;
      }
      this.emit({ type: 'config', resource: 'Zones', rev: zone.rev });
      this.emit({ type: 'config', resource: 'Schedules', rev: 0 });
    });

  /** A removed zone leaves the map. Everything else on it stays where it was. */
  private removeFromMap(zoneId: number): void {
    const zones = this.mapState.layout.zones.filter((z) => z.zoneId !== zoneId);
    if (zones.length === this.mapState.layout.zones.length) return;
    this.mapState = {
      ...this.mapState,
      rev: this.mapState.rev + 1,
      layout: { ...this.mapState.layout, zones },
    };
    this.emit({ type: 'config', resource: 'Map', rev: this.mapState.rev });
  }

  sources = () => this.respond(() => this.sourceList);
  source = (id: SourceId) => this.respond(() => this.findSource(id));

  updateSource = (id: SourceId, patch: SourceUpdate, rev?: number) =>
    this.respond((): Source => {
      const source = this.findSource(id);
      this.checkRev(source.rev, rev);
      const name = patch.name !== undefined ? this.cleanName(patch.name) : source.name;
      const switching = patch.switching ?? source.switching;
      this.requireValue(switching, Object.values(SourceSwitching), 'switching');

      let output = patch.output !== undefined ? patch.output : source.output;
      if (switching === SourceSwitching.Manual) output = undefined;
      else if (output === undefined) {
        fail(400, ErrorCode.InvalidValue, 'An automatic source needs an output.', {
          field: 'output',
        });
      }

      const wiringChanged = output !== source.output || switching !== source.switching;
      if (wiringChanged) {
        if (this.runningList.some((r) => r.sourceId === id)) {
          fail(409, ErrorCode.SourceConflict, `${source.name} is in use.`, {
            params: { sourceName: source.name },
          });
        }
        if (output !== undefined) this.checkOutput(output, id);
      }

      source.name = name;
      source.switching = switching;
      if (output === undefined) delete source.output;
      else source.output = output;
      if (patch.icon !== undefined) source.icon = patch.icon;
      if (patch.colour !== undefined) source.colour = patch.colour;
      if (patch.flowMeter !== undefined) source.flowMeter = patch.flowMeter;
      if (patch.maxZonesAtOnce !== undefined) {
        const limit = patch.maxZonesAtOnce;
        if (limit !== null && (!Number.isInteger(limit) || limit < 1)) {
          fail(400, ErrorCode.InvalidValue, 'Zones at once must be a whole number of at least 1.', {
            field: 'maxZonesAtOnce',
          });
        }
        if (limit === null) delete source.maxZonesAtOnce;
        else source.maxZonesAtOnce = limit;
      }
      source.rev += 1;
      this.emit({ type: 'config', resource: 'Sources', rev: source.rev });
      return source;
    });

  settings = () => this.respond(() => this.cfg);

  updateSettings = (patch: SettingsUpdate, rev?: number) =>
    this.respond((): Settings => {
      this.checkRev(this.cfg.rev, rev);
      const next = { ...this.cfg, ...patch };
      if (![0, 5, 15, 30, 60].includes(next.nextRunReminderMin)) {
        fail(
          400,
          ErrorCode.InvalidValue,
          'The next run reminder must be Off, 5, 15, 30 or 60 minutes.',
          {
            field: 'nextRunReminderMin',
          },
        );
      }
      if (
        !Number.isInteger(next.maxZonesAtOnce) ||
        next.maxZonesAtOnce < 1 ||
        next.maxZonesAtOnce > this.lim.outputCount
      ) {
        fail(400, ErrorCode.InvalidValue, 'Zones at once is out of range.', {
          field: 'maxZonesAtOnce',
        });
      }
      // The most zones at once the supply can hold open, with one source valve open as well.
      const supplyLimit = this.lim.maxValvesEnergised - 1;
      if (next.maxZonesAtOnce > supplyLimit) {
        fail(
          422,
          ErrorCode.InvalidValue,
          `The valve supply allows at most ${supplyLimit} zones at once.`,
          { field: 'maxZonesAtOnce', params: { max: supplyLimit } },
        );
      }
      if (this.cfg.dualSource && !next.dualSource) {
        if (this.runningList.some((r) => r.sourceId === 2)) {
          fail(409, ErrorCode.SettingsConflict, 'The second source is in use.');
        }
        // Everything moves to the first source and the second source's output is freed.
        for (const s of this.scheduleList) s.sourceId = 1;
        for (const z of this.zoneList) z.allowedWater = AllowedWater.Either;
        const second = this.sourceList.find((s) => s.id === 2);
        if (second) {
          second.switching = SourceSwitching.Manual;
          delete second.output;
          second.rev += 1;
        }
        this.queueList = this.queueList.filter((q) => q.sourceId === 1);
        this.setBypass({ armed: false });
        this.emit({ type: 'queue', items: this.queueList.map(toQueueItem) });
        this.emit({ type: 'config', resource: 'Sources', rev: 0 });
        this.emit({ type: 'config', resource: 'Zones', rev: 0 });
        this.emit({ type: 'config', resource: 'Schedules', rev: 0 });
      }
      if (!next.dualSource || !next.oneSourceAtATime) this.setOverride({ active: false });
      this.cfg = { ...next, rev: this.cfg.rev + 1 };
      this.emit({ type: 'config', resource: 'Settings', rev: this.cfg.rev });
      return this.cfg;
    });

  schedules = () => this.respond(() => this.scheduleList.map((s) => this.decorate(s)));
  schedule = (id: number) => this.respond(() => this.decorate(this.findSchedule(id)));

  createSchedule = (draft: ScheduleDraft) =>
    this.respond((): Schedule => {
      this.throwFirst(this.scheduleErrors(draft));
      const stored: Schedule = { ...structuredClone(draft), id: this.nextScheduleId++, rev: 1 };
      this.scheduleList.push(stored);
      this.emit({ type: 'config', resource: 'Schedules', rev: stored.rev });
      return this.decorate(stored);
    });

  updateSchedule = (id: number, draft: ScheduleDraft, rev?: number) =>
    this.respond((): Schedule => {
      const current = this.findSchedule(id);
      this.checkRev(current.rev, rev);
      this.throwFirst(this.scheduleErrors(draft));
      const next: Schedule = { ...structuredClone(draft), id, rev: current.rev + 1 };
      this.scheduleList = this.scheduleList.map((s) => (s.id === id ? next : s));
      this.emit({ type: 'config', resource: 'Schedules', rev: next.rev });
      return this.decorate(next);
    });

  deleteSchedule = (id: number, rev?: number) =>
    this.respond((): void => {
      const current = this.findSchedule(id);
      this.checkRev(current.rev, rev);
      this.scheduleList = this.scheduleList.filter((s) => s.id !== id);
      this.emit({ type: 'config', resource: 'Schedules', rev: current.rev });
    });

  skipNext = (id: number) =>
    this.respond((): { skippedDate: string } => {
      const schedule = this.findSchedule(id);
      const at = this.computeNextRun(schedule);
      if (at === undefined) {
        fail(409, ErrorCode.ScheduleInvalid, 'There is no coming run to skip.');
      }
      const date = isoDate(new Date(at * 1000));
      this.skipped.add(`${id}:${date}`);
      this.emit({ type: 'config', resource: 'Schedules', rev: schedule.rev });
      return { skippedDate: date };
    });

  validateSchedule = (draft: ScheduleDraft) =>
    this.respond((): ScheduleValidation => ({
      errors: this.scheduleErrors(draft),
      warnings: this.scheduleWarnings({ ...draft, id: 0, rev: 0 }),
    }));

  // ---- Actions ----

  /**
   * For development tools and tests: start a schedule's zones now, as it would at its start time,
   * as many at once as the schedule and the controller allow and the rest waiting in the queue.
   */
  runScheduleNow(id: number): void {
    const schedule = this.findSchedule(id);
    let started = 0;
    for (const sz of schedule.zones) {
      if (this.isBusy(sz.zoneId)) continue;
      if (started < schedule.zonesAtOnce && this.canStartNow(schedule.sourceId)) {
        this.beginRun(sz.zoneId, schedule.sourceId, sz.durationSec, QueueOrigin.Schedule, id);
        started++;
      } else {
        this.queueList.push({
          id: this.nextQueueId++,
          zoneId: sz.zoneId,
          sourceId: schedule.sourceId,
          durationSec: sz.durationSec,
          origin: QueueOrigin.Schedule,
          scheduleId: id,
        });
      }
    }
    this.emit({ type: 'queue', items: this.queueList.map(toQueueItem) });
  }

  startZone = (zoneId: number, request: StartRequest) =>
    this.respond((): StartOutcome => {
      const zone = this.findZone(zoneId);
      const { durationSec, sourceId } = request;
      this.requireSourceUsable(sourceId);
      if (!Number.isInteger(durationSec) || durationSec < 1) {
        fail(400, ErrorCode.InvalidValue, 'Duration must be at least one second.', {
          field: 'durationSec',
        });
      }
      if (durationSec > this.lim.maxRunSec) {
        fail(
          422,
          ErrorCode.DurationTooLong,
          `The longest run is ${this.lim.maxRunSec / 60} minutes.`,
          { params: { maxSec: this.lim.maxRunSec }, field: 'durationSec' },
        );
      }
      if (
        this.alertList.some(
          (a) => a.code === ErrorCode.OutputFault || a.code === ErrorCode.OutputFaultLatched,
        )
      ) {
        fail(
          503,
          ErrorCode.OutputFault,
          'The controller cannot confirm its outputs, so it will not start a zone.',
        );
      }
      if (this.lim.maxValvesEnergised < this.valvesWith(sourceId, [])) {
        fail(
          422,
          ErrorCode.TooManyValves,
          'The valve supply cannot hold this zone and its source valve open.',
        );
      }
      if (this.isBusy(zoneId)) {
        fail(409, ErrorCode.ZoneAlreadyRunning, `${zone.name} is already running or waiting.`, {
          params: { zoneOutput: zone.output, zoneName: zone.name },
        });
      }
      if (!this.isAllowed(zone, sourceId)) {
        const armedForThis = this.bypassState.armed && this.bypassState.sourceId === sourceId;
        if (!armedForThis) {
          const sourceName = this.findSource(sourceId).name;
          fail(422, ErrorCode.ZoneSourceNotAllowed, `${zone.name} cannot use ${sourceName}.`, {
            params: { zoneOutput: zone.output, sourceName },
          });
        }
        this.setBypass({ armed: false }); // a bypass covers one start
      }
      if (this.canStartNow(sourceId)) {
        this.beginRun(zoneId, sourceId, durationSec, QueueOrigin.Manual);
        return { outcome: 'Started' };
      }
      const item: QueueItem = {
        id: this.nextQueueId++,
        zoneId,
        sourceId,
        durationSec,
        origin: QueueOrigin.Manual,
      };
      this.queueList.push(item);
      this.emit({ type: 'queue', items: this.queueList.map(toQueueItem) });
      return { outcome: 'Queued', queueId: item.id };
    });

  stopZone = (zoneId: number) =>
    this.respond((): void => {
      this.findZone(zoneId);
      const rec = this.runningList.find((r) => r.zoneId === zoneId);
      if (rec) {
        this.finishRun(rec, RunResult.Stopped);
        return;
      }
      const before = this.queueList.length;
      this.queueList = this.queueList.filter((q) => q.zoneId !== zoneId);
      if (this.queueList.length === before) {
        fail(409, ErrorCode.InvalidValue, 'That zone is not running or waiting.');
      }
      this.emit({ type: 'queue', items: this.queueList.map(toQueueItem) });
    });

  stopAll = () =>
    this.respond((): void => {
      this.queueList = [];
      this.emit({ type: 'queue', items: [] });
      for (const rec of [...this.runningList]) this.finishRun(rec, RunResult.StopAll);
    });

  removeFromQueue = (queueId: number) =>
    this.respond((): void => {
      const before = this.queueList.length;
      this.queueList = this.queueList.filter((q) => q.id !== queueId);
      if (this.queueList.length === before) {
        fail(404, ErrorCode.InvalidValue, 'Queue item not found.');
      }
      this.emit({ type: 'queue', items: this.queueList.map(toQueueItem) });
    });

  reorderQueue = (ids: number[]) =>
    this.respond((): void => {
      const same =
        ids.length === this.queueList.length &&
        ids.every((id) => this.queueList.some((q) => q.id === id));
      if (!same) {
        fail(400, ErrorCode.InvalidValue, 'The order must list every queued item once.', {
          field: 'ids',
        });
      }
      this.queueList = ids.map((id) => this.queueList.find((q) => q.id === id)!);
      this.emit({ type: 'queue', items: this.queueList.map(toQueueItem) });
    });

  armBypass = (sourceId: SourceId, confirm: boolean) =>
    this.respond((): Bypass => {
      if (!confirm) fail(422, ErrorCode.ConfirmationRequired, 'Confirmation is required.');
      this.requireSourceUsable(sourceId);
      this.setBypass({ armed: true, sourceId, expiresAt: this.now() + this.bypassTimeoutSec });
      return this.bypassState;
    });

  cancelBypass = () =>
    this.respond((): void => {
      this.setBypass({ armed: false });
    });

  startOverride = (confirm: boolean) =>
    this.respond((): Override => {
      if (!confirm) fail(422, ErrorCode.ConfirmationRequired, 'Confirmation is required.');
      if (!this.cfg.dualSource || !this.cfg.oneSourceAtATime) {
        fail(
          409,
          ErrorCode.OverrideNotAvailable,
          'Override needs two sources and one source at a time.',
        );
      }
      if (!this.overrideState.active) this.setOverride({ active: true, since: this.now() });
      this.promoteQueue();
      return this.overrideState;
    });

  clearOverride = () =>
    this.respond((): void => {
      this.setOverride({ active: false }); // running zones keep running
    });

  // ---- History ----

  runs = (query: RunsQuery = {}) =>
    this.respond((): RunsPage => {
      const limit = Math.min(Math.max(query.limit ?? 50, 1), 200);
      const latest = this.runList.reduce((max, r) => Math.max(max, r.id), 0);
      let matches = this.runList.filter(
        (r) =>
          (query.zoneId === undefined || r.zoneId === query.zoneId) &&
          (query.sourceId === undefined || r.sourceId === query.sourceId) &&
          (query.result === undefined || r.result === query.result) &&
          (!query.problems || isProblemResult(r.result)),
      );
      const since = query.since;
      const before = query.before;
      if (since !== undefined) {
        matches = matches.filter((r) => r.id > since).sort((a, b) => a.id - b.id);
      } else {
        if (before !== undefined) matches = matches.filter((r) => r.id < before);
        matches.sort((a, b) => b.id - a.id);
      }
      const page = matches.slice(0, limit);
      const last = page[page.length - 1];
      const more = matches.length > page.length;
      return { runs: page, next: more && last ? last.id : null, latest };
    });

  /**
   * Development only: a month of past runs, with the odd problem among them, and a year of kept
   * monthly totals, so History has something to show. Call it before anything is started, so the
   * run ids stay in the order the runs happened.
   */
  seedHistory(): void {
    const now = this.now();
    const offSec = posixOffsetMin(this.timeZone.posix, now) * 60;
    const todayStart = Math.floor((now + offSec) / DAY) * DAY - offSec;
    const clock = (hhmm: string): number => {
      const [h = 0, m = 0] = hhmm.split(':').map(Number);
      return h * 3600 + m * 60;
    };
    const made: Omit<Run, 'id'>[] = [];
    const add = (
      zoneId: number,
      sourceId: SourceId,
      startedAt: number,
      plannedSec: number,
      actualSec: number,
      result: RunResult,
      origin: Run['origin'],
      extra: Partial<Run> = {},
    ): void => {
      const zone = this.zoneList.find((z) => z.id === zoneId);
      const source = this.sourceList.find((s) => s.id === sourceId);
      if (!zone || startedAt >= now) return;
      made.push({
        zoneId,
        zoneOutput: zone.output,
        zoneName: zone.name,
        sourceId,
        origin,
        startedAt,
        startTimeReliable: true,
        plannedSec,
        actualSec,
        result,
        ...(source?.flowMeter && result !== RunResult.Rejected && result !== RunResult.Skipped
          ? { litres: Math.round(actualSec * 0.2 * (1 + (zoneId % 3) * 0.1)) }
          : {}),
        ...extra,
      });
    };
    const schedule = (name: string): Run['origin'] => ({
      type: QueueOrigin.Schedule,
      scheduleName: name,
    });
    const manual: Run['origin'] = { type: QueueOrigin.Manual };

    for (let ago = 30; ago >= 0; ago--) {
      const day = todayStart - ago * DAY;
      const weekday = (new Date((day + offSec) * 1000).getUTCDay() + 6) % 7; // Monday is 0
      // Back lawns: Tuesday, Thursday, Saturday, one zone after another, on the second source.
      if ([1, 3, 5].includes(weekday)) {
        let at = day + clock('05:00');
        for (const [zoneId, sec] of [
          [2, 1200],
          [8, 1200],
          [10, 600],
        ] as const) {
          add(zoneId, 2, at, sec, sec, RunResult.Completed, schedule('Back lawns'));
          at += sec;
        }
      }
      // Morning beds: weekdays, two at once then the last.
      if (weekday < 5) {
        const at = day + clock('06:30');
        add(3, 1, at, 900, 900, RunResult.Completed, schedule('Morning beds'), { ranWith: [4] });
        add(4, 1, at, 900, 900, RunResult.Completed, schedule('Morning beds'), { ranWith: [3] });
        add(5, 1, at + 900, 900, 900, RunResult.Completed, schedule('Morning beds'));
      }
      // Front lawns: every evening.
      let at = day + clock('18:30');
      for (const zoneId of [1, 2]) {
        add(zoneId, 1, at, 1200, 1200, RunResult.Completed, schedule('Front lawns'));
        at += 1200;
      }
    }

    const on = (ago: number, hhmm: string): number => todayStart - ago * DAY + clock(hhmm);
    // The odd problem, so the Problems filter and the warning marks have something to show.
    add(11, 2, on(1, '19:12'), 900, 400, RunResult.Stopped, manual);
    add(2, 1, on(2, '20:10'), 1200, 195, RunResult.StopAll, manual);
    add(4, 2, on(3, '18:40'), 600, 0, RunResult.Rejected, manual, {
      reason: ErrorCode.ZoneSourceNotAllowed,
    });
    add(6, 1, on(5, '14:03'), 600, 260, RunResult.Interrupted, manual, {
      note: 'Power was lost during the run.',
    });
    add(6, 1, on(6, '14:03'), 600, 600, RunResult.NoFlow, manual, { litres: 0 });
    add(3, 1, on(12, '06:30'), 900, 0, RunResult.Skipped, schedule('Morning beds'), {
      note: 'The controller was off at 06:30.',
    });

    made.sort((a, b) => a.startedAt - b.startedAt);
    for (const run of made) this.runList.push({ id: this.nextRunId++, ...run });

    // Kept monthly totals for the year before this month, busiest in summer (the southern one).
    const thisMonth = this.localDate(now);
    const year = Number(thisMonth.slice(0, 4));
    const month = Number(thisMonth.slice(5, 7));
    for (let back = 1; back <= 13; back++) {
      const d = new Date(Date.UTC(year, month - 1 - back, 1));
      const m = d.getUTCMonth() + 1;
      const key = `${d.getUTCFullYear()}-${String(m).padStart(2, '0')}`;
      const factor = 0.6 + 0.4 * Math.cos(((m - 0.5) / 12) * 2 * Math.PI);
      const zones: ZoneTotal[] = this.zoneList.slice(0, 8).map((z) => {
        const sec = Math.round((((z.id % 4) + 2) * 3600 * factor) / 60) * 60;
        return {
          zoneId: z.id,
          zoneOutput: z.output,
          zoneName: z.name,
          sec,
          runs: Math.round(sec / 900),
          problems: back % 5 === 0 && z.id === 4 ? 1 : 0,
          litres: Math.round(sec * 0.2),
        };
      });
      const sources: SourceTotal[] = this.sourceList.map((s) => {
        const sec = zones
          .filter((z) => (z.zoneId % 2 === 0 ? 2 : 1) === s.id)
          .reduce((t, z) => t + z.sec, 0);
        return { sourceId: s.id, sec, ...(s.flowMeter ? { litres: Math.round(sec * 0.2) } : {}) };
      });
      this.rollups.set(key, {
        key,
        sources,
        zones: zones.map(({ litres, ...rest }) =>
          this.sourceList.some((s) => s.flowMeter && s.id === (rest.zoneId % 2 === 0 ? 2 : 1))
            ? { ...rest, litres }
            : rest,
        ),
        problems: zones.reduce((t, z) => t + z.problems, 0),
      });
    }
  }

  /** The controller's date for a moment, "YYYY-MM-DD". */
  private localDate(sec: number): string {
    return isoDate(new Date((sec + posixOffsetMin(this.timeZone.posix, sec) * 60) * 1000));
  }

  /** Water and time for a set of runs, split by source and by zone. */
  private totalsOf(key: string, runs: Run[]): PeriodTotals {
    const sources: SourceTotal[] = this.sourceList.map((s) => {
      const mine = runs.filter((r) => r.sourceId === s.id);
      return {
        sourceId: s.id,
        sec: mine.reduce((t, r) => t + r.actualSec, 0),
        ...(s.flowMeter ? { litres: mine.reduce((t, r) => t + (r.litres ?? 0), 0) } : {}),
      };
    });
    const byZone = new Map<number, ZoneTotal>();
    for (const r of runs) {
      const z = byZone.get(r.zoneId) ?? {
        zoneId: r.zoneId,
        zoneOutput: r.zoneOutput,
        zoneName: r.zoneName,
        sec: 0,
        runs: 0,
        problems: 0,
      };
      z.sec += r.actualSec;
      z.runs += 1;
      if (isProblemResult(r.result)) z.problems += 1;
      if (r.litres !== undefined) {
        z.litres = (z.litres ?? 0) + r.litres;
        if (r.ranWith && r.ranWith.length > 0) z.litresEstimated = true;
      }
      byZone.set(r.zoneId, z);
    }
    return {
      key,
      sources,
      zones: [...byZone.values()].sort((a, b) => a.zoneOutput - b.zoneOutput),
      problems: runs.filter((r) => isProblemResult(r.result)).length,
    };
  }

  dailyTotals = (from: string, to: string) =>
    this.respond((): PeriodTotals[] => {
      const days = new Map<string, Run[]>();
      for (const r of this.runList) {
        const day = this.localDate(r.startedAt);
        days.set(day, [...(days.get(day) ?? []), r]);
      }
      const out: PeriodTotals[] = [];
      const end = Date.parse(`${to}T00:00:00Z`);
      for (let t = Date.parse(`${from}T00:00:00Z`); t <= end && out.length < 400; t += DAY * 1000) {
        const key = isoDate(new Date(t));
        out.push(this.totalsOf(key, days.get(key) ?? []));
      }
      return out;
    });

  /** The months with data: kept totals for older ones, worked out from the runs for this one. */
  private monthTotals(): PeriodTotals[] {
    const thisMonth = this.localDate(this.now()).slice(0, 7);
    const current = this.runList.filter((r) => this.localDate(r.startedAt).startsWith(thisMonth));
    return [
      ...[...this.rollups.values()].filter((m) => m.key !== thisMonth),
      this.totalsOf(thisMonth, current),
    ].sort((a, b) => a.key.localeCompare(b.key));
  }

  monthlyTotals = (year: number) =>
    this.respond((): PeriodTotals[] =>
      structuredClone(this.monthTotals().filter((m) => m.key.startsWith(`${year}-`))),
    );

  yearlyTotals = () =>
    this.respond((): PeriodTotals[] => {
      const years = new Map<string, PeriodTotals[]>();
      for (const m of this.monthTotals()) {
        const y = m.key.slice(0, 4);
        years.set(y, [...(years.get(y) ?? []), m]);
      }
      return [...years.entries()].map(([key, months]) => mergeTotals(key, months));
    });

  zoneSummary = (zoneId: number) =>
    this.respond((): ZoneSummary => {
      const thisMonth = this.localDate(this.now()).slice(0, 7);
      const mine = this.runList.filter((r) => r.zoneId === zoneId);
      const month = mine.filter((r) => this.localDate(r.startedAt).startsWith(thisMonth));
      const metered = this.sourceList.some(
        (s) => s.flowMeter && month.some((r) => r.sourceId === s.id),
      );
      const interrupted = mine
        .filter((r) => r.result === RunResult.Interrupted)
        .sort((a, b) => b.startedAt - a.startedAt)[0];
      return {
        zoneId,
        runsThisMonth: month.length,
        secThisMonth: month.reduce((t, r) => t + r.actualSec, 0),
        ...(metered ? { litresThisMonth: month.reduce((t, r) => t + (r.litres ?? 0), 0) } : {}),
        ...(interrupted ? { lastInterruptedAt: interrupted.startedAt } : {}),
      };
    });

  siteMap = () => this.respond((): SiteMap => structuredClone(this.mapState));

  mapImageUrl = (): string => this.mapImage;

  saveMapLayout = (layout: MapLayout, rev?: number) =>
    this.respond((): SiteMap => {
      this.checkRev(this.mapState.rev, rev);
      this.checkLayout(layout);
      this.mapState = {
        ...this.mapState,
        rev: this.mapState.rev + 1,
        layout: structuredClone(layout),
      };
      this.emit({ type: 'config', resource: 'Map', rev: this.mapState.rev });
      return structuredClone(this.mapState);
    });

  uploadMapImage = (image: Blob, rev?: number) =>
    this.respond((): SiteMap => {
      this.checkRev(this.mapState.rev, rev);
      if (image.size === 0)
        fail(400, ErrorCode.InvalidValue, 'The picture is empty.', { field: 'image' });
      // The layout stays exactly as it was. The client saves a new one if it wants to move zones.
      this.mapImage =
        typeof URL.createObjectURL === 'function' ? URL.createObjectURL(image) : DEMO_MAP_IMAGE;
      this.mapState = { ...this.mapState, present: true, rev: this.mapState.rev + 1 };
      this.emit({ type: 'config', resource: 'Map', rev: this.mapState.rev });
      return structuredClone(this.mapState);
    });

  deleteMapImage = (rev?: number) =>
    this.respond((): SiteMap => {
      this.checkRev(this.mapState.rev, rev);
      // The layout is kept, only hidden, so uploading a picture again brings it back.
      this.mapState = { ...this.mapState, present: false, rev: this.mapState.rev + 1 };
      this.emit({ type: 'config', resource: 'Map', rev: this.mapState.rev });
      return structuredClone(this.mapState);
    });

  /** The rules from decision 0012. The firmware checks the same ones. */
  private checkLayout(layout: MapLayout): void {
    const refuse = (field: string, reason: MapInvalidReason, message: string): never =>
      fail(422, ErrorCode.MapInvalid, message, { field, reason });
    if (
      !Number.isFinite(layout.aspect) ||
      layout.aspect < MAP_LIMITS.minAspect ||
      layout.aspect > MAP_LIMITS.maxAspect
    ) {
      refuse('aspect', MapInvalidReason.AspectOutOfRange, 'The picture is too wide or too tall.');
    }
    if (layout.lines !== undefined && !Object.values(LineWeight).includes(layout.lines)) {
      refuse('lines', MapInvalidReason.LinesInvalid, 'That is not a way to draw the zones.');
    }
    const seen = new Set<number>();
    layout.zones.forEach((zone, i) => {
      const field = `zones[${i}]`;
      if (!this.zoneList.some((z) => z.id === zone.zoneId)) {
        refuse(field, MapInvalidReason.UnknownZone, 'That zone does not exist.');
      }
      if (seen.has(zone.zoneId)) {
        refuse(field, MapInvalidReason.DuplicateZone, 'A zone can be placed only once.');
      }
      seen.add(zone.zoneId);
      const count = zone.points.length;
      if (count < MAP_LIMITS.minPoints) {
        refuse(
          `${field}.points`,
          MapInvalidReason.TooFewPoints,
          'A zone needs three corners at least.',
        );
      }
      if (count > MAP_LIMITS.maxPoints) {
        refuse(`${field}.points`, MapInvalidReason.TooManyPoints, 'A zone has too many corners.');
      }
      if (zone.shape === MapShape.Box && count !== MAP_LIMITS.boxPoints) {
        refuse(`${field}.points`, MapInvalidReason.BoxNeedsFourPoints, 'A box has four corners.');
      }
      for (const p of zone.points) {
        const inside = (n: number) => Number.isFinite(n) && n >= 0 && n <= 1;
        if (!inside(p.x) || !inside(p.y)) {
          refuse(
            `${field}.points`,
            MapInvalidReason.PointOutOfRange,
            'A corner is off the picture.',
          );
        }
      }
    });
  }

  lastStarts = () =>
    this.respond((): ZoneLastStart[] => {
      const latest = new Map<number, ZoneLastStart>();
      // Newest first. A rejected start never ran and a skipped step never started.
      for (const run of [...this.runList].sort((a, b) => b.id - a.id)) {
        if (run.result === RunResult.Rejected || run.result === RunResult.Skipped) continue;
        if (latest.has(run.zoneId) || !this.zoneList.some((z) => z.id === run.zoneId)) continue;
        latest.set(run.zoneId, {
          zoneId: run.zoneId,
          durationSec: run.plannedSec,
          sourceId: run.sourceId,
        });
      }
      return [...latest.values()];
    });

  run = (id: number) =>
    this.respond((): Run => {
      const found = this.runList.find((r) => r.id === id);
      if (!found) fail(404, ErrorCode.InvalidValue, 'Run not found.');
      return found;
    });

  // ---- Live stream ----

  events(handler: EventHandler): () => void {
    this.handlers.add(handler);
    handler({ type: 'hello', now: this.now() });
    return () => {
      this.handlers.delete(handler);
    };
  }

  // ---- Internals ----

  /** Apply the simulated delay and return a copy, as if the data had crossed the network as JSON. */
  private respond<T>(work: () => T): Promise<T> {
    return new Promise((resolve, reject) => {
      if (!this.reachable) {
        reject(new TypeError('Failed to fetch'));
        return;
      }
      const run = (): void => {
        try {
          resolve(structuredClone(work()));
        } catch (e) {
          reject(e);
        }
      };
      if (this.latencyMs > 0) setTimeout(run, this.latencyMs);
      else run();
    });
  }

  private emit(event: ControllerEvent): void {
    if (!this.reachable) return;
    for (const handler of this.handlers) handler(structuredClone(event));
  }

  private findZone(id: number): Zone {
    const zone = this.zoneList.find((z) => z.id === id);
    if (!zone) fail(404, ErrorCode.ZoneNotFound, 'Zone not found.', { params: { zoneId: id } });
    return zone;
  }

  private findSource(id: number): Source {
    const source = this.sourceList.find((s) => s.id === id);
    if (!source) {
      fail(404, ErrorCode.SourceNotFound, 'Source not found.', { params: { sourceId: id } });
    }
    return source;
  }

  private findSchedule(id: number): Schedule {
    const s = this.scheduleList.find((x) => x.id === id);
    if (!s) {
      fail(404, ErrorCode.ScheduleNotFound, 'Schedule not found.', { params: { scheduleId: id } });
    }
    return s;
  }

  private checkRev(current: number, sent: number | undefined): void {
    if (sent !== undefined && sent !== current) {
      fail(412, ErrorCode.RevisionMismatch, 'This was changed elsewhere. Reload and try again.');
    }
  }

  private requireValue<T>(value: T, allowed: T[], field: string): void {
    if (!allowed.includes(value)) {
      fail(400, ErrorCode.InvalidValue, `${field} is not valid.`, { field });
    }
  }

  private requireSourceUsable(sourceId: number): void {
    if (sourceId !== 1 && !(sourceId === 2 && this.cfg.dualSource)) {
      fail(400, ErrorCode.SourceNotFound, 'That source is not in use.', { field: 'sourceId' });
    }
  }

  /** Trim, collapse repeated spaces, then validate. Never strips characters. */
  private cleanName(raw: unknown): string {
    const check = checkName(typeof raw === 'string' ? raw : '', this.lim.nameMaxLength);
    if (check.ok) return check.name;
    const message = {
      [NameInvalidReason.Empty]: 'A name is required.',
      [NameInvalidReason.TooLong]: `A name can be at most ${this.lim.nameMaxLength} characters.`,
      [NameInvalidReason.InvalidCharacter]: 'That name has a character that is not allowed.',
    }[check.reason];
    return fail(400, ErrorCode.NameInvalid, message, { field: 'name', reason: check.reason });
  }

  /** The output must exist and be free, or already belong to `ownSourceId`. */
  private checkOutput(output: number, ownSourceId?: SourceId): void {
    if (!Number.isInteger(output) || output < 1 || output > this.lim.outputCount) {
      fail(400, ErrorCode.InvalidValue, 'That output does not exist.', { field: 'output' });
    }
    const taken =
      this.zoneList.some((z) => z.output === output) ||
      this.sourceList.some((s) => s.output === output && s.id !== ownSourceId);
    if (taken) {
      fail(409, ErrorCode.OutputNotFree, `Output ${output} is in use.`, { params: { output } });
    }
  }

  private isAllowed(zone: Zone, sourceId: SourceId): boolean {
    if (zone.allowedWater === AllowedWater.Either) return true;
    const only = sourceId === 1 ? AllowedWater.FirstSourceOnly : AllowedWater.SecondSourceOnly;
    return zone.allowedWater === only;
  }

  private isBusy(zoneId: number): boolean {
    return (
      this.runningList.some((r) => r.zoneId === zoneId) ||
      this.queueList.some((q) => q.zoneId === zoneId)
    );
  }

  private stateOf(sourceId: SourceId): SourceState {
    return this.runningList.some((r) => r.sourceId === sourceId)
      ? SourceState.Open
      : SourceState.Closed;
  }

  /**
   * How many valves would be open if one more zone started on this source: the running zones, this
   * zone, and one valve for each automatic source that has a zone running (this one included).
   */
  private valvesWith(sourceId: SourceId, running: RunningRec[] = this.runningList): number {
    const open = new Set(running.map((r) => r.sourceId));
    open.add(sourceId);
    const sourceValves = [...open].filter(
      (id) => this.sourceList.find((s) => s.id === id)?.switching === SourceSwitching.Automatic,
    ).length;
    return running.length + 1 + sourceValves;
  }

  private canStartNow(sourceId: SourceId): boolean {
    if (this.runningList.length >= this.cfg.maxZonesAtOnce) return false;
    if (this.valvesWith(sourceId) > this.lim.maxValvesEnergised) return false;
    const limit = this.sourceList.find((s) => s.id === sourceId)?.maxZonesAtOnce;
    if (
      limit !== undefined &&
      this.runningList.filter((r) => r.sourceId === sourceId).length >= limit
    ) {
      return false;
    }
    if (this.overrideState.active || !this.cfg.oneSourceAtATime) return true;
    return this.runningList.every((r) => r.sourceId === sourceId);
  }

  private beginRun(
    zoneId: number,
    sourceId: SourceId,
    plannedSec: number,
    origin: QueueOrigin,
    scheduleId?: number,
  ): void {
    const wasClosed = this.stateOf(sourceId) === SourceState.Closed;
    this.runningList.push({
      zoneId,
      sourceId,
      startedAt: this.now(),
      plannedSec,
      origin,
      ...(scheduleId !== undefined ? { scheduleId } : {}),
    });
    this.emit({ type: 'running', items: this.runningList.map(toRunningItem) });
    if (wasClosed) this.emit({ type: 'sourceStatus', id: sourceId, state: SourceState.Open });
  }

  private finishRun(rec: RunningRec, result: RunResult): void {
    const zone = this.zoneList.find((z) => z.id === rec.zoneId);
    const source = this.sourceList.find((s) => s.id === rec.sourceId);
    const actualSec = Math.min(this.now() - rec.startedAt, rec.plannedSec);
    const scheduleName =
      rec.scheduleId !== undefined
        ? this.scheduleList.find((s) => s.id === rec.scheduleId)?.name
        : undefined;
    const run: Run = {
      id: this.nextRunId++,
      zoneId: rec.zoneId,
      zoneOutput: zone?.output ?? 0,
      zoneName: zone?.name ?? 'Removed zone',
      sourceId: rec.sourceId,
      origin: {
        type: rec.origin,
        ...(rec.scheduleId !== undefined ? { scheduleId: rec.scheduleId, scheduleName } : {}),
      },
      startedAt: rec.startedAt,
      startTimeReliable: true,
      plannedSec: rec.plannedSec,
      actualSec,
      result,
      ...(source?.flowMeter ? { litres: Math.round(actualSec * 0.2) } : {}),
    };
    this.runList.push(run);
    this.runningList = this.runningList.filter((r) => r !== rec);
    this.emit({ type: 'run', run });
    this.emit({ type: 'running', items: this.runningList.map(toRunningItem) });
    if (this.stateOf(rec.sourceId) === SourceState.Closed) {
      this.emit({ type: 'sourceStatus', id: rec.sourceId, state: SourceState.Closed });
    }
    this.promoteQueue();
  }

  /** Start waiting items, in order, while the rules allow. */
  private promoteQueue(): void {
    let changed = false;
    for (;;) {
      const next = this.queueList.find((q) => this.canStartNow(q.sourceId));
      if (!next) break;
      this.queueList = this.queueList.filter((q) => q !== next);
      this.beginRun(next.zoneId, next.sourceId, next.durationSec, next.origin, next.scheduleId);
      changed = true;
    }
    if (changed) this.emit({ type: 'queue', items: this.queueList.map(toQueueItem) });
  }

  private setBypass(value: Bypass): void {
    if (!value.armed && !this.bypassState.armed) return;
    this.bypassState = value;
    this.emit({ type: 'bypass', value });
  }

  private setOverride(value: Override): void {
    if (value.active === this.overrideState.active) return;
    this.overrideState = value;
    this.emit({ type: 'override', value });
  }

  // ---- Schedules ----

  private throwFirst(errors: ApiErrorBody[]): void {
    const first = errors[0];
    if (first) throw new ApiError(first.code === ErrorCode.NameInvalid ? 400 : 422, first);
  }

  private scheduleErrors(draft: ScheduleDraft): ApiErrorBody[] {
    const errors: ApiErrorBody[] = [];
    const bad = (field: string, message: string, params?: ErrorParams): void => {
      errors.push({
        code: ErrorCode.ScheduleInvalid,
        message,
        field,
        ...(params ? { params } : {}),
      });
    };
    try {
      this.cleanName(draft.name);
    } catch (e) {
      if (e instanceof ApiError) {
        errors.push({ code: e.code, message: e.message, field: 'name', reason: e.reason });
      }
    }
    if (!TIME_PATTERN.test(draft.startTime)) bad('startTime', 'Start time must be HH:MM.');
    if (draft.repeat.type === RepeatType.Weekly) {
      if (draft.repeat.days.length !== 7) bad('repeat', 'Pick days of the week.');
      else if (!draft.repeat.days.some(Boolean)) bad('repeat', 'Choose at least one day.');
    } else if (!DATE_PATTERN.test(draft.repeat.date)) {
      bad('repeat', 'A date is required.');
    }
    if (draft.sourceId !== 1 && !(draft.sourceId === 2 && this.cfg.dualSource)) {
      bad('sourceId', 'That source is not in use.');
    }
    if (
      !Number.isInteger(draft.zonesAtOnce) ||
      draft.zonesAtOnce < 1 ||
      draft.zonesAtOnce > this.cfg.maxZonesAtOnce
    ) {
      bad('zonesAtOnce', `Zones at once must be 1 to ${this.cfg.maxZonesAtOnce}.`, {
        max: this.cfg.maxZonesAtOnce,
      });
    }
    const seen = new Set<number>();
    for (const z of draft.zones) {
      if (!this.zoneList.some((x) => x.id === z.zoneId) || seen.has(z.zoneId)) {
        bad('zones', 'A zone is missing or repeated.');
      }
      seen.add(z.zoneId);
      if (
        !Number.isInteger(z.durationSec) ||
        z.durationSec < 1 ||
        z.durationSec > this.lim.maxRunSec
      ) {
        bad('zones', 'A zone time is out of range.', { maxSec: this.lim.maxRunSec });
      }
    }
    return errors;
  }

  /** Total run time, running `zonesAtOnce` zones together in turn. */
  private totalSec(s: Pick<Schedule, 'zones' | 'zonesAtOnce'>): number {
    const per = Math.max(1, s.zonesAtOnce);
    let total = 0;
    for (let i = 0; i < s.zones.length; i += per) {
      total += Math.max(...s.zones.slice(i, i + per).map((z) => z.durationSec));
    }
    return total;
  }

  private startSec(s: Schedule): number {
    const m = TIME_PATTERN.exec(s.startTime);
    return m ? Number(m[1]) * 3600 + Number(m[2]) * 60 : 0;
  }

  private daysOf(s: Schedule): Set<number> {
    if (s.repeat.type === RepeatType.Weekly) {
      return new Set(s.repeat.days.flatMap((on, i) => (on ? [i] : [])));
    }
    return new Set([weekdayMonFirst(new Date(`${s.repeat.date}T00:00:00Z`))]);
  }

  private scheduleWarnings(s: Schedule): ScheduleWarning[] {
    const warnings: ScheduleWarning[] = [];
    if (s.zones.length === 0) warnings.push(ScheduleWarning.NoZones);
    const start = this.startSec(s);
    const end = start + this.totalSec(s);
    if (end > DAY) warnings.push(ScheduleWarning.EndsAfterMidnight);
    const notAllowed = s.zones.some((sz) => {
      const zone = this.zoneList.find((x) => x.id === sz.zoneId);
      return zone !== undefined && !this.isAllowed(zone, s.sourceId);
    });
    if (notAllowed) warnings.push(ScheduleWarning.ZoneNotAllowedOnSource);
    const mine = this.daysOf(s);
    const overlaps = this.scheduleList.some((o) => {
      if (o.id === s.id || ![...this.daysOf(o)].some((d) => mine.has(d))) return false;
      const oStart = this.startSec(o);
      return start < oStart + this.totalSec(o) && oStart < end;
    });
    if (overlaps) warnings.push(ScheduleWarning.OverlapsOtherSchedule);
    return warnings;
  }

  private decorate(s: Schedule): Schedule {
    const nextRunAt = this.computeNextRun(s);
    const out: Schedule = { ...s, warnings: this.scheduleWarnings(s) };
    if (nextRunAt !== undefined) {
      out.nextRunAt = nextRunAt;
      out.estimatedEndAt = nextRunAt + this.totalSec(s);
    }
    return out;
  }

  private computeNextRun(s: Schedule): number | undefined {
    if (s.zones.length === 0 || s.enabled === false) return undefined;
    const now = this.now();
    const startSec = this.startSec(s);
    // Days are the controller's own days. The offset at this moment is close enough for the mock.
    const zoneSec = posixOffsetMin(this.timeZone.posix, now) * 60;
    const localMidnight = Math.floor((now + zoneSec) / DAY) * DAY;
    for (let d = 0; d < 400; d++) {
      const day = new Date((localMidnight + d * DAY) * 1000);
      const at = localMidnight + d * DAY - zoneSec + startSec;
      if (at <= now) continue;
      const date = isoDate(day);
      const occurs =
        s.repeat.type === RepeatType.Once
          ? s.repeat.date === date
          : s.repeat.days[weekdayMonFirst(day)];
      if (!occurs) continue;
      if (s.pausedUntil && date < s.pausedUntil) continue;
      if (this.skipped.has(`${s.id}:${date}`)) continue;
      if (s.season && !inSeason(s.season, day.getUTCMonth() + 1, day.getUTCDate())) continue;
      return at;
    }
    return undefined;
  }

  // ---- Example data ----

  private seed(sourcesOnly: boolean, demoZones: number): void {
    this.sourceList = [
      {
        id: 1,
        name: 'Mains',
        icon: 'Droplet',
        colour: '#9dd3ff',
        switching: SourceSwitching.Automatic,
        output: 1,
        flowMeter: true,
        rev: 1,
      },
      {
        id: 2,
        name: 'Recycled',
        icon: 'CloudRain',
        colour: '#d4f26b',
        switching: SourceSwitching.Automatic,
        output: 2,
        flowMeter: false,
        rev: 1,
      },
    ];
    if (sourcesOnly) return;
    const names = [
      'Front lawn',
      'Back lawn',
      'Veg beds',
      'Herbs',
      'Hedge',
      'Fruit trees',
      'Greenhouse',
      'Side border',
      'Orchard south',
      'Pond edge',
      'Veg bed A',
      'Veg bed B',
      'Herb spiral',
      'Rose bed',
      'Succulents',
      'Patio pots',
      'Compost corner',
    ];
    this.zoneList = names
      .slice(0, Math.min(Math.max(demoZones, 8), names.length))
      .map((name, i) => ({
        id: this.nextZoneId++,
        output: i + 3,
        name,
        allowedWater:
          name.startsWith('Veg bed') || name.startsWith('Herb')
            ? AllowedWater.FirstSourceOnly
            : AllowedWater.Either,
        rev: 1,
      }));
    this.mapState = { present: true, rev: 1, layout: demoLayout() };
    if (this.zoneList.length > AUTO_SEARCH_ABOVE_ZONES) this.cfg.searchAndFilters = true;
    this.scheduleList = [
      {
        id: this.nextScheduleId++,
        name: 'Morning lawns',
        startTime: '05:30',
        repeat: { type: RepeatType.Weekly, days: [true, false, true, false, true, false, false] },
        sourceId: 2,
        zones: [
          { zoneId: 1, durationSec: 900 },
          { zoneId: 2, durationSec: 900 },
        ],
        zonesAtOnce: 1,
        rev: 1,
      },
    ];
    const now = this.now();
    const history: [number, SourceId, number, RunResult][] = [
      [1, 2, 1, RunResult.Completed],
      [2, 2, 1, RunResult.Completed],
      [3, 1, 2, RunResult.Stopped],
      [4, 1, 2, RunResult.Completed],
    ];
    history.forEach(([zoneId, sourceId, daysAgo, result], i) => {
      const zone = this.zoneList.find((z) => z.id === zoneId);
      if (!zone) return;
      this.runList.push({
        id: this.nextRunId++,
        zoneId,
        zoneOutput: zone.output,
        zoneName: zone.name,
        sourceId,
        origin: { type: QueueOrigin.Manual },
        startedAt: now - daysAgo * DAY + i * 1200,
        startTimeReliable: true,
        plannedSec: 900,
        actualSec: result === RunResult.Stopped ? 420 : 900,
        result,
      });
    });
  }
}
