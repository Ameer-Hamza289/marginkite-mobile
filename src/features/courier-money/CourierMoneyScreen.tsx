import { type Page, StorePage } from '@/features/business';
import { money, shortDay } from '@/shared/format';
import { Card, EmptyState, FigureRow, Stat, Text } from '@/shared/ui';

import { type CourierMoney, readMoney } from './api';
import { Payouts } from './Payouts';
import { Problems } from './Problems';
import { counted, percent } from './words';

type Props = { data: CourierMoney; currency: string };

/** The one figure the page is about: cash that was collected and is still to come. */
function StillOwed({ data, currency }: Props) {
  const { totals, tax, couriers } = data;
  const owing = couriers.filter(({ owed }) => owed > 0);
  const after = tax.rate ? 'after fees and tax' : 'after fees';
  return (
    <Card tone="ink" title="Still with the couriers">
      <Stat
        label={`From ${counted(totals.owedCount, 'delivered parcel')}`}
        value={money(totals.owed, currency)}
        large
      />
      {totals.owed > 0 ? (
        <Text color="textMuted">{`About ${money(totals.net, currency)} ${after}.`}</Text>
      ) : null}
      {owing.length > 1
        ? owing.map(({ id, name, owed }) => (
            <FigureRow key={id} label={name} value={money(owed, currency)} />
          ))
        : null}
    </Card>
  );
}

function IncomeTax({ data: { tax }, currency }: Props) {
  if (!tax.rate) return null;
  return (
    <Card title="Income tax" icon="document-text-outline">
      <FigureRow label={`Since ${shortDay(tax.since)}`} value={money(tax.withheld, currency)} />
      <Text size="label" color="textMuted">
        {`An estimate: ${percent(tax.rate)} of the ${money(tax.codPaid, currency)} paid out. Ask the courier for its tax certificate, and check with your accountant.`}
      </Text>
    </Card>
  );
}

function NotChecked({ couriers }: { couriers: string[] }) {
  if (!couriers.length) return null;
  return (
    <Text size="label" color="textMuted">
      {`Not checked: ${couriers.join(', ')}. MarginKite cannot read what was paid out there.`}
    </Text>
  );
}

function Money({ data, store }: Page<CourierMoney>) {
  const { currency } = store;
  if (!data.couriers.length) {
    return (
      <>
        <EmptyState
          title="Nothing to check yet"
          message={
            data.noPayoutData.length
              ? 'Your couriers do not tell MarginKite what they paid out.'
              : 'Once a connected courier has delivered a cash on delivery parcel, its money shows here.'
          }
        />
        <NotChecked couriers={data.noPayoutData} />
      </>
    );
  }
  return (
    <>
      <StillOwed data={data} currency={currency} />
      <Problems data={data} currency={currency} />
      <Payouts payouts={data.payouts} currency={currency} />
      <IncomeTax data={data} currency={currency} />
      <NotChecked couriers={data.noPayoutData} />
    </>
  );
}

/** Where the cash of delivered parcels is, and whether each courier paid all of it. */
export function CourierMoneyScreen() {
  return (
    <StorePage title="Courier money" parent="/business" read={readMoney}>
      {(page) => <Money {...page} />}
    </StorePage>
  );
}
