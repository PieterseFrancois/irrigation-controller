// SPDX-License-Identifier: MIT
import { batch, computed, signal } from '@preact/signals';
import type {
  ClockInfo,
  ControllerInfo,
  Alert,
  Bypass,
  ControllerAdapter,
  ControllerEvent,
  Limits,
  OutputInfo,
  Override,
  QueueItem,
  RunningItem,
  Schedule,
  Settings,
  SiteMap,
  WifiStatus,
  Source,
  SourceStatus,
  Zone,
} from '@irrigation/api';
import { lastStartsFrom, withRun, type LastStart } from './lastStarts';
import { createResource } from './resource';

export enum Connection {
  /** The stream is open but nothing has arrived yet. */
  Connecting = 'Connecting',
  Online = 'Online',
  /** Nothing has arrived for longer than the heartbeat timeout. */
  Offline = 'Offline',
}

export type StoreOptions = {
  /** Silence longer than this means offline. The device sends a heartbeat every 10 s. Default 30 s. */
  heartbeatTimeoutMs?: number;
  /** Seconds since 1970 on this device's clock. Inject in tests. */
  wallClock?: () => number;
};

/**
 * The app's view of the controller. It opens the live stream first, and each time the controller
 * says hello (the first connection and every reconnection) it fetches everything again. After that
 * live events keep it current. There is no snapshot on the stream, so this is how a missed event
 * is repaired.
 */
export function createStore(controller: ControllerAdapter, options: StoreOptions = {}) {
  const heartbeatTimeoutMs = options.heartbeatTimeoutMs ?? 30_000;
  const wallClock = options.wallClock ?? (() => Date.now() / 1000);

  // Configuration
  const limits = createResource<Limits>(() => controller.limits());
  const outputs = createResource<OutputInfo[]>(() => controller.outputs());
  const zones = createResource<Zone[]>(() => controller.zones());
  const sources = createResource<Source[]>(() => controller.sources());
  const settings = createResource<Settings>(() => controller.settings());
  const schedules = createResource<Schedule[]>(() => controller.schedules());
  /** Where the zones sit on the site map. The picture is loaded by the browser from its own address. */
  const siteMap = createResource<SiteMap>(() => controller.siteMap());

  // Live state
  const running = createResource<RunningItem[]>(() => controller.running());
  const queue = createResource<QueueItem[]>(() => controller.queue());
  const bypass = createResource<Bypass>(() => controller.bypass());
  const override = createResource<Override>(() => controller.override());
  const alerts = createResource<Alert[]>(() => controller.alerts());
  const sourceStatus = createResource<SourceStatus[]>(() => controller.sourceStatus());
  const controllerInfo = createResource<ControllerInfo>(() => controller.controllerInfo());
  /** Whether the controller is on its own setup hotspot or on a home network, and how a join is going. */
  const wifi = createResource<WifiStatus>(() => controller.wifiStatus());
  /** Where the clock got its time from, and whether it is valid. */
  const clock = createResource<ClockInfo>(() => controller.clock());
  const nextSchedule = createResource<Schedule | null>(() => controller.nextSchedule());
  /** What each zone was last started with. A zone that never ran has none. */
  const lastStarts = createResource<Map<number, LastStart>>(async () =>
    lastStartsFrom(await controller.lastStarts()),
  );

  const everything = [
    limits,
    outputs,
    zones,
    sources,
    settings,
    schedules,
    siteMap,
    running,
    queue,
    bypass,
    override,
    alerts,
    sourceStatus,
    nextSchedule,
    lastStarts,
    controllerInfo,
    clock,
    wifi,
  ];

  const connection = signal(Connection.Connecting);
  /**
   * False only once the controller has gone quiet. Anything that starts or changes something is
   * disabled then. Stopping stays possible: it is a safety action, and it can only fail with a message.
   */
  const online = computed(() => connection.value !== Connection.Offline);
  /** Bumps whenever a run finishes, so History and totals know to fetch again. */
  const runsVersion = signal(0);
  /** Controller time in seconds, updated every second. Countdowns read this. */
  const clockOffset = signal(0);
  const nowSec = signal(Math.floor(wallClock()));
  /** Controller time, in seconds, of the last thing heard from it. Undefined until the first. */
  const lastHeardAt = signal<number | undefined>(undefined);

  const zonesById = computed(() => new Map((zones.data.value ?? []).map((z) => [z.id, z])));
  const sourcesById = computed(() => new Map((sources.data.value ?? []).map((s) => [s.id, s])));
  /** The sources the user can pick: the second one only exists with dual source on. */
  const activeSources = computed(() =>
    (sources.data.value ?? []).filter((s) => s.id === 1 || settings.data.value?.dualSource),
  );

  function refreshAll(): Promise<void[]> {
    return Promise.all(everything.map((r) => r.refresh()));
  }

  /** Read the clock again, for example after it was set by hand, and follow it from now on. */
  async function syncClock(): Promise<void> {
    await clock.refresh();
    const info = clock.data.value;
    if (info) clockOffset.value = info.now - wallClock();
  }

  function onConfig(resource: Extract<ControllerEvent, { type: 'config' }>['resource']): void {
    switch (resource) {
      case 'Zones':
        void zones.refresh();
        void outputs.refresh();
        void schedules.refresh();
        break;
      case 'Sources':
        void sources.refresh();
        void outputs.refresh();
        break;
      case 'Settings':
        void settings.refresh();
        break;
      case 'Schedules':
        void schedules.refresh();
        void nextSchedule.refresh();
        break;
      case 'Map':
        void siteMap.refresh();
        break;
      case 'Controller':
        void controllerInfo.refresh();
        void syncClock();
        break;
    }
  }

  function apply(event: ControllerEvent): void {
    switch (event.type) {
      case 'hello':
        clockOffset.value = event.now - wallClock();
        void refreshAll();
        break;
      case 'heartbeat':
        break;
      case 'running':
        running.set(event.items);
        break;
      case 'queue':
        queue.set(event.items);
        break;
      case 'bypass':
        bypass.set(event.value);
        break;
      case 'override':
        override.set(event.value);
        break;
      case 'alert':
        if ('raised' in event) {
          const raised = event.raised;
          alerts.update((list) => [...list.filter((a) => a.id !== raised.id), raised]);
        } else {
          const cleared = event.cleared;
          alerts.update((list) => list.filter((a) => a.id !== cleared));
        }
        break;
      case 'sourceStatus': {
        const { id, state } = event;
        sourceStatus.update((list) => list.map((s) => (s.id === id ? { ...s, state } : s)));
        break;
      }
      case 'wifi':
        wifi.set(event.status);
        break;
      case 'run':
        runsVersion.value += 1;
        lastStarts.update((current) => withRun(current, event.run));
        break;
      case 'config':
        onConfig(event.resource);
        break;
    }
  }

  /** Connect. Returns a function that disconnects. */
  function start(): () => void {
    let silence: ReturnType<typeof setTimeout> | undefined;
    const armWatchdog = (): void => {
      clearTimeout(silence);
      silence = setTimeout(() => {
        connection.value = Connection.Offline;
      }, heartbeatTimeoutMs);
    };

    const tick = setInterval(() => {
      nowSec.value = Math.floor(wallClock() + clockOffset.value);
    }, 1000);

    armWatchdog();
    const unsubscribe = controller.events((event) => {
      batch(() => {
        connection.value = Connection.Online;
        apply(event);
        lastHeardAt.value = Math.floor(wallClock() + clockOffset.value);
      });
      armWatchdog();
    });

    return () => {
      unsubscribe();
      clearTimeout(silence);
      clearInterval(tick);
    };
  }

  return {
    limits,
    outputs,
    zones,
    sources,
    settings,
    schedules,
    siteMap,
    running,
    queue,
    bypass,
    override,
    alerts,
    sourceStatus,
    nextSchedule,
    lastStarts,
    controllerInfo,
    clock,
    wifi,
    lastHeardAt,
    connection,
    online,
    runsVersion,
    nowSec,
    zonesById,
    sourcesById,
    activeSources,
    refreshAll,
    start,
  };
}

export type Store = ReturnType<typeof createStore>;

/** Whole seconds left on a running zone, never below zero. */
export function remainingSec(item: RunningItem, nowSec: number): number {
  return Math.max(0, item.startedAt + item.plannedSec - nowSec);
}
