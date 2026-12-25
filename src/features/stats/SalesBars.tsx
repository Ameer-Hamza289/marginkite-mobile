import { money, shortDay } from '@/shared/format';
import { type Bar, BarChart, Card } from '@/shared/ui';

import type { PeriodStats } from './api';
import { areWhole } from './compare';
import type { Comparison } from './periods';

type Props = {
  now: PeriodStats;
  before?: PeriodStats;
  comparison: Comparison;
  currency: string;
};

/** More bars than this are too thin to see, so each then stands for a week. */
const MOST_BARS = 62;
const DAYS_IN_WEEK = 7;

const inSteps = <T,>(items: T[], step: number) =>
  Array.from({ length: Math.ceil(items.length / step) }, (_, index) =>
    items.slice(index * step, (index + 1) * step),
  );

/** "14:00" as a phone's owner reads it, or a day in short words. */
function nameOf(label: string) {
  if (!label.includes(':')) return shortDay(label);
  const hour = Number(label.slice(0, 2));
  return `${hour % 12 || 12} ${hour < 12 ? 'AM' : 'PM'}`;
}

const isHourly = ({ series }: PeriodStats) => series.some(({ label }) => label.includes(':'));

/** One hour cannot be laid over a day, nor the first day of a period over the tenth of another. */
const fits = (now: PeriodStats, before: PeriodStats) =>
  isHourly(now) === isHourly(before) && areWhole(now, before);

/** Sales through both periods, laid over each other from their first day on. */
function barsOf({ now, before }: Pick<Props, 'now' | 'before'>): { bars: Bar[]; unit: string } {
  const longest = Math.max(now.series.length, before?.series.length ?? 0);
  const step = longest > MOST_BARS ? DAYS_IN_WEEK : 1;
  const [ours, theirs] = [now, before].map((stats) =>
    inSteps(stats?.series ?? [], step).map((days) =>
      days.reduce((total, { revenue }) => total + revenue, 0),
    ),
  );
  const bars = Array.from({ length: Math.ceil(longest / step) }, (_, index) => ({
    id: String(index),
    value: ours?.[index] ?? 0,
    before: before && (theirs?.[index] ?? 0),
  }));
  if (isHourly(now)) return { bars, unit: 'hour' };
  return { bars, unit: step === 1 ? 'day' : 'week' };
}

/** What is written below the first and the last bar. */
function endsOf(now: PeriodStats, before?: PeriodStats) {
  const longest = Math.max(now.series.length, before?.series.length ?? 0);
  // No date fits a bar that only the other period has.
  if (longest > now.series.length) return { first: 'Day 1', last: `Day ${longest}` };
  const [first, last] = [now.series[0], now.series.at(-1)];
  return { first: nameOf(first?.label ?? ''), last: nameOf(last?.label ?? '') };
}

/** Which bars are which, by their shape, as colour alone would not tell everyone. With each one's total. */
function legendOf(bars: Bar[], { now, before }: Comparison, currency: string) {
  const total = (pick: (bar: Bar) => number) =>
    money(
      bars.reduce((sum, bar) => sum + pick(bar), 0),
      currency,
    );
  const ours = `Narrow bars: ${now.name}, ${total(({ value }) => value)} in all.`;
  return `${ours} Wide bars behind: ${before.name}, ${total((bar) => bar.before ?? 0)} in all.`;
}

export function SalesBars({ now, comparison, currency, ...rest }: Props) {
  const before = rest.before && fits(now, rest.before) ? rest.before : undefined;
  const { bars, unit } = barsOf({ now, before });
  const hasSales = bars.some((bar) => bar.value > 0 || (bar.before ?? 0) > 0);
  if (!now.series.length || bars.length < 2 || !hasSales) return null;
  const best = Math.max(...bars.map(({ value }) => value));
  const summary = `Best ${unit}: ${money(best, currency)}`;
  const legend = legendOf(bars, comparison, currency);

  return (
    <Card title={`Sales by ${unit}`} icon="bar-chart-outline">
      <BarChart
        bars={bars}
        label={`Sales by ${unit}`}
        summary={before ? `${summary}. ${legend}` : summary}
        {...endsOf(now, before)}
      />
    </Card>
  );
}
