import { useRouter } from 'expo-router';

import { AttemptSection } from './attempt/AttemptSection';
import { CancelButton } from './cancel/CancelButton';
import { ExtraParcelsSection } from './cancel/ExtraParcelsSection';
import { AddressActions } from './actions/AddressActions';
import { UndoConfirmationButton } from './actions/ConfirmButton';
import { AdvanceButton, WrongAmountSection } from './actions/PaymentActions';
import { Discounts } from './coupons/Discounts';
import { CustomerSection } from './CustomerSection';
import { FollowUpSection } from './followup/FollowUpSection';
import { FulfilActions } from './fulfil/FulfilActions';
import { HeaderSection } from './HeaderSection';
import { ItemsSection, ProfitSection } from './MoneySections';
import { LabelButton } from './label/LabelButton';
import { NextStep } from './NextStep';
import { OrderScroll } from './OrderScroll';
import { type OrderContext, OrderView } from './OrderView';
import { ActivitySection, ParcelSection, RiskSection, WarningsSection } from './StatusSections';

function OrderBody(context: OrderContext) {
  const { order, id, currency, timezone } = context;
  const router = useRouter();
  const scans = () => router.push({ pathname: '/order/[id]/tracking', params: { id } });

  return (
    <OrderScroll context={context} showsDone footer={<NextStep context={context} />}>
      <HeaderSection order={order} currency={currency} timezone={timezone} />
      <WarningsSection flags={order.flags} />
      <ExtraParcelsSection context={context} />
      <AttemptSection context={context} />
      <FollowUpSection context={context} />
      <WrongAmountSection context={context} />
      <CustomerSection address={order.order.address}>
        <AddressActions context={context} />
      </CustomerSection>
      <RiskSection risk={order.risk} />
      <ItemsSection order={order.order} stage={order.stage} currency={currency}>
        <Discounts context={context} />
        {order.codFix?.paidAhead ? null : <AdvanceButton context={context} />}
      </ItemsSection>
      <ProfitSection economics={order.economics} stage={order.stage} currency={currency} />
      <ParcelSection order={order} onScans={scans}>
        <FulfilActions context={context} />
        <LabelButton order={order} />
      </ParcelSection>
      <ActivitySection activity={order.activity} timezone={timezone} />
      <UndoConfirmationButton context={context} />
      <CancelButton context={context} />
    </OrderScroll>
  );
}

export function OrderScreen() {
  return <OrderView title="Order">{(context) => <OrderBody {...context} />}</OrderView>;
}
