// SPDX-License-Identifier: MIT
import { useEffect, useRef, useState } from 'preact/hooks';
import { SourceChip, SourceChipSize } from '@irrigation/components';
import type { MapZone, Zone } from '@irrigation/api';
import { controller } from '../lib/controller';
import { remainingSec, store } from '../store';
import { ZoneStateKind, formatClock, zoneState, type ZoneState } from './model';
import {
  LabelDetail,
  ZoneLine,
  boundsOf,
  fitInside,
  hitBox,
  labelDetail,
  labelPoint,
  polygonPath,
  zoneLine,
} from './mapModel';

/** The map is drawn in its own units: this many across, and the same number of units tall times aspect. */
const UNITS = 100;

/** A zone's name for people who do not see the map, with what it is doing. */
function describe(zone: Zone, state: ZoneState): string {
  const base = `${zone.output} ${zone.name}`;
  switch (state.kind) {
    case ZoneStateKind.Running:
      return `${base}, running, ${formatClock(remainingSec(state.item, store.nowSec.value))} left`;
    case ZoneStateKind.Queued:
      return `${base}, waiting`;
    case ZoneStateKind.Idle:
      return base;
  }
}

function outlineClass(state: ZoneState, line: ZoneLine): string {
  const dash = line === ZoneLine.Dashed ? '[stroke-dasharray:6_4]' : '';
  switch (state.kind) {
    case ZoneStateKind.Running:
      return `fill-light-fill stroke-light-fill ${dash}`;
    case ZoneStateKind.Queued:
      return `fill-warning-bg stroke-warning ${dash}`;
    case ZoneStateKind.Idle:
      return `fill-glass stroke-text-muted group-hover:fill-edge ${dash}`;
  }
}

/** What goes under the name: the time left and the source for a running zone, "Queued" for a waiting one. */
function Detail({ state, dualSource }: { state: ZoneState; dualSource: boolean }) {
  if (state.kind === ZoneStateKind.Queued) {
    return <span class="text-caption text-warning">Queued</span>;
  }
  if (state.kind !== ZoneStateKind.Running) return null;
  const source = store.sourcesById.value.get(state.item.sourceId);
  return (
    <span class="inline-flex items-center gap-1 text-caption tabular">
      {formatClock(remainingSec(state.item, store.nowSec.value))}
      {dualSource && source ? (
        <SourceChip
          sourceId={source.id}
          name={source.name}
          colour={source.colour}
          size={SourceChipSize.Small}
        />
      ) : null}
    </span>
  );
}

/**
 * The garden picture with every placed zone drawn over it. Each zone is a real button: tap it,
 * or Tab to it and press Enter or Space, to open it. A dashed outline means one source only, a
 * solid one means either, a filled shape is running and an amber one is waiting.
 * The picture fills the space it is given as far as its own shape allows.
 */
export function SiteMap({
  onSelect,
  selectedZoneId,
}: {
  onSelect: (zone: Zone) => void;
  selectedZoneId?: number;
}) {
  const space = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const map = store.siteMap.data.value;
  const aspect = map?.layout.aspect ?? 1;

  useEffect(() => {
    const el = space.current;
    if (!el) return;
    const measure = () => setSize(fitInside(el.clientWidth, el.clientHeight, aspect));
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [aspect]);

  if (!map?.present) return null;
  const dualSource = store.settings.data.value?.dualSource ?? false;
  const running = store.running.data.value ?? [];
  const queue = store.queue.data.value ?? [];
  const zones = store.zonesById.value;

  const placed = map.layout.zones
    .map((placement) => ({ placement, zone: zones.get(placement.zoneId) }))
    .filter((p): p is { placement: MapZone; zone: Zone } => p.zone !== undefined)
    .map((p) => ({ ...p, box: boundsOf(p.placement.points) }))
    // In zone number order, which is also the order Tab visits them.
    .sort((a, b) => a.zone.output - b.zone.output);

  const viewWidth = UNITS * aspect;

  return (
    <div ref={space} class="flex h-full min-h-0 w-full items-center justify-center">
      <div
        class="relative shrink-0 overflow-hidden rounded-md"
        style={{ width: `${size.width}px`, height: `${size.height}px` }}
      >
        <img
          src={controller.mapImageUrl(map.rev)}
          alt=""
          draggable={false}
          class="absolute inset-0 size-full object-fill select-none"
        />
        <svg
          viewBox={`0 0 ${viewWidth} ${UNITS}`}
          class="absolute inset-0 size-full"
          role="group"
          aria-label="Site map"
        >
          {placed.map(({ placement, zone, box }) => {
            const state = zoneState(zone, running, queue);
            const line = zoneLine(zone, dualSource);
            const centre = labelPoint(placement.points);
            const hit = hitBox(box, centre, size.width, size.height);
            const selected = zone.id === selectedZoneId;
            return (
              <g
                key={zone.id}
                role="button"
                tabIndex={0}
                aria-label={describe(zone, state)}
                aria-pressed={selected}
                onClick={() => onSelect(zone)}
                onKeyDown={(e: KeyboardEvent) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelect(zone);
                  }
                }}
                class="group cursor-pointer outline-none"
              >
                {selected ? (
                  <path
                    d={polygonPath(placement.points, viewWidth, UNITS)}
                    vector-effect="non-scaling-stroke"
                    class="fill-none stroke-text [stroke-width:7]"
                  />
                ) : null}
                <path
                  d={polygonPath(placement.points, viewWidth, UNITS)}
                  vector-effect="non-scaling-stroke"
                  stroke-linejoin="round"
                  class={`[stroke-width:2] group-focus-visible:[stroke-width:5] ${outlineClass(state, line)}`}
                />
                {/* A small shape is hard to tap, so it also has an invisible, larger target. */}
                <rect
                  x={hit.x * viewWidth}
                  y={hit.y * UNITS}
                  width={hit.width * viewWidth}
                  height={hit.height * UNITS}
                  class="fill-transparent"
                />
              </g>
            );
          })}
        </svg>

        {/* The words sit over the shapes and let every tap through. */}
        <div class="pointer-events-none absolute inset-0">
          {placed.map(({ placement, zone, box }) => {
            const detail = labelDetail(box, size.width, size.height);
            if (detail === LabelDetail.None) return null;
            const state = zoneState(zone, running, queue);
            const centre = labelPoint(placement.points);
            const onLight = state.kind === ZoneStateKind.Running;
            return (
              <div
                key={zone.id}
                style={{
                  left: `${centre.x * 100}%`,
                  top: `${centre.y * 100}%`,
                  maxWidth: `${Math.max(box.width * size.width - 8, 0)}px`,
                }}
                class={`absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center text-center leading-tight ${
                  onLight ? 'text-on-light' : 'text-text'
                }`}
              >
                <span
                  class={`tabular ${detail === LabelDetail.Full ? 'text-micro opacity-80' : 'text-label'}`}
                >
                  {zone.output}
                </span>
                {detail === LabelDetail.Full ? (
                  <>
                    <span class="text-label">{zone.name}</span>
                    <Detail state={state} dualSource={dualSource} />
                  </>
                ) : null}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
