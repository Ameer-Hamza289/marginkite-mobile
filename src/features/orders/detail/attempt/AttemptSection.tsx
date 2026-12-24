import { useRouter } from 'expo-router';

import { whenText } from '@/shared/format';
import { Button } from '@/shared/ui';

import type { OrderContext } from '../OrderView';
import type { OrderDetail } from '../schemas';
import { Line, Section } from '../Section';
import { canAskAgain } from './changes';

type Attempt = NonNullable<OrderDetail['attempt']>;

/** What happens next with the parcel, and by when an answer is needed. */
function nextStep(attempt: Attempt, courier: string, inWords: (at: string) => string) {
  const { advice, canAdvise, returnBy, open } = attempt;
  if (advice) return `Another attempt was requested ${inWords(advice.at)}.`;
  if (canAdvise && returnBy) {
    return `${courier} is waiting for your answer. Without one, ${courier} starts the return around ${inWords(returnBy)}.`;
  }
  if (canAdvise)
    return `${courier} is waiting for your answer. Without one, the parcel comes back.`;
  if (!open) return null;
  if (attempt.courier !== 'postex') return `Ask ${courier} directly to deliver it again.`;
  return 'You can ask for another attempt once PostEx moves the parcel to "Delivery Under Review", usually within 12 hours. Meanwhile, check with the customer.';
}

export function AttemptSection({ context }: { context: OrderContext }) {
  const router = useRouter();
  const { id, order, timezone } = context;
  const { attempt } = order;
  if (!attempt) return null;

  const now = new Date();
  const inWords = (at: string) => whenText(timezone, at, now);
  const next = nextStep(attempt, order.courierName || 'The courier', inWords);
  const needsAnswer = canAskAgain(order);
  const times = attempt.count > 1 ? ` · ${attempt.count} attempts` : '';

  return (
    <Section
      icon="bicycle-outline"
      title={attempt.open ? 'The rider could not deliver' : 'Earlier failed delivery'}
      tone={attempt.open ? 'danger' : undefined}
    >
      <Line tone={attempt.open ? undefined : 'muted'}>{`${attempt.label}${times}`}</Line>
      {next ? <Line tone={needsAnswer ? undefined : 'muted'}>{next}</Line> : null}
      {needsAnswer ? (
        <Button
          label="Ask to deliver again"
          onPress={() => router.push({ pathname: '/order/[id]/reattempt', params: { id } })}
        />
      ) : null}
    </Section>
  );
}
