import { type Href, useLocalSearchParams, useRouter } from 'expo-router';

import { money } from '@/shared/format';
import { openLink } from '@/shared/links';
import { Button, Card, EmptyState, FigureRow, Stat, Text } from '@/shared/ui';

import { AdviceTable } from './AdviceTable';
import { type Advice, daysOf, worthOf } from './api';
import { StrategyPage } from './StrategyPage';

type Props = { advice: Advice; currency: string };

/** Where the web's own links lead in the app. Its other pages have no counterpart here yet. */
const pages: Record<string, { label: string; href: Href }> = {
  '#orders': { label: 'Open Orders', href: '/orders' },
  '#costing': { label: 'Open Costing', href: '/costing' },
  '#products': { label: 'Open Products', href: '/products' },
  '#automation': { label: 'Open Automation', href: '/automation' },
  '#shipping': { label: 'Open Shipping', href: '/shipping' },
};

/** The site a web link leads to, without anything before or after it in the address. */
const hostOf = (href: string) =>
  /^https:\/\/(?:[^@/?#]*@)?([^:/?#]+)/.exec(href)?.[1]?.toLowerCase();

/** Promises Meta only where the link goes to Meta. */
function webLabel(href: string) {
  const host = hostOf(href) ?? '';
  const isMeta = host === 'facebook.com' || host.endsWith('.facebook.com');
  return isMeta ? 'Open Meta Ads Manager' : 'Open in browser';
}

function Action({ text, href }: Advice['actions'][number]) {
  const router = useRouter();
  const page = href ? pages[href] : undefined;
  const isWebPage = href?.startsWith('https://');
  return (
    <>
      <Text>{text}</Text>
      {page ? (
        <Button label={page.label} variant="quiet" onPress={() => router.push(page.href)} />
      ) : null}
      {href && isWebPage ? (
        <Button label={webLabel(href)} variant="quiet" onPress={() => void openLink(href)} />
      ) : null}
    </>
  );
}

const sureness: Record<string, string> = {
  high: 'Plenty of orders are behind this.',
  medium: 'A fair number of orders are behind this.',
  low: 'Few orders are behind this yet: take it as a hint.',
};

function Why({ advice: { evidence, table }, currency }: Props) {
  if (!evidence.length && !table) return null;
  return (
    <Card title="The numbers behind it" icon="stats-chart-outline">
      {evidence.map((one) =>
        'text' in one ? (
          <Text key={one.text}>{one.text}</Text>
        ) : (
          <FigureRow key={one.label} {...one} />
        ),
      )}
      {table ? <AdviceTable table={table} currency={currency} /> : null}
    </Card>
  );
}

function AdviceCards({ advice, currency }: Props) {
  const { title, summary, actions, confidence } = advice;
  const worth = worthOf(advice);
  return (
    <>
      <Card tone="ink" title={title}>
        {worth ? (
          <Stat
            label="Worth about this much a month"
            value={money(worth.monthly, currency)}
            large
          />
        ) : null}
        <Text>{summary}</Text>
        {worth ? (
          <Text size="label" color="textMuted">
            {`The amount: ${worth.text}.`}
          </Text>
        ) : null}
      </Card>
      <Card title="What to do" icon="checkbox-outline">
        {actions.map((action) => (
          <Action key={action.text} {...action} />
        ))}
      </Card>
      <Why advice={advice} currency={currency} />
      {sureness[confidence] ? (
        <Text size="label" color="textMuted">
          {sureness[confidence]}
        </Text>
      ) : null}
    </>
  );
}

/** One piece of advice, with its steps and the numbers behind it. */
export function AdviceScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ advice: string; days?: string }>();
  return (
    <StrategyPage title="Advice" parent="/strategy" days={daysOf(params.days)}>
      {({ plays }, currency) => {
        const advice = plays.find(({ id }) => id === params.advice);
        if (advice) return <AdviceCards advice={advice} currency={currency} />;
        return (
          <EmptyState
            title="Nothing to do here any more"
            message="The newest orders no longer call for this. Go back for what they do call for."
            icon="checkmark-done-outline"
            action={{ label: 'Back to Strategy', onPress: () => router.dismissTo('/strategy') }}
          />
        );
      }}
    </StrategyPage>
  );
}
