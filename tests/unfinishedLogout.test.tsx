import { HttpResponse } from 'msw';
import { AppState, type AppStateStatus } from 'react-native';

import { act, fireEvent, openApp, screen, waitFor } from './support/app';
import { answerQuestions } from './support/orderActions';
import { brokenOperations, savedItems } from './support/secureStore';
import { get, me, post, reply, server } from './support/server';

const SESSION = 'marginkite.session';
const UNFINISHED = 'marginkite.unfinished-logouts';

/** The sessions the server was asked to end, in the order it was asked. */
let asked: string[] = [];
let answer: () => Response | Promise<Response>;
const accept = () => HttpResponse.json({ ok: true });

const unfinished = () => JSON.parse(savedItems.get(UNFINISHED) ?? '[]') as string[];

beforeEach(() => {
  asked = [];
  answer = accept;
  server.use(
    get('/api/me', reply(me)),
    post('/auth/logout', ({ request }) => {
      asked.push(request.headers.get('authorization')?.replace('Bearer ', '') ?? 'nobody');
      return answer();
    }),
  );
});
afterEach(() => jest.restoreAllMocks());

async function logOut() {
  savedItems.set(SESSION, 'tok-1');
  await openApp('/account');
  await screen.findByText('sana@example.com');
  answerQuestions(true);
  await fireEvent.press(screen.getByRole('button', { name: 'Log out' }));
  await screen.findByRole('button', { name: 'Log in' });
}

async function logIn(token: string) {
  server.use(post('/auth/login', reply({ ok: true, token })));
  await fireEvent.changeText(screen.getByLabelText('Email'), 'sana@example.com');
  await fireEvent.changeText(screen.getByLabelText('Password'), 'long-password-1');
  await fireEvent.press(screen.getByRole('button', { name: 'Log in' }));
  await screen.findByTestId('screen-title-home');
}

describe('a logout the server did not confirm', () => {
  it.each([
    ['cannot be reached', () => HttpResponse.error()],
    ['has a problem', () => HttpResponse.json({ error: 'Something broke' }, { status: 500 })],
    ['is busy', () => HttpResponse.json({ error: 'Too many' }, { status: 429 })],
    ['is hidden behind a Wi-Fi login page', () => HttpResponse.html('<p>Welcome</p>')],
  ])('is kept when the server %s', async (_case, failure) => {
    answer = failure;

    await logOut();

    await waitFor(() => expect(asked).toEqual(['tok-1']));
    expect(unfinished()).toEqual(['tok-1']);
    expect(savedItems.has(SESSION)).toBe(false);
  });

  it('is finished the next time the app starts', async () => {
    savedItems.set(UNFINISHED, '["tok-1","tok-2"]');

    await openApp();

    await waitFor(() => expect(savedItems.has(UNFINISHED)).toBe(false));
    expect(asked.sort()).toEqual(['tok-1', 'tok-2']);
  });

  it('is finished after the next login, without touching the new session', async () => {
    answer = () => HttpResponse.error();
    await logOut();
    await waitFor(() => expect(asked).toHaveLength(1));
    answer = accept;

    await logIn('tok-2');

    await waitFor(() => expect(savedItems.has(UNFINISHED)).toBe(false));
    expect(asked).toEqual(['tok-1', 'tok-1']);
    expect(savedItems.get(SESSION)).toBe('tok-2');
    expect(screen.getByTestId('screen-title-home')).toBeOnTheScreen();
  });

  it('is finished when the app comes back to the front', async () => {
    const listeners: ((state: AppStateStatus) => void)[] = [];
    jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
      listeners.push(listener);
      return { remove: () => {} };
    });
    answer = () => HttpResponse.error();
    await logOut();
    await waitFor(() => expect(asked).toHaveLength(1));
    answer = accept;

    await act(async () => listeners.forEach((listener) => listener('background')));
    expect(asked).toHaveLength(1);
    await act(async () => listeners.forEach((listener) => listener('active')));

    await waitFor(() => expect(savedItems.has(UNFINISHED)).toBe(false));
    expect(asked).toEqual(['tok-1', 'tok-1']);
  });

  it('keeps only the one that failed again', async () => {
    savedItems.set(UNFINISHED, '["tok-1","tok-2"]');
    answer = () => (asked.at(-1) === 'tok-1' ? HttpResponse.error() : accept());

    await openApp();

    await waitFor(() => expect(asked).toHaveLength(2));
    await waitFor(() => expect(unfinished()).toEqual(['tok-1']));
  });

  it('is kept from before the server answers, in case the app is closed meanwhile', async () => {
    answer = () => new Promise<never>(() => {});

    await logOut();

    await waitFor(() => expect(unfinished()).toEqual(['tok-1']));
  });
});

it('does not lose the waiting logouts when the phone cannot read them', async () => {
  savedItems.set(UNFINISHED, '["tok-1","tok-2"]');
  brokenOperations.add('get');
  await openApp();
  await screen.findByRole('button', { name: 'Log in' });
  await logIn('tok-3');

  await fireEvent.press(screen.getByTestId('tab-account'));
  answerQuestions(true);
  await fireEvent.press(await screen.findByRole('button', { name: 'Log out' }));

  await waitFor(() => expect(asked).toEqual(['tok-3']));
  await waitFor(() => expect(savedItems.has(SESSION)).toBe(false));
  expect(unfinished()).toEqual(['tok-1', 'tok-2']);
});

describe('a logout the server confirmed', () => {
  it('leaves nothing on the phone', async () => {
    await logOut();

    await waitFor(() => expect(asked).toEqual(['tok-1']));
    await waitFor(() => expect(savedItems.size).toBe(0));
  });

  it('is asked for even when the phone cannot save anything', async () => {
    brokenOperations.add('set');

    await logOut();

    await waitFor(() => expect(asked).toEqual(['tok-1']));
  });
});

it.each(['not json', '{"a":1}', '[1,2]'])(
  'starts normally when the list reads %s',
  async (saved) => {
    savedItems.set(UNFINISHED, saved);

    await openApp();

    expect(await screen.findByRole('button', { name: 'Log in' })).toBeOnTheScreen();
    expect(asked).toEqual([]);
  },
);
