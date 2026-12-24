import { useRouter } from 'expo-router';

import { money, monthName, percent, signedMoney } from '@/shared/format';
import { BarChart, Card, DetailRow, ErrorText, FigureRow, Stat, Text } from '@/shared/ui';

import type { Figures, Month } from './api';
import { knowsReturns, profitName, profitOf } from './compare';
import { aboutSources } from './notes';

type CountedMonth = Extract<Month, Figures>;
const isCounted = (month: Month): month is CountedMonth => 'revenue' in month;

type Props = { months: Month[]; currency: string; today: string };

const returnsText = (month: Figures) =>
  month.returnRate === null || !knowsReturns(month) ? 'Not known yet' : percent(month.returnRate);

/** Too early in a month, one good day would promise a fortune. */
const FIRST_DAY_FOR_PACE = 5;

/** What the sales so far would come to if the month goes on like this. */
function paceOf(revenue: number, today: string) {
  const [year = 0, month = 1, day = 1] = today.split('-').map(Number);
  const days = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return day < FIRST_DAY_FOR_PACE || day === days ? undefined : (revenue / day) * days;
}

/** The month that is still going on, next to the last whole one. */
export function ThisMonth({ months, currency, today }: Props) {
  const current = months.at(-1);
  if (!current || !isCounted(current) || !current.partial) return null;
  const last = months
    .filter(isCounted)
    .findLast(({ partial, countedFrom }) => !partial && !countedFrom);
  const pace = current.countedFrom ? undefined : paceOf(current.revenue, today);
  const profit = profitOf(current);

  return (
    <Card tone="ink" title={`${monthName(current.month)} so far`}>
      <Stat label="Sales" value={money(current.revenue, currency)} large />
      {pace ? (
        <Text color="textMuted">
          {`On the way to ${money(pace, currency)}.`}
          {last ? ` ${monthName(last.month)} was ${money(last.revenue, currency)}.` : ''}
        </Text>
      ) : null}
      <FigureRow label="Orders" value={String(current.orders)} />
      {profit === null ? null : (
        <FigureRow
          label={`${profitName(current)}, expected`}
          value={signedMoney(profit, currency)}
        />
      )}
      <FigureRow label="Return rate" value={returnsText(current)} />
    </Card>
  );
}

export function MonthBars({ months, currency }: Props) {
  const counted = months.filter(isCounted);
  const [first, last] = [counted[0], counted.at(-1)];
  if (!first || !last || counted.length < 2) return null;
  const best = counted.reduce((top, month) => (month.revenue > top.revenue ? month : top));
  if (!best.revenue) return null;
  return (
    <Card title="Sales by month" icon="bar-chart-outline">
      <BarChart
        bars={counted.map(({ month, revenue }) => ({ id: month, value: revenue }))}
        label="Sales by month"
        summary={`Best month: ${monthName(best.month)}, ${money(best.revenue, currency)}`}
        first={monthName(first.month)}
        last={monthName(last.month)}
      />
    </Card>
  );
}

/** Which sources did not answer, and for which months when it is not all of them. */
export function SourceNotes({ months }: { months: Month[] }) {
  const counted = months.filter(isCounted);
  const notes = [...new Set(counted.flatMap(aboutSources))];
  return notes.map((note) => {
    const about = counted.filter((month) => aboutSources(month).includes(note));
    const names = about.map(({ month }) => monthName(month)).join(', ');
    return (
      <ErrorText
        key={note}
        message={about.length === counted.length ? note : `${names}: ${note}`}
      />
    );
  });
}

function earned(month: CountedMonth, currency: string) {
  const profit = profitOf(month);
  if (profit === null) return {};
  return {
    note: `${profitName(month)} ${signedMoney(profit, currency)}`,
    tone: profit < 0 ? ('danger' as const) : undefined,
  };
}

function MonthRow({ month, currency }: { month: Month; currency: string }) {
  const router = useRouter();
  const name = monthName(month.month);
  if ('hidden' in month) return <DetailRow title={name} details="Not shared by Shopify" />;
  if ('error' in month) return <DetailRow title={name} details={`Not counted: ${month.error}`} />;

  const orders = `${month.orders} ${month.orders === 1 ? 'order' : 'orders'}`;
  const isPart = month.partial || month.countedFrom;
  return (
    <DetailRow
      title={name}
      details={[
        orders,
        `returns ${returnsText(month).toLowerCase()}`,
        isPart && 'part of the month',
      ]
        .filter(Boolean)
        .join(' · ')}
      value={money(month.revenue, currency)}
      {...earned(month, currency)}
      onPress={() => router.push({ pathname: '/stats/[period]', params: { period: month.month } })}
    />
  );
}

export function AllMonths({ months, currency }: Props) {
  return (
    <Card title="Month by month" icon="calendar-outline">
      {months.toReversed().map((month) => (
        <MonthRow key={month.month} month={month} currency={currency} />
      ))}
    </Card>
  );
}
