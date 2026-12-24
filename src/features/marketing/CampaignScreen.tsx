import { useLocalSearchParams } from 'expo-router';

import { recentDays, StorePage } from '@/features/business';
import { money, percent, signedMoney } from '@/shared/format';
import { Card, EmptyState, FigureRow, Stat, Text } from '@/shared/ui';

import { type Campaign, readMarketing } from './api';
import { adsProblem, fineShare, knowsOutcomes, ordersProblem, times } from './words';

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
          {`Each 1 spent on it brings back ${profitRoas.toFixed(2)} after product cost, couriers and returns.`}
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

function Sales({ campaign, currency, hasOutcomes }: Props & { hasOutcomes: boolean }) {
  const { spend, shopOrders, shopRevenue, cpa, ctr, roas, deliveredRoas, metaRoas } = campaign;
  return (
    <Card title={hasOutcomes ? 'Cost and sales' : campaign.name} icon="cash-outline">
      <FigureRow label="Spent" value={money(spend, currency)} />
      <FigureRow label="Orders" value={String(shopOrders)} />
      <FigureRow label="Sales" value={money(shopRevenue, currency)} />
      {cpa === null ? null : <FigureRow label="Cost of an order" value={money(cpa, currency)} />}
      <FigureRow label="Sales per 1 spent" value={times(roas)} />
      {hasOutcomes ? (
        <FigureRow label="Delivered per 1 spent" value={times(deliveredRoas)} />
      ) : null}
      <FigureRow label="What Meta claims" value={times(metaRoas)} />
      {ctr === null ? null : <FigureRow label="Viewers who clicked" value={fineShare(ctr)} />}
    </Card>
  );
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
        const campaign = data.campaigns.find(({ id }) => id === params.campaign);
        const problem = ordersProblem(data) ?? adsProblem(data, currency);
        if (!campaign || problem) {
          return (
            <EmptyState
              title={problem ? 'Cannot show this campaign' : 'Campaign not found'}
              message={problem ?? `It neither ran nor sold in the last ${days} days.`}
            />
          );
        }
        const hasOutcomes = knowsOutcomes(data);
        return (
          <>
            {hasOutcomes ? <Outcome campaign={campaign} currency={currency} /> : null}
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
