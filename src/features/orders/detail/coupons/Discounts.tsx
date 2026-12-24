import { money } from '@/shared/format';
import { FigureRow } from '@/shared/ui';

import { ChangeButton } from '../actions/ChangeButton';
import { isBeforeTheDoor } from '../figures';
import type { OrderContext } from '../OrderView';
import { Line } from '../Section';
import { type Coupon, putCouponBack, removeCoupon } from './changes';

type Props = { context: OrderContext; coupon: Coupon };

const isCode = ({ kind }: Coupon) => kind === 'code';

/** How the discount was set up, such as "10%" or "Rs 500". */
function sizeOf({ percent, amount }: Coupon, currency: string) {
  if (typeof percent === 'number') return `${percent}%`;
  return typeof amount === 'number' ? money(amount, currency) : null;
}

function valueOf(coupon: Coupon, currency: string) {
  if (coupon.removed) return 'Removed';
  const size = sizeOf(coupon, currency);
  if (coupon.target === 'SHIPPING_LINE') {
    return size && size !== '100%' ? `${size} off delivery` : 'Free delivery';
  }
  // An amount can be per item, so what it took off in all says more.
  if (coupon.took) {
    const took = `${money(coupon.took, currency)} off`;
    return typeof coupon.percent === 'number' ? `${took} (${size})` : took;
  }
  return size ? `${size} off` : 'Used';
}

/** Says what is wrong while a coupon for paying in advance is used and nobody has paid. */
function AdvanceHint({ context: { order } }: { context: OrderContext }) {
  // Where the customer seems to have paid in advance, that is settled first.
  if (!order.advanceCoupon || order.codFix?.paidAhead) return null;
  return (
    <Line tone="muted">
      {`${order.advanceCoupon.name} is for paying in advance, and nothing is paid yet. Ask for the advance, or remove the coupon if the customer pays on delivery.`}
    </Line>
  );
}

function CouponAction({ context, coupon }: Props) {
  const { order, currency } = context;
  if (!isCode(coupon) || !isBeforeTheDoor(order.stage)) return null;
  if (coupon.removed) {
    return (
      <ChangeButton
        label={`Put coupon ${coupon.name} back`}
        variant="quiet"
        context={context}
        change={putCouponBack(order, coupon, currency)}
      />
    );
  }
  if (!coupon.took || order.codFix?.paidAhead) return null;
  return (
    <ChangeButton
      label={`Remove coupon ${coupon.name}`}
      variant="quiet"
      context={context}
      change={removeCoupon(order, coupon, currency)}
    />
  );
}

/** The coupons and sales that made this order cheaper. */
export function Discounts({ context }: { context: OrderContext }) {
  const { order, currency } = context;
  const { discounts, shopifyTotal } = order.order;
  if (!discounts?.length) return null;
  const isPriceOurs = discounts.some(({ removed }) => removed) && typeof shopifyTotal === 'number';

  return (
    <>
      {discounts.map((coupon, index) => (
        // Two sales can have the same name.
        <FigureRow
          key={`${index} ${coupon.name}`}
          label={`${isCode(coupon) ? 'Coupon' : 'Discount'} ${coupon.name}`}
          value={valueOf(coupon, currency)}
        />
      ))}
      {isPriceOurs ? (
        <Line tone="muted">{`Shopify still shows ${money(shopifyTotal, currency)}.`}</Line>
      ) : null}
      <AdvanceHint context={context} />
      {discounts.filter(isCode).map((coupon) => (
        <CouponAction key={coupon.name} context={context} coupon={coupon} />
      ))}
    </>
  );
}
