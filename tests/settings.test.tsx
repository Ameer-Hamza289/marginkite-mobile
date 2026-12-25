import { HttpResponse, type JsonBodyType } from 'msw';
import { Linking, Share } from 'react-native';

import { type Question, questions } from '@/shared/ui';

import { createFakeSettings } from '../e2e/settings.ts';

import { fireEvent, openApp, screen, waitFor } from './support/app';
import { button, press } from './support/orderActions';
import { savedItems } from './support/secureStore';
import { get, post, put, remove, reply, server } from './support/server';

type Sent = { method: string; path: string; body: Record<string, unknown> };

/** The fake server of the phone tests, noting every change that arrives. */
function serve(role = 'owner') {
  const answer = createFakeSettings(role);
  const sent: Sent[] = [];
  const pass = async ({ request }: { request: Request }) => {
    const { method, url } = request;
    const path = new URL(url).pathname;
    const body = method === 'GET' ? {} : ((await request.json()) as Record<string, unknown>);
    if (method !== 'GET') sent.push({ method, path, body });
    const { status, body: said } = answer(method, path, body)!;
    return HttpResponse.json(said as JsonBodyType, { status });
  };
  server.use(
    get('/api/me', pass),
    get('/api/team', pass),
    put('/api/store', pass),
    post('/api/team/invites', pass),
    remove('/api/team/invites/:id', pass),
    put('/api/team/members/:id', pass),
    remove('/api/team/members/:id', pass),
  );
  return sent;
}

async function open(path = '/settings') {
  savedItems.set('marginkite.session', 'tok-1');
  await openApp(path);
}

const type = async (label: string, text: string) =>
  fireEvent.changeText(await screen.findByLabelText(label), text);

function answerQuestions(yes: boolean) {
  const asked: Question[] = [];
  jest.spyOn(questions, 'ask').mockImplementation((question) => {
    asked.push(question);
    return Promise.resolve(yes);
  });
  return asked;
}

const bilal = '/api/team/members/u2';

beforeEach(() => {
  jest.useFakeTimers({ now: new Date('2026-01-15T09:00:00Z') });
});
afterEach(() => jest.restoreAllMocks());

describe('settings', () => {
  it('show the store, its team and what it is connected to', async () => {
    serve();
    await open();
    expect(await screen.findByLabelText('Name: Pearl House')).toBeOnTheScreen();
    expect(screen.getByLabelText('Time zone: Asia/Karachi')).toBeOnTheScreen();
    expect(screen.getByLabelText(/^Bilal Raza, bilal@example.com, Staff/)).toBeOnTheScreen();
    expect(
      screen.getByLabelText('Shopify, pearl-house.myshopify.com, Connected'),
    ).toBeOnTheScreen();
    expect(screen.getByLabelText('TCS, Booking and tracking, Not connected')).toBeOnTheScreen();
  });

  it('open before Shopify is connected, as that is where to look what is missing', async () => {
    serve();
    const me = createFakeSettings()('GET', '/api/me', {})!.body as { connections: object };
    const connections = { ...me.connections, shopify: { connected: false, shop: null } };
    server.use(get('/api/me', reply({ ...me, connections } as JsonBodyType)));
    await open();
    expect(
      await screen.findByLabelText('Shopify, Orders, products and stock, Not connected'),
    ).toBeOnTheScreen();
  });

  it('send whoever wants to connect something to the website', async () => {
    serve();
    const opened = jest.spyOn(Linking, 'openURL').mockResolvedValue();
    await open();
    await press('Manage on the website');
    expect(opened).toHaveBeenCalledWith(expect.stringMatching(/^https:.*\/#settings$/));
  });

  it.each(['staff', 'manager'])('can only be looked at by a %s', async (role) => {
    serve(role);
    await open();
    expect(await screen.findByLabelText('Name: Pearl House')).toBeOnTheScreen();
    for (const name of ['Edit store', 'Invite someone', 'Manage on the website']) {
      expect(screen.queryByRole('button', { name })).not.toBeOnTheScreen();
    }
    expect(screen.queryByRole('button', { name: /^Bilal Raza/ })).not.toBeOnTheScreen();
  });

  it.each(['/settings/store', '/settings/invite', '/settings/member/u2'])(
    'keep %s closed to staff who follow a link',
    async (path) => {
      serve('staff');
      await open(path);
      expect(await screen.findByText('Not open to your role')).toBeOnTheScreen();
    },
  );

  it('are closed to customer support', async () => {
    serve('support');
    await open();
    expect(await screen.findByText('Not open to your role')).toBeOnTheScreen();
  });
});

describe('the store', () => {
  it('is saved with only what was changed, and shown with it', async () => {
    const sent = serve();
    await open('/settings/store');
    await type('Store name', '  Pearl   Palace ');
    await press('Save');
    expect(await screen.findByLabelText('Name: Pearl Palace')).toBeOnTheScreen();
    expect(sent).toEqual([{ method: 'PUT', path: '/api/store', body: { name: 'Pearl Palace' } }]);
  });

  it('is not saved while something is wrong with it', async () => {
    const sent = serve();
    await open('/settings/store');
    await type('Store name', ' ');
    await type('Currency', 'P1');
    await type('Time zone', 'Karachi');
    await press('Save');
    expect(await screen.findByText('Enter a name.')).toBeOnTheScreen();
    expect(screen.getByText('Enter three letters, such as PKR.')).toBeOnTheScreen();
    expect(screen.getByText('Enter a time zone, such as Asia/Karachi.')).toBeOnTheScreen();
    expect(sent).toEqual([]);
  });

  it('keeps what was typed, and says why, when the server refuses it', async () => {
    serve();
    const error = 'Pick a currency, e.g. PKR, USD, AED';
    server.use(put('/api/store', reply({ error }, 400)));
    await open('/settings/store');
    await type('Currency', 'zzz');
    await press('Save');
    expect(await screen.findByText(error)).toBeOnTheScreen();
    expect(screen.getByLabelText('Currency')).toHaveProp('value', 'zzz');
  });

  it('may have been saved when no answer comes', async () => {
    serve();
    server.use(put('/api/store', () => HttpResponse.error()));
    await open('/settings/store');
    await type('Store name', 'Pearl Palace');
    await press('Save');
    expect(await screen.findByText(/It may still have been saved/)).toBeOnTheScreen();
  });
});

describe('the team', () => {
  it('gets a link for a role, which can be shared', async () => {
    const sent = serve();
    const shared = jest
      .spyOn(Share, 'share')
      .mockResolvedValue({ action: 'sharedAction', activityType: undefined });
    await open('/settings/invite');
    expect(await button('Create link')).toBeDisabled();
    await press('Customer support');
    expect(await screen.findByText(/Sees no profit or costs/)).toBeOnTheScreen();
    await press('Create link');

    expect(await screen.findByText(/invite=made-up$/)).toBeOnTheScreen();
    expect(sent).toEqual([
      { method: 'POST', path: '/api/team/invites', body: { role: 'support' } },
    ]);
    await press('Share link');
    await waitFor(() => expect(shared).toHaveBeenCalledTimes(1));
    expect(shared.mock.calls[0]![0]).toEqual({
      message: expect.stringMatching(/^Join Pearl House on MarginKite: https:.*made-up$/),
    });
  });

  it('is told what to do when a link may have been made without being shown', async () => {
    serve();
    server.use(post('/api/team/invites', reply({ error: 'Something broke' }, 500)));
    await open('/settings/invite');
    await press('Staff');
    await press('Create link');
    expect(await screen.findByText(/cancel it there and make a new one/)).toBeOnTheScreen();
  });

  it('can take an invite back, after a question', async () => {
    const sent = serve();
    const asked = answerQuestions(true);
    await open('/settings/invite');
    await press('Staff');
    await press('Create link');
    await screen.findByText(/invite=made-up$/);
    await press('Back');
    await press(/^Staff, Ends/);
    await waitFor(() => expect(screen.queryByText('Invites not used yet')).not.toBeOnTheScreen());
    expect(asked[0]!.title).toBe('Cancel this invite?');
    expect(sent.at(-1)).toMatchObject({ method: 'DELETE' });
  });

  it('gives someone another role', async () => {
    const sent = serve();
    await open();
    await press(/^Bilal Raza/);
    expect(await button('Save')).toBeDisabled();
    await press('Store manager');
    await press('Save');
    expect(
      await screen.findByLabelText('Bilal Raza, bilal@example.com, Store manager'),
    ).toBeOnTheScreen();
    expect(sent).toEqual([{ method: 'PUT', path: bilal, body: { role: 'manager' } }]);
  });

  it('loses someone only after a yes', async () => {
    const sent = serve();
    const asked = answerQuestions(false);
    await open('/settings/member/u2');
    await press('Remove from the team');
    expect(asked[0]!.title).toBe('Remove Bilal Raza?');
    expect(sent).toEqual([]);

    answerQuestions(true);
    await press('Remove from the team');
    expect(await screen.findByText('Team')).toBeOnTheScreen();
    await waitFor(() => expect(screen.queryByLabelText(/^Bilal Raza/)).not.toBeOnTheScreen());
    expect(sent).toEqual([{ method: 'DELETE', path: bilal, body: {} }]);
  });

  it.each([
    ['yourself', 'u1', 'This cannot be changed'],
    ['someone who is gone', 'u9', 'Not in the team'],
  ])('has no form for %s', async (_who, id, title) => {
    serve();
    await open(`/settings/member/${id}`);
    expect(await screen.findByText(title)).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Save' })).not.toBeOnTheScreen();
  });
});
