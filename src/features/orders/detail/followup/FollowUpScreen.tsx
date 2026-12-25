import { useRouter } from 'expo-router';

import { ErrorState, LoadingState } from '@/shared/ui';

import { ChangeForm } from '../actions/ChangeForm';
import type { Facts } from '../actions/whatChanged';
import { type OrderContext, OrderView } from '../OrderView';
import type { FollowUp } from '../../schemas';
import type { OrderDetail } from '../schemas';
import { Line } from '../Section';
import { type Contacts, useContacts } from './contacts';
import { messageTo } from './message';
import { MessageForm, useSending } from './MessageForm';
import { useMarkFollowedUp } from './useMarkFollowedUp';
import { WasItSent } from './WasItSent';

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
  const router = useRouter();
  const { order, id, storeId } = context;
  const { name, address } = order.order;
  const parcel = {
    tracking: order.tracking ?? '',
    order: name,
    city: order.px?.city || address.city,
    cod: order.px?.amount,
    followUp,
  };
  const toOrder = () => router.dismissTo({ pathname: '/order/[id]', params: { id } });
  const mark = useMarkFollowedUp(storeId, [parcel], toOrder);
  const sending = useSending(messageTo([parcel], contacts, context), mark.forgetError);

  return (
    <MessageForm
      title={`${name} · ${followUp.title}`}
      courier={order.courier}
      contacts={contacts}
      sending={sending}
      ready={context.ready}
      reading={context.refreshing}
      afterwards={(channel) => <WasItSent what={name} mark={mark} channel={channel} />}
    />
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
