import { useCallback, useEffect, useState } from 'react';

import { tokenStore } from '@/shared/session';

export type SessionState =
  | { status: 'restoring' }
  | { status: 'signedOut'; notice?: string }
  | { status: 'signedIn'; token: string };

/** Who is signed in, kept in step with the token saved on the phone. */
export function useSessionState() {
  const [state, setState] = useState<SessionState>({ status: 'restoring' });

  useEffect(() => {
    void tokenStore.read().then((token) => {
      setState(token ? { status: 'signedIn', token } : { status: 'signedOut' });
    });
  }, []);

  const start = useCallback(async (token: string) => {
    await tokenStore.save(token);
    setState({ status: 'signedIn', token });
  }, []);

  const end = useCallback(async (notice?: string) => {
    await tokenStore.clear();
    setState({ status: 'signedOut', notice });
  }, []);

  return { state, start, end };
}
