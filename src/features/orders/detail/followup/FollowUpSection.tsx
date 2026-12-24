import { useRouter } from 'expo-router';

import { whenText } from '@/shared/format';
import { Button } from '@/shared/ui';

import type { OrderContext } from '../OrderView';
import { Line, Section } from '../Section';
import { idleText } from './message';

/** A parcel the courier has done nothing with for too long. */
export function FollowUpSection({ context }: { context: OrderContext }) {
  const router = useRouter();
  const { id, order, timezone } = context;
  const { followup } = order;
  if (!followup) return null;

  const { title, idleHours, latest, sent, due } = followup;
  const lastAsked = sent.at(-1)?.at;
  return (
    <Section icon="time-outline" title={title} tone={due ? 'danger' : undefined}>
      <Line>{`No news from ${order.courierName || 'the courier'} for ${idleText(idleHours)}.`}</Line>
      <Line tone="muted">{`Latest: ${latest}`}</Line>
      {lastAsked ? (
        <Line tone="muted">{`You followed up ${whenText(timezone, lastAsked, new Date())}.`}</Line>
      ) : null}
      <Button
        label={lastAsked ? 'Follow up again' : 'Follow up'}
        variant={due ? 'primary' : 'secondary'}
        onPress={() => router.push({ pathname: '/order/[id]/follow-up', params: { id } })}
      />
    </Section>
  );
}
