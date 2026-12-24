import { z } from 'zod';

import { bookingDraft, couriersReply } from './booking/schemas';

const text = z.string().nullish();
const amount = z.number().nullish();

const address = z.object({
  name: text,
  phone: text,
  address1: text,
  address2: text,
  city: text,
  province: text,
  country: text,
});

const discount = z.object({
  /** `code` for a coupon the customer typed; the store's own sales are something else. */
  kind: z.string(),
  name: z.string(),
  /** `SHIPPING_LINE` when it is about the delivery, not the items. */
  target: text,
  percent: amount,
  amount,
  /** What a coupon took off the items. */
  took: amount,
  removed: z.boolean().nullish(),
});

const order = z.object({
  name: z.string(),
  createdAt: z.string(),
  total: z.number(),
  outstanding: z.number(),
  advance: amount,
  /** Shopify's own total, which still counts a coupon that was removed in MarginKite. */
  shopifyTotal: amount,
  /** What Shopify has as unpaid, without the coupons and advances that only MarginKite keeps. */
  shopifyOutstanding: amount,
  taggedAdvance: amount,
  discounts: z.array(discount).nullish(),
  cancelled: z.boolean().nullish(),
  address,
  lines: z.array(
    z.object({ title: z.string(), variant: text, qty: z.number(), price: amount, image: text }),
  ),
});

const economics = z.object({
  final: z.boolean(),
  profit: amount,
  ifDelivered: amount,
  ifReturned: amount,
  estimated: z.array(z.string()),
  costMissing: z.boolean(),
});

const codFix = z.object({
  parcel: z.number(),
  due: z.number(),
  tracking: z.string(),
  courier: z.string(),
  courierName: z.string(),
  /** What the customer seems to have paid already, when the parcel collects less than is unpaid. */
  paidAhead: amount,
});

const attempt = z.object({
  label: z.string(),
  at: text,
  count: z.number(),
  /** Nothing has been done about it yet. */
  open: z.boolean(),
  /** The courier takes a request to deliver again now. */
  canAdvise: z.boolean(),
  courier: text,
  /** When PostEx starts the return by itself. */
  returnBy: text,
  /** The request already sent. */
  advice: z.object({ at: z.string() }).nullish(),
});

const followup = z.object({
  /** What it is stuck on, such as `hub` or `pickup`; `title` says it in words. */
  kind: z.string(),
  title: z.string(),
  since: z.string(),
  idleHours: z.number(),
  latest: z.string(),
  /** When the courier was asked about it before. */
  sent: z.array(z.object({ at: z.string() })),
  /** Nobody asked in the last 24 hours. */
  due: z.boolean(),
});

/** The last try to book a courier, when its answer left open whether there is a parcel. */
const unclearBooking = z.object({
  /** When it was tried. It names this try when the person books again. */
  at: z.string(),
  courierName: z.string(),
  reason: text,
});

export const detailReply = z.object({
  storeId: z.string().optional(),
  order,
  stage: z.string(),
  booked: z.boolean().nullish(),
  fulfilled: z.boolean().nullish(),
  confirmed: z.boolean().nullish(),
  /** The server's check of the address; null once it no longer matters. */
  address: z.object({ ok: z.boolean(), reasons: z.array(z.string()) }).nullish(),
  couriers: couriersReply.nullish(),
  /** The booking form as the server filled it in; null once a parcel is booked. */
  draft: bookingDraft.nullish(),
  unclearBooking: unclearBooking.nullish(),
  /** Every parcel the couriers know for this order, cancelled ones too. */
  pxAll: z.array(z.object({ tracking: text, status: text, group: text, courier: text })).nullish(),
  /** Set once every parcel was cancelled: also one the courier's own list lacks. */
  cancelledParcel: z.object({ tracking: z.string() }).nullish(),
  /** The parcels that are cancelled together with the order. */
  toCancel: z.array(z.object({ tracking: text, courier: text })).nullish(),
  /** The last time the rider came back with the parcel. */
  attempt: attempt.nullish(),
  /** Set while the courier has done nothing with the parcel for too long. */
  followup: followup.nullish(),
  /** Set while a booked parcel collects something other than what is unpaid. */
  codFix: codFix.nullish(),
  /** A coupon for paying in advance, while nobody has paid anything. */
  advanceCoupon: z.object({ name: z.string() }).nullish(),
  flags: z.array(z.object({ tone: z.string(), text: z.string() })),
  tracking: text,
  courier: text,
  courierName: text,
  /** Where some couriers put the label. Others hand it out as a file. */
  labelUrl: text,
  px: z.object({ status: text, group: text, amount, city: text }).nullish(),
  risk: z
    .object({ level: z.string(), reasons: z.array(z.object({ text: z.string(), points: amount })) })
    .nullish(),
  economics: economics.nullish(),
  trackingInfo: z
    .object({
      error: text,
      status: text,
      history: z.array(z.object({ message: text, at: text })).nullish(),
    })
    .nullish(),
  trackUrl: text,
  activity: z.array(z.object({ at: z.string(), message: z.string() })),
});

export type OrderDetail = z.infer<typeof detailReply>;
