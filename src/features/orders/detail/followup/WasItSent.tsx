import { Button, ErrorText } from '@/shared/ui';

import type { OrderContext } from '../OrderView';
import { Line, Section } from '../Section';
import type { FollowUp } from './message';
import { useMarkFollowedUp } from './useMarkFollowedUp';
import type { Channel } from './ways';

type Props = { context: OrderContext; followUp: FollowUp; channel: Channel };

/** Asked on the page, as the phone cannot see whether a message really went out from the other app. */
export function WasItSent({ context, followUp, channel }: Props) {
  const { run, isPending, error } = useMarkFollowedUp(context, followUp);
  const { name } = context.order.order;
  const failure = error
    ? `${name} may not be marked as followed up. ${error.message} You can mark it again without sending the message again.`
    : undefined;

  return (
    <Section title="Did you send it?">
      <Line>{`Then mark ${name}, so that everyone sees the courier was asked. It shows as due again if nothing happens for 24 hours.`}</Line>
      <ErrorText message={failure} />
      <Button label="Mark as followed up" loading={isPending} onPress={() => run(channel)} />
    </Section>
  );
}
