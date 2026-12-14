// SPDX-License-Identifier: MIT
import { Clock, Minus, Plus } from 'lucide-preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { bigFigure, chipColumns, stepDuration } from '../logic/duration';
import { pressable } from '../logic/interactive';

export type DurationPickerProps = {
  valueSec: number;
  onChange: (valueSec: number) => void;
  minSec?: number;
  maxSec: number;
  /** Quick choices in minutes. Choices above the maximum are left out. */
  presetsMin?: number[];
  /** The step of the minus and plus buttons. Default one minute. */
  stepSec?: number;
  /** For example "Done at 18:35". The caller works it out in controller time. */
  doneAt?: string;
};

const roundButton = `${pressable} inline-flex size-14 shrink-0 items-center justify-center rounded-full border border-edge hover:bg-glass disabled:cursor-not-allowed disabled:border-dashed disabled:text-text-muted disabled:hover:bg-transparent`;

/** How long: minus and plus around a big figure, with quick choices underneath. */
export function DurationPicker({
  valueSec,
  onChange,
  minSec = 60,
  maxSec,
  presetsMin = [5, 10, 15, 20, 30, 45, 60],
  stepSec = 60,
  doneAt,
}: DurationPickerProps) {
  const presets = presetsMin.filter((m) => m * 60 >= minSec && m * 60 <= maxSec);

  // The quick choices share the width: one row if they fit, otherwise split evenly over two.
  const group = useRef<HTMLDivElement>(null);
  const [columns, setColumns] = useState(presets.length);
  useEffect(() => {
    const el = group.current;
    if (!el) return;
    const measure = (): void => setColumns(chipColumns(presets.length, el.clientWidth));
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [presets.length]);
  const chipWidth = `calc((100% - ${(columns - 1) * 8}px) / ${columns})`;
  return (
    <div>
      <div class="flex items-center justify-between gap-3">
        <button
          type="button"
          aria-label="Shorter"
          disabled={valueSec <= minSec}
          onClick={() => onChange(stepDuration(valueSec, -1, stepSec, minSec, maxSec))}
          class={roundButton}
        >
          <Minus size={20} aria-hidden />
        </button>
        <div class="text-center">
          <p aria-live="polite" class="text-display tabular">
            {bigFigure(valueSec)}
            <span class="ml-1 text-label text-text-muted">min</span>
          </p>
          {doneAt ? (
            <p class="mt-1 inline-flex items-center gap-1 text-secondary text-text-muted">
              <Clock size={14} aria-hidden />
              {doneAt}
            </p>
          ) : null}
        </div>
        <button
          type="button"
          aria-label="Longer"
          disabled={valueSec >= maxSec}
          onClick={() => onChange(stepDuration(valueSec, 1, stepSec, minSec, maxSec))}
          class={roundButton}
        >
          <Plus size={20} aria-hidden />
        </button>
      </div>

      <div
        ref={group}
        role="radiogroup"
        aria-label="Quick choices"
        class="mt-3 flex flex-wrap justify-center gap-2"
      >
        {presets.map((minutes) => {
          const selected = valueSec === minutes * 60;
          return (
            <button
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => onChange(minutes * 60)}
              style={{ width: chipWidth }}
              class={`${pressable} min-h-touch rounded-md border text-label tabular ${
                selected
                  ? 'border-transparent bg-light-fill text-on-light'
                  : 'border-edge text-text hover:bg-glass'
              }`}
            >
              {minutes}
            </button>
          );
        })}
      </div>
    </div>
  );
}
