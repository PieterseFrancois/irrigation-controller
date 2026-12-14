// SPDX-License-Identifier: MIT
import { ChevronLeft, TriangleAlert } from 'lucide-preact';
import { useEffect, useRef } from 'preact/hooks';
import type { Source } from '@irrigation/api';
import { Measure, formatMeasure, niceMax, tallest, type Column } from './historyModel';

/**
 * Stacked columns, one for each day, month or year, a part for each water source in the source's
 * own colour. A column with problem runs has a warning mark above it, and every column is a
 * button that picks it. Built by hand from boxes, because it needs no more than that.
 */
export function WaterChart({
  columns,
  sources,
  measure,
  picked,
  onPick,
  scrolls,
  fill = false,
}: {
  /** Take the height there is, down to a smallest, instead of a set height. */
  fill?: boolean;
  columns: Column[];
  /** The sources that are measured, in stacking order from the bottom. */
  sources: Source[];
  measure: Measure;
  picked: string | undefined;
  onPick: (key: string) => void;
  /** Thirty days do not fit across a phone, so the columns scroll, and start at the latest. */
  scrolls: boolean;
}) {
  const box = useRef<HTMLDivElement>(null);
  // The tallest column is scaled against a round number above it, and the dashed line is that
  // number, so the line is the top of the room the columns have.
  const max = niceMax(tallest(columns));
  const colour = new Map(sources.map((s) => [s.id, s.colour]));

  // Start at the latest day, with the earlier ones off to the left.
  useEffect(() => {
    if (scrolls && box.current) box.current.scrollLeft = box.current.scrollWidth;
  }, [scrolls, columns.length]);

  return (
    <div class={fill ? 'flex h-full min-h-40 flex-col' : ''}>
      {scrolls ? (
        <p class="mb-1 flex items-center gap-1 text-caption text-text-muted">
          <ChevronLeft size={14} aria-hidden />
          Swipe for earlier days
        </p>
      ) : null}
      <div class={`relative pt-5 ${fill ? 'min-h-0 flex-1' : ''}`}>
        {max > 0 ? (
          <>
            <span
              aria-hidden
              class="pointer-events-none absolute top-0 left-1 text-caption text-text-muted tabular"
            >
              {formatMeasure(max, measure)}
            </span>
            {/* The top of the columns' room: 1 px border and 20 px of space under the label row. */}
            <div
              aria-hidden
              class="pointer-events-none absolute inset-x-0 top-[41px] border-t border-dashed border-edge"
            />
          </>
        ) : null}
        <div
          ref={box}
          class={`flex gap-1.5 ${scrolls ? 'overflow-x-auto pb-1' : ''} ${fill ? 'h-full' : ''}`}
          role="group"
          aria-label="Water by period"
        >
          {columns.map((c) => {
            const selected = c.key === picked;
            const top = max > 0 ? (c.total / max) * 100 : 0;
            return (
              <button
                key={c.key}
                type="button"
                aria-pressed={selected}
                aria-label={`${c.name}, ${formatMeasure(c.total, measure)}${
                  c.problems > 0
                    ? `, ${c.problems} ${c.problems === 1 ? 'problem' : 'problems'}`
                    : ''
                }`}
                onClick={() => onPick(c.key)}
                class={`relative flex ${fill ? 'h-full' : 'h-40'} min-w-0 cursor-pointer flex-col items-center justify-end rounded-lg border px-1 pt-5 pb-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text ${
                  scrolls ? 'w-11 shrink-0' : 'flex-1'
                } ${selected ? 'border-edge bg-glass' : 'border-transparent hover:bg-glass/60'}`}
              >
                <span class="relative w-full flex-1">
                  {c.problems > 0 ? (
                    <TriangleAlert
                      size={14}
                      aria-hidden
                      class="absolute left-1/2 -translate-x-1/2 text-warning"
                      style={{ bottom: `calc(${top}% + 3px)` }}
                    />
                  ) : null}
                  <span class="absolute inset-0 flex flex-col-reverse justify-start overflow-hidden">
                    {c.parts.map((part) => (
                      <span
                        key={part.sourceId}
                        class={`block w-full ${selected ? '' : 'opacity-70'}`}
                        style={{
                          height: `${max > 0 ? (part.value / max) * 100 : 0}%`,
                          backgroundColor: colour.get(part.sourceId) ?? '#ffffff',
                          borderRadius: '4px',
                          marginTop: '1px',
                        }}
                      />
                    ))}
                  </span>
                </span>
                <span
                  class={`mt-1 text-caption tabular ${selected ? 'text-text' : 'text-text-muted'}`}
                >
                  {c.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
