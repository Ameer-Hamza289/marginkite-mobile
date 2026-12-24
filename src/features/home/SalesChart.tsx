import { money, shortDay } from '@/shared/format';
import { BarChart } from '@/shared/ui';

import type { SalesDay } from './schemas';

/** A bar for each day's revenue. */
export function SalesChart({ days, currency }: { days: SalesDay[]; currency: string }) {
  const best = days.reduce<SalesDay | undefined>(
    (top, day) => (day.revenue > (top?.revenue ?? 0) ? day : top),
    undefined,
  );
  const first = days[0];
  const last = days[days.length - 1];
  if (!best || !first || !last) return null;

  return (
    <BarChart
      bars={days.map(({ label, revenue }) => ({ id: label, value: revenue }))}
      label="Revenue by day"
      summary={`Best day: ${shortDay(best.label)}, ${money(best.revenue, currency)}`}
      first={shortDay(first.label)}
      last={shortDay(last.label)}
    />
  );
}
