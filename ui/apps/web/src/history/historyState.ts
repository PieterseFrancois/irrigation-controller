// SPDX-License-Identifier: MIT
import { signal } from '@preact/signals';
import { historyPath } from '../lib/historyRoute';
import { HistoryRange, Measure, ZoneSort } from './historyModel';

/**
 * What the person chose on History. They are kept here and not in the page, so they are still
 * chosen after a look at a zone or a run and a tap on Back.
 */
export const historyRange = signal<HistoryRange>(HistoryRange.Last7);
export const historyMeasure = signal<Measure>(Measure.Litres);

/** What is really shown: litres need a flow meter, so with none it is always minutes. */
export const measureFor = (hasMeter: boolean): Measure =>
  hasMeter ? historyMeasure.value : Measure.Minutes;
/** The column picked on the chart, by its key. Nothing picked means the latest one. */
export const pickedColumn = signal<string | undefined>(undefined);
/** Which year the month on month chart shows. Nothing means this year. */
export const historyYear = signal<number | undefined>(undefined);
export const zoneSort = signal<ZoneSort>(ZoneSort.Number);
export const zoneQuery = signal('');
/** A day to scroll to when the Runs tab opens, from "See the runs". */
export const runsFocusDay = signal<string | undefined>(undefined);

/** Choosing a different range clears the picked column, because it may not exist in the new one. */
export function chooseRange(range: HistoryRange): void {
  historyRange.value = range;
  pickedColumn.value = undefined;
}

export function showRunsOn(day: string): void {
  runsFocusDay.value = day;
  window.location.hash = historyPath.runs;
}

export function showMonthlyTotals(): void {
  chooseRange(HistoryRange.Months);
  window.location.hash = historyPath.zones;
}
