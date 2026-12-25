import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { useReloadable } from '../storeQueries';

type Answer = { resolve: (answer: string) => void; reject: (error: Error) => void };

/** A read whose answers the test gives: one for an ordinary read, one for a read past the server's cache. */
function readsByHand() {
  const answers = new Map<boolean, Answer>();
  const read = (fresh: boolean) =>
    new Promise<string>((resolve, reject) => {
      answers.set(fresh, { resolve, reject });
    });
  return { answers, read };
}

async function mount(read: (fresh: boolean) => Promise<string>, client = new QueryClient()) {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  const hook = await renderHook(() => useReloadable(['orders'], read), { wrapper });
  return { client, ...hook };
}

it('reads from the server itself once the ordinary read under way has ended', async () => {
  const { answers, read } = readsByHand();
  const { client, result } = await mount(read);
  await waitFor(() => expect(answers.has(false)).toBe(true));

  await act(async () => {
    void result.current.reload();
  });
  expect(answers.has(true)).toBe(false);
  await act(async () => answers.get(false)!.resolve('from the cache'));
  await waitFor(() => expect(answers.has(true)).toBe(true));
  await act(async () => answers.get(true)!.resolve('new'));

  await waitFor(() => expect(result.current.data).toBe('new'));
  client.clear();
});

// A change may wait on that read to check the order; ended early, it would be handed the old one.
it('lets a read that someone waits on finish when reloaded', async () => {
  const { answers, read } = readsByHand();
  const client = new QueryClient();
  client.setQueryData(['orders'], 'old');
  const { result } = await mount(read, client);
  let checked: unknown;
  await act(async () => {
    void client.refetchQueries({ queryKey: ['orders'] });
  });
  await waitFor(() => expect(answers.has(false)).toBe(true));
  await act(async () => {
    void client.fetchQuery({ queryKey: ['orders'] }).then((order) => (checked = order));
  });

  await act(async () => {
    void result.current.reload();
  });
  await act(async () => answers.get(false)!.resolve('changed meanwhile'));

  await waitFor(() => expect(checked).toBe('changed meanwhile'));
  await waitFor(() => expect(answers.has(true)).toBe(true));
  await act(async () => answers.get(true)!.resolve('new'));
  await waitFor(() => expect(result.current.data).toBe('new'));
  client.clear();
});

it('keeps the failure of the fresh read on the query, and ends the reload', async () => {
  const { answers, read } = readsByHand();
  const { client, result } = await mount(read);
  await waitFor(() => expect(answers.has(false)).toBe(true));

  let reloaded = false;
  await act(async () => {
    void result.current.reload().then(() => (reloaded = true));
  });
  await act(async () => answers.get(false)!.resolve('from the cache'));
  await waitFor(() => expect(answers.has(true)).toBe(true));
  await act(async () => answers.get(true)!.reject(new Error('No reply')));

  await waitFor(() => expect(reloaded).toBe(true));
  await waitFor(() => expect(result.current.error?.message).toBe('No reply'));
  expect(result.current.data).toBe('from the cache');
  expect(result.current.isFetching).toBe(false);
  client.clear();
});
