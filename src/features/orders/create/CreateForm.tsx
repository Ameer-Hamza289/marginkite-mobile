import { useNavigation, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Keyboard } from 'react-native';

import { money } from '@/shared/format';
import { Button, ErrorText } from '@/shared/ui';

import { amountIn } from '../detail/actions/amount';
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
import { totalsOf } from './totals';
import { useCourierCity } from './useCourierCity';
import { useCreateOrder } from './useCreateOrder';
import { useLeaveGuard } from './useLeaveGuard';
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
  const leave = useLeaveGuard({ filledIn, busy, isBusy });

  const submit = async (ready: Parameters<typeof create>[0]['ready']) => {
    const id = await create({ ready, setup });
    // The person may have gone elsewhere while it ran.
    if (!id || !navigation.isFocused()) return;
    leave(() => router.replace({ pathname: '/order/[id]', params: { id } }));
  };
  return { submit, busy, inWords };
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
    // Android scrolls back to the field being typed in, away from what is said at the button.
    Keyboard.dismiss();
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
      <TotalCard {...figuresOf(fields, setup)} inWords={inWords} />
      {/* The field itself may be off screen. A new key has each attempt read out. */}
      <ErrorText key={attempts} message={summaryOf(problems)} />
      <Button
        label={bookedWith ? 'Create and book' : 'Create order'}
        loading={busy}
        onPress={create}
      />
    </>
  );
}
