import { money, shortDay } from '@/shared/format';
import { type Bar, BarChart, Card } from '@/shared/ui';

import type { PeriodStats } from './api';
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

/** Sales through both periods, laid over each other from their first day on. */
function barsOf({ now, before }: Pick<Props, 'now' | 'before'>): { bars: Bar[]; unit: string } {
  const longest = Math.max(now.series.length, before?.series.length ?? 0);
  const isHourly = now.series.some(({ label }) => label.includes(':'));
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
  if (isHourly) return { bars, unit: 'hour' };
  return { bars, unit: step === 1 ? 'day' : 'week' };
}

export function SalesBars({ now, before, comparison, currency }: Props) {
  const { bars, unit } = barsOf({ now, before });
  const longer = [now.series, before?.series ?? []].sort((one, other) => other.length - one.length);
  const [first, last] = [longer[0]?.[0], longer[0]?.at(-1)];
  if (!first || !last || bars.length < 2) return null;
  const best = Math.max(...bars.map(({ value }) => value));
  const summary = `Best ${unit}: ${money(best, currency)}`;
  const legend = `In green ${comparison.now.name}, behind it in grey ${comparison.before.name}.`;

  return (
    <Card title={`Sales by ${unit}`} icon="bar-chart-outline">
      <BarChart
        bars={bars}
        label={`Sales by ${unit}`}
        summary={before ? `${summary}. ${legend}` : summary}
        first={nameOf(first.label)}
        last={nameOf(last.label)}
      />
    </Card>
  );
}
