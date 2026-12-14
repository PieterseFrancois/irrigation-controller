// SPDX-License-Identifier: MIT
import {
  CalendarDays,
  ChevronRight,
  Clock,
  GripVertical,
  Info,
  Plus,
  TriangleAlert,
} from 'lucide-preact';
import {
  Button,
  ButtonSize,
  ButtonVariant,
  Notice,
  NoticeTone,
  ReorderList,
  SegmentedSwitch,
  SourceSlider,
  fullDateLabel,
  type SourceChoice,
} from '@irrigation/components';
import { RepeatType, type ScheduleDraft, type Zone } from '@irrigation/api';
import { formatDuration } from '../dashboard/model';
import { CountPicker } from './CountPicker';
import {
  DAY_LETTERS,
  DAY_NAMES,
  seasonLabel,
  zonesHeading,
  type DraftProblems,
} from './scheduleModel';

const REPEAT_OPTIONS = [
  { value: RepeatType.Weekly, label: 'Repeats' },
  { value: RepeatType.Once, label: 'Once' },
];

/** A small heading over a part of the page. */
export function SectionLabel({ children, aside }: { children: string; aside?: string }) {
  return (
    <div class="mb-2 flex items-baseline justify-between gap-3 px-1">
      <h2 class="text-overline text-text-muted uppercase">{children}</h2>
      {aside ? <p class="text-secondary text-text-muted">{aside}</p> : null}
    </div>
  );
}

function ProblemLine({ text }: { text: string }) {
  return (
    <p role="alert" class="mt-3 flex items-center gap-2 text-secondary text-error">
      <TriangleAlert size={16} aria-hidden class="shrink-0" />
      {text}
    </p>
  );
}

/** When it starts and which days: the time, Repeats or Once, and the weekdays or the date. */
export function WhenCard({
  draft,
  problems,
  onTime,
  onRepeat,
  onDay,
  onDate,
}: {
  draft: ScheduleDraft;
  problems: DraftProblems;
  onTime: () => void;
  onRepeat: (type: RepeatType) => void;
  onDay: (day: number) => void;
  onDate: () => void;
}) {
  return (
    <section aria-label="When">
      <SectionLabel>When</SectionLabel>
      <div class="rounded-lg border border-edge bg-glass p-4">
        <div class="flex items-center justify-between gap-3 border-b border-edge pb-3">
          <div>
            <p class="text-secondary text-text-muted">Starts at</p>
            <p class="text-display tabular">{draft.startTime}</p>
          </div>
          <Button
            variant={ButtonVariant.Ghost}
            size={ButtonSize.Slim}
            icon={Clock}
            onClick={onTime}
          >
            Change
          </Button>
        </div>
        <div class="mt-3">
          <SegmentedSwitch
            options={REPEAT_OPTIONS}
            value={draft.repeat.type}
            onChange={(v) => onRepeat(v as RepeatType)}
            label="How often"
            fill
          />
        </div>
        {draft.repeat.type === RepeatType.Weekly ? (
          <>
            <div class="mt-4 grid grid-cols-7 gap-1" role="group" aria-label="Days">
              {DAY_LETTERS.map((letter, i) => {
                const on = draft.repeat.type === RepeatType.Weekly && draft.repeat.days[i];
                return (
                  <button
                    key={i}
                    type="button"
                    aria-pressed={on}
                    aria-label={DAY_NAMES[i]}
                    onClick={() => onDay(i)}
                    class={`mx-auto flex aspect-square w-full max-w-11 cursor-pointer items-center justify-center rounded-full text-label focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text ${
                      on
                        ? 'bg-light-fill text-on-light'
                        : 'border border-edge text-text-muted hover:bg-glass'
                    }`}
                  >
                    {letter}
                  </button>
                );
              })}
            </div>
            {problems.days ? <ProblemLine text={problems.days} /> : null}
          </>
        ) : (
          <>
            <div class="mt-4 flex items-center justify-between gap-3">
              <p class="text-subheading">
                {draft.repeat.type === RepeatType.Once
                  ? fullDateLabel(draft.repeat.date).replace(/ \d{4}$/, '') || 'Choose a date'
                  : ''}
              </p>
              <Button
                variant={ButtonVariant.Ghost}
                size={ButtonSize.Slim}
                icon={CalendarDays}
                onClick={onDate}
              >
                Change
              </Button>
            </div>
            {problems.date ? <ProblemLine text={problems.date} /> : null}
          </>
        )}
      </div>
    </section>
  );
}

/** Which water the schedule uses. Shown only when there are two sources. */
export function WaterSection({
  choices,
  sourceId,
  onChange,
  bypassZones,
  bypassSourceName,
}: {
  choices: [SourceChoice, SourceChoice];
  sourceId: 1 | 2;
  onChange: (id: 1 | 2) => void;
  /** Zones this one-time run needs the bypass for, in the order they are listed. */
  bypassZones: Zone[];
  bypassSourceName: string;
}) {
  const bypass = bypassZones.length > 0;
  const names = bypassZones.map((z) => z.name);
  const list =
    names.length > 1
      ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`
      : (names[0] ?? '');
  return (
    <section aria-label="Water">
      <SectionLabel>Water</SectionLabel>
      <SourceSlider
        choices={choices}
        value={sourceId}
        onChange={onChange}
        bypassed={bypass}
        unlockedNote={bypass ? 'Bypass on, this run only' : undefined}
      />
      {bypass ? (
        <div class="mt-3">
          <Notice tone={NoticeTone.Warning}>
            {bypassSourceName} water is allowed on {list} for this run only. It is switched off
            after the run.
          </Notice>
        </div>
      ) : (
        <p class="mt-3 flex items-start gap-2 text-secondary text-text-muted">
          <Info size={16} aria-hidden class="mt-0.5 shrink-0" />
          This schedule uses one source for all its zones.
        </p>
      )}
    </section>
  );
}

/** The zones in the order they run, each with its time. Drag to reorder, tap a row to set its time. */
export function ZonesSection({
  draft,
  zonesById,
  problems,
  warnings,
  blockedNote,
  sourceName,
  onTime,
  onAdd,
  onReorder,
}: {
  draft: ScheduleDraft;
  zonesById: Map<number, Zone>;
  problems: DraftProblems;
  /** Amber notes that do not stop saving. */
  warnings: string[];
  /** A problem with zones that cannot have the water, in words, or nothing. */
  blockedNote?: string;
  sourceName?: string;
  onTime: (zoneId: number) => void;
  onAdd: () => void;
  onReorder: (keys: number[]) => void;
}) {
  const rows = draft.zones.flatMap((step) => {
    const zone = zonesById.get(step.zoneId);
    return zone ? [{ step, zone }] : [];
  });
  return (
    <section aria-label="Zones">
      <SectionLabel aside={zonesHeading(draft) || undefined}>Zones</SectionLabel>
      {rows.length === 0 ? (
        <p class="flex min-h-[64px] items-center justify-center rounded-lg border border-dashed border-edge text-body text-text-muted">
          No zones yet
        </p>
      ) : (
        <ReorderList
          items={rows}
          itemKey={(r) => r.zone.id}
          label="Zones, in the order they run"
          onReorder={(keys) => onReorder(keys.map(Number))}
          renderItem={(r, state) => (
            <div
              class={`flex min-h-14 items-center gap-3 rounded-lg border border-edge bg-glass px-3 ${
                state.dragging ? 'shadow-dialog' : ''
              }`}
            >
              <GripVertical size={18} aria-hidden class="shrink-0 text-text-muted" />
              <span class="w-6 text-subheading tabular">{r.zone.output}</span>
              <span class="min-w-0 flex-1 truncate text-subheading">{r.zone.name}</span>
              <button
                type="button"
                onClick={() => onTime(r.zone.id)}
                aria-label={`${r.zone.name}, ${formatDuration(r.step.durationSec)}. Change the time`}
                class="flex min-h-touch cursor-pointer items-center gap-1 pl-2 text-subheading focus-visible:outline-2 focus-visible:outline-text"
              >
                {formatDuration(r.step.durationSec)}
                <ChevronRight size={18} aria-hidden />
              </button>
            </div>
          )}
        />
      )}
      {problems.zones ? <ProblemLine text={problems.zones} /> : null}
      {blockedNote ? <ProblemLine text={blockedNote} /> : null}
      <button
        type="button"
        onClick={onAdd}
        class="mt-3 flex min-h-14 w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-edge text-label hover:bg-glass focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text"
      >
        <Plus size={18} aria-hidden />
        Add a zone
      </button>
      {warnings.map((w) => (
        <p key={w} class="mt-3 flex items-start gap-2 text-secondary text-warning">
          <TriangleAlert size={16} aria-hidden class="mt-0.5 shrink-0" />
          {w}
        </p>
      ))}
      {sourceName ? <span class="sr-only">Water: {sourceName}</span> : null}
    </section>
  );
}

/** How many zones run together, up to what the controller allows. */
export function AtOnceSection({
  value,
  max,
  onChange,
}: {
  value: number;
  max: number;
  onChange: (n: number) => void;
}) {
  return (
    <section aria-label="Zones at once" class="rounded-lg border border-edge bg-glass p-4">
      <div class="mb-3 flex items-baseline justify-between gap-3">
        <h2 class="text-subheading">Zones at once</h2>
        <p class="text-secondary text-text-muted">Up to {max}, the most set in Settings</p>
      </div>
      <CountPicker value={value} max={max} onChange={onChange} label="Zones at once" />
    </section>
  );
}

function OptionRow({
  icon: Icon,
  title,
  note,
  value,
  warn,
  onClick,
}: {
  icon: typeof CalendarDays;
  title: string;
  note: string;
  value: string;
  warn?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      class="flex min-h-[72px] w-full cursor-pointer items-center gap-3 py-3 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text"
    >
      <span class="flex size-11 shrink-0 items-center justify-center rounded-md bg-glass">
        <Icon size={20} aria-hidden />
      </span>
      <span class="min-w-0 flex-1">
        <span class="block text-subheading">{title}</span>
        <span class="block text-secondary text-text-muted">{note}</span>
      </span>
      <span
        class={`flex shrink-0 items-center gap-2 text-subheading ${warn ? 'text-warning' : ''}`}
      >
        {warn ? <TriangleAlert size={16} aria-hidden /> : null}
        {value}
        <ChevronRight size={18} aria-hidden />
      </span>
    </button>
  );
}

/** Season and Pause until. */
export function OptionsCard({
  draft,
  pausedLabel,
  onSeason,
  onPause,
}: {
  draft: ScheduleDraft;
  /** "5 Jan" when a pause is still running, or nothing. */
  pausedLabel?: string;
  onSeason: () => void;
  onPause: () => void;
}) {
  return (
    <section aria-label="Options">
      <SectionLabel>Options</SectionLabel>
      <div class="divide-y divide-edge rounded-lg border border-edge bg-glass px-4">
        <OptionRow
          icon={CalendarDays}
          title="Season"
          note="Only between two dates"
          value={seasonLabel(draft.season)}
          onClick={onSeason}
        />
        <OptionRow
          icon={Clock}
          title="Pause until"
          note={pausedLabel ? 'Paused, no runs before this date' : 'Skip every run until a date'}
          value={pausedLabel ?? 'Not paused'}
          warn={pausedLabel !== undefined}
          onClick={onPause}
        />
      </div>
    </section>
  );
}
