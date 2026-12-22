import { z } from 'zod';

import { loginReply, meReply, okReply } from '@/features/auth/schemas';
import { dashboardReply, taskCountsReply } from '@/features/home/schemas';
import * as actions from '@/features/orders/detail/actions/api';
import { detailReply } from '@/features/orders/detail/schemas';
import { ordersReply, shopifyReply } from '@/features/orders/schemas';

import recorded from './serverReplies.json';

type Reply = { status: number; body: unknown };
const replies: Record<string, Reply> = recorded;

/** What the app reads each reply with. `order` in a name means the whole order screen. */
const readers: [z.ZodType, (name: string) => boolean][] = [
  [loginReply, (name) => name === 'login'],
  [meReply, (name) => name === 'me'],
  [okReply, (name) => name === 'switch store'],
  [dashboardReply, (name) => name === 'dashboard'],
  [shopifyReply, (name) => name === 'dashboard'],
  [ordersReply, (name) => name.startsWith('orders')],
  [taskCountsReply, (name) => name.startsWith('orders')],
  [detailReply, (name) => /\border\b/.test(name)],
  [actions.serviceReply, (name) => name === 'service'],
  [z.array(z.string()), (name) => name === 'cities'],
  [actions.done, (name) => name === 'confirm' || name === 'address ok'],
  [actions.addressReply, (name) => name === 'address'],
  [actions.advanceReply, (name) => name.startsWith('advance')],
  [actions.bookReply, (name) => name === 'book'],
  [actions.fulfillReply, (name) => name === 'fulfill'],
  [actions.rebookReply, (name) => name === 'rebook'],
  [actions.reattemptReply, (name) => name === 'reattempt'],
  [actions.cancelReply, (name) => name === 'cancel'],
  [z.object({ error: z.string() }), (name) => name === 'refusal'],
];

/** Fields that no recorded reply has yet, each with the reason. */
const notRecorded = [
  'draft.limits', // Comes with tehreer-dashboard PR 16.
  'storeId', // The server says it for lists, but not yet for a single order.
];

/** Every field a schema knows, such as `order.lines[].title`, that is missing from all of `values`. */
function missingFields(schema: z.ZodType, values: unknown[], path = ''): string[] {
  if (schema instanceof z.ZodOptional || schema instanceof z.ZodNullable) {
    return missingFields(schema.unwrap() as z.ZodType, values, path);
  }
  if (schema instanceof z.ZodArray) {
    return missingFields(schema.element as z.ZodType, values.flat(), `${path}[]`);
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
    const fitting = readers.filter(([, reads]) => reads(name));
    expect(fitting).not.toHaveLength(0);
    for (const [schema] of fitting) {
      expect(schema.safeParse(replies[name]?.body).error?.issues ?? []).toEqual([]);
    }
  });

  // The app treats most fields as optional, so one that the server renamed would just seem empty.
  it('have every field the app looks for', () => {
    const missing = readers.flatMap(([schema, reads]) => {
      const bodies = Object.keys(replies)
        .filter(reads)
        .map((name) => replies[name]?.body);
      return missingFields(schema, bodies);
    });
    expect([...new Set(missing)].sort()).toEqual(notRecorded.sort());
  });

  it('would show a renamed field', () => {
    const schema = z.object({ parcels: z.array(z.object({ tracking: z.string().nullish() })) });
    expect(missingFields(schema, [{ parcels: [{ trackingNumber: 'PX-1' }] }])).toEqual([
      'parcels[].tracking',
    ]);
  });
});
