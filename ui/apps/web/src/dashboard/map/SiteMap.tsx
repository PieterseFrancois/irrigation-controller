// SPDX-License-Identifier: MIT
import { ZoomIn, ZoomOut, Scan } from 'lucide-preact';
import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { SourceChip, SourceChipSize } from '@irrigation/components';
import type { MapZone, Zone } from '@irrigation/api';
import { controller } from '../../lib/controller';
import { LOOKS, PictureLook, resolveLook, usePictureLook } from '../../lib/pictureLook';
import { remainingSec, store } from '../../store';
import { ZoneStateKind, formatClock, zoneState, type ZoneState } from '../model';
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
import {
  FIT,
  MAX_SCALE,
  clampView,
  isFit,
  keyAction,
  panBy,
  reveal,
  zoomAbout,
  type Frame,
  type MapView,
} from './mapZoom';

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

function outlineClass(state: ZoneState, line: ZoneLine, look: PictureLook): string {
  const dash = line === ZoneLine.Dashed ? '[stroke-dasharray:6_4]' : '';
  switch (state.kind) {
    case ZoneStateKind.Running:
      return `fill-light-fill stroke-light-fill ${dash}`;
    case ZoneStateKind.Queued:
      return `fill-warning-bg stroke-warning ${dash}`;
    case ZoneStateKind.Idle:
      // A dark tint and a full white line, so a zone still reads on a busy photograph.
      return `${LOOKS[look].hoverFill} stroke-text ${dash}`;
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

/** How far a finger or pointer must move before a press becomes a drag and not a tap, in px. */
const DRAG_PX = 6;
/** What the zoom buttons multiply by. */
const STEP = 1.5;
/** How far an arrow key moves the view, in px. */
const PAN_PX = 64;

/** A round control on the map with a 44 px target around its smaller look. */
function MapControl({
  label,
  onClick,
  disabled,
  shortcut,
  children,
}: {
  label: string;
  /** The key that does the same, for a tooltip and for assistive technology. */
  shortcut: string;
  onClick: () => void;
  disabled?: boolean;
  children: ComponentChildren;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-keyshortcuts={shortcut}
      title={`${label} (${shortcut})`}
      disabled={disabled}
      onClick={onClick}
      class="relative inline-flex size-8 cursor-pointer items-center justify-center rounded-full bg-inset text-text-muted before:absolute before:-inset-1.5 before:content-[''] hover:text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text disabled:cursor-default disabled:opacity-40 disabled:hover:text-text-muted"
    >
      {children}
    </button>
  );
}

/**
 * The garden picture with every placed zone drawn over it. Each zone is a real button: tap it,
 * or Tab to it and press Enter or Space, to open it. A dashed outline means one source only, a
 * solid one means either, a filled shape is running and an amber one is waiting.
 *
 * It starts fitted: the whole picture, centred in the room it has. Pinch, the wheel or the plus
 * and minus buttons zoom in, a drag pans, and the fit button brings the whole picture back. Once
 * zoomed past the box, the picture fills the box edge to edge.
 */
export function SiteMap({
  onSelect,
  selectedZoneId,
}: {
  onSelect: (zone: Zone) => void;
  selectedZoneId?: number;
}) {
  const space = useRef<HTMLDivElement>(null);
  const [room, setRoom] = useState({ width: 0, height: 0 });
  const [view, setViewState] = useState<MapView>(FIT);
  /** The live view. A gesture reads this, not the state, which is one render behind. */
  const live = useRef<MapView>(FIT);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const drag = useRef({ active: false, startX: 0, startY: 0 });
  const swallowClick = useRef(false);

  const map = store.siteMap.data.value;
  // A plain picture gets light zone lines and a busy one gets heavy ones, so they are never lost.
  const detected = usePictureLook(map?.present ? controller.mapImageUrl(map.rev) : undefined);
  const look = resolveLook(map?.layout.lines, detected);
  const aspect = map?.layout.aspect ?? 1;

  const fit = fitInside(room.width, room.height, aspect);
  const frame: Frame = {
    spaceWidth: room.width,
    spaceHeight: room.height,
    fitWidth: fit.width,
    fitHeight: fit.height,
  };
  const frameRef = useRef(frame);
  frameRef.current = frame;

  function setView(next: MapView): void {
    live.current = next;
    setViewState(next);
  }

  useEffect(() => {
    const el = space.current;
    if (!el) return;
    const measure = () => setRoom({ width: el.clientWidth, height: el.clientHeight });
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // A different picture shape starts fitted again.
  useEffect(() => setView(FIT), [aspect]);

  // The wheel zooms about the pointer. It needs a listener that may cancel the page scroll.
  useEffect(() => {
    const el = space.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = el.getBoundingClientRect();
      const factor = Math.exp(-e.deltaY * 0.0015);
      setView(
        zoomAbout(
          live.current,
          frameRef.current,
          factor,
          e.clientX - rect.left,
          e.clientY - rect.top,
        ),
      );
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, []);

  function local(e: PointerEvent): { x: number; y: number } {
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  function onPointerDown(e: PointerEvent): void {
    pointers.current.set(e.pointerId, local(e));
    if (pointers.current.size === 1) {
      const p = local(e);
      drag.current = { active: false, startX: p.x, startY: p.y };
      swallowClick.current = false;
    } else {
      swallowClick.current = true;
    }
  }

  function onPointerMove(e: PointerEvent): void {
    const before = pointers.current.get(e.pointerId);
    if (!before) return;
    const now = local(e);
    pointers.current.set(e.pointerId, now);
    const all = [...pointers.current.values()];
    const [a, b] = all;

    if (a && b) {
      // Two fingers: zoom by how their distance changed, and pan with their middle.
      const other = e.pointerId === [...pointers.current.keys()][0] ? b : a;
      const oldDistance = Math.hypot(before.x - other.x, before.y - other.y);
      const newDistance = Math.hypot(now.x - other.x, now.y - other.y);
      const oldMid = { x: (before.x + other.x) / 2, y: (before.y + other.y) / 2 };
      const newMid = { x: (now.x + other.x) / 2, y: (now.y + other.y) / 2 };
      let next = live.current;
      if (oldDistance > 0) {
        next = zoomAbout(next, frameRef.current, newDistance / oldDistance, newMid.x, newMid.y);
      }
      setView(panBy(next, frameRef.current, newMid.x - oldMid.x, newMid.y - oldMid.y));
      return;
    }

    if (!drag.current.active) {
      const moved = Math.hypot(now.x - drag.current.startX, now.y - drag.current.startY);
      if (moved < DRAG_PX) return;
      drag.current.active = true;
      swallowClick.current = true;
      (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    }
    setView(panBy(live.current, frameRef.current, now.x - before.x, now.y - before.y));
  }

  function onPointerEnd(e: PointerEvent): void {
    pointers.current.delete(e.pointerId);
    // The click that follows a drag comes right after this, so stop swallowing it a moment later.
    if (pointers.current.size === 0) setTimeout(() => (swallowClick.current = false), 0);
  }

  function zoomBy(factor: number): void {
    const f = frameRef.current;
    setView(zoomAbout(live.current, f, factor, f.spaceWidth / 2, f.spaceHeight / 2));
  }

  /** Keys work whenever focus is on the map: on a zone or on one of its buttons. */
  function onKeyDown(e: KeyboardEvent): void {
    const action = keyAction(e.key, { ctrl: e.ctrlKey, alt: e.altKey, meta: e.metaKey });
    if (!action) return;
    const f = frameRef.current;
    if (action.type === 'pan') {
      // Nothing to move while the whole picture is in view, so the arrows stay free.
      if (isFit(live.current)) return;
      e.preventDefault();
      // The view moves the way the key points, so the picture moves the other way.
      setView(panBy(live.current, f, -action.x * PAN_PX, -action.y * PAN_PX));
      return;
    }
    e.preventDefault();
    if (action.type === 'fit') setView(FIT);
    else zoomBy(action.factor);
  }

  const current = clampView(view, frame);
  const size = { width: fit.width * current.scale, height: fit.height * current.scale };
  const dualSource = store.settings.data.value?.dualSource ?? false;
  const running = store.running.data.value ?? [];
  const queue = store.queue.data.value ?? [];
  const zones = store.zonesById.value;

  const placed = (map?.layout.zones ?? [])
    .map((placement) => ({ placement, zone: zones.get(placement.zoneId) }))
    .filter((p): p is { placement: MapZone; zone: Zone } => p.zone !== undefined)
    .map((p) => ({ ...p, box: boundsOf(p.placement.points) }))
    // In zone number order, which is also the order Tab visits them.
    .sort((a, b) => a.zone.output - b.zone.output);

  const viewWidth = UNITS * aspect;

  return (
    <div
      ref={space}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerEnd}
      onPointerCancel={onPointerEnd}
      onScroll={(e) => {
        // The box is moved by its own offsets. If the browser scrolls it to reveal a focused
        // zone, that would move the picture twice, so put it straight back.
        e.currentTarget.scrollTop = 0;
        e.currentTarget.scrollLeft = 0;
      }}
      onKeyDown={onKeyDown}
      onClickCapture={(e) => {
        if (swallowClick.current) {
          e.stopPropagation();
          e.preventDefault();
        }
      }}
      class="relative size-full touch-none overflow-hidden select-none"
    >
      {map?.present ? (
        <>
          <div
            class="absolute overflow-hidden rounded-md"
            style={{
              left: `${current.x}px`,
              top: `${current.y}px`,
              width: `${size.width}px`,
              height: `${size.height}px`,
            }}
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
                // With two sources, a running zone is filled with its source's own colour.
                const runSource =
                  dualSource && state.kind === ZoneStateKind.Running
                    ? store.sourcesById.value.get(state.item.sourceId)
                    : undefined;
                return (
                  <g
                    key={zone.id}
                    role="button"
                    tabIndex={0}
                    aria-label={describe(zone, state)}
                    aria-pressed={selected}
                    onClick={() => onSelect(zone)}
                    // Pressing a zone with a mouse or finger must not give it keyboard focus.
                    onMouseDown={(e) => e.preventDefault()}
                    onFocus={(e) => {
                      // A zone reached with the keyboard must not be out of sight.
                      if (!(e.currentTarget as Element).matches(':focus-visible')) return;
                      setView(
                        reveal(
                          live.current,
                          frameRef.current,
                          current.x + centre.x * size.width,
                          current.y + centre.y * size.height,
                        ),
                      );
                    }}
                    onKeyDown={(e: KeyboardEvent) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onSelect(zone);
                      }
                    }}
                    class="group cursor-pointer outline-none"
                  >
                    {/* A dark edge under the line, so it is seen on a light or busy picture as well as a plain one. */}
                    <path
                      d={polygonPath(placement.points, viewWidth, UNITS)}
                      vector-effect="non-scaling-stroke"
                      stroke-linejoin="round"
                      class={`fill-none ${LOOKS[look].casing}`}
                    />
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
                      style={
                        runSource ? { fill: runSource.colour, stroke: runSource.colour } : undefined
                      }
                      class={`[stroke-width:2] group-focus-visible:[stroke-width:5] ${outlineClass(state, line, look)}`}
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
                      onLight ? 'text-on-light' : `text-text ${LOOKS[look].words}`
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

          {/* Zoom controls, top right. They must not start a drag of the map. */}
          <div
            onPointerDown={(e) => e.stopPropagation()}
            class="absolute top-1.5 right-1.5 flex flex-col items-center gap-2"
          >
            <MapControl
              label="Zoom in"
              shortcut="+"
              onClick={() => zoomBy(STEP)}
              disabled={current.scale >= MAX_SCALE - 1e-6}
            >
              <ZoomIn size={18} aria-hidden />
            </MapControl>
            <MapControl
              label="Zoom out"
              shortcut="-"
              onClick={() => zoomBy(1 / STEP)}
              disabled={isFit(current)}
            >
              <ZoomOut size={18} aria-hidden />
            </MapControl>
            <MapControl
              label="Fit the whole map in view"
              shortcut="0"
              onClick={() => setView(FIT)}
              disabled={isFit(current)}
            >
              <Scan size={18} aria-hidden />
            </MapControl>
          </div>
        </>
      ) : null}
    </div>
  );
}
