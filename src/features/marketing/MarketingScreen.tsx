import { useRouter } from 'expo-router';
import { useState } from 'react';

import { costsWarning, DaysChips, type Page, recentDays, StorePage } from '@/features/business';
import { money, percent, quantity } from '@/shared/format';
import { openLink } from '@/shared/links';
import { Button, Card, DetailRow, ErrorText, FigureRow, ShortList, Stat, Text } from '@/shared/ui';

import { type MarketingReport, readMarketing } from './api';
import {
  adsProblem,
  campaignLine,
  fineShare,
  isUnnamed,
  knowsOutcomes,
  ordersProblem,
  ordersText,
  times,
} from './words';

type CardProps = { report: MarketingReport; currency: string; days: number };

function Totals({ report, currency, days }: CardProps) {
  const { spend, metaOrders, metaRevenue, metaCpa, metaRoas, deliveredRoas } = report.kpis;
  return (
    <Card tone="ink" title={`Last ${days} days`}>
      <Stat label="Spent on ads" value={money(spend, currency)} large />
      <FigureRow
        label="Orders from Meta"
        value={`${metaOrders} · ${money(metaRevenue, currency)}`}
      />
      {metaCpa === null ? null : (
        <FigureRow label="Cost of an order" value={money(metaCpa, currency)} />
      )}
      <FigureRow label="Sales per 1 spent" value={times(metaRoas)} />
      {knowsOutcomes(report) ? (
        <FigureRow label="Delivered per 1 spent" value={times(deliveredRoas)} />
      ) : null}
    </Card>
  );
}

/** What the figures beside the campaigns are. */
function aboutCampaigns(report: MarketingReport) {
  if (report.connections.postex.status === 'demo') {
    return 'Only sales are known. Connect your courier on the web dashboard to see what is left of them.';
  }
  if (!knowsOutcomes(report)) {
    return 'A courier did not answer, so only sales are known, not what was left of them.';
  }
  const profit =
    'What each one leaves after product cost, couriers, returns and its ads. Orders on the way are counted at your usual delivery rate.';
  // Such orders are missing from the campaign that brought them.
  return report.campaigns.some(isUnnamed)
    ? `${profit} Some orders do not say which campaign brought them, so the others can look worse than they are.`
    : profit;
}

function Campaigns({ report, currency, days }: CardProps) {
  const router = useRouter();
  const hasOutcomes = knowsOutcomes(report);
  const { campaigns } = report;
  if (!campaigns.length) {
    return (
      <Card title="Campaigns" icon="megaphone-outline">
        <Text color="textMuted">No campaign ran in these days.</Text>
      </Card>
    );
  }
  const open = (campaign: string) =>
    router.push({ pathname: '/marketing/[campaign]', params: { campaign, days } });
  return (
    <Card title="Campaigns" icon="megaphone-outline">
      <Text size="label" color="textMuted">
        {aboutCampaigns(report)}
      </Text>
      <ShortList items={campaigns} first={6}>
        {(campaign) => (
          <DetailRow
            key={campaign.id}
            title={campaign.name}
            {...campaignLine(campaign, currency, hasOutcomes)}
            onPress={() => open(campaign.id)}
          />
        )}
      </ShortList>
    </Card>
  );
}

/** From seeing an ad to getting the parcel, each with its share of the step before. */
function Funnel({ report }: CardProps) {
  const steps = report.funnel.filter(
    ({ label }) => knowsOutcomes(report) || !label.startsWith('Delivered'),
  );
  if (!steps.some(({ value }) => value > 0)) return null;
  return (
    <Card title="From ad to parcel" icon="funnel-outline">
      <Text size="label" color="textMuted">
        The percentage is how many came from the step before.
      </Text>
      {steps.map(({ label, value }, index) => {
        const before = steps[index - 1]?.value;
        const share = before ? ` · ${fineShare(value / before)}` : '';
        return (
          <FigureRow
            key={label}
            // The server still names the one courier it began with.
            label={label.replace(/ \(PostEx\)$/, '')}
            value={`${quantity(value)}${share}`}
          />
        );
      })}
    </Card>
  );
}

function Sources({ report: { sources }, currency }: CardProps) {
  const total = sources.reduce((sum, { orders }) => sum + orders, 0);
  if (!total) return null;
  return (
    <Card title="Where orders came from" icon="git-branch-outline">
      {sources.map(({ key, label, orders, revenue }) => (
        <DetailRow
          key={key}
          title={label}
          details={`${ordersText(orders)} · ${percent(orders / total)}`}
          value={money(revenue, currency)}
        />
      ))}
    </Card>
  );
}

function Report({ page: { data, store }, days }: { page: Page<MarketingReport>; days: number }) {
  const { currency } = store;
  const failure = ordersProblem(data);
  if (failure) return <ErrorText message={failure} />;
  const cards = { report: data, currency, days };
  const problem = adsProblem(data, currency);
  if (problem) {
    return (
      <>
        <Card title="Meta Ads" icon="megaphone-outline">
          <Text>{problem}</Text>
        </Card>
        <Sources {...cards} />
      </>
    );
  }
  const adsManager = data.links?.adsManager;
  const warning = knowsOutcomes(data) ? costsWarning(data.kpis) : undefined;
  return (
    <>
      <Totals {...cards} />
      {warning ? <ErrorText message={warning} /> : null}
      <Campaigns {...cards} />
      <Funnel {...cards} />
      <Sources {...cards} />
      {adsManager?.startsWith('https://') ? (
        <Button
          label="Open Meta Ads Manager"
          variant="secondary"
          onPress={() => void openLink(adsManager)}
        />
      ) : null}
    </>
  );
}

/** What the ads of the last days really brought in, by the store's own orders and parcels. */
export function MarketingScreen() {
  const [days, setDays] = useState(30);
  return (
    <StorePage
      title="Marketing"
      parent="/business"
      read={({ timezone }) => readMarketing(days, timezone)}
      above={<DaysChips choices={recentDays} selected={days} onSelect={setDays} />}
    >
      {(page) => <Report page={page} days={days} />}
    </StorePage>
  );
}
