import { useState } from 'react';

import { Button, ErrorState, ErrorText, LoadingState, TextField } from '@/shared/ui';

import { ChangeForm } from '../actions/ChangeForm';
import type { Facts } from '../actions/whatChanged';
import { type OrderContext, OrderView } from '../OrderView';
import { Line, Section } from '../Section';
import { type Contacts, useContacts } from './contacts';
import { type FollowUp, messageTo } from './message';
import { useSendFollowUp } from './useSendFollowUp';
import { waysToSend } from './ways';

/** The message is about the parcel's last news, so newer news calls for another message. */
const followUpFacts: Facts = {
  'the news from the courier': ({ followup }) =>
    followup ? `${followup.kind} ${followup.latest}` : null,
};

type FormProps = { context: OrderContext; followUp: FollowUp; contacts: Contacts };

function FollowUpForm({ context, followUp, contacts }: FormProps) {
  const { order, ready } = context;
  const [message, setMessage] = useState(() => messageTo(order, followUp, contacts, context));
  const { run, isPending, error } = useSendFollowUp(context, followUp);
  const ways = waysToSend(order.courier, contacts);
  const isPostexUnknown = order.courier === 'postex' && ways.length === 1;
  const failure = error
    ? `${order.order.name} is not marked as followed up. ${error.message} If you sent the message, you do not need to send it again.`
    : undefined;

  return (
    <>
      <Section title={`${order.order.name} · ${followUp.title}`}>
        <TextField
          label="Subject"
          value={message.subject}
          onChangeText={(subject) => setMessage({ ...message, subject })}
        />
        <TextField
          label="Message"
          value={message.body}
          onChangeText={(body) => setMessage({ ...message, body })}
          multiline
        />
        {isPostexUnknown ? (
          <Line tone="muted">
            Save the WhatsApp number or email of PostEx in the settings of the web dashboard to
            write to them from here.
          </Line>
        ) : null}
      </Section>
      <ErrorText message={failure} />
      {ways.map((way, index) => (
        <Button
          key={way.channel}
          label={way.label}
          variant={index === 0 ? 'primary' : 'secondary'}
          disabled={!ready || isPending}
          onPress={() => run({ way, message })}
        />
      ))}
    </>
  );
}

/** The form, once there is something to ask and it is known who signs. */
function WriteFollowUp(context: OrderContext) {
  const { data, error, refetch } = useContacts(context.storeId);
  const { followup } = context.order;

  if (!followup) return <Line>There is nothing to follow up on now.</Line>;
  if (data) return <FollowUpForm context={context} followUp={followup} contacts={data} />;
  if (error) return <ErrorState message={error.message} onRetry={() => void refetch()} />;
  return <LoadingState label="Writing the message" />;
}

/** Asks the courier why nothing happens with a parcel. */
export function FollowUpScreen() {
  return (
    <OrderView title="Follow up">
      {(context) => <ChangeForm context={context} form={WriteFollowUp} restsOn={followUpFacts} />}
    </OrderView>
  );
}
