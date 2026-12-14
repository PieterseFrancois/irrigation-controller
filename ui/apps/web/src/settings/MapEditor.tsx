// SPDX-License-Identifier: MIT
import { Check, Minus, Plus, RotateCw, Undo2, X } from 'lucide-preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { LineWeight, MapShape, type Zone } from '@irrigation/api';
import {
  Button,
  ButtonSize,
  ButtonVariant,
  ChoiceList,
  Dialog,
  Notice,
  NoticeTone,
  SegmentedSwitch,
  Sheet,
} from '@irrigation/components';
import { controller } from '../lib/controller';
import { PictureLook, usePictureLook } from '../lib/pictureLook';
import { useScrollFade } from '../lib/scrollFade';
import { settingsPath } from '../lib/settingsRoute';
import { store } from '../store';
import { saveLayout } from './mapChanges';
import { mapDraft } from './mapDraft';
import {
  boxAngle,
  canAddCorner,
  canRemoveCorner,
  pointerToFraction,
  placedCount,
  unplacedZones,
  withoutRemovedZones,
} from './mapEdit';
import {
  setAdding,
  EditorLayout,
  arm,
  hint,
  isDirty,
  placeAt,
  setLineWeight,
  removeSelected,
  removeSelectedCorner,
  selectedZone,
  setShape,
  setTurning,
  startEditor,
  turnOutlineBy,
  turnSelectedTo,
  undo,
  type EditorState,
} from './mapEditorState';
import { readTipOpen, saveTipOpen } from './mapHintState';
import { MapStage } from './MapStage';

/**
 * On a phone the zone panel and the tray are sheets that sit on the bottom edge of the screen. This is
 * how tall a sheet's content is by default: the height of the zone panel, which cannot grow. The tray
 * starts the same height and can be pulled up for more room.
 */
// The class names below are written out in full, because Tailwind only finds whole class names in the
// source. The 12.5rem here and in `PHONE_SHEET` must stay the same.
const SHEET_BASE = '12.5rem';
const PHONE_SHEET = `max-md:rounded-b-none max-md:rounded-t-sheet max-md:border-x-0 max-md:border-b-0 max-md:bg-green-shadow max-md:min-h-[12.5rem]`;

/** A tap on a tray chip moves less than this many pixels. Further than that is a drag. */
const DRAG_START_PX = 8;

const SHAPES = [
  { value: MapShape.Box, label: 'Box' },
  { value: MapShape.Outline, label: 'Outline' },
];

/**
 * Place the zones on the site map. A zone comes from the tray (drag it, or tap it and then tap the
 * map), is a box to begin with, and can be made an outline with as many corners as the shape needs.
 * Nothing is saved until Save, and what is unsaved is kept in memory if the person leaves.
 */
export function MapEditor() {
  const map = store.siteMap.data.value;
  const zones = store.zones.data.value;
  const online = store.online.value;
  const stage = useRef<HTMLDivElement | null>(null);
  const [state, setStateRaw] = useState<EditorState | undefined>();
  const [leaving, setLeaving] = useState(false);
  const [choosingLines, setChoosingLines] = useState(false);
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState<string | undefined>();
  const layout = useEditorLayout();
  const detected = usePictureLook(map?.present ? controller.mapImageUrl(map.rev) : undefined);
  const [tipOpen, setTipOpen] = useState(readTipOpen);
  const [ghost, setGhost] = useState<{ zoneId: number; x: number; y: number } | undefined>();

  // Start from what was being edited, if it still belongs to this map. Otherwise from the saved map.
  useEffect(() => {
    if (!map || !zones || state) return;
    const kept = mapDraft.value;
    setStateRaw(
      kept && kept.baseRev === map.rev
        ? kept.state
        : startEditor(withoutRemovedZones(zones, map.layout)),
    );
  }, [map, zones, state]);

  // Keep what is unsaved, so a swipe back does not lose it.
  useEffect(() => {
    if (!map || !state) return;
    mapDraft.value = isDirty(state, map.layout) ? { baseRev: map.rev, state } : undefined;
  }, [state, map]);

  if (!map || !zones || !state) {
    return <p class="p-4 text-body text-text-muted">Loading the site map.</p>;
  }

  const setState = (change: (s: EditorState) => EditorState) =>
    setStateRaw((current) => (current ? change(current) : current));
  const zonesById = new Map(zones.map((z) => [z.id, z]));
  const dirty = isDirty(state, map.layout);
  const waiting = unplacedZones(zones, state.layout);
  const placed = placedCount(zones, state.layout);
  const selected = selectedZone(state);
  const selectedInfo = selected ? zonesById.get(selected.zoneId) : undefined;
  const aspect = state.layout.aspect;

  function leave(): void {
    mapDraft.value = undefined;
    window.location.hash = settingsPath.home;
  }

  async function save(): Promise<void> {
    if (!state || !zones) return;
    if (!dirty) {
      leave();
      return;
    }
    setSaving(true);
    setProblem(undefined);
    const failure = await saveLayout(
      { controller, siteMap: store.siteMap },
      withoutRemovedZones(zones, state.layout),
    );
    setSaving(false);
    if (failure) setProblem(failure);
    else leave();
  }

  /** Drop a tray chip at a screen position: on the map it places the zone, anywhere else it is let go. */
  function drop(zoneId: number, x: number, y: number): void {
    const rect = stage.current?.getBoundingClientRect();
    if (!rect || x < rect.left || x > rect.right || y < rect.top || y > rect.bottom) return;
    const p = pointerToFraction(x, y, rect);
    setState((s) => placeAt(s, zoneId, p, aspect));
  }

  const allPlaced = waiting.length === 0 && zones.length > 0;

  return (
    // The tab bar stays, so the editor ends above it.
    <div class="fixed inset-x-0 top-0 bottom-0 z-40 flex flex-col bg-page text-text bottom-[calc(69px+env(safe-area-inset-bottom))]">
      <div class="mx-auto flex min-h-0 w-full max-w-[1100px] flex-1 flex-col gap-3 p-4 md:p-6 md:pb-4">
        <header class="flex items-center gap-3">
          <button
            type="button"
            aria-label="Close"
            onClick={() => (dirty ? setLeaving(true) : leave())}
            class="inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full border border-edge hover:bg-glass focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text"
          >
            <X size={18} aria-hidden />
          </button>
          <div class="min-w-0 flex-1">
            <h1 class="truncate text-heading">Place zones</h1>
            <p class="text-secondary text-text-muted">
              {placed} of {zones.length} placed
            </p>
          </div>
          <button
            type="button"
            aria-label="Undo"
            disabled={state.history.length === 0}
            onClick={() => setState(undo)}
            class="inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full border border-edge hover:bg-glass focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text disabled:cursor-not-allowed disabled:border-dashed disabled:text-text-muted disabled:hover:bg-transparent"
          >
            <Undo2 size={18} aria-hidden />
          </button>
          <Button size={ButtonSize.Slim} disabled={saving || !online} onClick={() => void save()}>
            Save
          </Button>
        </header>

        {!map.present ? (
          <Notice tone={NoticeTone.Warning}>
            There is no site map picture yet. Add one in Settings first.
          </Notice>
        ) : null}
        {problem ? <Notice tone={NoticeTone.Error}>{problem}</Notice> : null}

        <div class="flex min-h-0 flex-1 flex-col gap-3 md:landscape:flex-row">
          <MapStage
            state={state}
            setState={setState}
            aspect={aspect}
            imageUrl={map.present ? controller.mapImageUrl(map.rev) : undefined}
            zonesById={zonesById}
            stage={stage}
            tip={hint(
              state,
              state.armed !== undefined ? zonesById.get(state.armed)?.name : undefined,
              layout,
            )}
            // While a zone waits for a tap, or a corner for an edge, the tip is what to do next, so it shows.
            tipOpen={tipOpen || state.armed !== undefined || state.adding}
            onOpenLines={() => setChoosingLines(true)}
            onToggleTip={() => {
              setTipOpen(!tipOpen);
              saveTipOpen(!tipOpen);
            }}
          />
          <div class="relative -mx-4 -mb-4 flex shrink-0 flex-col gap-3 max-md:min-h-[12.5rem] md:mx-0 md:mb-0 md:portrait:max-h-[34dvh] md:portrait:flex-row md:landscape:min-h-0 md:landscape:w-80">
            {waiting.length > 0 ? (
              <Tray
                zones={waiting}
                armed={state.armed}
                hiddenOnPhone={selected !== undefined}
                onArm={(id) => setState((s) => arm(s, id))}
                onDrop={drop}
                onGhost={setGhost}
              />
            ) : null}
            {selected && selectedInfo ? (
              <SelectionPanel
                state={state}
                zone={selectedInfo}
                setState={setState}
                aspect={aspect}
              />
            ) : null}
            {allPlaced && !selected ? (
              <section
                class={`shrink-0 rounded-lg border border-edge bg-glass p-4 md:portrait:flex-1 ${PHONE_SHEET}`}
              >
                <p class="flex items-center gap-2 text-subheading">
                  <Check size={18} aria-hidden />
                  All {zones.length} zones placed
                </p>
                <p class="mt-1 text-secondary text-text-muted">
                  Tap a zone on the map to adjust it. Save when you are happy.
                </p>
                <div class="mt-3">
                  <Button block disabled={saving || !online} onClick={() => void save()}>
                    Save layout
                  </Button>
                </div>
              </section>
            ) : null}
          </div>
        </div>
      </div>

      {ghost ? (
        <div
          aria-hidden
          class="pointer-events-none fixed z-50 -translate-x-1/2 -translate-y-1/2 rounded-pill border border-recycled bg-ink px-3 py-1 text-label"
          style={{ left: `${ghost.x}px`, top: `${ghost.y}px` }}
        >
          {zonesById.get(ghost.zoneId)?.output} {zonesById.get(ghost.zoneId)?.name}
        </div>
      ) : null}

      <LinesSheet
        open={choosingLines}
        onClose={() => setChoosingLines(false)}
        chosen={state.layout.lines ?? LineWeight.Auto}
        detected={detected}
        onChoose={(lines) => setState((s) => setLineWeight(s, lines))}
      />

      <Dialog
        open={leaving}
        onClose={() => setLeaving(false)}
        title="Leave without saving?"
        actions={
          <>
            <Button block onClick={() => setLeaving(false)}>
              Keep editing
            </Button>
            <Button block variant={ButtonVariant.Ghost} onClick={leave}>
              Discard changes
            </Button>
          </>
        }
      >
        Zones you placed in this session will be lost.
      </Dialog>
    </div>
  );
}

/** The zones with no place yet. Drag one onto the map, or tap it and then tap the map. */
function Tray({
  zones,
  armed,
  hiddenOnPhone,
  onArm,
  onDrop,
  onGhost,
}: {
  zones: Zone[];
  armed: number | undefined;
  hiddenOnPhone: boolean;
  onArm: (zoneId: number) => void;
  onDrop: (zoneId: number, x: number, y: number) => void;
  onGhost: (ghost: { zoneId: number; x: number; y: number } | undefined) => void;
}) {
  const drag = useRef<{ zoneId: number; x: number; y: number; moved: boolean } | null>(null);
  // A row cut off at the bottom melts away, so it is clear the list goes on.
  const fade = useScrollFade<HTMLDivElement>();
  // How far the sheet has been pulled up from its default height, on a phone.
  const [extra, setExtra] = useState(0);
  const handle = useRef<{ y: number; from: number; moved: boolean } | null>(null);
  const card = useRef<HTMLElement>(null);
  /** The most it can open: all of the list if that fits, and at most 60% of the screen. It opens over the map. */
  const maxExtra = () => {
    const base = parseFloat(SHEET_BASE) * 16;
    const list = fade.ref.current;
    const chrome = card.current && list ? card.current.offsetHeight - list.clientHeight : 0;
    const whole = list && list.scrollHeight > 0 ? list.scrollHeight + chrome : Infinity;
    return Math.max(0, Math.round(Math.min(window.innerHeight * 0.6, whole) - base));
  };
  const handleDown = (e: PointerEvent) => {
    handle.current = { y: e.clientY, from: extra, moved: false };
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
  };
  const handleMove = (e: PointerEvent) => {
    const h = handle.current;
    if (!h) return;
    if (Math.abs(e.clientY - h.y) > 4) h.moved = true;
    if (h.moved) setExtra(Math.min(maxExtra(), Math.max(0, h.from + (h.y - e.clientY))));
  };
  const handleUp = () => {
    const h = handle.current;
    handle.current = null;
    if (!h) return;
    // A tap opens or closes it. A drag settles open or closed, whichever it is nearer.
    if (!h.moved) setExtra(extra > 0 ? 0 : maxExtra());
    else setExtra(extra > maxExtra() / 3 ? maxExtra() : 0);
  };

  return (
    <section
      aria-label="Not placed yet"
      ref={card}
      class={`relative flex min-h-0 flex-col rounded-lg border border-edge bg-glass p-4 md:portrait:flex-1 md:landscape:flex-1 ${PHONE_SHEET} max-md:absolute max-md:inset-x-0 max-md:bottom-0 max-md:z-30 max-md:h-[var(--sheet-h)] ${hiddenOnPhone ? 'max-md:hidden' : ''}`}
      style={{ '--sheet-h': `calc(${SHEET_BASE} + ${extra}px)` }}
    >
      {/* The handle, phone only. Drag it up for more room, or tap it to open and close the list. */}
      <button
        type="button"
        aria-label={extra > 0 ? 'Shrink the list' : 'Show more of the list'}
        aria-expanded={extra > 0}
        onPointerDown={handleDown}
        onPointerMove={handleMove}
        onPointerUp={handleUp}
        onPointerCancel={() => (handle.current = null)}
        // A key press arrives as a click with no pointer. A tap or drag is handled by the pointer events.
        onClick={(e) => {
          if (e.detail === 0) setExtra(extra > 0 ? 0 : maxExtra());
        }}
        class="-mx-4 -mt-4 mb-1 flex min-h-11 cursor-grab touch-none items-center justify-center focus-visible:outline-2 focus-visible:outline-text active:cursor-grabbing md:hidden"
      >
        <span class="h-1 w-10 rounded-full bg-edge" />
      </button>
      <div class="mb-3 flex items-baseline justify-between gap-2">
        <h2 class="text-subheading">
          Not placed yet <span class="text-text-muted">{zones.length}</span>
        </h2>
        <p class="text-secondary text-text-muted">Drag onto the map</p>
      </div>
      <div
        ref={fade.ref}
        onScroll={fade.onScroll}
        style={fade.style}
        class={`flex min-h-0 flex-1 flex-wrap content-start gap-2 overflow-y-auto [scrollbar-color:rgb(255_255_255/0.28)_transparent] [scrollbar-width:thin] ${
          // Held upright with a zone picked, the panel sets the height of the row. The list sits inside the
          // card without adding to it and scrolls, so a long list never takes the map's room.
          hiddenOnPhone
            ? 'md:portrait:absolute md:portrait:inset-x-4 md:portrait:top-14 md:portrait:bottom-4'
            : ''
        }`}
      >
        {zones.map((zone) => {
          const isArmed = armed === zone.id;
          return (
            <button
              key={zone.id}
              type="button"
              aria-pressed={isArmed}
              onPointerDown={(e) => {
                drag.current = { zoneId: zone.id, x: e.clientX, y: e.clientY, moved: false };
                (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
              }}
              onPointerMove={(e) => {
                const d = drag.current;
                if (!d) return;
                if (!d.moved && Math.hypot(e.clientX - d.x, e.clientY - d.y) > DRAG_START_PX) {
                  d.moved = true;
                }
                if (d.moved) onGhost({ zoneId: d.zoneId, x: e.clientX, y: e.clientY });
              }}
              onPointerUp={(e) => {
                const d = drag.current;
                drag.current = null;
                onGhost(undefined);
                if (d?.moved) onDrop(d.zoneId, e.clientX, e.clientY);
                else if (d) onArm(d.zoneId);
              }}
              onPointerCancel={() => {
                drag.current = null;
                onGhost(undefined);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onArm(zone.id);
                }
              }}
              class={`inline-flex min-h-touch cursor-pointer touch-none items-center gap-2 rounded-pill border border-dashed px-4 text-label select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text ${
                isArmed ? 'border-recycled bg-recycled/20' : 'border-edge hover:bg-glass'
              }`}
            >
              <span class="text-subheading">{zone.output}</span>
              {zone.name}
            </button>
          );
        })}
      </div>
    </section>
  );
}

/**
 * What can be done to the zone that is picked. The zone and Remove share the top line, then its
 * shape, then the actions for that shape: a box can turn, and an outline can turn and gain or lose
 * corners.
 */
function SelectionPanel({
  state,
  zone,
  setState,
  aspect,
}: {
  state: EditorState;
  zone: Zone;
  setState: (change: (s: EditorState) => EditorState) => void;
  aspect: number;
}) {
  const placement = selectedZone(state)!;
  const isBox = placement.shape === MapShape.Box;
  const angle = isBox ? boxAngle(placement, aspect) : state.turnDelta;
  const turnBy = (deg: number) =>
    setState((s) =>
      isBox
        ? turnSelectedTo(s, wrap(boxAngle(selectedZone(s)!, aspect) + deg), aspect)
        : turnOutlineBy(s, deg, aspect),
    );
  const reset = () =>
    setState((s) =>
      isBox ? turnSelectedTo(s, 0, aspect) : turnOutlineBy(s, -s.turnDelta, aspect),
    );
  const subtitle = state.turning
    ? `Turned ${angle}°, snaps every 15°`
    : isBox
      ? 'Drag to move or resize'
      : state.corner !== undefined
        ? `${placement.points.length} corners, 1 selected`
        : 'Drag a corner or tap a dot';

  return (
    <section
      aria-label={`Zone ${zone.output}`}
      class={`shrink-0 rounded-lg border border-edge bg-glass p-4 md:portrait:flex-1 md:portrait:overflow-y-auto ${PHONE_SHEET}`}
    >
      <div class="flex items-center gap-3">
        <span class="flex size-11 shrink-0 items-center justify-center rounded-md bg-light-fill text-subheading text-on-light">
          {zone.output}
        </span>
        <div class="min-w-0 flex-1">
          <p class="truncate text-subheading">{zone.name}</p>
          <p class="text-secondary text-text-muted">{subtitle}</p>
        </div>
        {!state.turning ? (
          <Button
            size={ButtonSize.Slim}
            variant={ButtonVariant.Remove}
            icon={X}
            onClick={() => setState(removeSelected)}
          >
            Remove
          </Button>
        ) : null}
      </div>
      <div class="mt-3">
        <SegmentedSwitch
          options={SHAPES}
          value={placement.shape}
          onChange={(shape) => setState((s) => setShape(s, shape))}
          label="Shape"
          fill
        />
      </div>
      {state.turning ? (
        <div class="mt-3 grid grid-cols-2 gap-2">
          <Button
            block
            size={ButtonSize.Slim}
            variant={ButtonVariant.Ghost}
            onClick={() => turnBy(-90)}
          >
            Turn left 90°
          </Button>
          <Button
            block
            size={ButtonSize.Slim}
            variant={ButtonVariant.Ghost}
            onClick={() => turnBy(90)}
          >
            Turn right 90°
          </Button>
          <Button block size={ButtonSize.Slim} variant={ButtonVariant.Ghost} onClick={reset}>
            Reset
          </Button>
          <Button
            block
            size={ButtonSize.Slim}
            variant={ButtonVariant.Ghost}
            onClick={() => setState((s) => setTurning(s, false))}
          >
            Done
          </Button>
        </div>
      ) : isBox ? (
        <div class="mt-3">
          <Button
            block
            size={ButtonSize.Slim}
            variant={ButtonVariant.Ghost}
            icon={RotateCw}
            onClick={() => setState((s) => setTurning(s, true))}
          >
            Rotate
          </Button>
        </div>
      ) : (
        <div class="mt-3 grid grid-cols-3 gap-2">
          <Button
            block
            size={ButtonSize.Compact}
            variant={ButtonVariant.Ghost}
            icon={RotateCw}
            onClick={() => setState((s) => setTurning(s, true))}
          >
            Rotate
          </Button>
          <Button
            block
            size={ButtonSize.Compact}
            variant={state.adding ? ButtonVariant.Primary : ButtonVariant.Ghost}
            icon={Plus}
            ariaLabel={state.adding ? 'Add corner, tap an edge' : 'Add corner'}
            disabled={!canAddCorner(placement)}
            onClick={() => setState((s) => setAdding(s, !s.adding))}
          >
            Corner
          </Button>
          <Button
            block
            size={ButtonSize.Compact}
            variant={ButtonVariant.Ghost}
            icon={Minus}
            ariaLabel="Remove corner"
            disabled={!canRemoveCorner(placement) || state.corner === undefined}
            onClick={() => setState(removeSelectedCorner)}
          >
            Corner
          </Button>
        </div>
      )}
    </section>
  );
}

const wrap = (deg: number) => ((((deg + 180) % 360) + 360) % 360) - 180;

/** Which of the three layouts the screen gets: phone, tablet held upright, or tablet held sideways. */
function useEditorLayout(): EditorLayout {
  const find = () => {
    if (!window.matchMedia?.('(min-width: 768px)').matches) return EditorLayout.Phone;
    return window.matchMedia('(orientation: landscape)').matches
      ? EditorLayout.TabletSideways
      : EditorLayout.TabletUpright;
  };
  const [layout, setLayout] = useState(find);
  useEffect(() => {
    const onChange = () => setLayout(find());
    const lists = ['(min-width: 768px)', '(orientation: landscape)'].map((q) =>
      window.matchMedia?.(q),
    );
    lists.forEach((l) => l?.addEventListener('change', onChange));
    return () => lists.forEach((l) => l?.removeEventListener('change', onChange));
  }, []);
  return layout;
}

/**
 * How heavily the zones are drawn on the picture. Auto judges from the picture, which suits most.
 * A plain picture can use light lines and a busy photograph needs heavy ones, so it can be fixed here.
 * The choice is part of the layout: it is saved with it, and every screen draws the same.
 */
function LinesSheet({
  open,
  onClose,
  chosen,
  detected,
  onChoose,
}: {
  open: boolean;
  onClose: () => void;
  chosen: LineWeight;
  detected: PictureLook;
  onChoose: (lines: LineWeight) => void;
}) {
  const options = [
    {
      value: LineWeight.Auto,
      label: 'Auto',
      note: `Follows the picture, now ${detected.toLowerCase()}`,
    },
    { value: LineWeight.Light, label: 'Light', note: 'For a plain picture or a drawn plan' },
    { value: LineWeight.Medium, label: 'Medium', note: 'In between' },
    { value: LineWeight.Strong, label: 'Strong', note: 'For a busy photograph' },
  ];
  return (
    <Sheet open={open} onClose={onClose} title="Zone lines">
      <p class="mb-3 text-body text-text-muted">
        How heavily the zones are drawn on the picture. It is saved with the layout.
      </p>
      <ChoiceList options={options} value={chosen} onChange={onChoose} label="Zone lines" />
    </Sheet>
  );
}
