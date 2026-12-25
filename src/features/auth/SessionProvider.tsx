import { QueryClientProvider } from '@tanstack/react-query';
import { createContext, type ReactNode, useContext, useEffect, useMemo } from 'react';

import { createQueryClient } from '@/shared/api';

import { endSession, finishLogouts } from './endSession';
import { useFinishLogouts } from './useFinishLogouts';
import { type SessionState, useSessionState } from './useSessionState';

type Session = {
  state: SessionState;
  signIn: (token: string) => Promise<void>;
  signOut: () => void;
};

const SessionContext = createContext<Session | null>(null);

export function useSession(): Session {
  const session = useContext(SessionContext);
  if (!session) throw new Error('useSession needs a SessionProvider above it');
  return session;
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const { state, start, end } = useSessionState();
  useFinishLogouts();
  const token = state.status === 'signedIn' ? state.token : null;

  // Each session gets its own cache, so nothing one person loaded can be shown to the next. A 401
  // only ends the session it came from, and a wrong password (no token yet) ends nothing.
  const queryClient = useMemo(
    () =>
      createQueryClient(() => {
        if (token) end(token, 'Your session ended. Log in again.');
      }),
    [token, end],
  );
  useEffect(() => () => queryClient.clear(), [queryClient]);

  const session = useMemo<Session>(
    () => ({
      state,
      signIn: async (newToken) => {
        const replaced = await start(newToken);
        // Nobody holds that one anymore, so it should not stay valid on the server.
        if (replaced) endSession(replaced);
        // The server was just reached, so this is a good moment.
        void finishLogouts();
      },
      signOut: () => {
        // The phone forgets the session at once; the server is told without making anyone wait.
        if (token && end(token)) endSession(token);
      },
    }),
    [state, token, start, end],
  );

  return (
    <SessionContext.Provider value={session}>
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    </SessionContext.Provider>
  );
}
