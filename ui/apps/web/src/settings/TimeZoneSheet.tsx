// SPDX-License-Identifier: MIT
import { Check } from 'lucide-preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { Button, Notice, NoticeTone, SearchField, Sheet } from '@irrigation/components';
import { controller } from '../lib/controller';
import { store } from '../store';
import { describeError } from './model';
import { TIME_ZONES, searchTimeZones, timeZoneLabel, type TimeZoneChoice } from './timeZones';

/**
 * Choose the controller's time zone. Schedules run on the controller's clock, so changing it
 * changes when they run in real time, and the sheet says so.
 */
export function TimeZoneSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Sheet open={open} onClose={onClose} title="Controller time zone">
      {open ? <TimeZoneForm onDone={onClose} /> : null}
    </Sheet>
  );
}

function TimeZoneForm({ onDone }: { onDone: () => void }) {
  const current = store.controllerInfo.data.value?.timeZone;
  const [query, setQuery] = useState('');
  const [chosen, setChosen] = useState<string | undefined>(current?.name);
  const [problem, setProblem] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);
  const now = store.nowSec.value;
  const list = useRef<HTMLDivElement>(null);

  // The list runs west to east, so open it with the zone now in use in view.
  useEffect(() => {
    list.current?.querySelector<HTMLElement>('[aria-checked="true"]')?.scrollIntoView?.({
      block: 'center',
    });
  }, []);
  const shown = searchTimeZones(query, now);

  async function save(zone: TimeZoneChoice): Promise<void> {
    setBusy(true);
    try {
      store.controllerInfo.set(
        await controller.setTimeZone({ name: zone.name, posix: zone.posix }),
      );
      onDone();
    } catch (error) {
      setProblem(describeError(error));
      setBusy(false);
    }
  }

  const chosenZone = TIME_ZONES.find((z) => z.name === chosen);

  return (
    <>
      <p class="mb-3 text-body text-text-muted">
        Schedules run on the controller&apos;s clock, so changing this changes when they run.
      </p>
      <SearchField
        value={query}
        onChange={setQuery}
        placeholder="Find a city or UTC offset"
        label="Search time zones"
      />
      <div
        ref={list}
        role="radiogroup"
        aria-label="Time zone"
        class="mt-2 max-h-[40vh] overflow-y-auto [scrollbar-color:rgb(255_255_255/0.28)_transparent] [scrollbar-width:thin]"
      >
        {shown.length === 0 ? (
          <p class="py-6 text-center text-body text-text-muted">No city matches that.</p>
        ) : (
          shown.map((zone) => {
            const isChosen = zone.name === chosen;
            return (
              <button
                key={zone.name}
                type="button"
                role="radio"
                aria-checked={isChosen}
                onClick={() => setChosen(zone.name)}
                class="flex min-h-touch w-full cursor-pointer items-center gap-3 border-b border-edge px-2 py-2 text-left hover:bg-glass focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text"
              >
                <span class="min-w-0 flex-1 text-subheading">{timeZoneLabel(zone, now)}</span>
                {isChosen ? <Check size={18} aria-hidden class="shrink-0" /> : null}
              </button>
            );
          })
        )}
      </div>
      <div class="mt-4 flex flex-col gap-3">
        {problem ? <Notice tone={NoticeTone.Error}>{problem}</Notice> : null}
        <Button
          block
          disabled={busy || !store.online.value || !chosenZone || chosen === current?.name}
          onClick={() => chosenZone && void save(chosenZone)}
        >
          Save
        </Button>
      </div>
    </>
  );
}
