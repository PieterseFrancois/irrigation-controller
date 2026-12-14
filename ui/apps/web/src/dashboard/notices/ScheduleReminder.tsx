// SPDX-License-Identifier: MIT
import { signal } from '@preact/signals';
import { ChevronDown, Clock, X } from 'lucide-preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { ApiError } from '@irrigation/api';
import { Button, ButtonSize, ButtonVariant } from '@irrigation/components';
import { controller } from '../../lib/controller';
import { useIsTablet } from '../../lib/media';
import { store } from '../../store';
import { countdownText, reminderSecondsLeft, runSummary, runTimeLabel } from './reminderModel';

/**
 * The run whose reminder was dismissed, by its start time. It lives here, not in the card, so a
 * change of layout (which builds the card again) does not bring it back. The next run has a
 * different start time, so it is reminded about as usual. It is not saved: a reload shows it again.
 */
export const dismissedRunAt = signal<number | undefined>(undefined);

/**
 * The next schedule, from a little before it starts: "Schedule starting in 12 min", what it will
 * run, and a Skip button that asks first. On a phone the detail is folded away until the card is
 * tapped, to save height. From tablet width up it is always shown.
 */
export function ScheduleReminder({ class: className = '' }: { class?: string }) {
  const tablet = useIsTablet();
  const [expanded, setExpanded] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const next = store.nextSchedule.data.value;
  const left = reminderSecondsLeft(
    next,
    store.nowSec.value,
    store.settings.data.value?.nextRunReminderMin ?? 0,
  );

  // Once the run has started, the controller has a new next run to report. Ask once per run.
  const asked = useRef<number | undefined>(undefined);
  const nextRunAt = next?.nextRunAt;
  useEffect(() => {
    if (nextRunAt !== undefined && store.nowSec.value >= nextRunAt && asked.current !== nextRunAt) {
      asked.current = nextRunAt;
      void store.nextSchedule.refresh();
    }
  });

  // A different run, or no reminder at all, starts again from the plain card.
  const shownFor = useRef<number | undefined>(undefined);
  useEffect(() => {
    const now = left === undefined ? undefined : nextRunAt;
    if (shownFor.current !== now) {
      shownFor.current = now;
      setConfirming(false);
      setExpanded(false);
      setProblem(null);
    }
  });

  if (!next || left === undefined || dismissedRunAt.value === next.nextRunAt) return null;

  const detail = runSummary(
    next,
    store.zonesById.value,
    store.sourcesById.value,
    store.settings.data.value?.dualSource ?? false,
  );
  const showDetail = detail !== '' && (tablet || expanded);

  async function skip(): Promise<void> {
    if (!next) return;
    setBusy(true);
    setProblem(null);
    try {
      await controller.skipNext(next.id);
      await store.nextSchedule.refresh();
      setConfirming(false);
    } catch (error) {
      setProblem(error instanceof ApiError ? error.message : 'Could not reach the controller.');
    } finally {
      setBusy(false);
    }
  }

  if (confirming) {
    return (
      <section
        aria-label="Skip the next run"
        class={`rounded-lg border-2 border-text bg-glass p-4 ${className}`}
      >
        <div class="flex items-start gap-3">
          <Clock size={22} aria-hidden class="mt-0.5 shrink-0" />
          <div>
            <h2 class="text-heading">Skip the {runTimeLabel(next)} run?</h2>
            <p class="text-secondary text-text-muted">
              Only this run is skipped. The schedule stays on.
            </p>
          </div>
        </div>
        {problem ? (
          <p role="alert" class="mt-3 text-secondary text-error">
            {problem}
          </p>
        ) : null}
        <div class="mt-4 flex gap-3">
          <div class="flex-1">
            <Button
              variant={ButtonVariant.Ghost}
              block
              disabled={busy}
              onClick={() => setConfirming(false)}
            >
              Keep it
            </Button>
          </div>
          <div class="flex-1">
            <Button block disabled={busy || !store.online.value} onClick={() => void skip()}>
              Skip run
            </Button>
          </div>
        </div>
      </section>
    );
  }

  const skipButton = (
    <Button
      variant={ButtonVariant.Ghost}
      size={ButtonSize.Slim}
      disabled={!store.online.value}
      onClick={() => setConfirming(true)}
    >
      Skip
    </Button>
  );
  // A small cross with a 44 px target around it, so the row has room for the title.
  const dismissButton = (
    <button
      type="button"
      aria-label="Dismiss this reminder"
      onClick={() => (dismissedRunAt.value = next.nextRunAt)}
      class="relative inline-flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-full before:absolute before:-inset-1 before:content-[''] hover:bg-glass focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text"
    >
      <X size={18} aria-hidden />
    </button>
  );

  if (tablet) {
    return (
      <section
        aria-label="Next schedule"
        class={`flex items-center gap-3 rounded-lg border border-edge bg-glass p-3 ${className}`}
      >
        <Clock size={22} aria-hidden class="shrink-0" />
        <div class="min-w-0 flex-1">
          <h2 class="text-subheading">Schedule starting {countdownText(left)}</h2>
          {showDetail ? <p class="text-secondary text-text-muted">{detail}</p> : null}
        </div>
        {skipButton}
        {dismissButton}
      </section>
    );
  }

  // Phone: one row of title and buttons, with the detail underneath across the whole card.
  // The arrow that opens the detail sits at the bottom of the card, in the middle, where the card
  // opens downwards. It has no background of its own, like the arrow under the map.
  return (
    <section
      aria-label="Next schedule"
      class={`relative rounded-lg border border-edge bg-glass p-3 ${showDetail ? 'pb-6' : ''} ${className}`}
    >
      <div class="flex items-center gap-2">
        <Clock size={22} aria-hidden class="shrink-0" />
        {/* Tapping the words works too. The tab below is the one for the keyboard and screen readers. */}
        <div
          onClick={() => (detail !== '' ? setExpanded(!expanded) : undefined)}
          class="flex min-h-touch min-w-0 flex-1 flex-col justify-center text-label leading-tight whitespace-nowrap"
        >
          <span>Schedule starting</span> <span>{countdownText(left)}</span>
        </div>
        {skipButton}
        {dismissButton}
      </div>
      {showDetail ? <p class="mt-1 text-secondary text-text-muted">{detail}</p> : null}
      {detail !== '' ? (
        <button
          type="button"
          aria-expanded={expanded}
          aria-label={
            expanded ? 'Hide what the schedule will run' : 'Show what the schedule will run'
          }
          onClick={() => setExpanded(!expanded)}
          class="absolute bottom-0.5 left-1/2 inline-flex h-5 w-12 -translate-x-1/2 cursor-pointer items-center justify-center text-text-muted before:absolute before:-inset-x-2 before:-inset-y-3 before:content-[''] hover:text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text"
        >
          <ChevronDown
            size={16}
            aria-hidden
            class={`transition-transform ${expanded ? 'rotate-180' : ''}`}
          />
        </button>
      ) : null}
    </section>
  );
}
