import { QueryClientProvider } from '@tanstack/react-query';
import { createContext, type ReactNode, useContext, useMemo, useState } from 'react';

import { createQueryClient } from '@/shared/api';

import { authApi } from './api';
import { type SessionState, useSessionState } from './useSessionState';

type Session = {
  state: SessionState;
  signIn: (token: string) => Promise<void>;
  signOut: () => Promise<void>;
};

const SessionContext = createContext<Session | null>(null);

export function useSession(): Session {
  const session = useContext(SessionContext);
  if (!session) throw new Error('useSession needs a SessionProvider above it');
  return session;
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const { state, start, end } = useSessionState();
  const [queryClient] = useState(() =>
    createQueryClient(() => void end('Your session ended. Log in again.')),
  );
  const token = state.status === 'signedIn' ? state.token : null;

  const session = useMemo<Session>(
    () => ({
      state,
      signIn: start,
      signOut: async () => {
        // The phone forgets the session even if the server cannot be told.
        if (token) await authApi.logOut(token).catch(() => {});
        await end();
        queryClient.clear();
      },
    }),
    [state, token, start, end, queryClient],
  );

  return (
    <SessionContext.Provider value={session}>
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    </SessionContext.Provider>
  );
}
