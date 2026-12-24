import type { OrderDetail } from '@/features/orders/detail/schemas';

/** An order as the fake server keeps it; the list and the order's own page are both made from it. */
export type FakeOrder = OrderDetail & {
  id: string;
  /** The courier does not answer the first time it is asked for a parcel. */
  losesBooking?: boolean;
};

type Person = { name: string; phone: string; address1: string; city: string };

const hoursAgo = (hours: number) => new Date(Date.now() - hours * 3_600_000).toISOString();
const postex = { courier: 'postex', courierName: 'PostEx' };

function draftFor({ name, phone, address1, city }: Person, total: number) {
  return {
    ...postex,
    issues: [],
    city: { city, confidence: 'exact', candidates: [city] },
    payload: {
      customerName: name,
      customerPhone: phone,
      deliveryAddress: address1,
      cityName: city,
      bookingWeight: 0.5,
      items: 1,
      transactionNotes: '',
    },
    recommendation: null,
    invoicePayment: total,
  };
}

/** An order that waits for the customer's word. */
export function newOrder(id: string, person: Person, title: string, total: number): FakeOrder {
  return {
    id,
    order: {
      name: `#${id}`,
      createdAt: hoursAgo((1043 - Number(id)) * 3),
      total,
      outstanding: total,
      advance: 0,
      cancelled: false,
      address: { ...person, address2: '', province: 'Punjab', country: 'PK' },
      lines: [{ title, variant: 'Gold', qty: 1, price: total }],
    },
    stage: 'to_confirm',
    booked: false,
    fulfilled: false,
    confirmed: false,
    address: { ok: true, reasons: [] },
    couriers: [{ id: 'postex', name: 'PostEx' }],
    draft: draftFor(person, total),
    pxAll: [],
    toCancel: [],
    flags: [],
    followup: null,
    economics: {
      final: false,
      ifDelivered: Math.round(total * 0.4),
      ifReturned: -350,
      estimated: ['courier fees'],
      costMissing: false,
    },
    activity: [],
  };
}

export function confirmed(order: FakeOrder): FakeOrder {
  return { ...order, confirmed: true, stage: 'to_book' };
}

/** Goes abroad with EasyPost, which sells labels at prices of the moment. */
function abroad(order: FakeOrder): FakeOrder {
  const { draft } = order;
  if (!draft?.payload) return order;
  const parts = { street1: '12 Oak Street', street2: '', state: 'TX', zip: '78701', country: 'US' };
  return {
    ...order,
    couriers: [{ id: 'easypost', name: 'EasyPost' }],
    draft: {
      ...draft,
      courier: 'easypost',
      courierName: 'EasyPost',
      rates: true,
      payload: { ...draft.payload, ...parts },
    },
  };
}

/** Booked and fulfilled, with the parcel not picked up yet. */
export function booked(order: FakeOrder, tracking: string): FakeOrder {
  const parcel = { tracking, group: 'unbooked', courier: 'postex' };
  return {
    ...order,
    stage: 'in_transit',
    booked: true,
    fulfilled: true,
    address: null,
    draft: null,
    unclearBooking: null,
    flags: [],
    tracking,
    ...postex,
    labelUrl: null,
    px: { status: 'Booked', group: 'unbooked', amount: order.order.outstanding },
    pxAll: [parcel],
    toCancel: [parcel],
    trackingInfo: { history: [{ message: 'Booked', at: hoursAgo(0) }] },
  };
}

/** Cheaper by a coupon that is for paying in advance, which nobody did. */
function withCoupon(order: FakeOrder, name: string, took: number): FakeOrder {
  const coupon = { kind: 'code', name, percent: 10, amount: null, took };
  return {
    ...order,
    order: { ...order.order, shopifyTotal: order.order.total, discounts: [coupon] },
    advanceCoupon: { name },
  };
}

/** The coupon is taken off, or put back. */
export function switchCoupon(order: FakeOrder, removed: boolean): FakeOrder {
  const { total, outstanding, discounts } = order.order;
  const took = discounts?.[0]?.took ?? 0;
  const more = removed ? took : -took;
  return {
    ...order,
    order: {
      ...order.order,
      total: total + more,
      outstanding: outstanding + more,
      discounts: discounts?.map((coupon) => ({ ...coupon, removed })),
    },
    advanceCoupon: null,
  };
}

/** Sent with a courier MarginKite does not book. */
export function shippedAnotherWay(order: FakeOrder): FakeOrder {
  return { ...order, stage: 'fulfilled', fulfilled: true, address: null, draft: null };
}

/** Booked a second time by mistake. */
function bookedTwice(order: FakeOrder): FakeOrder {
  const extra = { tracking: `${order.tracking}-B`, group: 'unbooked', courier: 'postex' };
  return {
    ...order,
    flags: [{ tone: 'bad', text: 'Booked 2× with couriers' }],
    pxAll: [...(order.pxAll ?? []), extra].map((parcel) => ({ ...parcel, status: 'Booked' })),
    toCancel: [...(order.toCancel ?? []), extra],
  };
}

/** Nothing has happened with its parcel for too long. */
function stuck(
  order: FakeOrder,
  news: { kind: string; title: string; idleHours: number; latest: string },
): FakeOrder {
  return {
    ...order,
    followup: { ...news, since: hoursAgo(news.idleHours), sent: [], due: true },
  };
}

/** Booked days ago, and no rider has come for it. */
const notPickedUp = (order: FakeOrder) =>
  stuck(order, { kind: 'pickup', title: 'Not picked up', idleHours: 74, latest: 'Booked' });

/** It arrived in the customer's city, and no rider takes it to them. */
const atHub = (order: FakeOrder): FakeOrder => ({
  ...stuck(order, {
    kind: 'hub',
    title: 'Not sent out for delivery',
    idleHours: 50,
    latest: 'Arrived at Rawalpindi',
  }),
  px: { status: 'Arrived', group: 'transit', amount: order.order.outstanding },
});

/** The courier was asked about it just now. */
export function followedUp(order: FakeOrder): FakeOrder {
  const sent = [{ at: new Date().toISOString() }];
  return { ...order, followup: order.followup && { ...order.followup, sent, due: false } };
}

/** One of the two parcels of an order is cancelled. */
export function withoutParcel(order: FakeOrder, gone: unknown): FakeOrder {
  return {
    ...order,
    flags: [],
    pxAll: (order.pxAll ?? []).map((parcel) =>
      parcel.tracking === gone ? { ...parcel, status: 'Cancelled', group: 'cancelled' } : parcel,
    ),
    toCancel: (order.toCancel ?? []).filter(({ tracking }) => tracking !== gone),
  };
}

export function cancelled(order: FakeOrder): FakeOrder {
  const gone = { status: 'Cancelled', group: 'cancelled', amount: order.order.outstanding };
  return {
    ...order,
    order: { ...order.order, cancelled: true },
    stage: 'cancelled',
    booked: false,
    address: null,
    draft: null,
    px: order.booked ? gone : null,
    pxAll: (order.pxAll ?? []).map((parcel) => ({ ...parcel, group: 'cancelled' })),
    toCancel: [],
  };
}

/** The rider came back with the parcel and the courier asks what to do. */
function notDelivered(order: FakeOrder): FakeOrder {
  return {
    ...order,
    px: { status: 'Delivery Under Review', group: 'transit', amount: order.order.outstanding },
    flags: [{ tone: 'warn', text: 'Delivery failed: Customer not answering' }],
    trackingInfo: {
      history: [
        { message: 'Booked', at: hoursAgo(50) },
        { message: 'Arrived at Multan', at: hoursAgo(26) },
        { message: 'Attempt Made: CNA', at: hoursAgo(5) },
      ],
    },
    attempt: {
      label: 'Customer not answering',
      at: hoursAgo(5),
      count: 1,
      open: true,
      canAdvise: true,
      courier: 'postex',
      returnBy: hoursAgo(-19),
      advice: null,
    },
  };
}

const person = (name: string, address1: string, city: string): Person => ({
  name,
  phone: '0300 1234567',
  address1,
  city,
});

/** The orders every run starts with. */
export function freshOrders(): FakeOrder[] {
  const sana = person('Sana Tariq', 'Flat 9, Gulgasht Colony', 'Multan');
  const hina = person('Hina Aslam', 'Street 4, Satellite Town', 'Rawalpindi');
  const bilal = person('Bilal Ahmed', 'House 7, Block 5, Clifton', 'Karachi');
  const dana = person('Dana Reed', '12 Oak Street', 'Austin');
  return [
    newOrder('1042', person('Ayesha Khan', 'House 12, Model Town', 'Lahore'), 'Pearl Watch', 4500),
    { ...confirmed(newOrder('1041', bilal, 'Leather Strap', 1200)), losesBooking: true },
    notDelivered(booked(confirmed(newOrder('1040', sana, 'Pearl Earrings', 2300)), 'PX-1040')),
    withCoupon(newOrder('1039', hina, 'Rose Bracelet', 2700), 'ADVANCE10', 300),
    notPickedUp(
      bookedTwice(booked(confirmed(newOrder('1038', bilal, 'Silver Ring', 2100)), 'PX-1038')),
    ),
    abroad(confirmed(newOrder('1036', dana, 'Pearl Brooch', 8000))),
    atHub(booked(confirmed(newOrder('1037', hina, 'Charm Anklet', 1500)), 'PX-1037')),
  ];
}
