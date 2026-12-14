// SPDX-License-Identifier: MIT
import { ChevronLeft } from 'lucide-preact';
import { useEffect, useState } from 'preact/hooks';
import {
  NameInvalidReason,
  RepeatType,
  checkName,
  type ScheduleDraft,
  type Source,
} from '@irrigation/api';
import {
  Button,
  ButtonVariant,
  DatePickerSheet,
  Dialog,
  Modal,
  NameField,
  Notice,
  NoticeTone,
  TimePickerSheet,
  type SourceChoice,
} from '@irrigation/components';
import { controller } from '../lib/controller';
import { useIsTablet, useIsWideLayout } from '../lib/media';
import { schedulesLocation } from '../lib/router';
import { schedulesPath } from '../lib/schedulesRoute';
import { describeError } from '../settings/model';
import { store } from '../store';
import {
  AtOnceSection,
  OptionsCard,
  SectionLabel,
  WaterSection,
  WhenCard,
  ZonesSection,
} from './EditorSections';
import { AddZonesSheet, SeasonSheet, ZoneTimeSheet } from './ScheduleSheets';
import {
  blockedZones,
  clampAtOnce,
  maxAtOnce,
  moveZone,
  newDraft,
  removeZone,
  sameDraft,
  setAtOnce,
  setDuration,
  setOnceDate,
  setPausedUntil,
  setRepeatType,
  setSeason,
  setSource,
  setZones,
  toDraft,
  toggleDay,
  withBypass,
} from './scheduleDraft';
import {
  addDays,
  changedSections,
  changedSentence,
  dayMonth,
  doneAbout,
  draftProblems,
  fixNote,
  localDay,
  longDateOf,
  overlappingSchedule,
  pausedUntilLabel,
} from './scheduleModel';
import { scheduleToast } from './schedulesState';

type Sheet = 'Time' | 'Date' | 'Add' | 'Season' | 'Pause' | { zoneTime: number } | undefined;

const REASONS: Record<NameInvalidReason, string> = {
  [NameInvalidReason.Empty]: 'Give the schedule a name.',
  [NameInvalidReason.TooLong]: 'That name is too long.',
  [NameInvalidReason.InvalidCharacter]:
    'That name has a character that is not allowed. Use letters, numbers, spaces and a few marks.',
};

/** Phone, a tablet held upright (a dialog over the list), or a tablet held sideways (two columns). */
enum Mode {
  Phone = 'Phone',
  Upright = 'Upright',
  Sideways = 'Sideways',
}

function useMode(): Mode {
  const tablet = useIsTablet();
  const wide = useIsWideLayout();
  return !tablet ? Mode.Phone : wide ? Mode.Sideways : Mode.Upright;
}

const choiceFor = (s: Source): SourceChoice => ({
  id: s.id,
  name: s.name,
  colour: s.colour,
  icon: s.icon,
  detail: '',
});

/**
 * Make a schedule, or change one. The page keeps its own copy of the schedule until Save, so
 * leaving asks first. A phone gets the whole screen, a tablet held sideways two columns, and one
 * held upright a dialog over the list.
 */
export function ScheduleEditor() {
  const location = schedulesLocation.value;
  const schedules = store.schedules.data.value;
  const mode = useMode();
  const online = store.online.value;
  const id = location.page === 'Edit' ? location.id : undefined;
  const existing = id !== undefined ? schedules?.find((s) => s.id === id) : undefined;

  // The copy being edited, and the copy it started as, to know whether anything changed.
  const [draft, setDraft] = useState<ScheduleDraft | undefined>();
  const [saved, setSaved] = useState<ScheduleDraft | undefined>();
  const [sheet, setSheet] = useState<Sheet>();
  const [leaving, setLeaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | undefined>();
  const [editingName, setEditingName] = useState(false);

  // Start from the schedule being edited, or a new one, once they are known.
  useEffect(() => {
    if (draft) return;
    if (location.page === 'New') {
      const fresh = newDraft();
      setDraft(fresh);
      setSaved(fresh);
    } else if (existing) {
      const copy = toDraft(existing);
      setDraft(copy);
      setSaved(copy);
    }
  }, [location.page, existing, draft]);

  const zonesById = store.zonesById.value;
  const sources = [...store.sourcesById.value.values()].sort((a, b) => a.id - b.id);
  const settings = store.settings.data.value;
  const limits = store.limits.data.value;
  const posix = store.controllerInfo.data.value?.timeZone.posix ?? 'UTC0';
  const today = localDay(store.nowSec.value, posix).iso;
  const dualSource = settings?.dualSource ?? false;

  function leave(): void {
    window.location.hash = schedulesPath.list;
  }

  if (id !== undefined && schedules && !existing && !draft) {
    return (
      <p class="p-4 text-body text-text-muted">
        That schedule is not there any more.{' '}
        <a class="underline" href={schedulesPath.list}>
          Back to the schedules
        </a>
      </p>
    );
  }
  if (!draft || !saved || !settings || !limits) return null;

  const source = sources.find((s) => s.id === draft.sourceId);
  const otherSource = sources.find((s) => s.id !== draft.sourceId);
  const once = draft.repeat.type === RepeatType.Once;
  const max = maxAtOnce(settings.maxZonesAtOnce);
  const dirty = !sameDraft(saved, draft);
  const hard = draftProblems(draft);
  const blocked = !once ? blockedZones(draft, zonesById) : [];
  const blockedNote =
    blocked.length > 0 && source
      ? `${blocked.map((z) => z.name).join(', ')} cannot use ${source.name}. Take ${blocked.length === 1 ? 'it' : 'them'} out, or switch the water.`
      : undefined;
  const problemCount = Object.keys(hard).length + (blockedNote ? 1 : 0);
  const nameProblem = (text: string): string | undefined => {
    const checked = checkName(text, limits.nameMaxLength);
    return checked.ok ? undefined : REASONS[checked.reason];
  };
  const bypassZones = once ? blockedZones(draft, zonesById) : [];
  const pausedLabel = pausedUntilLabel(draft.pausedUntil, today);
  const done = doneAbout(draft.startTime, draft.zones, draft.zonesAtOnce);
  const other = overlappingSchedule(draft, schedules ?? [], id);
  const warnings = [
    ...(done.afterMidnight && draft.zones.length > 0 ? ['This run ends after midnight.'] : []),
    ...(other
      ? [`This overlaps ${other.name} at ${other.startTime}. Extra zones wait in the queue.`]
      : []),
  ];

  const change = (next: ScheduleDraft): void => {
    setDraft(next);
    setProblem(undefined);
  };
  const withZones = (fn: (d: ScheduleDraft) => ScheduleDraft): void =>
    change(clampAtOnce(withBypass(fn(draft), zonesById), max));

  async function save(): Promise<void> {
    if (!draft || editingName) return;
    if (problemCount > 0) {
      setLeaving(false);
      return;
    }
    setBusy(true);
    setProblem(undefined);
    try {
      const body = withBypass(draft, zonesById);
      if (existing) await controller.updateSchedule(existing.id, body, existing.rev);
      else await controller.createSchedule(body);
      await store.schedules.refresh();
      scheduleToast.value = { message: 'Schedule saved' };
      leave();
    } catch (error) {
      setProblem(describeError(error));
      void store.schedules.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function remove(): Promise<void> {
    if (!existing) return;
    setBusy(true);
    try {
      await controller.deleteSchedule(existing.id, existing.rev);
      await store.schedules.refresh();
      scheduleToast.value = { message: `${existing.name} deleted` };
      leave();
    } catch (error) {
      setProblem(describeError(error));
      setDeleting(false);
    } finally {
      setBusy(false);
    }
  }

  const close = (): void => (dirty ? setLeaving(true) : leave());
  const saveLabel = !existing && once ? 'Save one time run' : 'Save schedule';
  const canSave = problemCount === 0 && !busy && online && !editingName;

  const zoneTime =
    typeof sheet === 'object' ? draft.zones.find((z) => z.zoneId === sheet.zoneTime) : undefined;
  const choices: [SourceChoice, SourceChoice] | undefined =
    sources.length >= 2 && sources[0] && sources[1]
      ? [choiceFor(sources[0]), choiceFor(sources[1])]
      : undefined;

  const left = (
    <>
      <div>
        {mode === Mode.Phone ? null : (
          // The same height as the Zones heading beside it, so the first cards line up.
          <div aria-hidden class="invisible">
            <SectionLabel>{'\u00a0'}</SectionLabel>
          </div>
        )}
        <NameField
          label="Name"
          value={draft.name}
          onChange={(name) => change({ ...draft, name })}
          validate={nameProblem}
          onEditingChange={setEditingName}
        />
      </div>
      <WhenCard
        draft={draft}
        problems={hard}
        onTime={() => setSheet('Time')}
        onRepeat={(type) => change(setRepeatType(draft, type, today))}
        onDay={(day) => change(toggleDay(draft, day))}
        onDate={() => setSheet('Date')}
      />
      {dualSource && choices ? (
        <WaterSection
          choices={choices}
          sourceId={draft.sourceId}
          onChange={(sid) => withZones((d) => setSource(d, sid, zonesById))}
          bypassZones={bypassZones}
          bypassSourceName={source?.name ?? ''}
        />
      ) : null}
    </>
  );
  const right = (
    <>
      <ZonesSection
        draft={draft}
        zonesById={zonesById}
        problems={hard}
        warnings={warnings}
        blockedNote={blockedNote}
        sourceName={source?.name}
        onTime={(zoneId) => setSheet({ zoneTime: zoneId })}
        onAdd={() => setSheet('Add')}
        onReorder={(keys) => {
          // Move each zone to where the keys put it, one at a time.
          let next = draft;
          keys.forEach((key, to) => {
            const from = next.zones.findIndex((z) => z.zoneId === key);
            next = moveZone(next, from, to);
          });
          change(next);
        }}
      />
      <AtOnceSection
        value={draft.zonesAtOnce}
        max={max}
        onChange={(n) => change(setAtOnce(draft, n, max))}
      />
      <OptionsCard
        draft={draft}
        pausedLabel={pausedLabel ? dayMonth(draft.pausedUntil ?? '') : undefined}
        onSeason={() => setSheet('Season')}
        onPause={() => setSheet('Pause')}
      />
    </>
  );

  const title = existing ? 'Edit schedule' : 'New schedule';
  const closeButton = (
    <button
      type="button"
      aria-label="Back"
      onClick={close}
      class="inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full border border-edge hover:bg-glass focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text"
    >
      <ChevronLeft size={20} aria-hidden />
    </button>
  );
  const saveButton = (
    <Button block={mode === Mode.Phone} disabled={!canSave} onClick={() => void save()}>
      {saveLabel}
    </Button>
  );
  const deleteButton = existing ? (
    <Button
      block={mode === Mode.Phone}
      variant={ButtonVariant.Remove}
      disabled={busy || !online}
      onClick={() => setDeleting(true)}
    >
      Delete schedule
    </Button>
  ) : null;
  const note =
    problemCount > 0 ? (
      <p class="text-center text-secondary text-text-muted">{fixNote(problemCount)}</p>
    ) : null;
  const problemNotice = problem ? <Notice tone={NoticeTone.Error}>{problem}</Notice> : null;

  const body =
    mode === Mode.Phone ? (
      <div class="flex flex-col gap-5">
        {left}
        {right}
      </div>
    ) : (
      <div class="grid grid-cols-2 items-start gap-6">
        <div class="flex flex-col gap-5">{left}</div>
        <div class="flex flex-col gap-5">{right}</div>
      </div>
    );

  const sheets = (
    <>
      <TimePickerSheet
        open={sheet === 'Time'}
        onClose={() => setSheet(undefined)}
        title="Start time"
        value={draft.startTime}
        minuteStep={5}
        onConfirm={(startTime) => change({ ...draft, startTime })}
      />
      <DatePickerSheet
        open={sheet === 'Date'}
        onClose={() => setSheet(undefined)}
        value={draft.repeat.type === RepeatType.Once ? draft.repeat.date : today}
        today={today}
        min={today}
        onConfirm={(date) => change(setOnceDate(draft, date))}
      />
      <ZoneTimeSheet
        open={zoneTime !== undefined}
        onClose={() => setSheet(undefined)}
        zone={zoneTime ? zonesById.get(zoneTime.zoneId) : undefined}
        sourceName={dualSource ? source?.name : undefined}
        durationSec={zoneTime?.durationSec ?? 600}
        maxSec={limits.maxRunSec}
        onSet={(sec) => zoneTime && change(setDuration(draft, zoneTime.zoneId, sec))}
        onRemove={() => zoneTime && withZones((d) => removeZone(d, zoneTime.zoneId, zonesById))}
      />
      <AddZonesSheet
        open={sheet === 'Add'}
        onClose={() => setSheet(undefined)}
        zones={[...zonesById.values()]}
        chosenIds={draft.zones.map((z) => z.zoneId)}
        sourceId={draft.sourceId}
        sourceName={source?.name ?? ''}
        otherSourceName={dualSource ? otherSource?.name : undefined}
        once={once}
        onDone={(ids) =>
          withZones((d) =>
            setZones(
              d,
              ids,
              (zoneId) => store.lastStarts.data.value?.get(zoneId)?.durationSec,
              zonesById,
            ),
          )
        }
      />
      <SeasonSheet
        open={sheet === 'Season'}
        onClose={() => setSheet(undefined)}
        season={draft.season}
        onSave={(season) => change(setSeason(draft, season))}
        onClear={() => change(setSeason(draft, undefined))}
      />
      <DatePickerSheet
        open={sheet === 'Pause'}
        onClose={() => setSheet(undefined)}
        title="Pause until"
        value={draft.pausedUntil ?? addDays(today, 7)}
        today={today}
        min={addDays(today, 1)}
        chips={[
          { label: '1 week', iso: addDays(today, 7) },
          { label: '2 weeks', iso: addDays(today, 14) },
          { label: '1 month', iso: addDays(today, 30) },
        ]}
        note={(iso) => `No runs before ${longDateOf(iso)}. Watering resumes that day.`}
        confirmLabel={(iso) => `Pause until ${dayMonth(iso)}`}
        onConfirm={(date) => change(setPausedUntil(draft, date))}
        onClear={draft.pausedUntil ? () => change(setPausedUntil(draft, undefined)) : undefined}
        clearLabel="Clear pause"
      />
      <Dialog
        open={deleting}
        onClose={() => setDeleting(false)}
        title={`Delete ${existing?.name ?? 'this schedule'}?`}
        actions={
          <>
            <Button
              block
              variant={ButtonVariant.Remove}
              disabled={busy}
              onClick={() => void remove()}
            >
              Delete schedule
            </Button>
            <Button block variant={ButtonVariant.Ghost} onClick={() => setDeleting(false)}>
              Keep it
            </Button>
          </>
        }
      >
        This removes the schedule and its {existing?.startTime} runs. Your zones and their settings
        are not affected. This can not be undone.
      </Dialog>
      <Dialog
        open={leaving}
        onClose={() => setLeaving(false)}
        title="Save your changes?"
        actions={
          <>
            <Button block disabled={busy} onClick={() => void save()}>
              {saveLabel}
            </Button>
            <Button block variant={ButtonVariant.Ghost} onClick={leave}>
              Discard changes
            </Button>
            <Button block variant={ButtonVariant.Ghost} onClick={() => setLeaving(false)}>
              Keep editing
            </Button>
          </>
        }
      >
        {changedSentence(changedSections(saved, draft))}
      </Dialog>
    </>
  );

  if (mode === Mode.Upright) {
    return (
      <>
        <Modal
          open
          onClose={close}
          labelledBy="schedule-editor-title"
          class="m-auto flex max-h-[92dvh] w-[min(94vw,820px)] flex-col rounded-sheet border border-edge bg-green-shadow p-6 shadow-dialog"
        >
          <div class="mb-4 flex items-center gap-3">
            {closeButton}
            <h1 id="schedule-editor-title" class="text-title">
              {title}
            </h1>
          </div>
          <div class="min-h-0 flex-1 overflow-y-auto pr-1">{body}</div>
          <div class="mt-4 flex flex-col gap-2 border-t border-edge pt-4">
            {problemNotice}
            {note}
            <div class="flex items-center justify-between gap-3">
              {deleteButton ?? <span />}
              {saveButton}
            </div>
          </div>
        </Modal>
        {sheets}
      </>
    );
  }

  return (
    <div class="fixed inset-0 z-40 flex flex-col bg-page text-text">
      <header class="mx-auto flex w-full max-w-[1100px] items-center gap-3 px-4 pt-4 pb-3 md:px-6">
        {closeButton}
        <h1 class="text-title">{title}</h1>
      </header>
      <div class="min-h-0 flex-1 overflow-y-auto">
        <div class="mx-auto w-full max-w-[1100px] px-4 pb-4 md:px-6">{body}</div>
      </div>
      <footer class="border-t border-edge bg-green-shadow px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] md:px-6">
        <div class="mx-auto flex w-full max-w-[1100px] flex-col gap-2">
          {problemNotice}
          {note}
          {mode === Mode.Phone ? (
            <>
              {saveButton}
              {deleteButton}
            </>
          ) : (
            <div class="flex items-center justify-between gap-3">
              {deleteButton ?? <span />}
              {saveButton}
            </div>
          )}
        </div>
      </footer>
      {sheets}
    </div>
  );
}
