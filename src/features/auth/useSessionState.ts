import { useCallback, useEffect, useRef, useState } from 'react';

import { forgetSharedFiles } from '@/shared/files';
import { tokenStore } from '@/shared/session';

export type SessionState =
  | { status: 'restoring' }
  | { status: 'signedOut'; notice?: string }
  | { status: 'signedIn'; token: string };

/** Who is signed in, kept in step with the token saved on the phone. */
export function useSessionState() {
  const [state, setState] = useState<SessionState>({ status: 'restoring' });
  const current = useRef<string | null>(null);

  useEffect(() => {
    forgetSharedFiles();
    void tokenStore.read().then((token) => {
      current.current = token;
      setState(token ? { status: 'signedIn', token } : { status: 'signedOut' });
    });
  }, []);

  /** Resolves with the session it replaces, if there was one. */
  const start = useCallback(async (token: string) => {
    await tokenStore.save(token);
    const replaced = current.current;
    current.current = token;
    setState({ status: 'signedIn', token });
    return replaced === token ? null : replaced;
  }, []);

  /** Ends that session only: news about an earlier one must not log out the present one. */
  const end = useCallback((token: string, notice?: string) => {
    if (current.current !== token) return false;
    current.current = null;
    // The screen changes first, so a phone that cannot write its storage can still log out.
    setState({ status: 'signedOut', notice });
    void tokenStore.clear().catch(() => {});
    forgetSharedFiles();
    return true;
  }, []);

  return { state, start, end };
}
