import { useLocalSearchParams } from 'expo-router';

import { costsWarning, recentDays, StorePage } from '@/features/business';
import { money, percent, signedMoney } from '@/shared/format';
import { Card, EmptyState, ErrorText, FigureRow, Stat, Text } from '@/shared/ui';

import { type Campaign, readMarketing } from './api';
import {
  adsProblem,
  backPerOne,
  fineShare,
  isUnnamed,
  knowsOutcomes,
  ordersProblem,
  perOneSpent,
  times,
  timesSpoken,
} from './words';

type Props = { campaign: Campaign; currency: string };

/** What was left of its orders, and whether that paid for the ads. */
function Outcome({ campaign, currency }: Props) {
  const { expectedProfit, profitRoas, delivered, returned, returnRate, pending } = campaign;
  const isLoss = expectedProfit < 0;
  return (
    <Card tone="ink" title={campaign.name}>
      <Stat
        label={isLoss ? 'Loss, expected' : 'Profit, expected'}
        value={signedMoney(expectedProfit, currency)}
        large
      />
      {profitRoas === null ? null : (
        <Text color="textMuted">
          {`Each ${money(1, currency)} spent on it brings back ${backPerOne(profitRoas, currency)} after product cost, couriers and returns.`}
        </Text>
      )}
      <FigureRow label="Delivered" value={String(delivered)} />
      <FigureRow
        label="Returned"
        value={returnRate === null ? String(returned) : `${returned} · ${percent(returnRate)}`}
      />
      <FigureRow label="Still open" value={String(pending)} />
    </Card>
  );
}

const Times = ({ label, value }: { label: string; value: number | null }) => (
  <FigureRow label={label} value={times(value)} spoken={timesSpoken(value)} />
);

function Sales({ campaign, currency, hasOutcomes }: Props & { hasOutcomes: boolean }) {
  const { spend, shopOrders, shopRevenue, cpa, ctr, roas, deliveredRoas, metaRoas } = campaign;
  return (
    <Card title={hasOutcomes ? 'Cost and sales' : campaign.name} icon="cash-outline">
      <FigureRow label="Spent" value={isUnnamed(campaign) ? 'Not known' : money(spend, currency)} />
      <FigureRow label="Orders" value={String(shopOrders)} />
      <FigureRow label="Sales" value={money(shopRevenue, currency)} />
      {cpa === null ? null : <FigureRow label="Cost of an order" value={money(cpa, currency)} />}
      <Times label={`Sales ${perOneSpent(currency)}`} value={roas} />
      {hasOutcomes ? (
        <Times label={`Delivered ${perOneSpent(currency)}`} value={deliveredRoas} />
      ) : null}
      <Times label="What Meta claims" value={metaRoas} />
      {ctr === null ? null : <FigureRow label="Viewers who clicked" value={fineShare(ctr)} />}
    </Card>
  );
}

/** An id can be any text of a link's tag. The router decodes one that holds a percent code once too often. */
function isSameId(id: string, param: string) {
  if (id === param) return true;
  try {
    return decodeURIComponent(id) === param;
  } catch {
    return false;
  }
}

/** One campaign of the marketing page, over the same days. */
export function CampaignScreen() {
  const params = useLocalSearchParams<{ campaign: string; days?: string }>();
  const days = recentDays.find((one) => String(one) === params.days) ?? 30;
  return (
    <StorePage
      title="Campaign"
      parent="/marketing"
      read={({ timezone }) => readMarketing(days, timezone)}
    >
      {({ data, store: { currency } }) => {
        const campaign = data.campaigns.find(({ id }) => isSameId(id, params.campaign));
        const problem = ordersProblem(data) ?? adsProblem(data, currency);
        if (!campaign || problem) {
          return (
            <EmptyState
              title={problem ? 'Cannot show this campaign' : 'Campaign not found'}
              message={problem ?? `It neither ran nor sold in the last ${days} days.`}
            />
          );
        }
        const hasOutcomes = knowsOutcomes(data) && !isUnnamed(campaign);
        const warning = hasOutcomes ? costsWarning(data.kpis) : undefined;
        return (
          <>
            {hasOutcomes ? <Outcome campaign={campaign} currency={currency} /> : null}
            {warning ? <ErrorText message={warning} /> : null}
            <Sales campaign={campaign} currency={currency} hasOutcomes={hasOutcomes} />
            <Text size="label" color="textMuted">
              {`The last ${days} days. Orders are the ones in your store; Meta often claims more.`}
            </Text>
          </>
        );
      }}
    </StorePage>
  );
}
