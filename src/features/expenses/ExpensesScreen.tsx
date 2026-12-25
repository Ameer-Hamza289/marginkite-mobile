import { type Href, useLocalSearchParams, useRouter } from 'expo-router';

import { type Page, StoreFrame, StorePage, StoreScroll } from '@/features/business';
import { dayIn, money, monthName } from '@/shared/format';
import { BottomBar, Button, Card, DetailRow, EmptyState, ShortList } from '@/shared/ui';

import { type Expenses, readExpenses } from './api';
import { MonthCards } from './MonthCards';
import { aboutMonth, monthOf, whenAgain } from './words';

const newExpense: Href = '/expenses/new';
const MONTHS_SHOWN = 6;

type Props = { data: Expenses; currency: string };

function Repeating({ data, currency }: Props) {
  const router = useRouter();
  if (!data.recurring.length) return null;
  return (
    <Card title="Repeating" icon="repeat-outline">
      {data.recurring.map((one) => (
        <DetailRow
          key={one.id}
          title={one.item}
          details={whenAgain(one)}
          value={money(one.amount, currency)}
          onPress={() => router.push({ pathname: '/expenses/[id]', params: { id: one.id } })}
        />
      ))}
    </Card>
  );
}

function EarlierMonths({ data, currency, thisMonth }: Props & { thisMonth: string }) {
  const router = useRouter();
  const earlier = data.months.filter((month) => month < thisMonth);
  if (!earlier.length) return null;
  return (
    <Card title="Earlier months" icon="calendar-outline">
      <ShortList items={earlier} first={MONTHS_SHOWN}>
        {(month) => {
          const { spent, sales } = aboutMonth(data, month);
          return (
            <DetailRow
              key={month}
              title={monthName(month)}
              details={sales ? `Sales ${money(sales.amount, currency)}` : undefined}
              value={money(spent, currency)}
              onPress={() =>
                router.push({ pathname: '/expenses/month/[month]', params: { month } })
              }
            />
          );
        }}
      </ShortList>
    </Card>
  );
}

function AllExpenses(page: Page<Expenses>) {
  const { data, store } = page;
  const router = useRouter();
  const add = () => router.push(newExpense);
  const { items, recurring, metaError } = data;
  if (!items.length && !recurring.length && !metaError) {
    return (
      <StoreScroll page={page}>
        <EmptyState
          title="No expenses yet"
          message="Add what the business spends, such as stock, packaging, rent and salaries, and see it next to your sales each month."
          action={{ label: 'Add expense', onPress: add }}
        />
      </StoreScroll>
    );
  }
  const thisMonth = monthOf(dayIn(store.timezone, new Date()));
  const card = { data, currency: store.currency };
  const bar = (
    <BottomBar>
      <Button label="Add expense" onPress={add} />
    </BottomBar>
  );
  return (
    <StoreScroll page={page} bar={bar}>
      <MonthCards {...card} month={thisMonth} />
      <Repeating {...card} />
      <EarlierMonths {...card} thisMonth={thisMonth} />
    </StoreScroll>
  );
}

/** What the business spends, month by month, next to what it sells. */
export function ExpensesScreen() {
  return (
    <StoreFrame title="Expenses" parent="/business" read={readExpenses}>
      {(page) => <AllExpenses {...page} />}
    </StoreFrame>
  );
}

/** One month from the past. */
export function MonthScreen() {
  const { month } = useLocalSearchParams<{ month: string }>();
  return (
    <StorePage title="Month" parent="/expenses" read={readExpenses}>
      {({ data, store }) =>
        data.months.includes(month) ? (
          <MonthCards data={data} month={month} currency={store.currency} />
        ) : (
          <EmptyState title="Nothing here" message="There are no expenses this far back." />
        )
      }
    </StorePage>
  );
}
