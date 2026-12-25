import { useNavigation, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';

import { amountIn, money } from '@/shared/format';
import { BottomBar, Button, ErrorText, FigureRow, Footer, useLeaveGuard } from '@/shared/ui';

import { sellsLabels } from '../detail/booking/couriers';
import { CustomerCard } from './CustomerCard';
import { emptyFields, type Fields, isFilledIn } from './fields';
import { FinishCard } from './FinishCard';
import { discountOf, type Problems, readNewOrder, shippingOf, summaryOf } from './newOrder';
import { PaymentCard } from './PaymentCard';
import { PriceCard } from './PriceCard';
import { type Product, productsOf } from './products';
import { ProductsCard } from './ProductsCard';
import type { Setup } from './schemas';
import type { Store } from './store';
import { TotalCard } from './TotalCard';
import { type Totals, totalsOf } from './totals';
import { useCourierCity } from './useCourierCity';
import { useCreateOrder } from './useCreateOrder';
import { leaving } from './leaving';
import { linesNow } from './whatMoved';

type Props = { store: Store; setup: Setup };

/** The figures while the form is being filled in; what makes no sense yet counts as nothing. */
function figuresOf(fields: Fields, setup: Setup) {
  const discount = discountOf(fields, setup.discounts.codes) ?? null;
  const totals = totalsOf(fields.lines, shippingOf(fields) ?? 0, discount);
  const paid = { cod: 0, full: totals.total, part: amountIn(fields.paid) ?? 0 }[fields.payment];
  return { totals, paid: Math.min(paid, totals.total) };
}

function useFields(products: Product[]) {
  const [typed, setTyped] = useState(emptyFields);
  // The prices are read again before an order is sent, and may differ by then.
  const fields = { ...typed, lines: linesNow(typed.lines, products) };
  const change = (part: Partial<Fields>) => setTyped((before) => ({ ...before, ...part }));
  return { fields, change };
}

/** Where the parcel can go: with which courier, and to which of its cities. */
function useParcel(fields: Fields, setup: Setup) {
  const couriers = setup.couriers.filter(({ id }) => !sellsLabels(id));
  const courier = couriers.find(({ id }) => id === fields.courier) ?? couriers[0];
  const bookedWith = fields.book ? courier : undefined;
  return { couriers, courier, bookedWith, city: useCourierCity(bookedWith, fields.city) };
}

function useSubmit({ store, setup }: Props, filledIn: boolean) {
  const router = useRouter();
  const navigation = useNavigation();
  const inWords = (amount: number) => money(amount, store.currency);
  const { create, isBusy, busy } = useCreateOrder(store, inWords);
  const leave = useLeaveGuard({ filledIn, busy, isBusy }, leaving);

  const submit = async (ready: Parameters<typeof create>[0]['ready']) => {
    const id = await create({ ready, setup });
    // The person may have gone elsewhere while it ran.
    if (!id || !navigation.isFocused()) return;
    leave(() => router.replace({ pathname: '/order/[id]', params: { id } }));
  };
  return { submit, busy, inWords };
}

type StepProps = {
  label: string;
  totals: Totals;
  problem?: string;
  attempts: number;
  busy: boolean;
  inWords: (amount: number) => string;
  onCreate: () => void;
};

/** The next step, under the thumb: the total, what still stops it, and the button. */
function CreateStep({ label, totals, problem, attempts, busy, inWords, onCreate }: StepProps) {
  return (
    <Footer>
      <BottomBar>
        <FigureRow label="Order total" value={inWords(totals.total)} />
        {/* The field itself may be off screen. A new key has each attempt read out. */}
        <ErrorText key={attempts} message={problem} />
        <Button label={label} loading={busy} onPress={onCreate} />
      </BottomBar>
    </Footer>
  );
}

type Read = ReturnType<typeof readNewOrder>;

/** Names no problems until the first try to create the order; from then on as they come and go. */
function useReading(read: Read) {
  const [attempts, setAttempts] = useState(0);
  const problems: Problems = attempts > 0 && 'problems' in read ? read.problems : {};
  return { read, problems, attempts, attempt: () => setAttempts(attempts + 1) };
}

/** Everything an order needs, up to the question before it is created. */
export function CreateForm(props: Props) {
  const { setup } = props;
  const products = useMemo(() => productsOf(setup), [setup]);
  const { fields, change } = useFields(products);
  const { couriers, courier, bookedWith, city } = useParcel(fields, setup);
  const { submit, busy, inWords } = useSubmit(props, isFilledIn(fields));
  const { codes } = setup.discounts;
  const known = { codes, courier: bookedWith, courierCity: city.courierCity, inWords };
  const { read, problems, attempts, attempt } = useReading(readNewOrder(fields, known));

  const create = () => {
    attempt();
    if (!('order' in read)) return;
    const { order, totals, collects } = read;
    const { lines } = fields;
    void submit({ order, lines, totals, collects, courierName: bookedWith?.name });
  };
  const pickCity = (name: string) => {
    city.pick(name);
    change({ city: name });
  };

  const card = { fields, problems, onChange: change };
  const figures = figuresOf(fields, setup);
  return (
    <>
      <ProductsCard
        products={products}
        lines={fields.lines}
        problem={problems.lines}
        inWords={inWords}
        onChange={(lines) => change({ lines })}
      />
      <CustomerCard {...card} city={city} onPickCity={pickCity} />
      <PriceCard {...card} codes={codes} />
      <PaymentCard {...card} methods={setup.methods} />
      <FinishCard {...card} couriers={couriers} courier={courier} />
      <TotalCard {...figures} inWords={inWords} />
      <CreateStep
        label={bookedWith ? 'Create and book' : 'Create order'}
        totals={figures.totals}
        problem={summaryOf(problems)}
        attempts={attempts}
        busy={busy}
        inWords={inWords}
        onCreate={create}
      />
    </>
  );
}
