import {
  activityReply,
  addressesReply,
  approvalsReply,
  automationReply,
  checkReply,
  decidedReply,
  settingsSavedReply,
} from '@/features/automation/api';
import {
  doneReply as teamDoneReply,
  inviteReply,
  storeReply,
  storeSavedReply,
  teamReply,
} from '@/features/settings/api';
import { stockReply } from '@/features/stock/api';
import {
  costingReply,
  costRemovedReply,
  costSavedReply,
  costsSentReply,
  rulesReply,
} from '@/features/costing/api';
import { z } from 'zod';

import { loginReply, meReply, okReply } from '@/features/auth/schemas';
import { moneyReply, savedReply } from '@/features/courier-money/api';
import { changedReply, productReply, productsReply } from '@/features/products/api';
import { doneReply, expenseSavedReply, expensesReply } from '@/features/expenses/api';
import { marketingReport } from '@/features/marketing/api';
import { shippingReport, trackReply } from '@/features/shipping/api';
import { monthsReply, periodReply } from '@/features/stats/api';
import { strategyReply } from '@/features/strategy/api';
import {
  movesReply,
  suppliesReply,
  supplyChangedReply,
  supplyRemovedReply,
} from '@/features/supplies/api';
import { dashboardReply, taskCountsReply } from '@/features/home/schemas';
import { createdReply, setupReply } from '@/features/orders/create/schemas';
import * as actions from '@/features/orders/detail/actions/api';
import { pricesReply } from '@/features/orders/detail/booking/label/api';
import { citiesReply } from '@/features/orders/detail/booking/schemas';
import { followUpReply } from '@/features/orders/detail/followup/useMarkFollowedUp';
import { contactsReply } from '@/features/orders/detail/followup/contacts';
import { detailReply } from '@/features/orders/detail/schemas';
import { ordersReply } from '@/features/orders/schemas';
import { pickupReply } from '@/features/pickup/schemas';

import recorded from './serverReplies.json';

type Reply = { status: number; body: unknown };
const replies: Record<string, Reply> = recorded;

type Reader = { reads: RegExp; schema: z.ZodType };

/** What the app reads each reply with, by the names the recorder gives them. */
const readers: Record<string, Reader> = {
  login: { reads: /^login$/, schema: loginReply },
  me: { reads: /^me\b/, schema: meReply },
  ok: { reads: /^(switch store|log out)$/, schema: okReply },
  dashboard: { reads: /\bdashboard\b/, schema: dashboardReply },
  orders: { reads: /\borders\b/, schema: ordersReply },
  'order counts': { reads: /\borders\b/, schema: taskCountsReply },
  order: { reads: /\border\b/, schema: detailReply },
  service: { reads: /^service/, schema: actions.serviceReply },
  pickup: { reads: /^pickup$/, schema: pickupReply },
  setup: { reads: /^products to sell/, schema: setupReply },
  created: { reads: /^created/, schema: createdReply },
  followUp: { reads: /^follow up$/, schema: followUpReply },
  contacts: { reads: /^service/, schema: contactsReply },
  cities: { reads: /^cities$/, schema: citiesReply },
  confirm: {
    reads: /^(confirm|unconfirm|address ok|cancel parcel)$/,
    schema: actions.done,
  },
  address: { reads: /^address$/, schema: actions.addressReply },
  amounts: { reads: /^(advance|remove coupon|put coupon back)/, schema: actions.amountsReply },
  marketing: { reads: /^marketing$/, schema: marketingReport },
  shipping: { reads: /^shipping$/, schema: shippingReport },
  strategy: { reads: /^strategy$/, schema: strategyReply },
  tracked: { reads: /^tracked parcel$/, schema: trackReply },
  months: { reads: /^months$/, schema: monthsReply },
  period: { reads: /^period$/, schema: periodReply },
  expenses: { reads: /^expenses$/, schema: expensesReply },
  expenseSaved: { reads: /^(repeating )?expense (added|saved)$/, schema: expenseSavedReply },
  expenseDone: { reads: /^expense (stopped|deleted)$/, schema: doneReply },
  costing: { reads: /^costing/, schema: costingReply },
  costRules: { reads: /^cost rules$/, schema: rulesReply },
  costSaved: { reads: /^cost saved$/, schema: costSavedReply },
  costRemoved: { reads: /^cost removed$/, schema: costRemovedReply },
  costsSent: { reads: /^costs sent$/, schema: costsSentReply },
  automation: { reads: /^service/, schema: automationReply },
  settings: { reads: /^settings (saved|asked for)$/, schema: settingsSavedReply },
  approvals: { reads: /^approvals/, schema: approvalsReply },
  approval: { reads: /^approval given$/, schema: decidedReply },
  addresses: { reads: /^addresses$/, schema: addressesReply },
  check: { reads: /^check$/, schema: checkReply },
  activity: { reads: /^activity$/, schema: activityReply },
  store: { reads: /^me as the store$/, schema: storeReply },
  'store saved': { reads: /^store saved$/, schema: storeSavedReply },
  team: { reads: /^team$/, schema: teamReply },
  invite: { reads: /^invite$/, schema: inviteReply },
  done: { reads: /^(invite cancelled|role changed|member removed)$/, schema: teamDoneReply },
  stock: { reads: /^stock$/, schema: stockReply },
  supplies: { reads: /^supplies/, schema: suppliesReply },
  supplyMoves: { reads: /^supply history/, schema: movesReply },
  supplyChange: {
    reads: /^supply (added|restocked|counted|edited)$/,
    schema: supplyChangedReply,
  },
  supplyRemoval: { reads: /^supply removed$/, schema: supplyRemovedReply },
  products: { reads: /^products$/, schema: productsReply },
  product: { reads: /^product( after its changes)?$/, schema: productReply },
  productChange: { reads: /^product (changed|hidden)$/, schema: changedReply },
  money: { reads: /^courier money/, schema: moneyReply },
  received: { reads: /^payout received$/, schema: savedReply },
  prices: { reads: /^prices$/, schema: pricesReply },
  book: { reads: /^book/, schema: actions.bookReply },
  fulfill: { reads: /^fulfill$/, schema: actions.fulfillReply },
  rebook: { reads: /^rebook$/, schema: actions.rebookReply },
  reattempt: { reads: /^reattempt$/, schema: actions.reattemptReply },
  cancel: { reads: /^cancel$/, schema: actions.cancelReply },
  refusal: { reads: /^refusal$/, schema: z.object({ error: z.string() }) },
};

/** Fields that no recorded reply has yet, each with the reason. */
const notRecorded = [
  // Only when an order was held, or the check broke off or did nothing.
  ...['automation: lastSummary.', 'check: '].flatMap((one) => [`${one}error`, `${one}skipped`]),
  'automation: lastSummary.held',
  'check: held',
  // Waits for aboubakarch/tehreer-dashboard#28.
  'months: months[].couriersLive',
  'months: months[].couriersSilent',
  'period: couriersLive',
  'period: couriersSilent',
  // Only when Shopify does not share older orders.
  'period: countedFrom',
  'strategy: countedFrom',
  // Only sent by newer servers.
  'strategy: couriersSilent',
  // Waits for the server to send it, as it does for marketing.
  'strategy: metaAccount',
  // Only a store with finished orders gets these.
  ...['orders', 'aov', 'deliveryRate', 'productCostPct', 'adPerOrder', 'feeDelivered'].map(
    (field) => `strategy: planner.${field}`,
  ),
  'strategy: planner.returnLoss',
  'strategy: planner.other',
  // Only in what was saved before a store could name its own costs.
  'costing: rows[].item.card',
  'costRules: categories[].card',
  // Only a store with Meta Ads gets these.
  'expenses: items[].auto',
  'expenses: items[].superseded',
  // The server sends only the ids of a product's variants yet, so a new price cannot list what each costs.
  'costing: rows[].variants[].price',
  'costing: rows[].variants[].title',
  'order: storeId', // The server says it for lists, but not yet for a single order.
  'tracked: storeId', // Nor yet for a tracked parcel.
];

/** Every field a schema knows, such as `order.lines[].title`, that is missing from all of `values`. */
function missingFields(schema: z.ZodType, values: unknown[], path = ''): string[] {
  if (
    schema instanceof z.ZodOptional ||
    schema instanceof z.ZodNullable ||
    schema instanceof z.ZodCatch
  ) {
    return missingFields(schema.unwrap() as z.ZodType, values, path);
  }
  // A transform, such as one that drops lines it cannot read, still looks for the same fields.
  if (schema instanceof z.ZodPipe) return missingFields(schema.in as z.ZodType, values, path);
  if (schema instanceof z.ZodArray) {
    return missingFields(schema.element as z.ZodType, values.flat(), `${path}[]`);
  }
  if (schema instanceof z.ZodUnion) {
    // Each reply is one of the options, and only that one says which fields it has.
    return (schema.options as z.ZodType[]).flatMap((option) => {
      const fitting = values.filter((value) => option.safeParse(value).success);
      return fitting.length ? missingFields(option, fitting, path) : [];
    });
  }
  if (!(schema instanceof z.ZodObject)) return [];
  const objects = values.filter((value) => value !== null && typeof value === 'object');
  return Object.entries(schema.shape as Record<string, z.ZodType>).flatMap(([field, type]) => {
    const name = path ? `${path}.${field}` : field;
    const found = objects.flatMap((value) => {
      const content = (value as Record<string, unknown>)[field];
      return content === undefined ? [] : [content];
    });
    return found.length ? missingFields(type, found, name) : [name];
  });
}

describe('the replies of the real server', () => {
  it.each(Object.keys(replies))('can be read: %s', (name) => {
    const fitting = Object.values(readers).filter(({ reads }) => reads.test(name));
    expect(fitting).not.toHaveLength(0);
    for (const { schema } of fitting) {
      expect(schema.safeParse(replies[name]?.body).error?.issues ?? []).toEqual([]);
    }
  });

  // The app treats most fields as optional, so one that the server renamed would just seem empty. The sample
  // store is left out: its orders are made up elsewhere, and could still have what real ones have lost.
  it('have every field the app looks for', () => {
    const names = Object.keys(replies).filter((name) => !name.startsWith('sample'));
    const missing = Object.entries(readers).flatMap(([reader, { reads, schema }]) => {
      const bodies = names.filter((name) => reads.test(name)).map((name) => replies[name]?.body);
      return missingFields(schema, bodies).map((field) => `${reader}: ${field}`);
    });
    expect(missing.sort()).toEqual(notRecorded.sort());
  });

  it('refuse with a status the app takes for a failure', () => {
    // 400 tells the app that nothing happened.
    expect(replies.refusal?.status).toBe(400);
  });

  it('would show a renamed field', () => {
    const schema = z.object({ parcels: z.array(z.object({ tracking: z.string().nullish() })) });
    expect(missingFields(schema, [{ parcels: [{ trackingNumber: 'PX-1' }] }])).toEqual([
      'parcels[].tracking',
    ]);
  });
});
