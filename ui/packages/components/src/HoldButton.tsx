// SPDX-License-Identifier: MIT
import { Hourglass } from 'lucide-preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { createHold, type Hold } from './hold';
import { pressable } from './interactive';

export type HoldButtonProps = {
  /** What the button says at rest, for example "Hold to run both at once". */
  label: string;
  /** Runs once after the full hold. */
  onComplete: () => void;
  /** Hold time. Default 3 seconds. */
  durationMs?: number;
  /**
   * An action for people who cannot hold: screen reader and switch users. It is hidden until it
   * receives focus, and the caller should put its own confirmation step behind it.
   */
  alternative: { label: string; onActivate: () => void };
};

/** A press and hold button for actions that must never happen by accident. */
export function HoldButton({ label, onComplete, durationMs = 3000, alternative }: HoldButtonProps) {
  const [progress, setProgress] = useState(0);
  const completeRef = useRef(onComplete);
  completeRef.current = onComplete;
  const holdRef = useRef<Hold | undefined>(undefined);

  if (!holdRef.current) {
    holdRef.current = createHold({
      durationMs,
      onProgress: setProgress,
      onComplete: () => completeRef.current(),
    });
  }
  const hold = holdRef.current;
  useEffect(() => () => hold.cancel(), [hold]);

  const holding = progress > 0;
  return (
    <div>
      <button
        type="button"
        onPointerDown={(e) => {
          (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
          hold.start();
        }}
        onPointerUp={() => hold.cancel()}
        onPointerCancel={() => hold.cancel()}
        onContextMenu={(e) => e.preventDefault()}
        onKeyDown={(e) => {
          if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
            e.preventDefault();
            hold.start();
          } else if (e.key === 'Escape') hold.cancel();
        }}
        onKeyUp={(e) => {
          if (e.key === ' ' || e.key === 'Enter') hold.cancel();
        }}
        onBlur={() => hold.cancel()}
        aria-describedby="hold-hint"
        class={`${pressable} relative flex h-13 min-h-touch w-full touch-none items-center justify-center gap-2 overflow-hidden rounded-pill border text-label select-none ${
          holding ? 'border-warning text-warning' : 'border-edge text-text hover:bg-glass'
        }`}
      >
        <span
          aria-hidden
          class="absolute inset-y-0 left-0 bg-warning/40"
          style={{ width: `${progress * 100}%` }}
        />
        <span class="relative inline-flex items-center gap-2">
          <Hourglass size={18} aria-hidden />
          {holding ? 'Keep holding' : label}
        </span>
      </button>
      <p id="hold-hint" class="mt-2 text-secondary text-text-muted">
        {holding ? 'Let go to cancel.' : `Press and hold for ${durationMs / 1000} seconds.`}
      </p>
      <button
        type="button"
        onClick={alternative.onActivate}
        class="sr-only cursor-pointer focus:not-sr-only focus:mt-2 focus:min-h-touch focus:rounded-pill focus:border focus:border-edge focus:px-4 focus:text-label"
      >
        {alternative.label}
      </button>
    </div>
  );
}
