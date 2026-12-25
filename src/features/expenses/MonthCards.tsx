import { money, monthName, signedMoney } from '@/shared/format';
import { Card, ErrorText, FigureRow, Stat, Text } from '@/shared/ui';

import type { Expenses } from './api';
import { EntryList } from './EntryList';
import { aboutMonth } from './words';

type Props = { data: Expenses; month: string; currency: string };

/** Meta's own words are meant for developers, so only what they mean for the owner is said. */
const metaMissing =
  'Ad spend from Meta is missing for now. Reconnect Meta on the web dashboard if this stays.';

function Sales({ spent, sales, currency }: SalesProps) {
  if (!sales) return <Text color="textMuted">Shopify did not say what was sold.</Text>;
  const left = sales.amount - spent;
  const orders = `${sales.orders} ${sales.orders === 1 ? 'order' : 'orders'}`;
  return (
    <>
      <FigureRow label={`Sales, ${orders}`} value={money(sales.amount, currency)} />
      <FigureRow label="Sales less expenses" value={signedMoney(left, currency)} />
    </>
  );
}
type SalesProps = { currency: string } & Pick<ReturnType<typeof aboutMonth>, 'spent' | 'sales'>;

/** A month: what was spent next to what was sold, on what, and each expense. */
export function MonthCards({ data, month, currency }: Props) {
  const { entries, spent, byCategory, sales } = aboutMonth(data, month);
  const { metaError } = data;
  return (
    <>
      <ErrorText message={metaError ? metaMissing : undefined} />
      <Card tone="ink" title={monthName(month)}>
        <Stat label="Spent" value={money(spent, currency)} large />
        <Sales spent={spent} sales={sales} currency={currency} />
      </Card>
      {byCategory.length > 1 ? (
        <Card title="What it went to" icon="pie-chart-outline">
          {byCategory.map(({ name, spent: amount }) => (
            <FigureRow key={name} label={name} value={money(amount, currency)} />
          ))}
        </Card>
      ) : null}
      <EntryList entries={entries} currency={currency} />
    </>
  );
}
