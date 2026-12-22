import { HttpResponse, type JsonBodyType } from 'msw';
import { Alert } from 'react-native';

import { fireEvent, openApp, screen, waitFor } from './app';
import { savedItems } from './secureStore';
import { get, orderDetail, post, reply, server } from './server';

/** An order still to be confirmed: nothing booked, nothing paid. */
export const newOrder = {
  ...orderDetail,
  order: { ...orderDetail.order, outstanding: 4500, advance: 0 },
  stage: 'to_confirm',
  confirmed: false,
  booked: false,
  fulfilled: false,
  tracking: null as string | null,
  px: null as object | null,
  trackingInfo: null,
  flags: [] as object[],
  address: { ok: true, level: 'ok', reasons: [] as string[] } as object | null,
  codFix: null as object | null,
};

/** Booked for the full amount, although the customer has since paid 500. */
export const wrongCod = {
  ...newOrder,
  order: orderDetail.order,
  stage: 'in_transit',
  confirmed: true,
  booked: true,
  fulfilled: true,
  tracking: 'PX-889',
  px: { status: 'Booked', group: 'unbooked', amount: 4500 },
  address: null,
  codFix: { parcel: 4500, due: 4000, tracking: 'PX-889', courier: 'postex', courierName: 'PostEx' },
};

/** The order the server holds; tests change it the way an action or another person would. */
export const store = { order: newOrder as object, reads: 0 };

export const service = (autoBook: boolean, notifyCustomer = false) =>
  get('/api/ops/service', reply({ autoBook, settings: { autoBook, notifyCustomer } }));

/** Answers an action, notes what was sent, and applies what it changes on the server. */
export function action(name: string, body: JsonBodyType, status = 200, becomes?: object) {
  const sent: unknown[] = [];
  const requestIds: (string | null)[] = [];
  const handler = post(`/api/ops/orders/1042/${name}`, async ({ request }) => {
    sent.push(await request.json());
    requestIds.push(request.headers.get('Idempotency-Key'));
    if (becomes) store.order = becomes;
    return HttpResponse.json(body, { status });
  });
  return { sent, requestIds, handler };
}

export async function open(
  path: string,
  order: object,
  ...handlers: Parameters<typeof server.use>
) {
  savedItems.set('marginkite.session', 'tok-1');
  store.order = order;
  store.reads = 0;
  const read = get('/api/ops/orders/1042', () => {
    store.reads += 1;
    return HttpResponse.json(store.order as JsonBodyType);
  });
  server.use(...handlers, read, service(false));
  await openApp(path);
}

export const button = (name: string | RegExp) => screen.findByRole('button', { name });

/** Presses a button once it can be pressed: actions wait until the order on screen is the latest. */
export async function press(name: string | RegExp) {
  await waitFor(() => expect(screen.getByRole('button', { name })).toBeEnabled());
  await fireEvent.press(screen.getByRole('button', { name }));
}

/** Answers every question the app asks, and keeps what was asked. */
export function answerQuestions(yes: boolean) {
  const asked: string[] = [];
  jest.spyOn(Alert, 'alert').mockImplementation((title, message, buttons) => {
    asked.push(`${title}\n${message ?? ''}`);
    buttons?.[yes ? 1 : 0]?.onPress?.();
  });
  return asked;
}
