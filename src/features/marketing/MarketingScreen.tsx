import { useRouter } from 'expo-router';
import { useState } from 'react';

import { costsWarning, DaysChips, type Page, recentDays, StorePage } from '@/features/business';
import { money, percent, quantity } from '@/shared/format';
import { openLink } from '@/shared/links';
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
  useAnnounce,
} from '@/shared/ui';

import { type MarketingReport, readMarketing } from './api';
import {
  aboutCampaigns,
  adsFailure,
  adsProblem,
  campaignLine,
  type Failure,
  fineShare,
  knowsOutcomes,
  ordersFailure,
  ordersText,
  perOneSpent,
  times,
  timesSpoken,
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
      <FigureRow
        label={`Sales ${perOneSpent(currency)}`}
        value={times(metaRoas)}
        spoken={timesSpoken(metaRoas)}
      />
      {knowsOutcomes(report) ? (
        <FigureRow
          label={`Delivered ${perOneSpent(currency)}`}
          value={times(deliveredRoas)}
          spoken={timesSpoken(deliveredRoas)}
        />
      ) : null}
    </Card>
  );
}

function Campaigns({ report, currency, days }: CardProps) {
  const router = useRouter();
  const known = { hasOutcomes: knowsOutcomes(report), isCostKnown: !costsWarning(report.kpis) };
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
            {...campaignLine(campaign, currency, known)}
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

/** A failure with a title, read out, and Try again only where asking again can help. */
function FailureState({ failure, onRetry }: { failure: Failure; onRetry: () => void }) {
  const { title, message, canRetry } = failure;
  useAnnounce(canRetry ? undefined : `${title}. ${message}`);
  if (canRetry) return <ErrorState title={title} message={message} onRetry={onRetry} />;
  return <EmptyState icon="megaphone-outline" title={title} message={message} />;
}

type ReportProps = { page: Page<MarketingReport>; days: number };

function Report({ page, days }: ReportProps) {
  const { data, store } = page;
  const { currency } = store;
  const retry = () => void page.readAgain();
  const failure = ordersFailure(data);
  if (failure) return <FailureState failure={failure} onRetry={retry} />;
  const cards = { report: data, currency, days };
  const adsFailed = adsFailure(data);
  if (adsFailed) {
    return (
      <>
        <FailureState failure={adsFailed} onRetry={retry} />
        <Sources {...cards} />
      </>
    );
  }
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
