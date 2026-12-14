// SPDX-License-Identifier: MIT
import { Contrast, Info } from 'lucide-preact';
import { useRef } from 'preact/hooks';
import { MapShape, type MapPoint, type MapZone, type Zone } from '@irrigation/api';
import { labelPoint, polygonPath } from '../dashboard/map/mapModel';
import { LOOKS, resolveLook, usePictureLook } from '../lib/pictureLook';
import {
  BOX_HANDLES,
  angleAround,
  angleToPointer,
  boxAngle,
  edgeMiddle,
  handlePoint,
  moveCorner,
  moveZone,
  outlineCentre,
  outlineTurnHandle,
  pointerToFraction,
  resizeBox,
  snapAngle,
  turnBoxTo,
  turnHandlePoint,
  type BoxHandle,
} from './mapEdit';
import {
  addCornerAt,
  addCornerOnEdge,
  applyOutlineTurn,
  beginChange,
  nudgeSelected,
  placeAt,
  select,
  selectCorner,
  selectedZone,
  updateSelected,
  type EditorState,
} from './mapEditorState';

/** The map is drawn in its own units: 100 tall, and `aspect` times that across. */
const UNITS = 100;
/** How far above a turned box its round handle sits, as a fraction of the picture's height. */
const TURN_GAP = 0.09;
const NUDGE = 0.01;

type Gesture =
  | { kind: 'move'; last: MapPoint; began: boolean; wasSelected: boolean }
  | { kind: 'handle'; handle: BoxHandle; began: boolean }
  | { kind: 'corner'; index: number; began: boolean }
  | { kind: 'turn'; began: boolean }
  | { kind: 'turnOutline'; began: boolean };

const HANDLE_NAMES: Record<BoxHandle, string> = {
  TopLeft: 'top left',
  Top: 'top',
  TopRight: 'top right',
  Right: 'right',
  BottomRight: 'bottom right',
  Bottom: 'bottom',
  BottomLeft: 'bottom left',
  Left: 'left',
};

const pct = (n: number) => `${n * 100}%`;
const at = (p: MapPoint) => ({ left: pct(p.x), top: pct(p.y) });

/** Keep an angle between -180 and 180. */
const wrap = (deg: number) => ((((deg + 180) % 360) + 360) % 360) - 180;

/**
 * The picture with the zones on it, and everything that edits them by touch, mouse or keyboard.
 * It holds no state of its own except the drag in progress. Every change goes through the editor
 * state functions, so Undo and Save see the same things the screen does.
 */
export function MapStage({
  state,
  setState,
  aspect,
  imageUrl,
  zonesById,
  stage,
  tip,
  tipOpen,
  onToggleTip,
  onOpenLines,
}: {
  state: EditorState;
  setState: (change: (s: EditorState) => EditorState) => void;
  aspect: number;
  imageUrl: string | undefined;
  zonesById: Map<number, Zone>;
  /** What to do next, shown in a bubble from the info button in the corner of the card. */
  tip: string;
  tipOpen: boolean;
  onToggleTip: () => void;
  /** Opens the choice of how heavily the zones are drawn. */
  onOpenLines: () => void;
  stage: { current: HTMLDivElement | null };
}) {
  const gesture = useRef<Gesture | null>(null);
  const selected = selectedZone(state);
  const viewWidth = UNITS * aspect;
  const look = resolveLook(state.layout.lines, usePictureLook(imageUrl));

  const toFraction = (event: PointerEvent): MapPoint => {
    const rect = stage.current?.getBoundingClientRect();
    return rect && rect.width > 0 && rect.height > 0
      ? pointerToFraction(event.clientX, event.clientY, rect)
      : { x: 0, y: 0 };
  };

  function begin(next: Gesture, event: PointerEvent): void {
    event.stopPropagation();
    stage.current?.setPointerCapture?.(event.pointerId);
    gesture.current = next;
  }

  /** The first real movement of a drag starts one step of Undo, so a plain tap adds none. */
  function firstMove(g: Gesture): void {
    if (g.began) return;
    g.began = true;
    setState(beginChange);
  }

  function onStageDown(event: PointerEvent): void {
    // A tap on the picture itself, not on a zone or a handle.
    const p = toFraction(event);
    if (state.adding) setState((s) => addCornerAt(s, p, aspect));
    else if (state.armed !== undefined) setState((s) => placeAt(s, state.armed!, p, aspect));
    else setState((s) => select(s, undefined));
  }

  function onMove(event: PointerEvent): void {
    const g = gesture.current;
    if (!g) return;
    const p = toFraction(event);
    if (g.kind === 'move') {
      const dx = p.x - g.last.x;
      const dy = p.y - g.last.y;
      if (dx === 0 && dy === 0) return;
      firstMove(g);
      g.last = p;
      setState((s) => {
        const zone = selectedZone(s);
        return zone ? updateSelected(s, moveZone(zone, dx, dy)) : s;
      });
      return;
    }
    firstMove(g);
    setState((s) => {
      const zone = selectedZone(s);
      if (!zone) return s;
      switch (g.kind) {
        case 'handle':
          return updateSelected(s, resizeBox(zone, g.handle, p, aspect));
        case 'corner':
          return updateSelected(s, moveCorner(zone, g.index, p));
        case 'turnOutline':
          return s.turnBase
            ? applyOutlineTurn(
                s,
                snapAngle(wrap(angleAround(outlineCentre(s.turnBase.points), p, aspect))),
                aspect,
              )
            : s;
        case 'turn':
          return updateSelected(
            s,
            turnBoxTo(zone, snapAngle(wrap(angleToPointer(zone, p, aspect))), aspect),
          );
      }
    });
  }

  const onUp = () => {
    const g = gesture.current;
    gesture.current = null;
    // A tap on the zone that was already picked, with no drag, lets go of it.
    if (g?.kind === 'move' && g.wasSelected && !g.began) setState((s) => select(s, undefined));
  };

  /** Arrow keys on a zone, handle or corner. Shift is five times as far. */
  function arrow(event: KeyboardEvent): MapPoint | undefined {
    const step = NUDGE * (event.shiftKey ? 5 : 1);
    switch (event.key) {
      case 'ArrowLeft':
        return { x: -step, y: 0 };
      case 'ArrowRight':
        return { x: step, y: 0 };
      case 'ArrowUp':
        return { x: 0, y: -step };
      case 'ArrowDown':
        return { x: 0, y: step };
      default:
        return undefined;
    }
  }

  function onZoneKey(zone: MapZone, event: KeyboardEvent): void {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      setState((s) => select(s, s.selected === zone.zoneId ? undefined : zone.zoneId));
      return;
    }
    const d = arrow(event);
    if (!d || state.selected !== zone.zoneId) return;
    event.preventDefault();
    setState((s) => nudgeSelected(s, d.x, d.y));
  }

  function onHandleKey(handle: BoxHandle, event: KeyboardEvent): void {
    const d = arrow(event);
    if (!d || !selected) return;
    event.preventDefault();
    const from = handlePoint(selected, handle, aspect);
    setState((s) => {
      const zone = selectedZone(s);
      return zone
        ? updateSelected(
            beginChange(s),
            resizeBox(zone, handle, { x: from.x + d.x, y: from.y + d.y }, aspect),
          )
        : s;
    });
  }

  function onCornerKey(index: number, event: KeyboardEvent): void {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      setState((s) => selectCorner(s, index));
      return;
    }
    const d = arrow(event);
    const point = selected?.points[index];
    if (!d || !point) return;
    event.preventDefault();
    setState((s) => {
      const zone = selectedZone(s);
      return zone
        ? updateSelected(
            beginChange(s),
            moveCorner(zone, index, { x: point.x + d.x, y: point.y + d.y }),
          )
        : s;
    });
  }

  // The dark card the picture sits in. It takes the room that is left, so the map and what is under
  // it keep the same gap whatever the picture's shape.
  return (
    <div
      onPointerDown={(e) => {
        // The dark ground round the picture: a tap there lets go of the picked zone.
        if (e.target === e.currentTarget && state.armed === undefined && !state.adding) {
          setState((s) => select(s, undefined));
        }
      }}
      class="relative flex min-h-0 flex-1 items-center justify-center rounded-lg border border-edge bg-inset p-2 [container-type:size]"
    >
      <div
        ref={(el) => {
          stage.current = el;
        }}
        onPointerDown={onStageDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        class="relative touch-none rounded-md select-none"
        style={{ width: `min(100cqw, calc(100cqh * ${aspect}))`, aspectRatio: String(aspect) }}
        data-testid="map-stage"
      >
        {imageUrl ? (
          <img
            src={imageUrl}
            alt=""
            draggable={false}
            class="pointer-events-none absolute inset-0 size-full rounded-md object-fill"
          />
        ) : null}

        <svg
          viewBox={`0 0 ${viewWidth} ${UNITS}`}
          preserveAspectRatio="none"
          class="absolute inset-0 size-full overflow-visible"
        >
          {/* A dark edge under every line, so a zone is seen on a light or busy picture too. */}
          {state.layout.zones.map((placement) =>
            zonesById.has(placement.zoneId) ? (
              <path
                key={`edge-${placement.zoneId}`}
                d={polygonPath(placement.points, viewWidth, UNITS)}
                aria-hidden
                vector-effect="non-scaling-stroke"
                stroke-linejoin="round"
                // The zone being edited gets a wider dark edge than the others, in the same weight as the rest.
                class={`pointer-events-none fill-none ${
                  placement.zoneId === state.selected ? LOOKS[look].editCasing : LOOKS[look].casing
                }`}
              />
            ) : null,
          )}
          {state.layout.zones.map((placement) => {
            const zone = zonesById.get(placement.zoneId);
            if (!zone) return null;
            const chosen = placement.zoneId === state.selected;
            return (
              <path
                key={placement.zoneId}
                d={polygonPath(placement.points, viewWidth, UNITS)}
                role="button"
                tabIndex={0}
                aria-label={`${zone.output} ${zone.name}, ${chosen ? 'selected' : 'on the map'}`}
                aria-pressed={chosen}
                vector-effect="non-scaling-stroke"
                stroke-linejoin="round"
                onPointerDown={(e) => {
                  if (state.adding && chosen) {
                    // Choosing the edge for a new corner: the tap is not a move.
                    e.stopPropagation();
                    const p = toFraction(e);
                    setState((s) => addCornerAt(s, p, aspect));
                    return;
                  }
                  const wasSelected = state.selected === placement.zoneId;
                  setState((s) => select(s, placement.zoneId));
                  begin({ kind: 'move', last: toFraction(e), began: false, wasSelected }, e);
                }}
                onKeyDown={(e) => onZoneKey(placement, e)}
                class={`cursor-move outline-none focus-visible:[stroke-width:5] ${
                  chosen ? LOOKS[look].editFill : `${LOOKS[look].fill} stroke-text [stroke-width:2]`
                } ${chosen && state.adding ? '[stroke-dasharray:6_4] [stroke-width:4] cursor-crosshair' : ''}`}
              />
            );
          })}
        </svg>

        {state.layout.zones.map((placement) => {
          const zone = zonesById.get(placement.zoneId);
          if (!zone) return null;
          return (
            <span
              key={placement.zoneId}
              aria-hidden
              class={`pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 text-label text-text ${LOOKS[look].words}`}
              style={at(labelPoint(placement.points))}
            >
              {zone.output}
            </span>
          );
        })}

        {selected?.shape === MapShape.Box
          ? BOX_HANDLES.map((handle) => (
              <button
                key={handle}
                type="button"
                aria-label={`Resize from the ${HANDLE_NAMES[handle]}`}
                onPointerDown={(e) => begin({ kind: 'handle', handle, began: false }, e)}
                onKeyDown={(e) => onHandleKey(handle, e)}
                class="absolute flex size-11 -translate-x-1/2 -translate-y-1/2 cursor-pointer items-center justify-center focus-visible:outline-2 focus-visible:outline-text"
                style={at(handlePoint(selected, handle, aspect))}
              >
                <span
                  class={`size-3.5 rounded-sm border-2 border-recycled bg-ink ${LOOKS[look].handleRing}`}
                />
              </button>
            ))
          : null}

        {selected?.shape === MapShape.Box && state.turning ? (
          <TurnHandle
            from={handlePoint(selected, 'Top', aspect)}
            handle={turnHandlePoint(selected, aspect, TURN_GAP)}
            degrees={boxAngle(selected, aspect)}
            onDown={(e) => begin({ kind: 'turn', began: false }, e)}
          />
        ) : null}

        {selected?.shape === MapShape.Outline && state.turning && state.turnBase ? (
          <TurnHandle
            from={outlineCentre(state.turnBase.points)}
            handle={outlineTurnHandle(state.turnBase, state.turnDelta, aspect, TURN_GAP)}
            degrees={state.turnDelta}
            onDown={(e) => begin({ kind: 'turnOutline', began: false }, e)}
          />
        ) : null}

        {selected?.shape === MapShape.Outline
          ? selected.points.map((_, i) => {
              const middle = edgeMiddle(selected, i);
              return middle ? (
                <button
                  key={`edge-${i}`}
                  type="button"
                  aria-label={`Add a corner after corner ${i + 1}`}
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={() => setState((s) => addCornerOnEdge(s, i))}
                  class="absolute flex size-11 -translate-x-1/2 -translate-y-1/2 cursor-pointer items-center justify-center focus-visible:outline-2 focus-visible:outline-text"
                  style={at(middle)}
                >
                  <span
                    class={`rounded-full border border-recycled bg-recycled/60 ${state.adding ? 'size-4' : 'size-2.5'}`}
                  />
                </button>
              ) : null;
            })
          : null}

        {selected?.shape === MapShape.Outline
          ? selected.points.map((p, i) => {
              const picked = state.corner === i;
              return (
                <button
                  key={`corner-${i}`}
                  type="button"
                  aria-label={`Corner ${i + 1}${picked ? ', selected' : ''}`}
                  aria-pressed={picked}
                  onPointerDown={(e) => {
                    setState((s) => selectCorner(s, i));
                    begin({ kind: 'corner', index: i, began: false }, e);
                  }}
                  onKeyDown={(e) => onCornerKey(i, e)}
                  class="absolute flex size-11 -translate-x-1/2 -translate-y-1/2 cursor-pointer items-center justify-center focus-visible:outline-2 focus-visible:outline-text"
                  style={at(p)}
                >
                  {/* A picked corner is bigger, with a ring. Remove corner in the panel is what takes it away. */}
                  <span
                    class={`rounded-full border-2 border-ink bg-recycled ${picked ? 'size-6 ring-2 ring-recycled ring-offset-2 ring-offset-ink' : 'size-4'}`}
                  />
                </button>
              );
            })
          : null}
      </div>
      <button
        type="button"
        aria-label="Zone lines"
        onClick={onOpenLines}
        class="absolute top-1 left-1 z-10 flex size-11 cursor-pointer items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-text"
      >
        <span class="flex size-8 items-center justify-center rounded-full border border-edge bg-ink/80 text-text">
          <Contrast size={16} aria-hidden />
        </span>
      </button>
      <button
        type="button"
        aria-label={tipOpen ? 'Hide the tip' : 'Show a tip'}
        aria-expanded={tipOpen}
        onClick={onToggleTip}
        class="absolute top-1 right-1 z-10 flex size-11 cursor-pointer items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-text"
      >
        <span
          class={`flex size-8 items-center justify-center rounded-full border border-edge ${tipOpen ? 'bg-light-fill text-on-light' : 'bg-ink/80 text-text'}`}
        >
          <Info size={16} aria-hidden />
        </span>
      </button>
      {tipOpen ? (
        <p
          role="status"
          class="pointer-events-none absolute top-12 right-2 z-10 max-w-[min(20rem,calc(100%-1rem))] rounded-md bg-ink/90 px-3 py-2 text-secondary text-text"
        >
          {tip}
        </p>
      ) : null}
    </div>
  );
}

/** The round handle that turns a zone, with the line to it and the angle it is turned to. */
function TurnHandle({
  from,
  handle,
  degrees,
  onDown,
}: {
  from: MapPoint;
  handle: MapPoint;
  degrees: number;
  onDown: (event: PointerEvent) => void;
}) {
  return (
    <>
      <svg
        viewBox="0 0 1 1"
        preserveAspectRatio="none"
        aria-hidden
        class="pointer-events-none absolute inset-0 size-full overflow-visible"
      >
        <line
          x1={from.x}
          y1={from.y}
          x2={handle.x}
          y2={handle.y}
          vector-effect="non-scaling-stroke"
          class="stroke-recycled [stroke-width:2]"
        />
      </svg>
      <button
        type="button"
        aria-label={`Turn the zone, now ${degrees} degrees`}
        onPointerDown={onDown}
        class="absolute flex size-11 -translate-x-1/2 -translate-y-1/2 cursor-grab items-center justify-center focus-visible:outline-2 focus-visible:outline-text active:cursor-grabbing"
        style={at(handle)}
      >
        <span class="size-5 rounded-full border-2 border-ink bg-recycled" />
      </button>
      <span
        aria-hidden
        class="pointer-events-none absolute -translate-y-1/2 rounded-pill bg-ink px-2 py-0.5 text-label text-text"
        style={{ left: `calc(${pct(handle.x)} + 22px)`, top: pct(handle.y) }}
      >
        {degrees}°
      </span>
    </>
  );
}
