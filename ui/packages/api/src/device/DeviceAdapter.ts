// SPDX-License-Identifier: MIT
/*
 * Talks to the real controller over `fetch` and `EventSource`.
 * Paths and payloads follow work/api.md. In production the UI is served by the controller,
 * so the default base path is relative. In development a Vite proxy forwards it to the device.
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
  ErrorCode,
  type Alert,
  type ApiErrorBody,
  type Bypass,
  type ClockInfo,
  type ControllerInfo,
  type Licence,
  type TimeZoneSetting,
  type Limits,
  type OutputInfo,
  type Override,
  type QueueItem,
  type PeriodTotals,
  type Run,
  type RunningItem,
  type RunsPage,
  type RunsQuery,
  type Schedule,
  type ScheduleDraft,
  type ScheduleValidation,
  type Settings,
  type MapLayout,
  type SiteMap,
  type WifiJoinRequest,
  type WifiNetwork,
  type WifiStatus,
  type Source,
  type SourceId,
  type SourceStatus,
  type StartOutcome,
  type Zone,
  type ZoneLastStart,
  type ZoneSummary,
} from '../types';

type Method = 'GET' | 'POST' | 'PUT' | 'DELETE';

/** Event names on the stream, each carrying JSON. */
const STREAM_EVENTS = [
  'hello',
  'heartbeat',
  'running',
  'queue',
  'bypass',
  'override',
  'alert',
  'sourceStatus',
  'run',
  'wifi',
  'config',
] as const;

export class DeviceAdapter implements ControllerAdapter {
  constructor(private readonly base = '/api/v1') {}

  private async request<T>(method: Method, path: string, body?: unknown, rev?: number): Promise<T> {
    const headers: Record<string, string> = {};
    // A picture goes up as it is, anything else as JSON.
    const raw = body instanceof Blob;
    if (raw) headers['Content-Type'] = body.type || 'application/octet-stream';
    else if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (rev !== undefined) headers['If-Match'] = String(rev);
    const response = await fetch(this.base + path, {
      method,
      headers,
      body: body === undefined ? undefined : raw ? body : JSON.stringify(body),
    });
    if (response.status === 204) return undefined as T;
    const text = await response.text();
    const data: unknown = text.length > 0 ? JSON.parse(text) : undefined;
    if (!response.ok) {
      const error = (data as { error?: ApiErrorBody } | undefined)?.error;
      throw new ApiError(
        response.status,
        error ?? { code: ErrorCode.InvalidValue, message: `Request failed (${response.status}).` },
      );
    }
    return data as T;
  }

  private get = <T>(path: string) => this.request<T>('GET', path);

  // ---- Live resources ----

  running = () => this.get<RunningItem[]>('/running');
  queue = () => this.get<QueueItem[]>('/queue');
  bypass = () => this.get<Bypass>('/bypass');
  override = () => this.get<Override>('/override');
  alerts = () => this.get<Alert[]>('/alerts');
  sourceStatus = () => this.get<SourceStatus[]>('/sources/status');
  clock = () => this.get<ClockInfo>('/controller/clock');
  setClock = (now: number) => this.request<ClockInfo>('PUT', '/controller/clock', { now });
  controllerInfo = () => this.get<ControllerInfo>('/controller');
  licences = () => this.get<Licence[]>('/licences');
  setControllerName = (name: string) =>
    this.request<ControllerInfo>('PUT', '/controller/name', { name });
  wifiStatus = () => this.get<WifiStatus>('/wifi');
  wifiNetworks = () => this.get<WifiNetwork[]>('/wifi/networks');
  joinWifi = (request: WifiJoinRequest) => this.request<WifiStatus>('PUT', '/wifi', request);
  cancelWifi = () => this.request<WifiStatus>('DELETE', '/wifi');
  setTimeZone = (zone: TimeZoneSetting) =>
    this.request<ControllerInfo>('PUT', '/controller/timezone', zone);

  /** The device answers 204 when no schedule will run. */
  nextSchedule = async () => (await this.get<Schedule | undefined>('/schedules/next')) ?? null;

  // ---- Configuration ----

  limits = () => this.get<Limits>('/limits');
  outputs = () => this.get<OutputInfo[]>('/outputs');
  zones = () => this.get<Zone[]>('/zones');
  zone = (zoneId: number) => this.get<Zone>(`/zones/${zoneId}`);
  createZone = (zone: ZoneCreate) => this.request<Zone>('POST', '/zones', zone);
  updateZone = (zoneId: number, patch: ZoneUpdate, rev?: number) =>
    this.request<Zone>('PUT', `/zones/${zoneId}`, patch, rev);
  deleteZone = (zoneId: number, rev?: number) =>
    this.request<void>('DELETE', `/zones/${zoneId}`, undefined, rev);
  sources = () => this.get<Source[]>('/sources');
  source = (id: SourceId) => this.get<Source>(`/sources/${id}`);
  updateSource = (id: SourceId, patch: SourceUpdate, rev?: number) =>
    this.request<Source>('PUT', `/sources/${id}`, patch, rev);
  settings = () => this.get<Settings>('/settings');
  updateSettings = (patch: SettingsUpdate, rev?: number) =>
    this.request<Settings>('PUT', '/settings', patch, rev);
  schedules = () => this.get<Schedule[]>('/schedules');
  schedule = (id: number) => this.get<Schedule>(`/schedules/${id}`);
  createSchedule = (draft: ScheduleDraft) => this.request<Schedule>('POST', '/schedules', draft);
  updateSchedule = (id: number, draft: ScheduleDraft, rev?: number) =>
    this.request<Schedule>('PUT', `/schedules/${id}`, draft, rev);
  deleteSchedule = (id: number, rev?: number) =>
    this.request<void>('DELETE', `/schedules/${id}`, undefined, rev);
  skipNext = (id: number) =>
    this.request<{ skippedDate: string }>('POST', `/schedules/${id}/skip-next`);
  validateSchedule = (draft: ScheduleDraft) =>
    this.request<ScheduleValidation>('POST', '/schedules/validate', draft);

  // ---- Actions ----

  startZone = (zoneId: number, request: StartRequest) =>
    this.request<StartOutcome>('POST', `/zones/${zoneId}/start`, request);
  stopZone = (zoneId: number) => this.request<void>('POST', `/zones/${zoneId}/stop`);
  stopAll = () => this.request<void>('POST', '/stop-all');
  removeFromQueue = (queueId: number) => this.request<void>('DELETE', `/queue/${queueId}`);
  reorderQueue = (ids: number[]) => this.request<void>('PUT', '/queue/order', { ids });
  armBypass = (sourceId: SourceId, confirm: boolean) =>
    this.request<Bypass>('POST', '/bypass', { sourceId, confirm });
  cancelBypass = () => this.request<void>('DELETE', '/bypass');
  startOverride = (confirm: boolean) => this.request<Override>('POST', '/override', { confirm });
  clearOverride = () => this.request<void>('DELETE', '/override');

  // ---- History ----

  runs = (query: RunsQuery = {}) => {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined) params.set(key, String(value));
    }
    const qs = params.toString();
    return this.get<RunsPage>(qs ? `/runs?${qs}` : '/runs');
  };
  clearFault = () => this.request<void>('POST', '/controller/clear-fault');
  siteMap = () => this.get<SiteMap>('/map');
  mapImageUrl = (rev: number) => `${this.base}/map/image?rev=${rev}`;
  saveMapLayout = (layout: MapLayout, rev?: number) =>
    this.request<SiteMap>('PUT', '/map/layout', layout, rev);
  uploadMapImage = (image: Blob, rev?: number) =>
    this.request<SiteMap>('PUT', '/map/image', image, rev);
  deleteMapImage = (rev?: number) => this.request<SiteMap>('DELETE', '/map/image', undefined, rev);
  lastStarts = () => this.get<ZoneLastStart[]>('/zones/last-starts');
  run = (id: number) => this.get<Run>(`/runs/${id}`);
  dailyTotals = (from: string, to: string) =>
    this.get<PeriodTotals[]>(`/history/daily?from=${from}&to=${to}`);
  monthlyTotals = (year: number) => this.get<PeriodTotals[]>(`/history/monthly?year=${year}`);
  yearlyTotals = () => this.get<PeriodTotals[]>('/history/yearly');
  zoneSummary = (zoneId: number) => this.get<ZoneSummary>(`/zones/${zoneId}/summary`);

  // ---- Live stream ----

  events(handler: EventHandler): () => void {
    const source = new EventSource(this.base + '/events');
    for (const name of STREAM_EVENTS) {
      source.addEventListener(name, (message) => {
        const data: unknown = JSON.parse((message as MessageEvent<string>).data || 'null');
        handler(toControllerEvent(name, data));
      });
    }
    return () => source.close();
  }
}

/** The stream carries each live resource's new value as the payload of a named event. */
function toControllerEvent(name: (typeof STREAM_EVENTS)[number], data: unknown): ControllerEvent {
  switch (name) {
    case 'hello':
      return { type: 'hello', now: (data as { now: number }).now };
    case 'heartbeat':
      return { type: 'heartbeat' };
    case 'running':
      return { type: 'running', items: data as RunningItem[] };
    case 'queue':
      return { type: 'queue', items: data as QueueItem[] };
    case 'bypass':
      return { type: 'bypass', value: data as Bypass };
    case 'override':
      return { type: 'override', value: data as Override };
    case 'alert': {
      const alert = data as { raised?: Alert; cleared?: string };
      return alert.raised
        ? { type: 'alert', raised: alert.raised }
        : { type: 'alert', cleared: alert.cleared ?? '' };
    }
    case 'sourceStatus':
      return { type: 'sourceStatus', ...(data as Pick<SourceStatus, 'id' | 'state'>) };
    case 'run':
      return { type: 'run', run: data as Run };
    case 'wifi':
      return { type: 'wifi', status: data as WifiStatus };
    case 'config':
      return {
        type: 'config',
        ...(data as {
          resource: 'Zones' | 'Sources' | 'Settings' | 'Schedules' | 'Map';
          rev: number;
        }),
      };
  }
}
