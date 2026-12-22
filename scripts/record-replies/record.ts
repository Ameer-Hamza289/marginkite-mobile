/**
 * Saves how the real MarginKite server answers the app, for tests/serverReplies.test.ts.
 * docs/server-replies.md says when and how to run it.
 */
import { spawn, type ChildProcess } from 'node:child_process';
import { randomBytes, randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const PORT = 4480;
const BASE = `http://127.0.0.1:${PORT}`;
const root = join(import.meta.dirname, '..', '..');

type Event = 'connect' | 'couriersDown' | 'couriersUp' | 'failDelivery';
type Row = { gid: string; stage: string };
type Order = { address: { address1: string; city: string } };
type Reply = { status: number; body: any }; // eslint-disable-line @typescript-eslint/no-explicit-any

const replies: Record<string, Reply> = {};
let token: string | undefined;

async function ask(path: string, body?: object): Promise<Reply> {
  const response = await fetch(BASE + path, {
    method: body ? 'POST' : 'GET',
    headers: {
      'Content-Type': 'application/json',
      'x-tj': '1',
      'x-mk-client': 'mobile',
      'Idempotency-Key': randomUUID(),
      ...(token && { Authorization: `Bearer ${token}` }),
    },
    body: body && JSON.stringify(body),
  });
  return { status: response.status, body: await response.json() };
}

/** Asks and keeps the reply. A reply other than the expected one means the recording itself is broken. */
async function record(name: string, path: string, body?: object, expected = 200) {
  const reply = await ask(path, body);
  if (reply.status !== expected) {
    throw new Error(`${name}: ${reply.status} ${JSON.stringify(reply.body)}`);
  }
  replies[name] = reply;
  return reply.body;
}

async function startServer(folder: string): Promise<ChildProcess> {
  const child = spawn(
    process.execPath,
    ['--require', join(import.meta.dirname, 'fakeShop.cjs'), join(folder, 'server.js')],
    {
      cwd: folder,
      stdio: ['ignore', 'inherit', 'inherit', 'ipc'],
      env: {
        ...process.env,
        MARGINKITE_SERVER: folder,
        PORT: String(PORT),
        HOST: '127.0.0.1',
        APP_URL: BASE,
        MASTER_KEY: randomBytes(32).toString('base64'),
        DISABLE_SERVICE: '1',
      },
    },
  );
  for (let tries = 0; tries < 60; tries += 1) {
    if (child.exitCode !== null) break;
    const up = await fetch(`${BASE}/login`).catch(() => null);
    if (up) return child;
    await new Promise((wait) => setTimeout(wait, 500));
  }
  throw new Error('The server did not start');
}

async function logIn() {
  const account = { email: `phone-${randomUUID()}@example.com`, password: randomUUID() };
  const signup = await ask('/auth/signup', { ...account, name: 'Phone', storeName: 'Phone Shop' });
  if (signup.status !== 200) throw new Error(`signup: ${JSON.stringify(signup.body)}`);
  token = (await record('login', '/auth/login', account)).token;
  const { store } = await record('me', '/api/me');
  await record('switch store', '/api/stores/switch', { storeId: store.id });
}

async function readSampleStore() {
  await record('dashboard', '/api/dashboard');
  const list = await record('orders', '/api/ops/orders');
  // One order of each stage says as much as all of them.
  const stages = new Map<string, Row>(list.rows.map((row: Row) => [row.stage, row]));
  list.rows = [...stages.values()];
  for (const [stage, { gid }] of stages) {
    await record(`sample order: ${stage}`, `/api/ops/orders/${gid.split('/').at(-1)}`);
  }
}

/** Takes one order from confirming to cancelling. `tell` changes something at Shopify or the couriers. */
async function workOnOrder(tell: (event: Event) => Promise<void>) {
  await tell('connect');
  const { rows } = await record('orders of a connected store', '/api/ops/orders?refresh=1');
  const order = `/api/ops/orders/${rows[0].gid.split('/').at(-1)}`;

  await record('service', '/api/ops/service');
  await record('cities', '/api/couriers/postex/cities?q=lah');
  await record('confirm', `${order}/confirm`, { on: true });
  await record('address ok', `${order}/address-ok`, {});
  const { address }: Order = (await ask(order)).body.order;
  await record('address', `${order}/address`, { ...address, address2: 'Model Town' });
  await record('advance', `${order}/advance`, { amount: 100, method: 'JazzCash' });
  const { draft } = await record('order to book', `${order}?courier=postex`);
  await record('order to book with TCS', `${order}?courier=tcs`);
  await tell('couriersDown');
  await record('order to book while the courier is down', `${order}?courier=postex`);
  await tell('couriersUp');

  // 300 less than is unpaid, as if the customer had paid that ahead.
  const booking = { ...draft.payload, invoicePayment: draft.payload.invoicePayment - 300 };
  await record('book', `${order}/book`, { ...booking, courier: 'postex', cityConfirmed: true });
  await record('order whose parcel collects too little', order);
  await tell('couriersDown');
  await record('booked order while the courier is down', order);
  await tell('couriersUp');
  await record('refusal', `${order}/book`, { courier: 'postex' }, REFUSED);
  await record('fulfill', `${order}/fulfill`, {});
  await record('advance after booking', `${order}/advance`, { amount: 400, method: 'JazzCash' });
  await record('order whose parcel collects too much', order);
  await record('rebook', `${order}/rebook`, {});
  await record('booked order', order);
  await tell('failDelivery');
  await record('order with a failed delivery', order);
  await record('orders with a failed delivery', '/api/ops/orders?refresh=1');
  await record('reattempt', `${order}/reattempt`, { remarks: 'Call first' });
  await record('order to deliver again', order);
  await record('cancel', `${order}/cancel`, {
    cancelPostex: true,
    reason: 'CUSTOMER',
    restock: true,
  });
  await record('cancelled order', order);
}

// Booking an order twice: 500 until tehreer-dashboard PR 16 is live, 400 from then on.
const REFUSED = Number(process.env.REFUSED_STATUS ?? 400);

const child = await startServer(resolve(process.argv[2] ?? ''));
try {
  await logIn();
  await readSampleStore();
  await workOnOrder(async (event) => {
    child.send(event);
    await once(child, 'message');
  });
  replies.login!.body.token = 'token';
  writeFileSync(join(root, 'tests', 'serverReplies.json'), JSON.stringify(replies, null, 2) + '\n');
  console.log(`Recorded ${Object.keys(replies).length} replies`);
} finally {
  child.kill();
}
