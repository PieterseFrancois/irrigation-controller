// SPDX-License-Identifier: MIT
import { Check, Lock, TriangleAlert } from 'lucide-preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import type { SourceId } from '@irrigation/api';
import { createHold, type Hold } from '../logic/hold';
import { pressable } from '../logic/interactive';
import { SourceIcon } from './SourceIcon';

export type SourceChoice = {
  id: SourceId;
  /** The user's name for the source. */
  name: string;
  colour: string;
  /** One of the source icon names, for example "CloudRain". */
  icon: string;
  /** For example "Valve closed" or "Open, in use". */
  detail: string;
};

export type SourceSliderProps = {
  /** The first and second source, in that order. */
  choices: [SourceChoice, SourceChoice];
  value: SourceId;
  /** Called when a source is chosen. A locked source only after its full hold. */
  onChange: (id: SourceId) => void;
  /**
   * Sources the zone is not allowed to use. Their side is striped with a lock, the thumb cannot
   * be dragged into it, and it can only be chosen by pressing and holding the stripes.
   */
  locked?: SourceId[];
  /** The chosen source is in use by bypass: the thumb and glow turn the warning colour. */
  bypassed?: boolean;
  /** Shown under the chosen source, for example "Bypass on, one start only". */
  unlockedNote?: string;
  holdMs?: number;
};

const TRACK_HEIGHT = 56;
const THUMB = 48;
const INSET = (TRACK_HEIGHT - THUMB) / 2;
const WARNING = 'var(--color-warning)';

/** Diagonal stripes over the side the zone may not use. */
const STRIPES =
  'repeating-linear-gradient(135deg, color-mix(in srgb, var(--color-light-fill) 14%, transparent) 0 6px, transparent 6px 12px)';

/**
 * Chooses between two water sources. Drag the round thumb across, or tap a side.
 *
 * A source the zone may not use is striped with a lock. The thumb stops at its edge like a wall.
 * To use it anyway, press and hold the stripes for 3 seconds. That allows it for one start, and
 * the thumb then moves across in the warning colour, still showing the source's own icon.
 */
export function SourceSlider({
  choices,
  value,
  onChange,
  locked = [],
  bypassed = false,
  unlockedNote,
  holdMs = 3000,
}: SourceSliderProps) {
  const track = useRef<HTMLDivElement>(null);
  const [progress, setProgress] = useState(0);
  const [holdingId, setHoldingId] = useState<SourceId | null>(null);
  /** The thumb's left edge in pixels while a finger is dragging it, otherwise null. */
  const [dragLeft, setDragLeft] = useState<number | null>(null);

  const holdRef = useRef<Hold | undefined>(undefined);
  const pendingId = useRef<SourceId | null>(null);
  const drag = useRef<{
    startX: number;
    startLeft: number;
    width: number;
    minLeft: number;
    maxLeft: number;
    left: number;
  } | null>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  if (!holdRef.current) {
    holdRef.current = createHold({
      durationMs: holdMs,
      // The hold reports 0 when it starts as well as when it ends, so the id is cleared separately.
      onProgress: setProgress,
      onComplete: () => {
        const id = pendingId.current;
        pendingId.current = null;
        setHoldingId(null);
        if (id !== null) onChangeRef.current(id);
      },
    });
  }
  const hold = holdRef.current;
  useEffect(() => () => hold.cancel(), [hold]);

  const selectedIndex = choices[0].id === value ? 0 : 1;
  const otherIndex = selectedIndex === 0 ? 1 : 0;
  const otherLocked = locked.includes(choices[otherIndex].id);

  function beginHold(id: SourceId): void {
    if (pendingId.current === id && hold.holding) return;
    hold.cancel();
    pendingId.current = id;
    setHoldingId(id);
    hold.start();
  }

  function endHold(): void {
    pendingId.current = null;
    hold.cancel();
    setHoldingId(null);
  }

  /** A press on a side that is not chosen: choose it, or start the hold if it is locked. */
  function pressSide(id: SourceId): void {
    if (id === value) return;
    if (locked.includes(id)) beginHold(id);
    else onChange(id);
  }

  function onThumbDown(e: PointerEvent): void {
    const el = track.current;
    if (!el) return;
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    const width = el.offsetWidth;
    const startLeft = selectedIndex === 0 ? INSET : width - THUMB - INSET;
    // A locked side is a wall: the thumb cannot cross into the striped half.
    const minLeft = selectedIndex === 1 && otherLocked ? width / 2 : INSET;
    const maxLeft = selectedIndex === 0 && otherLocked ? width / 2 - THUMB : width - THUMB - INSET;
    drag.current = { startX: e.clientX, startLeft, width, minLeft, maxLeft, left: startLeft };
    setDragLeft(startLeft);
  }

  function onThumbMove(e: PointerEvent): void {
    const d = drag.current;
    if (!d) return;
    const left = Math.min(d.maxLeft, Math.max(d.minLeft, d.startLeft + (e.clientX - d.startX)));
    d.left = left; // kept here too, because state is only read after the next render
    setDragLeft(left);
  }

  function onThumbUp(): void {
    const d = drag.current;
    drag.current = null;
    if (!d) return;
    const target = choices[d.left + THUMB / 2 > d.width / 2 ? 1 : 0].id;
    setDragLeft(null);
    if (target !== value && !locked.includes(target)) onChange(target);
  }

  const thumbLeft =
    dragLeft !== null
      ? `${dragLeft}px`
      : selectedIndex === 0
        ? `${INSET}px`
        : `calc(100% - ${THUMB + INSET}px)`;

  // While the thumb is being dragged, it shows the side it is over, but the glow behind it stays
  // on the chosen source until the choice latches, when the thumb is let go.
  const width = track.current?.offsetWidth ?? 0;
  const overIndex =
    dragLeft !== null && width > 0 ? (dragLeft + THUMB / 2 > width / 2 ? 1 : 0) : selectedIndex;
  /** The colour of a side: the warning colour while that side is in use by bypass. */
  const colourOf = (index: number): string =>
    bypassed && index === selectedIndex ? WARNING : (choices[index]?.colour ?? '');
  const shownColour = colourOf(overIndex);
  const holding = holdingId !== null;

  return (
    <div>
      <div
        ref={track}
        role="radiogroup"
        aria-label="Which water"
        style={{ height: `${TRACK_HEIGHT}px` }}
        class={`relative flex overflow-hidden rounded-pill border bg-ink ${
          holding || bypassed ? 'border-warning' : 'border-edge'
        }`}
      >
        {/* A soft glow in the chosen source's colour, strongest on its side and gone just before halfway. */}
        {choices.map((choice, index) => (
          <span
            key={choice.id}
            aria-hidden
            style={{
              backgroundImage: `radial-gradient(ellipse 46% 160% at ${index === 0 ? '0%' : '100%'} 50%, color-mix(in srgb, ${colourOf(index)} 75%, transparent) 0%, color-mix(in srgb, ${colourOf(index)} 35%, transparent) 55%, transparent 100%)`,
              opacity: index === selectedIndex ? 1 : 0,
            }}
            class="pointer-events-none absolute inset-0 transition-opacity duration-300"
          />
        ))}

        {/* The two sides. Each is a button, so a tap, a hold or the keyboard works without dragging. */}
        {choices.map((choice, index) => {
          const isHolding = holdingId === choice.id;
          const isChosen = index === selectedIndex;
          const isLocked = !isChosen && locked.includes(choice.id);
          return (
            <button
              key={choice.id}
              type="button"
              role="radio"
              aria-checked={isChosen}
              aria-label={`${choice.name}${isLocked ? `, not allowed on this zone, hold for ${holdMs / 1000} seconds to allow once` : ''}`}
              onPointerDown={(e) => {
                (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
                pressSide(choice.id);
              }}
              onPointerUp={endHold}
              onPointerCancel={endHold}
              onKeyDown={(e) => {
                if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
                  e.preventDefault();
                  pressSide(choice.id);
                }
              }}
              onKeyUp={endHold}
              onBlur={endHold}
              onContextMenu={(e) => e.preventDefault()}
              style={isLocked ? { backgroundImage: STRIPES } : undefined}
              class={`${pressable} relative flex flex-1 touch-none items-center select-none ${
                isLocked
                  ? 'justify-center bg-green-shadow/60'
                  : index === 0
                    ? 'justify-start px-5'
                    : 'justify-end px-5'
              }`}
            >
              {isHolding ? (
                <span
                  aria-hidden
                  style={{ width: `${progress * 100}%`, backgroundImage: STRIPES }}
                  class={`absolute inset-y-0 bg-warning/70 ${index === 0 ? 'right-0' : 'left-0'}`}
                />
              ) : null}
              <span class="relative text-text-muted">
                {isLocked ? (
                  <Lock size={22} aria-hidden class={isHolding ? 'text-on-warning' : ''} />
                ) : isChosen ? null : (
                  <SourceIcon name={choice.icon} />
                )}
              </span>
            </button>
          );
        })}

        {/* The thumb: in the source's colour, with the source's own icon. Drag it to the other side. */}
        <span
          aria-hidden
          onPointerDown={onThumbDown}
          onPointerMove={onThumbMove}
          onPointerUp={onThumbUp}
          onPointerCancel={onThumbUp}
          style={{
            left: thumbLeft,
            top: `${INSET}px`,
            width: `${THUMB}px`,
            height: `${THUMB}px`,
            // Mostly the colour so it stands out from the glow: a light highlight at the top left,
            // the plain colour through the middle, and a slightly deeper edge at the far corner.
            backgroundImage: `radial-gradient(circle at 15% 15%, color-mix(in srgb, var(--color-light-fill) 55%, ${shownColour}) 0%, ${shownColour} 45%, color-mix(in srgb, ${shownColour} 80%, var(--color-ink)) 100%)`,
            boxShadow: `0 0 16px color-mix(in srgb, ${shownColour} 70%, transparent)`,
          }}
          class={`absolute z-10 grid cursor-grab touch-none place-items-center rounded-full border-2 border-light-fill text-on-light select-none active:cursor-grabbing ${
            dragLeft === null ? 'transition-[left] duration-200' : ''
          }`}
        >
          <SourceIcon name={choices[overIndex].icon} />
        </span>
      </div>

      <div class="mt-2 flex justify-between gap-3">
        {choices.map((choice, index) => {
          const isChosen = index === selectedIndex;
          const isHolding = holdingId === choice.id;
          const isLocked = !isChosen && locked.includes(choice.id);
          return (
            <div
              key={choice.id}
              class={`min-w-0 flex-1 ${index === 0 ? 'text-left' : 'text-right'}`}
            >
              <p
                class={`inline-flex items-center gap-1 text-label ${isChosen ? '' : 'text-text-muted'}`}
              >
                {isChosen ? <Check size={14} aria-hidden /> : null}
                {choice.name}
              </p>
              {isLocked ? (
                <>
                  <p class="text-caption text-text">Not allowed on this zone</p>
                  {isHolding ? (
                    <p class="text-caption text-warning">
                      Keep holding
                      <span class="block text-text-muted">Release to cancel</span>
                    </p>
                  ) : (
                    <p class="text-caption text-warning">
                      <Lock size={12} aria-hidden class="mr-1 inline" />
                      Hold {holdMs / 1000} s to allow once
                    </p>
                  )}
                </>
              ) : (
                <>
                  <p class="text-secondary text-text-muted">{choice.detail}</p>
                  {isChosen && unlockedNote ? (
                    <p class="text-caption text-warning">
                      <TriangleAlert size={12} aria-hidden class="mr-1 inline" />
                      {unlockedNote}
                    </p>
                  ) : null}
                </>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
