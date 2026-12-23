import { useRouter } from 'expo-router';

import { AttemptSection } from './attempt/AttemptSection';
import { CancelButton } from './cancel/CancelButton';
import { ExtraParcelsSection } from './cancel/ExtraParcelsSection';
import { AddressActions } from './actions/AddressActions';
import { ConfirmButton, UndoConfirmationButton } from './actions/ConfirmButton';
import { AdvanceButton, WrongAmountSection } from './actions/PaymentActions';
import { BookButton, FulfilAction } from './booking/BookingActions';
import { CustomerSection } from './CustomerSection';
import { HeaderSection } from './HeaderSection';
import { ItemsSection, ProfitSection } from './MoneySections';
import { OrderScroll } from './OrderScroll';
import { type OrderContext, OrderView } from './OrderView';
import { ActivitySection, ParcelSection, RiskSection, WarningsSection } from './StatusSections';

function OrderBody(context: OrderContext) {
  const { order, id, currency, timezone } = context;
  const router = useRouter();
  const scans = () => router.push({ pathname: '/order/[id]/tracking', params: { id } });

  return (
    <OrderScroll context={context} showsDone>
      <HeaderSection order={order} currency={currency} timezone={timezone} />
      <WarningsSection flags={order.flags} />
      <ExtraParcelsSection context={context} />
      <ConfirmButton context={context} />
      <BookButton context={context} />
      <UndoConfirmationButton context={context} />
      <AttemptSection context={context} />
      <WrongAmountSection context={context} />
      <CustomerSection address={order.order.address}>
        <AddressActions context={context} />
      </CustomerSection>
      <RiskSection risk={order.risk} />
      <ItemsSection order={order.order} stage={order.stage} currency={currency}>
        {order.codFix?.paidAhead ? null : <AdvanceButton context={context} />}
      </ItemsSection>
      <ProfitSection economics={order.economics} stage={order.stage} currency={currency} />
      <ParcelSection order={order} onScans={scans}>
        <FulfilAction context={context} />
      </ParcelSection>
      <ActivitySection activity={order.activity} timezone={timezone} />
      <CancelButton context={context} />
    </OrderScroll>
  );
}

export function OrderScreen() {
  return <OrderView title="Order">{(context) => <OrderBody {...context} />}</OrderView>;
}
