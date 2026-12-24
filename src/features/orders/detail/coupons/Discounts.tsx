import { money } from '@/shared/format';
import { FigureRow } from '@/shared/ui';

import { ChangeButton } from '../actions/ChangeButton';
import { isBeforeTheDoor } from '../figures';
import type { OrderContext } from '../OrderView';
import { Line } from '../Section';
import { type Coupon, putCouponBack, removeCoupon } from './changes';

type Props = { context: OrderContext; coupon: Coupon };

const isCode = ({ kind }: Coupon) => kind === 'code';

function valueOf({ removed, percent, amount }: Coupon, currency: string) {
  if (removed) return 'Removed';
  if (typeof percent === 'number') return `${percent}% off`;
  return typeof amount === 'number' ? `${money(amount, currency)} off` : 'Used';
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
  // Where the customer seems to have paid in advance, that is settled first.
  if (!coupon.took || order.codFix?.paidAhead) return null;
  return (
    <>
      {order.advanceCoupon?.name === coupon.name ? (
        <Line tone="muted">
          This coupon is for paying in advance, and nothing is paid yet. Ask for the advance, or
          remove the coupon if the customer pays on delivery.
        </Line>
      ) : null}
      <ChangeButton
        label={`Remove coupon ${coupon.name}`}
        variant="quiet"
        context={context}
        change={removeCoupon(order, coupon, currency)}
      />
    </>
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
      {discounts.filter(isCode).map((coupon) => (
        <CouponAction key={coupon.name} context={context} coupon={coupon} />
      ))}
    </>
  );
}
