import { useState } from 'react';

import { Button, ErrorState, LoadingState, TextField } from '@/shared/ui';

import { ChangeForm } from '../actions/ChangeForm';
import type { Facts } from '../actions/whatChanged';
import { type OrderContext, OrderView } from '../OrderView';
import type { OrderDetail } from '../schemas';
import { Line, Section } from '../Section';
import { type Contacts, useContacts } from './contacts';
import { type FollowUp, messageTo } from './message';
import { WasItSent } from './WasItSent';
import { type Channel, type Way, waysToSend } from './ways';

/** The message rests on the parcel's last news, and on nobody else having asked meanwhile. */
const followUpFacts: Facts = {
  'the news from the courier': ({ followup }) =>
    followup ? `${followup.kind} ${followup.latest}` : null,
  'the last follow-up': ({ followup }) => followup?.sent.at(-1)?.at ?? null,
};

/** Without the courier's answer the server cannot tell whether the parcel is stuck, and says it is not. */
const isUnknown = ({ trackingInfo }: OrderDetail) => Boolean(trackingInfo?.error);

type FormProps = { context: OrderContext; followUp: FollowUp; contacts: Contacts };

function FollowUpForm({ context, followUp, contacts }: FormProps) {
  const { order, ready } = context;
  const [message, setMessage] = useState(() => messageTo(order, followUp, contacts, context));
  const [opened, setOpened] = useState<Channel | null>(null);
  const ways = waysToSend(order.courier, contacts);
  const isPostexUnknown = order.courier === 'postex' && ways.length === 1;

  const send = async ({ channel, open }: Way) => {
    // Before the answer: the iPhone does not always say how its menu was closed.
    setOpened(channel);
    if (!(await open(message))) setOpened(null);
  };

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
            To write to PostEx from here, save its full WhatsApp number or its email in the settings
            of the web dashboard.
          </Line>
        ) : null}
      </Section>
      {opened ? <WasItSent context={context} followUp={followUp} channel={opened} /> : null}
      {ways.map((way, index) => (
        <Button
          key={way.channel}
          label={way.label}
          variant={index === 0 && !opened ? 'primary' : 'secondary'}
          disabled={!ready}
          onPress={() => void send(way)}
        />
      ))}
    </>
  );
}

function NothingToAsk({ order }: OrderContext) {
  if (!isUnknown(order)) return <Line>There is nothing to follow up on now.</Line>;
  return (
    <Line>
      {`${order.courierName || 'The courier'} did not answer, so it is not known whether this parcel is stuck. Pull down to try again.`}
    </Line>
  );
}

/** The form, once there is something to ask and it is known who signs. */
function WriteFollowUp(context: OrderContext) {
  const { data, error, refetch } = useContacts(context.storeId);
  const { followup } = context.order;

  if (!followup) return <NothingToAsk {...context} />;
  if (data) return <FollowUpForm context={context} followUp={followup} contacts={data} />;
  if (error)
    return (
      <ErrorState
        title="Could not write the message"
        message={error.message}
        onRetry={() => void refetch()}
      />
    );
  return <LoadingState label="Writing the message" />;
}

/** Asks the courier why nothing happens with a parcel. */
export function FollowUpScreen() {
  return (
    <OrderView title="Follow up">
      {(context) => (
        <ChangeForm
          context={context}
          form={WriteFollowUp}
          restsOn={isUnknown(context.order) ? undefined : followUpFacts}
        />
      )}
    </OrderView>
  );
}
