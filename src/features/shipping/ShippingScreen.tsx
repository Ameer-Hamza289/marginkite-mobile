import { useRouter } from 'expo-router';
import { useState } from 'react';

import { useMe } from '@/features/auth';
import {
  costsWarning,
  DaysChips,
  type Page,
  readRecent,
  recentDays,
  StorePage,
} from '@/features/business';
import { money, percent } from '@/shared/format';
import {
  Button,
  Card,
  DetailRow,
  EmptyState,
  ErrorState,
  ErrorText,
  FigureRow,
  ShortList,
  Stat,
  Text,
} from '@/shared/ui';

import { type ShippingReport, shippingReport } from './api';
import { CourierCards, Places } from './CourierCards';
import { parcelsText, statusText } from './words';

type CardProps = { data: ShippingReport; currency: string };
type ReportProps = { page: Page<ShippingReport>; days: number };

const withShare = (count: number, rate: number | null) =>
  rate === null ? parcelsText(count) : `${parcelsText(count)} · ${percent(rate)}`;

function Totals({ data: { kpis }, currency, days }: CardProps & { days: number }) {
  return (
    <Card tone="ink" title={`Last ${days} days`}>
      <Stat label="Cash from delivered parcels" value={money(kpis.deliveredAmt, currency)} large />
      <FigureRow label="Delivered" value={withShare(kpis.deliveredCount, kpis.deliveryRate)} />
      <FigureRow label="Returned" value={withShare(kpis.returnedCount, kpis.returnRate)} />
      <FigureRow
        label="On the way"
        value={`${parcelsText(kpis.transitCount)} · ${money(kpis.transitAmt, currency)}`}
      />
      {kpis.unbookedCount ? (
        <FigureRow label="Waiting for pickup" value={parcelsText(kpis.unbookedCount)} />
      ) : null}
      <FigureRow label="Courier fees" value={money(kpis.fees, currency)} />
    </Card>
  );
}

/** What the server read out of the figures. Its remark on what is greyed out on the web page is left out. */
function StandsOut({ data }: CardProps) {
  const callouts = data.scorecard.callouts.filter(({ text }) => !text.includes('greyed out'));
  if (!callouts.length) return null;
  return (
    <Card title="What stands out" icon="bulb-outline">
      {callouts.map(({ text }) => (
        <Text key={text}>{text}</Text>
      ))}
    </Card>
  );
}

function Statuses({ data: { statuses }, currency }: CardProps) {
  if (!statuses.length) return null;
  return (
    <Card title="Where the parcels are" icon="cube-outline">
      <ShortList items={statuses} first={6}>
        {({ status, group, count, amount }) => (
          <DetailRow
            key={status}
            title={statusText({ status, group })}
            value={parcelsText(count)}
            note={amount > 0 ? money(amount, currency) : undefined}
          />
        )}
      </ShortList>
    </Card>
  );
}

/** In plain words, as the server's own ("Shopify said 500") tell the owner nothing to do. */
const failureText = {
  orders: 'Your orders did not come through from Shopify. Try again in a few minutes.',
  postex: 'Your courier did not answer. Try again in a few minutes.',
};

function failedSource({ orders, postex }: ShippingReport['connections']) {
  if (orders.status === 'error') return 'orders';
  if (postex.status === 'error') return 'postex';
  return undefined;
}

function Report({ page, days }: ReportProps) {
  const { data, store } = page;
  const couriers = useMe().data?.couriers ?? [];
  const nameOf = (id: string) => couriers.find((courier) => courier.id === id)?.name ?? id;
  const { postex } = data.connections;
  const { currency } = store;

  if (postex.status === 'demo') {
    return (
      <EmptyState
        title="No courier is connected"
        message="Connect your courier on the web dashboard to see your parcels here."
      />
    );
  }
  const failed = failedSource(data.connections);
  if (failed) {
    return (
      <ErrorState
        title="Parcels could not be read"
        message={failureText[failed]}
        onRetry={() => void page.readAgain()}
      />
    );
  }

  const { scorecard } = data;
  const warning = costsWarning(data.kpis);
  return (
    <>
      {postex.partial?.length ? (
        <ErrorText
          message={`${postex.partial.join(' and ')} did not answer, so those parcels are missing here.`}
        />
      ) : null}
      <Totals data={data} currency={currency} days={days} />
      <StandsOut data={data} currency={currency} />
      {warning ? <ErrorText message={warning} /> : null}
      <CourierCards scorecard={scorecard} currency={currency} nameOf={nameOf} />
      <Places scorecard={scorecard} currency={currency} nameOf={nameOf} />
      <Statuses data={data} currency={currency} />
    </>
  );
}

/** How the parcels of the last days turned out, by courier and by place. */
export function ShippingScreen() {
  const router = useRouter();
  const [days, setDays] = useState(30);
  return (
    <StorePage
      title="Shipping"
      parent="/business"
      read={({ timezone }) =>
        readRecent({ name: 'shipping', schema: shippingReport }, days, timezone)
      }
      action={
        <Button
          label="Track a parcel"
          variant="quiet"
          onPress={() => router.push('/shipping/track')}
        />
      }
      above={<DaysChips choices={recentDays} selected={days} onSelect={setDays} />}
    >
      {(page) => <Report page={page} days={days} />}
    </StorePage>
  );
}
