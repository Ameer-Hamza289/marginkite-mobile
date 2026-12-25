import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { useReloadable } from '../storeQueries';

it('reads from the server itself when asked to while an ordinary read is under way', async () => {
  const client = new QueryClient();
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  const answers = new Map<boolean, (answer: string) => void>();
  const read = (fresh: boolean) =>
    new Promise<string>((resolve) => {
      answers.set(fresh, resolve);
    });
  const { result } = await renderHook(() => useReloadable(['orders'], read), { wrapper });
  await waitFor(() => expect(answers.has(false)).toBe(true));

  await act(async () => {
    void result.current.reload();
  });
  await waitFor(() => expect(answers.has(true)).toBe(true));
  await act(async () => {
    answers.get(true)!('new');
    answers.get(false)!('from the cache');
  });

  await waitFor(() => expect(result.current.data).toBe('new'));
  client.clear();
});
